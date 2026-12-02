import { getAccessToken } from "../utils/cloudAccounts.server";
import { verifyState } from "../utils/tokenCrypto.server";
import { isDriveFileId } from "../utils/cloudVideo";

// Streams a Google Drive video for the media modal's PREVIEW only.
//
// A <video> element can't send the embedded app's session token, so this
// route is outside /app and is authorised instead by the short-lived signed
// token that /app/api/cloud/preview hands out (shop + file id, 1 hour). The
// file is fetched with the merchant's own Drive token on the server, so the
// token never reaches the browser and the file is never made public.
//
// Range requests are passed through, so the player can seek and the browser
// only downloads what it plays.

export const loader = async ({ request }) => {
  const t = new URL(request.url).searchParams.get("t");
  const payload = verifyState(t);
  if (
    !payload ||
    payload.kind !== "drive-preview" ||
    typeof payload.shop !== "string" ||
    !isDriveFileId(payload.fileId)
  ) {
    return new Response("Not found", { status: 404 });
  }

  const token = await getAccessToken(payload.shop, "gdrive");
  if (!token) return new Response("Not connected", { status: 401 });

  const headers = { Authorization: `Bearer ${token}` };
  const range = request.headers.get("range");
  if (range) headers.Range = range;

  const upstream = await fetch(
    `https://www.googleapis.com/drive/v3/files/${payload.fileId}?alt=media&supportsAllDrives=true`,
    { headers, signal: request.signal },
  );
  if (!upstream.ok && upstream.status !== 206) {
    console.error("[cloud stream]", upstream.status);
    return new Response("Unavailable", { status: upstream.status === 404 ? 404 : 502 });
  }

  const out = new Headers();
  for (const h of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "last-modified",
    "etag",
  ]) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
  // Private: the merchant's own file, never cached by shared caches.
  out.set("cache-control", "private, max-age=600");

  return new Response(upstream.body, { status: upstream.status, headers: out });
};
