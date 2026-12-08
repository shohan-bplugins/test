import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { saveLibraryFiles } from "../utils/libraryVideos.server";
import { isDriveFileId } from "../utils/cloudVideo";

// The media modal's Google Drive folder, for a connected account.
//
// The connection holds only the `drive.file` scope: the merchant chooses
// videos in the Google Picker, and the token can reach just those files. So
// listing here returns the videos this app was given, never the whole Drive.
//   GET ?q=<search>&pageToken=  → the chosen videos, newest first
//   POST { fileId }  → shares a chosen file as "Anyone with the link"
//                      (visitors have no Google login) and adds it to the
//                      library, returning the row with its stream URL.

const DRIVE = "https://www.googleapis.com/drive/v3";

// Formats a browser <video> element can actually play (same set as Dropbox
// and the upload dialog). Drive also holds MKV, AVI, WMV… which would show
// in the picker but never play, so they are left out of the list.
const DRIVE_VIDEO_TYPES = [
  "video/mp4",
  "video/x-m4v",
  "video/quicktime",
  "video/webm",
];
const isSupportedVideo = (mime) => DRIVE_VIDEO_TYPES.includes(String(mime || ""));
const VIDEO_CLAUSE = `(${DRIVE_VIDEO_TYPES.map((m) => `mimeType = '${m}'`).join(" or ")})`;

// Drive query strings are single-quoted; escape backslashes and quotes.
const quote = (s) => `'${String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

async function drive(token, path, init = {}) {
  const res = await fetch(`${DRIVE}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || `Drive ${res.status}`);
    err.status = res.status;
    err.reason = body?.error?.errors?.[0]?.reason;
    throw err;
  }
  return body;
}

function driveError(err) {
  console.error("[cloud drive]", err.status, err.reason, err.message);
  // 401/403 insufficient scope → the merchant needs to connect again.
  const reconnect = err.status === 401 || err.reason === "insufficientPermissions";
  return json(
    { error: reconnect ? "reconnect" : "drive", message: err.message },
    { status: reconnect ? 401 : 502 },
  );
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const token = await getAccessToken(session.shop, "gdrive");
  if (!token) return json({ error: "reconnect" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const search = (params.get("q") || "").trim().slice(0, 100);
  const pageToken = params.get("pageToken") || "";

  const q = search
    ? `name contains ${quote(search)} and ${VIDEO_CLAUSE} and trashed = false`
    : `${VIDEO_CLAUSE} and trashed = false`;

  const query = new URLSearchParams({
    q,
    pageSize: "100",
    orderBy: "modifiedTime desc",
    fields:
      "nextPageToken,files(id,name,mimeType,size,thumbnailLink,modifiedTime)",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  if (pageToken) query.set("pageToken", pageToken);

  try {
    const list = await drive(token, `files?${query}`);
    const files = list.files || [];
    return json({
      folders: [],
      videos: files
        .filter((f) => isSupportedVideo(f.mimeType))
        .map((f) => ({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType,
          size: f.size ? Number(f.size) : null,
          modified: f.modifiedTime || null,
          // Short-lived, but fine while browsing; the library stores a
          // stable thumbnail URL instead.
          thumbnail: f.thumbnailLink || null,
        })),
      nextPageToken: list.nextPageToken || null,
    });
  } catch (err) {
    return driveError(err);
  }
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const token = await getAccessToken(session.shop, "gdrive");
  if (!token) return json({ error: "reconnect" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const fileId = body?.fileId;
  if (!isDriveFileId(fileId)) {
    return json({ error: "bad file" }, { status: 400 });
  }

  try {
    const meta = await drive(
      token,
      `files/${fileId}?fields=id,name,mimeType,size&supportsAllDrives=true`,
    );
    if (!isSupportedVideo(meta.mimeType)) {
      return json({ error: "not a video" }, { status: 400 });
    }
    await drive(token, `files/${fileId}/permissions?supportsAllDrives=true`, {
      method: "POST",
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    });
    const [row] = await saveLibraryFiles(session.shop, "gdrive", [
      { id: meta.id, name: meta.name, mimeType: meta.mimeType, size: meta.size },
    ]);
    return json({ item: row });
  } catch (err) {
    if (err.status === 403 && err.reason !== "insufficientPermissions") {
      // e.g. a shared drive or Workspace policy that forbids public links.
      return json({ error: "share", message: err.message }, { status: 403 });
    }
    return driveError(err);
  }
};
