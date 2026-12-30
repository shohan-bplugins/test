/**
 * Self-contained iframe embed for a single player.
 *
 *   <iframe src="https://<app-host>/embed/<PLAYER_ID>" ...></iframe>
 *
 * This is the zero-setup option: no app embed, no theme block, no script tag,
 * no CORS. It works on any website — a Shopify theme, a headless storefront,
 * WordPress, a landing page builder — because the browser loads a normal page
 * that happens to contain the player. The page renders the same player engine
 * and honours every setting saved in the app.
 */

import { escapeHtml, safeUrl } from "../utils/sanitize";
import { loadPlayerSettings } from "../utils/playerSettings.server";
import { svpAssetUrl } from "../utils/svpAssets.server";
import {
  LOCALE_PATTERN,
  storefrontDir,
} from "../utils/storefrontStrings";
import {
  getStorefrontStrings,
  resolveStorefrontLocale,
} from "../utils/storefrontI18n.server";

/** A small centred message page (bad id, unknown player), in the shopper's language. */
function messagePage(locale, title, detail) {
  return `<!doctype html><html lang="${locale}" dir="${storefrontDir(locale)}"><meta charset="utf-8"><body style="margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#6d7175;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:16px">
       <div>${escapeHtml(title)}<br><small>${escapeHtml(detail)}</small></div></body></html>`;
}

/** JSON that is safe inside a <script>: it cannot close the tag or break JS. */
const inlineJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

// Only 24-character Mongo ObjectIds are valid player ids; reject anything else
// rather than serving a page that can never work.
const ID_RE = /^[a-f\d]{24}$/i;

export const loader = async ({ params, request }) => {
  const id = String(params.id || "");
  const url = new URL(request.url);

  // Optional presentation tweaks, so one URL can cover common cases.
  const q = url.searchParams;
  const bg = /^[0-9a-f]{3,8}$/i.test(q.get("bg") || "") ? `#${q.get("bg")}` : "transparent";
  const fit = q.get("fit") === "cover" ? "cover" : "contain";

  // The shopper's language: ?lang= (a storefront can pass its own locale,
  // e.g. ?lang={{ request.locale.iso_code }}), then the browser's
  // Accept-Language, then English. `locale` is the bundled language used for
  // the player's own strings; `contentLocale` is what the merchant's
  // per-language player text is matched against, so a ?lang=sv still picks a
  // Swedish translation the merchant wrote even though the UI falls back.
  const langParam = (q.get("lang") || "").trim();
  const locale = resolveStorefrontLocale(
    langParam,
    request.headers.get("accept-language"),
  );
  const contentLocale = LOCALE_PATTERN.test(langParam) ? langParam : locale;
  const strings = getStorefrontStrings(locale);
  const dir = storefrontDir(locale);

  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    // This page must be embeddable on any storefront, so it has to defeat two
    // different framing controls at once.
    //
    //  1. X-Frame-Options. Reverse proxies routinely bolt
    //     `X-Frame-Options: SAMEORIGIN` onto every response as a blanket
    //     hardening rule, and the app server can't remove a header the proxy
    //     adds downstream of it. But the spec says a browser MUST ignore
    //     X-Frame-Options entirely when the response also carries a CSP
    //     `frame-ancestors` directive — so sending one here neutralises the
    //     proxy's header instead of fighting it. (This is the same mechanism
    //     that keeps the embedded admin working under that proxy.)
    //
    //  2. The `*` trap. `frame-ancestors *` looks like "allow all" but is
    //     actually NARROWER than expected: per spec `*` matches only network
    //     schemes or a scheme matching this response's own, so some parents are
    //     refused with "The scheme 'https:' must be added explicitly" and the
    //     frame renders blank. Listing the schemes alongside `*` closes that
    //     gap, leaving framing effectively unrestricted while still emitting a
    //     directive — which is what suppresses X-Frame-Options.
    "Content-Security-Policy": "frame-ancestors * https: http:;",
    // Short: the page carries the player's settings, so this is also how long
    // a merchant's change can take to show for someone who just had it open.
    "Cache-Control": "public, max-age=60, must-revalidate",
    "X-Robots-Tag": "noindex",
    // Without ?lang= the language comes from Accept-Language, so a shared
    // cache must not hand one shopper's language to another.
    Vary: "Accept-Language",
  };

  if (!ID_RE.test(id)) {
    return new Response(
      messagePage(locale, strings.embed_bad_id_title, strings.embed_bad_id_detail),
      { status: 404, headers },
    );
  }

  // The player's settings, exactly as the settings API would send them (so a
  // password-protected video's address is not in here). Sent with the page, they
  // save the player a second request, which goes to another host and used to
  // keep the frame blank for seconds. Looking the player up also lets a
  // deleted/unknown one fail clearly instead of rendering an empty frame, and
  // supplies the shop for the "domain" watermark, which reads
  // window.__svpShopDomain — a value the Liquid app embed normally supplies.
  let shopDomain = "";
  let isGrid = false;
  let video = null;
  try {
    [video = null] = await loadPlayerSettings([id]);
    if (!video) {
      return new Response(
        messagePage(
          locale,
          strings.embed_not_found_title,
          strings.embed_not_found_detail,
        ),
        { status: 404, headers },
      );
    }
    shopDomain = video.shop || "";
    // A grid/multiple player's height comes from its rows, so it can't be
    // forced to fill the frame the way a single video is.
    isGrid = video?.data?.playerType === "multiple";
  } catch (e) {
    // A lookup failure shouldn't block playback: without `video` the player
    // fetches its own settings.
  }

  // The poster, on screen from the first paint until the player has drawn its
  // own. Not for a grid (many videos) or a locked video (it shows a form).
  const poster =
    video && !isGrid && !video.data?.passwordProtected?.enabled
      ? safeUrl(video.poster)
      : "";
  const [plyrCss, stylesCss, plyrJs, playerJs] = await Promise.all(
    ["plyr.css", "styles.css", "plyr.js", "svp-player.js"].map(svpAssetUrl),
  );

  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(strings.video)}</title>
