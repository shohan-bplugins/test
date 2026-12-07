// YouTube / Vimeo links pasted into "Add from URL", cleaned up before they
// are sent to Shopify (fileCreate, contentType EXTERNAL_VIDEO).
//
// Shopify accepts YouTube videos AND YouTube Shorts as external files (Shorts
// since Sept 2024), but merchants paste links in many shapes: the Shorts
// share link from the phone app (youtube.com/shorts/<id>?si=…), mobile
// (m.youtube.com), no protocol, youtu.be, embed/ links, and watch links with
// playlist or tracking params. Each is reduced to one canonical form:
//   Shorts → https://www.youtube.com/shorts/<id>
//   video  → https://www.youtube.com/watch?v=<id>
//   Vimeo  → the link as pasted (trimmed, https:// added if missing)
// Shared by the browser (link check before submitting) and the server
// (the PUT handlers), so every import path sends Shopify the same thing.

const YT_HOST = /(?:^|\.)(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;
const VIMEO_HOST = /(?:^|\.)vimeo\.com$/i;
const YT_ID = /^[\w-]{11}$/;

function toUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
}

/**
 * Parse a YouTube link. Returns { id, isShort } or null when it is not a
 * YouTube link with a valid video id.
 */
export function parseYouTubeUrl(raw) {
  const u = toUrl(raw);
  if (!u || !YT_HOST.test(u.hostname)) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  let id = null;
  let isShort = false;
  if (/youtu\.be$/i.test(u.hostname)) {
    id = parts[0];
  } else if (parts[0] === "shorts") {
    id = parts[1];
    isShort = true;
  } else if (["embed", "v", "live"].includes(parts[0])) {
    id = parts[1];
  } else {
    id = u.searchParams.get("v");
  }
  return id && YT_ID.test(id) ? { id, isShort } : null;
}

/** Which site a pasted link is from: "youtube", "vimeo" or null. */
export function externalVideoProvider(raw) {
  const u = toUrl(raw);
  if (!u) return null;
  if (YT_HOST.test(u.hostname)) return "youtube";
  if (VIMEO_HOST.test(u.hostname)) return "vimeo";
  return null;
}

/**
 * The link to send Shopify, or null when it is not a usable YouTube/Vimeo
 * link (e.g. a YouTube channel or playlist page with no video id).
 */
export function normalizeExternalVideoUrl(raw) {
  const provider = externalVideoProvider(raw);
  if (provider === "youtube") {
    const yt = parseYouTubeUrl(raw);
    if (!yt) return null;
    return yt.isShort
      ? `https://www.youtube.com/shorts/${yt.id}`
      : `https://www.youtube.com/watch?v=${yt.id}`;
  }
  if (provider === "vimeo") {
    const u = toUrl(raw);
    return u && /\d/.test(u.pathname) ? u.toString() : null;
  }
  return null;
}
