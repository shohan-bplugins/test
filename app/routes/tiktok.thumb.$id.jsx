import { hit, clientIp } from "../utils/rateLimit.server";
import { isTikTokVideoId, normalizeTikTokUsername, tiktokVideoPageUrl } from "../utils/tiktok";
import { oembed } from "../utils/tiktok.server";

// Stable cover image for an imported TikTok video: /tiktok/thumb/<id>?u=<author>.
// TikTok's own cover URLs are signed and expire within days, so the library
// stores this address instead, and each request redirects to a fresh cover
// from TikTok's public oEmbed (cached in memory for an hour). Public, because
// the storefront uses it as the player poster; it only exposes what TikTok
// already shows anyone.

export const loader = async ({ request, params }) => {
  const id = params.id;
  if (!isTikTokVideoId(id)) return new Response("Not found", { status: 404 });

  if (!hit(`tiktok-thumb:${clientIp(request)}`, { limit: 120, windowMs: 60_000 }).ok) {
    return new Response("Too many requests", { status: 429 });
  }

  // oEmbed only returns the cover for the video's real @username.
  const author = normalizeTikTokUsername(new URL(request.url).searchParams.get("u"));
  const meta = await oembed(id, tiktokVideoPageUrl(id, author)).catch(() => null);
  if (!meta?.thumbnail) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: meta.thumbnail,
      // Shorter than TikTok's link lifetime, so a cached redirect never
      // points at an expired cover.
      "Cache-Control": "public, max-age=3600",
    },
  });
};
