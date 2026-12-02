import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { saveLibraryFiles } from "../utils/libraryVideos.server";
import { isDriveFileId } from "../utils/cloudVideo";

// The media modal's Google Drive browser, for a connected account.
//   GET ?folder=<id|root>&q=<search>&pageToken=  → folders + videos
//   GET ?view=all&pageToken=     → every video in the Drive, newest first
//                                  (what the modal shows by default, and
//                                  re-polls so new uploads appear)
//   POST { fileId }  → shares the file as "Anyone with the link" (visitors
//                      have no Google login) and adds it to the library,
//                      returning the row with its stream URL.

const FOLDER_MIME = "application/vnd.google-apps.folder";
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
  const folder = params.get("folder") || "root";
  const search = (params.get("q") || "").trim().slice(0, 100);
  const pageToken = params.get("pageToken") || "";
  const allVideos = params.get("view") === "all";
  if (folder !== "root" && !isDriveFileId(folder)) {
    return json({ error: "bad folder" }, { status: 400 });
  }

  // Searching looks through all videos; browsing shows one folder's
  // subfolders and videos.
  const q = search
    ? `name contains ${quote(search)} and ${VIDEO_CLAUSE} and trashed = false`
    : allVideos
      ? `${VIDEO_CLAUSE} and trashed = false`
      : `${quote(folder)} in parents and trashed = false and (mimeType = '${FOLDER_MIME}' or ${VIDEO_CLAUSE})`;
  const flat = search || allVideos;

  const query = new URLSearchParams({
    q,
    pageSize: "100",
    orderBy: flat ? "modifiedTime desc" : "folder,name",
    fields:
      "nextPageToken,files(id,name,mimeType,size,thumbnailLink,modifiedTime)",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  if (pageToken) query.set("pageToken", pageToken);

  try {
    const [list, folderMeta] = await Promise.all([
      drive(token, `files?${query}`),
      folder !== "root" && !flat
        ? drive(token, `files/${folder}?fields=id,name,parents&supportsAllDrives=true`)
        : null,
    ]);
    const files = list.files || [];
    return json({
      folder: folderMeta
        ? { id: folderMeta.id, name: folderMeta.name, parent: folderMeta.parents?.[0] || null }
        : { id: "root", name: null, parent: null },
      folders: files
        .filter((f) => f.mimeType === FOLDER_MIME)
        .map((f) => ({ id: f.id, name: f.name })),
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
