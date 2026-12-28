// TikTok video ids and URLs. Client-safe (no server imports): the media
// modal, the player customizer and the API route share it, and the storefront
// player (extensions/star-video-player/assets/svp-player.js) mirrors
// tiktokVideoId — keep the two in step.
//
// Imported TikTok videos are never downloaded or re-hosted. They play through
// TikTok's official embed player (https://www.tiktok.com/player/v1/<id>),
// which is what TikTok's terms allow for third-party sites.

const VIDEO_ID = /^\d{8,25}$/;
const USERNAME = /^[A-Za-z0-9._]{2,24}$/;

const TIKTOK_HOSTS = new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
]);

export function isTikTokVideoId(id) {
  return typeof id === "string" && VIDEO_ID.test(id);
}

/** "@shop.name" / "shop.name" / a profile URL → "shop.name", else null. */
export function normalizeTikTokUsername(value) {
  let v = String(value || "").trim();
  const fromUrl = v.match(/tiktok\.com\/@([A-Za-z0-9._]+)/i);
  if (fromUrl) v = fromUrl[1];
  v = v.replace(/^@/, "");
  return USERNAME.test(v) ? v : null;
}

/** Parse a string as a TikTok URL; null for anything else (or not https). */
export function parseTikTokUrl(value) {
  let raw = String(value || "").trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (!TIKTOK_HOSTS.has(u.hostname.toLowerCase())) return null;
  u.protocol = "https:";
  return u;
}

/** True for the short share links (vm./vt.tiktok.com/…, tiktok.com/t/…). */
export function isTikTokShortLink(u) {
  if (!u) return false;
  const host = u.hostname.toLowerCase();
  return host === "vm.tiktok.com" || host === "vt.tiktok.com" || /^\/t\//.test(u.pathname);
}

/**
 * The video id in any full TikTok video URL:
 *   tiktok.com/@user/video/<id>, tiktok.com/@user/photo/<id> (rejected — not
 *   a video), m.tiktok.com/v/<id>.html, tiktok.com/embed/v2/<id>,
 *   tiktok.com/player/v1/<id>. Short links have to be resolved first.
 */
export function tiktokVideoId(value) {
  const u = parseTikTokUrl(value);
  if (!u) return null;
  const s = u.toString();
  const m =
    s.match(/tiktok\.com\/@[^/?#]+\/video\/(\d{8,25})/i) ||
    s.match(/tiktok\.com\/(?:embed\/v2|embed|player\/v1)\/(\d{8,25})/i) ||
    s.match(/tiktok\.com\/v\/(\d{8,25})/i) ||
    s.match(/tiktok\.com\/.*[?&](?:item_id|share_item_id)=(\d{8,25})/i);
  return m ? m[1] : null;
}

export function isTikTokUrl(value) {
  return !!tiktokVideoId(value);
}

/** TikTok's official embeddable player for one video. */
export function tiktokPlayerUrl(id) {
  return `https://www.tiktok.com/player/v1/${id}`;
}

/**
 * The player as we embed it: without TikTok's own progress bar and buttons
 * (tapping the video still plays and pauses it). Used where there is no Plyr;
 * players use tiktokPlyr.js.
 */
export function tiktokEmbedUrl(id) {
  return `${tiktokPlayerUrl(id)}?controls=0&timestamp=0&description=0&music_info=0&rel=1`;
}

/** The public page for a video (used for oEmbed lookups and "open on TikTok"). */
export function tiktokVideoPageUrl(id, username) {
  return `https://www.tiktok.com/@${username || "_"}/video/${id}`;
}
