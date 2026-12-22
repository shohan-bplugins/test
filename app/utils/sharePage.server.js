/**
 * The public video share page: rendering for routes/share.$id.jsx (on the
 * app's host) and routes/proxy.share.$id.jsx (on the store's domain, through
 * the Shopify app proxy). Kept here, not in a route, because a route file
 * imported by another route pulls its server-only imports into the browser
 * bundle.
 */
import prisma from "../db.server";
import { unauthenticated } from "../shopify.server";
import { escapeHtml } from "./sanitize";
import { publicOrigin } from "./publicOrigin";
import sharp from "sharp";
import {
  imageFetchable,
  safeStoreLink,
  shareMeta,
  shareVideoUrl,
} from "./sharePage";
import { LOCALE_PATTERN, storefrontDir } from "./storefrontStrings";
import {
  getStorefrontStrings,
  resolveStorefrontLocale,
} from "./storefrontI18n.server";

const ID_RE = /^[a-f\d]{24}$/i;

// The shop's name and storefront domain, for the page and for checking the
// "Shop now" link. One Admin API call per shop, kept for 6 hours. Social
// crawlers give up on slow pages, so the call gets 2.5 s; when it fails or
// is slow the page still works (no shop name, "Shop now" through
// myshopify.com) and the call is tried again after 5 minutes.
const SHOP_TTL = 6 * 60 * 60 * 1000;
const SHOP_RETRY = 5 * 60 * 1000;
const SHOP_TIMEOUT = 2500;
const shopCache = new Map();
async function lookupShop(shop) {
  const { admin } = await unauthenticated.admin(shop);
  const res = await admin.graphql(
    `#graphql
    query ShareShop { shop { name primaryDomain { host } } }`,
  );
  const json = await res.json();
  const s = json?.data?.shop || {};
  return {
    name: String(s.name || ""),
    hosts: s.primaryDomain?.host ? [s.primaryDomain.host] : [],
  };
}
async function shopDetails(shop) {
  const hit = shopCache.get(shop);
  if (hit && Date.now() < hit.until) return hit.value;
  let value = null;
  let timer;
  try {
    value = await Promise.race([
      lookupShop(shop),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), SHOP_TIMEOUT);
      }),
    ]);
  } catch (e) {
    // No session for the shop (uninstalled), or the API is down.
    value = null;
  } finally {
    clearTimeout(timer);
  }
  if (shopCache.size > 5000) shopCache.clear();
  shopCache.set(shop, {
    until: Date.now() + (value ? SHOP_TTL : SHOP_RETRY),
    value: value || { name: "", hosts: [] },
  });
  return value || { name: "", hosts: [] };
}

/**
 * The address the internet reaches this app on: the request's public origin
 * (the dev tunnel under `shopify app dev`, the live server in production).
 * Share links must use it, not the store's domain: a store with a storefront
 * password (every development store, and stores before launch) sends social
 * crawlers to its /password page, so they'd never see the video's preview.
 * Through the app proxy the request may carry the store's host; then the
 * app's configured URL is used instead.
 */
