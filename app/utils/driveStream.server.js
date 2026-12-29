import { signTag } from "./tokenCrypto.server";
import { isDriveFileId } from "./cloudVideo";

// Google Drive playback on the storefront.
//
// Drive videos used to be saved as direct Drive API URLs
// (googleapis.com/drive/v3/files/<id>?alt=media&key=<API key>). Google treats
// browsers streaming through that keyed URL as automated traffic: a HEAD
// still answers 200 video/mp4, but the <video> element's GET gets a 403
// "We're sorry... automated queries" HTML page. So the player rejects the
// source and the video stays blank on the storefront.
//
// Instead the storefront gets a URL on this app (/cloud/drive/<id>), which
// streams the file server-side with the merchant's own Drive token (falling
// back to the API key). The URL is signed with shop + file id so the route
// cannot be used to read any other file.

const DRIVE_API_URL =
  /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([\w-]{10,200})\?alt=media(?:&|$)/;

const SHOP = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

export function isShopDomain(shop) {
  return typeof shop === "string" && SHOP.test(shop);
}

export const driveTagInput = (shop, fileId) => `drive:${shop}:${fileId}`;

/** The app's own streaming URL for a Drive file, or null if it cannot be built. */
export function driveProxyUrl(shop, fileId) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  if (!base || !isShopDomain(shop) || !isDriveFileId(fileId)) return null;
  const sig = signTag(driveTagInput(shop, fileId));
  return `${base}/cloud/drive/${fileId}?shop=${encodeURIComponent(shop)}&sig=${sig}`;
}

/**
 * Replace every direct Drive API URL inside a stored video record (the main
 * url, and any nested in multi-video / playlist settings) with where it
 * should play from: the Shopify copy when `shopifyUrls` (Drive id → URL, see
 * driveImport.server) has one, otherwise the app's streaming URL. Leaves
 * everything else untouched.
 */
export function rewriteDriveUrls(value, shop, shopifyUrls = null, depth = 0) {
  if (depth > 12 || value == null) return value;
  if (typeof value === "string") {
    const m = DRIVE_API_URL.exec(value);
    if (!m) return value;
    return shopifyUrls?.get(m[1]) || driveProxyUrl(shop, m[1]) || value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => rewriteDriveUrls(v, shop, shopifyUrls, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = rewriteDriveUrls(v, shop, shopifyUrls, depth + 1);
    }
    return out;
  }
  return value;
}

const PASS_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "last-modified",
  "etag",
];

/**
 * Fetch a Drive file's bytes (Range passed through), trying each credential
 * in order: { token } sends a Bearer token, { apiKey } a key parameter.
 * Returns the upstream Response from the first credential that worked, or
 * the last failure.
 */
export async function fetchDriveMedia(fileId, credentials, request) {
  const range = request.headers.get("range");
  let last = null;
  for (const cred of credentials) {
    if (!cred?.token && !cred?.apiKey) continue;
    const headers = {};
    if (range) headers.Range = range;
    let url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId,
    )}?alt=media&supportsAllDrives=true`;
    if (cred.token) headers.Authorization = `Bearer ${cred.token}`;
    else url += `&key=${encodeURIComponent(cred.apiKey)}`;

    const res = await fetch(url, { headers, signal: request.signal });
    if (res.ok || res.status === 206 || res.status === 416) return res;
    // Free the failed body before trying the next credential.
    res.body?.cancel().catch(() => {});
    last = res;
  }
  return last;
}

/** Turn an upstream Drive media response into the response we send back. */
export function streamResponse(upstream, extraHeaders = {}, signal = null) {
  const out = new Headers();
  for (const h of PASS_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
  for (const [k, v] of Object.entries(extraHeaders)) out.set(k, v);
  return new Response(quietBody(upstream.body, signal), { status: upstream.status, headers: out });
}

/**
 * `body`, but ending normally when the visitor's own request was aborted:
 * browsers drop a video's connection all the time, which isn't an error.
 */
function quietBody(body, signal) {
  if (!body || !signal) return body;
  const reader = body.getReader();
  return new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (err) {
        if (signal.aborted) controller.close();
        else controller.error(err);
      }
    },
    cancel: (reason) => reader.cancel(reason),
  });
}
