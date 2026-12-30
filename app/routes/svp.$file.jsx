import { SVP_ASSETS, contentHash, readSvpAsset } from "../utils/svpAssets.server";
import { publicOrigin } from "../utils/publicOrigin";
import {
  getStorefrontStrings,
  resolveStorefrontLocale,
} from "../utils/storefrontI18n.server";

/**
 * Public, stable hosting for the storefront player assets.
 *
 * On a Liquid theme the app embed loads these from Shopify's extension CDN,
 * whose URL contains a version hash that changes on every deploy — so it can't
 * be hard-coded by anyone. Headless / custom storefronts (Hydrogen, Next.js,
 * custom React…) have no app embed at all, so without a fixed URL they simply
 * cannot use the player. These routes give them one:
 *
 *   https://<app-host>/svp/loader.js   ← one-line install (recommended)
 *   https://<app-host>/svp/plyr.js
 *   https://<app-host>/svp/plyr.css
 *   https://<app-host>/svp/styles.css
 *   https://<app-host>/svp/svp-player.js
 *   https://<app-host>/svp/i18n.json?lang=fr   ← the player's strings
 *
 * A Liquid theme gets the player's strings in the shopper's language from the
 * app embed (snippets/svp_i18n.liquid). A headless page has no Liquid, so the
 * loader asks i18n.json for them (language from data-lang, <html lang>, then
 * the browser) and puts them on the page the same way, as data-svp-i18n /
 * data-svp-locale, before svp-player.js runs.
 *
 * The files are read from the theme-extension folder so there is a single
 * source of truth — the storefront and headless integrations always run
 * byte-identical code.
 */

// Scripts and stylesheets loaded via <script>/<link> don't need CORS, but
// allowing it means a storefront can also fetch/bundle them if it prefers.
const baseHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  // Short cache + ETag: updates reach storefronts quickly after a release,
  // while repeat views still revalidate cheaply (304, no body).
  "Cache-Control": "public, max-age=600, must-revalidate",
};

/** One-line installer that pulls in everything in the correct order. */
function buildLoader(origin) {
  return `/* Video Player by bPlugins — headless storefront loader.
 *
 * Usage:
 *   <script src="${origin}/svp/loader.js"
 *           data-shop="your-store.myshopify.com"></script>
 *
 * Optional: data-lang="fr" sets the player's language (default: the page's
 * <html lang>, then the browser's language).
 *
 * Then place a player anywhere on the page:
 *   <div class="video-plyr-by-bplugins" data-id="YOUR_PLAYER_ID"></div>
 */
(function () {
  if (window.__svpLoaderStarted) return;
  window.__svpLoaderStarted = true;

  var tag = document.currentScript;

  // Work out where to load the other files from using THIS script's own URL,
  // rather than an address baked in by the server. Behind a proxy or tunnel
  // (Cloudflare, ngrok, a load balancer) the server often sees plain http://
  // and an internal host, so a baked-in address can point at the wrong origin
  // or protocol — on an https page the browser then blocks those requests as
  // mixed content and nothing loads. Deriving it here always matches the URL
  // the browser actually used.
  var base = ${JSON.stringify(origin)} + "/svp";
  try {
    // currentScript covers a normal <script> tag. It can be null in some
    // loading patterns (module scripts, certain injected-script setups), so
    // fall back to finding this file among the page's script tags.
    var self = (tag && tag.src) || null;
    if (!self) {
      var found = document.querySelector('script[src*="/svp/loader.js"]');
      if (found) {
        self = found.src;
        if (!tag) tag = found;
      }
    }
    if (self) base = new URL(".", self).href.replace(/\\/+$/, "");
  } catch (e) {}

  var shop = tag && tag.getAttribute("data-shop");
  // Only used by the domain watermark; harmless to omit.
  if (shop) window.__svpShopDomain = shop;

  function addCss(href) {
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function addJs(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = function () { reject(new Error("failed to load " + src)); };
      document.head.appendChild(el);
    });
  }

  addCss(base + "/plyr.css");
  addCss(base + "/styles.css");

  // The player's strings in the shopper's language, put on the page the way
  // the Liquid app embed does (data-svp-i18n / data-svp-locale). Best effort:
  // if this fails, the player shows its built-in English.
  function loadStrings() {
    var lang =
      (tag && tag.getAttribute("data-lang")) ||
      document.documentElement.lang ||
      (navigator.languages && navigator.languages[0]) ||
      navigator.language ||
      "";
    if (document.querySelector("[data-svp-i18n]") || !window.fetch) {
      return Promise.resolve();
    }
    return fetch(base + "/i18n.json?lang=" + encodeURIComponent(lang))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.strings) return;
        var el = document.createElement("div");
        el.hidden = true;
        el.className = "svp-i18n";
        // The page's own tag wins for the merchant's per-language text.
        el.setAttribute("data-svp-locale", lang || data.locale || "");
        el.setAttribute("data-svp-i18n", JSON.stringify(data.strings));
        (document.body || document.documentElement).appendChild(el);
      })
      .catch(function () {});
  }

  // svp-player.js needs the Plyr global, so it must come second.
  Promise.all([addJs(base + "/plyr.js"), loadStrings()])
    .then(function () { return addJs(base + "/svp-player.js"); })
    .then(function () {
      window.__svpLoaderOk = true;
      window.dispatchEvent(new CustomEvent("svp:ready", { detail: { base: base } }));
    })
    .catch(function (err) {
      window.__svpLoaderError = err.message;
      console.error("[Video Player by bPlugins] " + err.message);
      // Let a page report the failure instead of it dying silently.
      window.dispatchEvent(
        new CustomEvent("svp:error", { detail: { message: err.message, base: base } }),
      );
    });
})();
`;
}

