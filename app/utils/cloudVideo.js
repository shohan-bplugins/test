// Turning Google Drive / Dropbox files into URLs a <video> element can stream.
// Client-safe (no server imports) so the picker and the API route share it.

const DRIVE_ID = /^[\w-]{10,200}$/;

export function isDriveFileId(id) {
  return typeof id === "string" && DRIVE_ID.test(id);
}

/**
 * A Drive file streamed through the Drive API. Unlike the drive.google.com
 * "download" links, this supports HTTP Range requests (seeking) and has no
 * virus-scan interstitial for large files. The file must be shared as
 * "Anyone with the link"; the picker does that when the merchant adds it.
 */
export function driveStreamUrl(fileId, apiKey) {
  return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    fileId,
  )}?alt=media&key=${encodeURIComponent(apiKey)}`;
}

/**
 * A Dropbox shared link ("…dropbox.com/scl/fi/…?rlkey=…&dl=0") rewritten to
 * the raw-content host, which serves the bytes directly (with Range support)
 * instead of Dropbox's preview page. Returns null for anything that is not a
 * Dropbox link.
 */
export function dropboxStreamUrl(link) {
  if (typeof link !== "string") return null;
  let u;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  if (
    host !== "www.dropbox.com" &&
    host !== "dropbox.com" &&
    host !== "dl.dropboxusercontent.com"
  ) {
    return null;
  }
  u.hostname = "dl.dropboxusercontent.com";
  u.searchParams.delete("dl");
  u.searchParams.delete("raw");
  return u.toString().slice(0, 2048);
}
