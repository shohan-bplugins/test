import prisma from "../db.server";
import { clientIp, hit } from "../utils/rateLimit.server";
import { freshThumbnail, mediaOf, readerToken, readPost, thumbnailRoute } from "../utils/instagram.server";

// Stable cover image for a synced Instagram video: /instagram/thumb/<media id>.
// Instagram's cover links are signed and expire, so this route finds the
// library row that uses this address and redirects to a fresh one: read with
// the shop's token when an account is connected, else from the public post
// embed (videos imported from a profile without a login).
// Public, because the storefront uses it as the poster; it only exposes a
// cover the merchant already chose to show.

const cache = new Map(); // media id/username → { at, url }
const TTL = 30 * 60_000;

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });

export const loader = async ({ request, params }) => {
  const mediaId = params.id;
  if (!/^\d{5,30}$/.test(mediaId || "")) return notFound();
  if (!hit(`ig-thumb:${clientIp(request)}`, { limit: 120, windowMs: 60_000 }).ok) {
    return new Response("Too many requests", { status: 429 });
  }

  // ?u=<username>: the video belongs to another account (see thumbnailRoute).
  const { user } = mediaOf(`/instagram/thumb/${mediaId}${new URL(request.url).search}`) || {};
  const key = `${mediaId}/${user || ""}`;
  let url = cache.get(key);
  if (!url || Date.now() - url.at > TTL) {
    const row = await prisma.libraryVideo.findFirst({
      where: { provider: "instagram", thumbnail: thumbnailRoute(mediaId, user) },
      select: { shop: true, externalId: true },
    });
    if (!row) return notFound();
    const token = await readerToken(row.shop);
    const fresh =
      (token && (await freshThumbnail(token, mediaId, user).catch(() => null))) ||
      (await readPost(row.externalId).catch(() => null))?.thumbnail;
    if (!fresh) return notFound();
    if (cache.size > 5000) cache.clear();
    url = { at: Date.now(), url: fresh };
    cache.set(key, url);
  }

  return new Response(null, {
    status: 302,
    headers: { Location: url.url, "Cache-Control": "public, max-age=1800" },
  });
};
