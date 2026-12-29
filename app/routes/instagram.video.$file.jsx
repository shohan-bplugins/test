import prisma from "../db.server";
import { cachedResponse, getCachedFile, parseRange, servableFromCache } from "../utils/driveCache.server";
import { streamResponse } from "../utils/driveStream.server";
import { redirectToCopy } from "../utils/driveImport.server";
import { freshVideoUrl, mediaOf, readerToken } from "../utils/instagram.server";
import { instagramVideoUrl, videoUrlAllowed } from "../utils/instagramPlayback.server";
import { clientIp, hit } from "../utils/rateLimit.server";

// Streams an Instagram video Meta gives a file for to storefront visitors:
//   GET /instagram/video/<shortcode>.mp4?e=<expires>&s=<signature>
//
// The file link Meta's API gives the owner expires, and Instagram's file
// server sends browsers through a redirect that other sites may not load
// (Cross-Origin-Resource-Policy: same-origin). So, like a Drive video, the
// file is fetched here and served from the shared temporary disk cache
// (driveCache.server.js). Public, because storefronts play it; it only
// serves videos in the library of a shop whose account is still connected.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
};
const fail = (status) =>
  new Response(null, { status, headers: { ...CORS, "Cache-Control": "no-store" } });

// shortcode → { until, shop, mediaId, user }: Safari asks once per byte range, and
// each of those must not cost a database read.
const owners = new Map();
const OWNER_TTL = 5 * 60_000;

/** The connected shop this video belongs to, and Meta's id for it. */
async function ownerOf(code) {
  const known = owners.get(code);
  if (known && known.until > Date.now()) return known;
  owners.delete(code);
  // Another shop may list the same post by link; those rows hold the embed.
  const rows = await prisma.libraryVideo.findMany({
    where: { provider: "instagram", externalId: code, url: instagramVideoUrl(code) },
    select: { shop: true, thumbnail: true },
    take: 5,
  });
  for (const { shop, thumbnail } of rows) {
    const media = mediaOf(thumbnail);
    if (!media || !(await readerToken(shop))) continue;
    if (owners.size > 5000) owners.clear();
    const owner = { until: Date.now() + OWNER_TTL, shop, ...media };
    owners.set(code, owner);
    return owner;
  }
  return null;
}

async function fetchVideo({ shop, mediaId, user }, init) {
  const token = await readerToken(shop);
  const url = token && (await freshVideoUrl(token, mediaId, user).catch(() => null));
  return url ? fetch(url, init) : null;
}

export const loader = async ({ request, params }) => {
  const code = /^([A-Za-z0-9_-]{5,40})\.mp4$/.exec(params.file || "")?.[1];
  if (!code) return fail(404);
  if (!videoUrlAllowed(code, new URL(request.url).searchParams)) return fail(403);
  if (!hit(`ig-video:${clientIp(request)}`, { limit: 600, windowMs: 60_000 }).ok) {
    return fail(429);
  }
  const copy = await redirectToCopy({ provider: "instagram", externalId: code }, CORS);
  if (copy) return copy;
  const owner = await ownerOf(code);
  if (!owner) return fail(404);

  const headers = { ...CORS, "Cache-Control": "public, max-age=3600" };
  const range = request.headers.get("range");
  // The whole file, once, not tied to this visitor's request.
  const entry = await getCachedFile(`instagram:${code}`, () => fetchVideo(owner));
  if (entry && servableFromCache(entry, parseRange(range, entry.size))) {
    return cachedResponse(entry, range, request.signal, headers);
  }

  const upstream = await fetchVideo(owner, {
    headers: range ? { Range: range } : {},
    signal: request.signal,
  });
  if (!upstream || (!upstream.ok && upstream.status !== 416)) {
    upstream?.body?.cancel().catch(() => {});
    console.error("[instagram video]", owner.shop, code, upstream?.status ?? "no file link");
    return fail(502);
  }
  return streamResponse(upstream, headers, request.signal);
};

export const action = async ({ request }) =>
  request.method === "OPTIONS" ? new Response(null, { status: 204, headers: CORS }) : fail(405);
