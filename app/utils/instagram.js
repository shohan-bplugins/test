// Instagram post/reel links and embed URLs. Client-safe (no server imports):
// the media modal, the player customizer and the API route share it, and the
// storefront player (svp-player.js, svpInstagramCode) mirrors
// instagramShortcode — keep the two in step.
//
// Imported Instagram videos are never downloaded or re-hosted: they play in
// Instagram's official embed (https://www.instagram.com/p/<code>/embed/).

const SHORTCODE = /^[A-Za-z0-9_-]{5,40}$/;
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);

export function isInstagramShortcode(code) {
  return typeof code === "string" && SHORTCODE.test(code);
}

/** Parse a string as an Instagram URL; null for anything else. */
export function parseInstagramUrl(value) {
  let raw = String(value || "").trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  u.protocol = "https:";
  return u;
}

/**
 * The shortcode in a post / reel / IGTV link:
 *   instagram.com/p/<code>/, /reel/<code>/, /reels/<code>/, /tv/<code>/,
 *   instagram.com/<user>/reel/<code>/, and the …/embed/ forms.
 */
export function instagramShortcode(value) {
  const u = parseInstagramUrl(value);
  if (!u) return null;
  const m = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})(?:\/|$)/);
  return m ? m[1] : null;
}

export function isInstagramUrl(value) {
  return !!instagramShortcode(value);
}

/** Instagram's official embed for a post or reel. */
export function instagramEmbedUrl(code) {
  return `https://www.instagram.com/p/${code}/embed/`;
}

export function instagramPostUrl(code) {
  return `https://www.instagram.com/p/${code}/`;
}

/** "@shop.name" / "shop.name" / a profile URL → "shop.name", else null. */
export function normalizeInstagramUsername(value) {
  let v = String(value || "").trim();
  const u = parseInstagramUrl(v);
  if (u) v = u.pathname.split("/").filter(Boolean)[0] || "";
  v = v.replace(/^@/, "");
  if (["p", "reel", "reels", "tv", "explore", "stories"].includes(v.toLowerCase())) return null;
  return USERNAME.test(v) ? v : null;
}
