import prisma from "../db.server";
import { profileImport } from "../utils/cloudAccounts.server";
import { isInstagramShortcode } from "../utils/instagram";
import { readPost } from "../utils/instagram.server";
import { clientIp, hit } from "../utils/rateLimit.server";

// Length of an Instagram video, for the player's cover: the embed doesn't
// tell it. GET /instagram/length/<shortcode> → { seconds } (null = unknown).
// Read from the public post embed, like its cover; only for videos in a
// shop's library.

const cache = new Map(); // shortcode → { until, seconds }
const DAY = 24 * 60 * 60_000;
const reply = (seconds, status = 200) =>
  new Response(JSON.stringify({ seconds }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": seconds ? "public, max-age=86400" : "public, max-age=300",
    },
  });

export const loader = async ({ request, params }) => {
  const { code } = params;
  if (!isInstagramShortcode(code)) return reply(null, 404);
  if (!hit(`ig-length:${clientIp(request)}`, { limit: 120, windowMs: 60_000 }).ok) {
    return reply(null, 429);
  }
  const known = cache.get(code);
  if (known && known.until > Date.now()) return reply(known.seconds);
  if (!profileImport("instagram")) return reply(null);

  const row = await prisma.libraryVideo.findFirst({
    where: { provider: "instagram", externalId: code },
    select: { id: true },
  });
  if (!row) return reply(null, 404);
  const seconds = (await readPost(code).catch(() => null))?.seconds || null;
  if (cache.size > 5000) cache.clear();
  cache.set(code, { until: Date.now() + (seconds ? DAY : 10 * 60_000), seconds });
  return reply(seconds);
};
