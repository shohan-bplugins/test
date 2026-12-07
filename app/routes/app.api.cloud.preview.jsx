import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { signState } from "../utils/tokenCrypto.server";
import { isDriveFileId } from "../utils/cloudVideo";

// A playable link for PREVIEWING a Google Drive / Dropbox video in the media
// modal, without sharing it publicly or adding it to the library (that only
// happens when the merchant actually picks the video).
//
//   GET ?provider=dropbox&id=id:xxx   → Dropbox temporary link (4 hours)
//   GET ?provider=gdrive&id=<fileId>  → /cloud/stream?t=<signed token>, which
//                                       streams the file through the app with
//                                       the merchant's Drive token. Drive has
//                                       no temporary-link API, and handing the
//                                       OAuth token to the browser would expose
//                                       the whole Drive.
//
// Returns { url, name, mimeType }.

const DROPBOX_ID = /^id:[\w-]{1,128}$/;
const PREVIEW_TTL = 60 * 60; // seconds; plenty for a modal session

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const provider = params.get("provider");
  const id = params.get("id");

  if (provider === "dropbox") {
    if (typeof id !== "string" || !DROPBOX_ID.test(id)) {
      return json({ error: "bad file" }, { status: 400 });
    }
    const token = await getAccessToken(session.shop, "dropbox");
    if (!token) return json({ error: "reconnect" }, { status: 401 });
    const res = await fetch(
      "https://api.dropboxapi.com/2/files/get_temporary_link",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ path: id }),
      },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const summary = String(data?.error_summary || "");
      console.error("[cloud preview dropbox]", res.status, summary);
      const reconnect =
        res.status === 401 || summary.startsWith("missing_scope");
      return json(
        { error: reconnect ? "reconnect" : "preview" },
        { status: reconnect ? 401 : 502 },
      );
    }
    return json({
      url: data.link,
      name: data.metadata?.name || null,
      mimeType: "video/mp4",
    });
  }

  if (provider === "gdrive") {
    if (!isDriveFileId(id)) {
      return json({ error: "bad file" }, { status: 400 });
    }
    const token = await getAccessToken(session.shop, "gdrive");
    if (!token) return json({ error: "reconnect" }, { status: 401 });
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const meta = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("[cloud preview drive]", res.status, meta?.error?.message);
      const reconnect = res.status === 401;
      return json(
        { error: reconnect ? "reconnect" : "preview" },
        { status: reconnect ? 401 : 502 },
      );
    }
    if (!String(meta.mimeType || "").startsWith("video/")) {
      return json({ error: "not a video" }, { status: 400 });
    }
    // `kind` keeps this token from being usable as anything else signed with
    // the same key (e.g. OAuth state), and vice versa.
    const t = signState(
      { kind: "drive-preview", shop: session.shop, fileId: id },
      PREVIEW_TTL,
    );
    return json({
      url: `/cloud/stream?t=${encodeURIComponent(t)}`,
      name: meta.name || null,
      mimeType: meta.mimeType,
    });
  }

  return json({ error: "bad provider" }, { status: 400 });
};
