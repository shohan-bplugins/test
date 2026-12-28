import prisma from "../db.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { clientIp, hit } from "../utils/rateLimit.server";
import { freshThumbnail, thumbnailRoute } from "../utils/instagram.server";

// Stable cover image for a synced Instagram video: /instagram/thumb/<media id>.
// Instagram's thumbnail_url is signed and expires, and only the owner's token
// can read it, so this route finds the library row that uses this address,
// asks Instagram with that shop's token, and redirects to the fresh image.
// Public, because the storefront uses it as the poster; it only exposes a
// cover the merchant already chose to show.

const cache = new Map(); // media id → { at, url }
const TTL = 30 * 60_000;

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });

export const loader = async ({ request, params }) => {
  const mediaId = params.id;
  if (!/^\d{5,30}$/.test(mediaId || "")) return notFound();
  if (!hit(`ig-thumb:${clientIp(request)}`, { limit: 120, windowMs: 60_000 }).ok) {
    return new Response("Too many requests", { status: 429 });
  }

  let url = cache.get(mediaId);
  if (!url || Date.now() - url.at > TTL) {
    const row = await prisma.libraryVideo.findFirst({
      where: { provider: "instagram", thumbnail: thumbnailRoute(mediaId) },
      select: { shop: true },
    });
    if (!row) return notFound();
    const token = await getAccessToken(row.shop, "instagram").catch(() => null);
    if (!token) return notFound();
    const fresh = await freshThumbnail(token, mediaId).catch(() => null);
    if (!fresh) return notFound();
    if (cache.size > 5000) cache.clear();
    url = { at: Date.now(), url: fresh };
    cache.set(mediaId, url);
  }

  return new Response(null, {
    status: 302,
    headers: { Location: url.url, "Cache-Control": "public, max-age=1800" },
  });
};