export function appPublicOrigin(request, shop = "") {
  const origin = publicOrigin(request);
  const host = origin.replace(/^https?:\/\//, "").replace(/:\d+$/, "").toLowerCase();
  const isStore =
    host.endsWith(".myshopify.com") ||
    (shop && host === String(shop).toLowerCase()) ||
    request.headers.get("x-shopify-shop-domain");
  if (!isStore && origin.startsWith("https://")) return origin;
  return String(process.env.SHOPIFY_APP_URL || origin).replace(/\/+$/, "");
}

function messagePage(locale, title, detail) {
  return `<!doctype html><html lang="${locale}" dir="${storefrontDir(locale)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><body style="margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#6d7175;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:16px">
       <div>${escapeHtml(title)}<br><small>${escapeHtml(detail)}</small></div></body></html>`;
}

/**
 * The page, for /share/:id on the app's host and, through the Shopify app
 * proxy, for /apps/svp-player/share/:id on the store's own domain
 * (routes/proxy.share.$id.jsx; routes/share.$id.jsx is the direct one). Through the proxy the page is served from
 * the store's domain, so its player files load from the app's own address.
 */
export async function renderSharePage({ params, request }, { proxy }) {
  const id = String(params.id || "");
  const url = new URL(request.url);
  const q = url.searchParams;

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
    // Social crawlers fetch this once per share; a short shared cache spares
    // the database when a post goes round.
    "Cache-Control": "public, max-age=300, must-revalidate",
    "X-Robots-Tag": "noindex",
    Vary: "Accept-Language",
  };

  if (!ID_RE.test(id)) {
    return new Response(
      messagePage(locale, strings.embed_bad_id_title, strings.embed_bad_id_detail),
      { status: 404, headers },
    );
  }

  let video = null;
  try {
    video = await prisma.video.findUnique({
      where: { id },
      select: {
        shop: true,
        title: true,
        videoType: true,
        url: true,
        youtube: true,
        vimeo: true,
        poster: true,
        data: true,
      },
    });
  } catch (e) {
    video = null;
  }
  if (!video) {
    return new Response(
      messagePage(locale, strings.embed_not_found_title, strings.embed_not_found_detail),
      { status: 404, headers },
    );
  }

  const shop = String(video.shop || "");
  const { name, hosts } = await shopDetails(shop);
  const shopName = name || shop.replace(/\.myshopify\.com$/i, "");
  const storeLink = safeStoreLink(q.get("to"), { shop, hosts });
  const item = /^\d{1,3}$/.test(q.get("item") || "") ? Number(q.get("item")) : null;
  const meta = shareMeta(video, item);
  const title = meta.title || strings.video;
  const description = strings.share_page_watch.replace("{shop}", shopName);
  // Where share links start: the store's /apps/svp-player proxy path, or
  // this app's host. og:url is rebuilt from checked values, never echoed.
  const appOrigin = appPublicOrigin(request, shop);
  const shareBase = appOrigin;
  const assets = proxy ? appOrigin : "";
  const pageUrl = shareVideoUrl(shareBase, id, storeLink, item);
  // The preview picture: the poster with a big play button drawn on it
  // (/share-image/:id), so the post reads as a video at a glance. Posters
  // the server may not download keep their own picture.
  const previewImage =
    meta.image && imageFetchable(meta.image)
      ? `${appOrigin}/share-image/${id}${item !== null ? `?item=${item}` : ""}`
      : meta.image;

  const e = escapeHtml;
  const og = [
    ["og:type", meta.video ? "video.other" : "website"],
    ["og:site_name", shopName],
    ["og:title", title],
    ["og:description", description],
    ["og:url", pageUrl],
    ...(previewImage
      ? [
          ["og:image", previewImage],
          ["og:image:secure_url", previewImage],
          ...(previewImage !== meta.image
            ? [
                ["og:image:type", "image/jpeg"],
                ["og:image:width", "1200"],
                ["og:image:height", "630"],
              ]
            : []),
          ["og:image:alt", title],
        ]
      : []),
    ...(meta.video
      ? [
          ["og:video", meta.video.url],
          ["og:video:secure_url", meta.video.url],
          ["og:video:type", meta.video.type],
          ["og:video:width", "1280"],
          ["og:video:height", "720"],
        ]
      : []),
  ]
    .map(([p, c]) => `<meta property="${p}" content="${e(c)}">`)
    .join("\n");
  const twitter = [
    ["twitter:card", meta.image ? "summary_large_image" : "summary"],
    ["twitter:title", title],
    ["twitter:description", description],
    ...(previewImage ? [["twitter:image", previewImage]] : []),
  ]
    .map(([n, c]) => `<meta name="${n}" content="${e(c)}">`)
    .join("\n");

  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${e(title)} · ${e(shopName)}</title>
<meta name="description" content="${e(description)}">
${og}
${twitter}
<link rel="stylesheet" href="${e(assets)}/svp/plyr.css">
<link rel="stylesheet" href="${e(assets)}/svp/styles.css">
<style>
  html, body { margin: 0; padding: 0; background: #111; color: #fff;
    font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  body { overflow-x: hidden; }
  .svp-sp, .svp-sp-bar, .svp-sp-cta { box-sizing: border-box; }
  .svp-sp { max-width: 960px; margin: 0 auto; padding: 24px 16px 40px; box-sizing: border-box; }
  .svp-sp-player { border-radius: 12px; overflow: hidden; background: #000; }
  .svp-sp-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px;
    flex-wrap: wrap; margin-top: 18px; }
  .svp-sp-title { margin: 0; font-size: 20px; font-weight: 650; line-height: 1.3; }
  .svp-sp-shop { margin: 2px 0 0; color: #b5b5b5; font-size: 14px; }
  .svp-sp-cta { display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px;
    border-radius: 999px; background: #fff; color: #111; font-weight: 650; text-decoration: none;
    white-space: nowrap; transition: transform .15s; }
  .svp-sp-cta:hover, .svp-sp-cta:focus-visible { transform: scale(1.04); outline: none; }
  .svp-sp-cta svg { width: 18px; height: 18px; }
  @media (max-width: 560px) { .svp-sp { padding: 0 0 32px; } .svp-sp-player { border-radius: 0; }
    .svp-sp-bar { padding: 0 16px; } .svp-sp-cta { width: 100%; justify-content: center; } }
</style>
</head>
<body>
  <main class="svp-sp">
    <div class="svp-sp-player"
      data-svp-locale="${e(contentLocale)}"
      data-svp-i18n="${e(JSON.stringify(strings))}"
    >
      <div class="video-plyr-by-bplugins" data-id="${id}"></div>
    </div>
    <div class="svp-sp-bar">
      <div>
        <h1 class="svp-sp-title">${e(title)}</h1>
        <p class="svp-sp-shop">${e(shopName)}</p>
      </div>
      <a class="svp-sp-cta" href="${e(storeLink)}">${e(strings.share_page_cta)}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </a>
    </div>
  </main>
  <script>
    // What the Liquid app embed normally supplies (see embed.$id.jsx), and
    // the store page this video was shared from: sharing it again from here
    // shares the video with that same store page, not this page.
    window.__svpShopDomain = ${JSON.stringify(shop)};
    window.__svpNoProxyTrack = true;
    // Popup / lightbox players play inline here, and there is no cart on
    // this host for shoppable "Add to cart".
    window.__svpEmbed = true;
    window.__svpShareTo = ${JSON.stringify(storeLink).replace(/</g, "\\u003c")};
    window.__svpShareBase = ${JSON.stringify(shareBase).replace(/</g, "\\u003c")};
  </script>
  <script src="${e(assets)}/svp/plyr.js"></script>
  <script src="${e(assets)}/svp/svp-player.js"></script>
</body>
</html>`;

  return new Response(html, { status: 200, headers });
}

// ── Share preview image: the poster with a play button ───────────────────
const IMG_W = 1200;
const IMG_H = 630;
const MAX_POSTER_BYTES = 15 * 1024 * 1024;
const PLAY_OVERLAY = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${IMG_W}" height="${IMG_H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".05"/>
      <stop offset="1" stop-color="#000" stop-opacity=".45"/>
    </linearGradient>
    <filter id="s" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="6" stdDeviation="14" flood-color="#000" flood-opacity=".45"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="#000" fill-opacity=".12"/>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g filter="url(#s)">
    <circle cx="${IMG_W / 2}" cy="${IMG_H / 2}" r="92" fill="#fff" fill-opacity=".94"/>
  </g>
  <path d="M ${IMG_W / 2 - 26} ${IMG_H / 2 - 44} L ${IMG_W / 2 + 46} ${IMG_H / 2} L ${IMG_W / 2 - 26} ${IMG_H / 2 + 44} Z" fill="#111"/>
</svg>`);

async function fetchPoster(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: "error" });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "";
    if (!type.startsWith("image/") || type.includes("svg")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length && buf.length <= MAX_POSTER_BYTES ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /share-image/:id[?item=n]: a 1200×630 JPEG of the video's poster with
 * a play button, for the share page's og:image. Facebook, WhatsApp, X…
 * show it as the post's picture.
 */
export async function renderShareImage({ params, request }) {
  const id = String(params.id || "");
  const q = new URL(request.url).searchParams;
  const notFound = () => new Response("Not found", { status: 404 });
  if (!/^[a-f\d]{24}$/i.test(id)) return notFound();
  let video = null;
  try {
    video = await prisma.video.findUnique({
      where: { id },
      select: { title: true, videoType: true, url: true, youtube: true, vimeo: true, poster: true, data: true },
    });
  } catch {
    video = null;
  }
  if (!video) return notFound();
  const item = /^\d{1,3}$/.test(q.get("item") || "") ? Number(q.get("item")) : null;
  const { image } = shareMeta(video, item);
  if (!image || !imageFetchable(image)) return notFound();
  const poster = await fetchPoster(image);
  if (!poster) {
    // Can't draw on it: send viewers to the poster itself.
    return new Response(null, { status: 302, headers: { Location: image } });
  }
  let jpeg;
  try {
    jpeg = await sharp(poster, { limitInputPixels: 50e6 })
      .rotate()
      .resize(IMG_W, IMG_H, { fit: "cover", position: "attention" })
      .composite([{ input: PLAY_OVERLAY }])
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();
  } catch {
    return new Response(null, { status: 302, headers: { Location: image } });
  }
  return new Response(jpeg, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(jpeg.length),
      "Cache-Control": "public, max-age=86400",
    },
  });
}
