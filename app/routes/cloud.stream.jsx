import { getAccessToken } from "../utils/cloudAccounts.server";
import { verifyState } from "../utils/tokenCrypto.server";
import { isDriveFileId } from "../utils/cloudVideo";
import { fetchDriveMedia, streamResponse } from "../utils/driveStream.server";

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

  const upstream = await fetchDriveMedia(payload.fileId, [{ token }], request);
  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    console.error("[cloud stream]", upstream?.status);
    return new Response("Unavailable", { status: upstream?.status === 404 ? 404 : 502 });
  }

  // Private: the merchant's own file, never cached by shared caches.
  return streamResponse(upstream, { "cache-control": "private, max-age=600" });
};