<link rel="stylesheet" href="${plyrCss}">
<link rel="stylesheet" href="${stylesCss}">
<style>
  html, body { margin: 0; padding: 0; background: ${bg}; }
${
  isGrid
    ? `  /* Grid / multiple player: its height is set by however many rows of
     videos there are, so let the content decide and allow scrolling if the
     frame is shorter than the grid. Forcing height:100% here would squash
     every tile and hide all rows after the first. */
  html, body { height: auto; min-height: 100%; overflow-x: hidden; overflow-y: auto; }
  #svp-embed { width: 100%; }`
    : `  /* Single video: fill the frame the merchant sized. */
  html, body { height: 100%; overflow: hidden; }
  #svp-embed, #svp-embed > div, .plyr { width: 100%; height: 100%; }
  .plyr video { object-fit: ${fit}; }
  .plyr__poster { background-size: ${fit === "cover" ? "cover" : "contain"}; }
  #svp-first { position: fixed; inset: 0; z-index: 10; width: 100%; height: 100%; object-fit: ${fit}; background: #000; pointer-events: none; }`
}
</style>
</head>
<body>
  <div
    id="svp-embed"
    data-svp-locale="${escapeHtml(contentLocale)}"
    data-svp-i18n="${escapeHtml(JSON.stringify(strings))}"
  >
    <div class="video-plyr-by-bplugins" data-id="${id}"></div>
  </div>${poster ? `\n  <img id="svp-first" src="${escapeHtml(poster)}" alt="" fetchpriority="high">` : ""}
  <script>
    // Inside an iframe, document.referrer is the page that embedded us, so
    // analytics still attribute the play to the real page rather than to this
    // helper URL.
    try {
      if (document.referrer) window.__svpEmbedParent = document.referrer;
    } catch (e) {}
    // Supplies what the Liquid app embed normally would:
    //  • the shop domain, used by the "domain" watermark;
    //  • a flag to skip the storefront-only app-proxy tracking path, which
    //    doesn't exist on this host and would 404 on every play.
    window.__svpShopDomain = ${JSON.stringify(shopDomain)};
    window.__svpNoProxyTrack = true;
    // Popup / lightbox players play inline here: an overlay inside an iframe
    // would be clipped to the iframe's box.
    window.__svpEmbed = true;
    // The settings cache svp-player.js looks in before asking the server.
    window.__svpVideoCache = ${inlineJson(video ? { [id]: video } : {})};
  </script>${
    isGrid
      ? `
  <script>
    // A grid's height depends on its rows, which the parent page can't know in
    // advance. Report it upwards so a merchant who wants an exactly-fitting
    // frame can listen for it; ignoring the message just means the frame keeps
    // whatever height they set, and the grid scrolls inside it.
    (function () {
      var last = 0;
      function report() {
        try {
          var h = Math.max(
            document.body.scrollHeight,
            document.documentElement.scrollHeight,
          );
          if (h && Math.abs(h - last) > 8) {
            last = h;
            parent.postMessage({ svpEmbedHeight: h, id: ${JSON.stringify(id)} }, "*");
          }
        } catch (e) {}
      }
      window.addEventListener("load", report);
      setInterval(report, 500);
      if (typeof ResizeObserver !== "undefined") {
        try { new ResizeObserver(report).observe(document.body); } catch (e) {}
      }
    })();
  </script>`
      : ""
  }
  <script src="${plyrJs}"></script>
  <script src="${playerJs}"></script>${
    poster
      ? `
  <script>
    // Lift the poster once the player is drawn (its loader, .wrapper, is gone),
    // or after 5 s whatever happened, so it can never hide a message.
    (function () {
      var first = document.getElementById("svp-first");
      var started = Date.now();
      first.onerror = function () { first.remove(); };
      var timer = setInterval(function () {
        if (document.querySelector("#svp-embed .wrapper") && Date.now() - started < 5000) return;
        clearInterval(timer);
        first.remove();
      }, 100);
    })();
  </script>`
      : ""
  }
  <script>
    // A blank frame is impossible to diagnose from the outside — it looks the
    // same whether the assets failed, the id is wrong, or the video URL is
    // dead. If nothing has rendered after a few seconds, say why on screen.
    (function () {
      var started = Date.now();
      var timer = setInterval(function () {
        if (document.querySelector(".plyr")) return clearInterval(timer);
        if (Date.now() - started < 6000) return;
        clearInterval(timer);
        var why = [];
        if (typeof window.Plyr === "undefined") why.push("player engine did not load (/svp/plyr.js)");
        if (typeof window.svpRefresh !== "function") why.push("player script did not run (/svp/svp-player.js)");
        if (!why.length) why.push("the video settings could not be loaded for this ID");
        var box = document.createElement("div");
        box.setAttribute("style",
          "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;" +
          "padding:16px;text-align:center;background:#fff;color:#6d7175;" +
          "font:13px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif");
        // The shopper sees a plain message in their language; the technical
        // reasons go to the console (below) for the merchant.
        box.innerHTML =
          "<div><b style='color:#202223'>" + ${JSON.stringify(escapeHtml(strings.unavailable_title))} + "</b><br>" +
          ${JSON.stringify(escapeHtml(strings.playback_failed_detail))} +
          "<br><small style='opacity:.75'>ID ${id}</small></div>";
        document.body.appendChild(box);
        try { console.error("[Video Player by bPlugins] embed failed: " + why.join(" | ")); } catch (e) {}
      }, 500);
    })();
  </script>
</body>
</html>`;

  return new Response(html, { status: 200, headers });
};
