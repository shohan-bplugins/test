import { getAccessToken } from "../utils/cloudAccounts.server";
import { verifyTag } from "../utils/tokenCrypto.server";
import { isDriveFileId } from "../utils/cloudVideo";
import { redirectToCopy } from "../utils/driveImport.server";
import { clientIp, hit } from "../utils/rateLimit.server";
import {
  driveTagInput,
  fetchDriveMedia,
  isShopDomain,
  streamResponse,
} from "../utils/driveStream.server";
import {
  cachedResponse,
  getCachedFile,
  parseRange,
  servableFromCache,
} from "../utils/driveCache.server";

// Streams a merchant's Google Drive video to STOREFRONT visitors:
//   GET /cloud/drive/<fileId>?shop=<shop>&sig=<signTag(shop + fileId)>
//
// The storefront settings API hands this URL out in place of the direct
// googleapis.com URL, which Google answers with a 403 bot-check page when a
// browser streams it. Here the file is fetched server-side with the
// merchant's connected Drive token, or the app's API key for files that were
// added by pasting a public link (the drive.file token can't see those).
// The file is downloaded from Drive once into a disk cache and ranges are
// served from there (see driveCache.server.js — Safari reads a video as many
// small ranges, and each Drive request costs over a second). A range the
// download hasn't reached yet passes straight through to Drive.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
};

export const loader = async ({ params, request }) => {
  const url = new URL(request.url);
  const fileId = params.fileId;
  const shop = url.searchParams.get("shop");
  const sig = url.searchParams.get("sig");

  if (
    !isDriveFileId(fileId) ||
    !isShopDomain(shop) ||
    !verifyTag(driveTagInput(shop, fileId), sig)
  ) {
    return new Response("Not found", { status: 404, headers: CORS });
  }

  if (!hit(`drive-video:${clientIp(request)}`, { limit: 600, windowMs: 60_000 }).ok) {
    return new Response("Too many requests", { status: 429, headers: CORS });
  }
  // Shopify has a copy: it serves the video, not this server.
  const copy = await redirectToCopy({ shop, provider: "gdrive", externalId: fileId }, CORS);
  if (copy) return copy;

  const credentials = async () => [
    { token: await getAccessToken(shop, "gdrive").catch(() => null) },
    { apiKey: process.env.GOOGLE_API_KEY },
  ];
  const headers = {
    ...CORS,
    // The file is already public to anyone with the link; let the browser
    // reuse what it fetched for a while.
    "cache-control": "public, max-age=3600",
  };

  // The whole file, once, for the cache: no Range, and not tied to this
  // visitor's request, so it keeps downloading if they navigate away.
  const entry = await getCachedFile(`${shop}:${fileId}`, async () =>
    fetchDriveMedia(fileId, await credentials(), { headers: new Headers() }),
  );
  const rangeHeader = request.headers.get("range");
  if (entry && servableFromCache(entry, parseRange(rangeHeader, entry.size))) {
    // hit: from the cache; fill: from the cache while it downloads.
    return cachedResponse(entry, rangeHeader, request.signal, {
      ...headers,
      "x-svp-cache": entry.done ? "hit" : "fill",
    });
  }

  const upstream = await fetchDriveMedia(fileId, await credentials(), request);
  if (!upstream || (!upstream.ok && upstream.status !== 206 && upstream.status !== 416)) {
    console.error("[drive stream]", shop, fileId, upstream?.status ?? "no credential");
    const status = upstream?.status === 404 ? 404 : 502;
    return new Response("Unavailable", { status, headers: CORS });
  }
  // pass: straight from Drive (not cacheable, or a range far ahead).
  return streamResponse(upstream, {
    ...headers,
    "x-svp-cache": entry ? "pass-ahead" : "pass-uncached",
  }, request.signal);
};

// Remix sends non-GET/HEAD here; only the CORS preflight is expected.
export const action = async ({ request }) =>
  request.method === "OPTIONS"
    ? new Response(null, { status: 204, headers: CORS })
    : new Response("Method not allowed", { status: 405, headers: CORS });