export const loader = async ({ params, request }) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: baseHeaders });
  }

  const file = params.file || "";

  if (file === "loader.js") {
    const origin = publicOrigin(request);
    // The bootstrap file is tiny and is the one thing that must never go stale:
    // a cached copy keeps pointing at whatever it was told last time, which is
    // impossible to debug from the outside. Always revalidate (an unchanged
    // file still costs only a 304). The heavy assets it pulls in stay cached.
    return serve(buildLoader(origin), "text/javascript; charset=utf-8", request, {
      "Cache-Control": "no-cache, must-revalidate",
    });
  }

  if (file === "i18n.json") {
    const url = new URL(request.url);
    const locale = resolveStorefrontLocale(
      url.searchParams.get("lang"),
      request.headers.get("accept-language"),
    );
    return serve(
      JSON.stringify({ locale, strings: getStorefrontStrings(locale) }),
      "application/json; charset=utf-8",
      request,
      { Vary: "Accept-Language" },
    );
  }

  const contentType = Object.hasOwn(SVP_ASSETS, file) ? SVP_ASSETS[file] : null;
  if (!contentType) {
    return new Response("Not found", { status: 404, headers: baseHeaders });
  }

  try {
    const body = await readSvpAsset(file);
    // Asked for by content version (svpAssetUrl) and that is what this is: it
    // can never change, so the browser may keep it. Any other ?v= gets the
    // normal short cache, e.g. an older page asking just after a deploy.
    const version = new URL(request.url).searchParams.get("v");
    return serve(
      body,
      contentType,
      request,
      version && version === contentHash(body)
        ? { "Cache-Control": "public, max-age=31536000, immutable" }
        : {},
    );
  } catch (e) {
    // The extension assets folder isn't present on this server.
    return new Response("Asset unavailable", {
      status: 404,
      headers: baseHeaders,
    });
  }
};

/** Send with an ETag so repeat requests get a cheap 304. */
function serve(body, contentType, request, overrides = {}) {
  const etag = `"${contentHash(body)}"`;
  const headers = { ...baseHeaders, ...overrides, ETag: etag };
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, {
    status: 200,
    headers: { ...headers, "Content-Type": contentType },
  });
}
