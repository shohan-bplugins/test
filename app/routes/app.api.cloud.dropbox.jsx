import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { saveLibraryFiles } from "../utils/libraryVideos.server";

// The media modal's Dropbox browser, for a connected account.
//   GET ?q=<search>&cursor=  → { videos, cursor } — every video in the
//                              Dropbox (newest first within each batch), or
//                              the search results for `q`.
//   POST { id }              → creates (or reuses) a public shared link so
//                              visitors can stream it, adds it to the
//                              library and returns the row.
//
// Needs these scopes enabled on the Dropbox app (Permissions tab):
// files.metadata.read, files.content.read, sharing.read, sharing.write.
// Changing scopes requires the merchant to connect again.

const API = "https://api.dropboxapi.com/2";

// Formats a browser <video> element can actually play.
const VIDEO_TYPES = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const PAGE_TARGET = 60; // videos to collect before returning a page
const MAX_SCANS = 8; // list_folder batches scanned per request (≈2000 entries each)

const DROPBOX_ID = /^id:[\w-]{1,128}$/;

function videoType(name) {
  const ext = String(name || "").split(".").pop().toLowerCase();
  return VIDEO_TYPES[ext] || null;
}

async function dropbox(token, endpoint, body) {
  const res = await fetch(`${API}/${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error_summary || `Dropbox ${res.status}`);
    err.status = res.status;
    err.summary = String(data?.error_summary || "");
    err.data = data;
    throw err;
  }
  return data;
}

function dropboxError(err) {
  console.error("[cloud dropbox]", err.status, err.summary || err.message);
  // 401: expired/revoked token or a scope the connection was not granted
  // (e.g. scopes were added to the Dropbox app after connecting).
  const reconnect = err.status === 401 || err.summary.startsWith("missing_scope");
  return json(
    { error: reconnect ? "reconnect" : "dropbox", message: err.message },
    { status: reconnect ? 401 : 502 },
  );
}

function toVideo(entry) {
  return {
    id: entry.id,
    name: entry.name,
    mimeType: videoType(entry.name),
    size: entry.size ?? null,
    modified: entry.server_modified || entry.client_modified || null,
    thumbnail: null, // Dropbox has no stable thumbnail URL to hand a browser
  };
}

const newestFirst = (a, b) =>
  String(b.modified || "").localeCompare(String(a.modified || ""));

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const token = await getAccessToken(session.shop, "dropbox");
  if (!token) return json({ error: "reconnect" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const search = (params.get("q") || "").trim().slice(0, 100);
  const cursor = (params.get("cursor") || "").slice(0, 4096);

  try {
    if (search) {
      const res = cursor
        ? await dropbox(token, "files/search/continue_v2", { cursor })
        : await dropbox(token, "files/search_v2", {
            query: search,
            options: {
              file_status: "active",
              file_categories: ["video"],
              max_results: 100,
            },
          });
      const videos = (res.matches || [])
        .map((m) => m?.metadata?.metadata)
        .filter((e) => e?.[".tag"] === "file" && videoType(e.name))
        .map(toVideo)
        .sort(newestFirst);
      return json({ videos, cursor: res.has_more ? res.cursor : null });
    }

    // Every video in the account: a recursive listing, filtered to videos.
    // Scans a few batches per request so a Dropbox full of other files
    // still returns a useful page.
    let page = cursor
      ? await dropbox(token, "files/list_folder/continue", { cursor })
      : await dropbox(token, "files/list_folder", {
          path: "",
          recursive: true,
          include_non_downloadable_files: false,
          limit: 2000,
        });
    const videos = [];
    for (let scans = 1; ; scans += 1) {
      for (const e of page.entries || []) {
        if (e[".tag"] === "file" && videoType(e.name)) videos.push(toVideo(e));
      }
      if (!page.has_more || videos.length >= PAGE_TARGET || scans >= MAX_SCANS) {
        break;
      }
      page = await dropbox(token, "files/list_folder/continue", {
        cursor: page.cursor,
      });
    }
    videos.sort(newestFirst);
    return json({ videos, cursor: page.has_more ? page.cursor : null });
  } catch (err) {
    return dropboxError(err);
  }
};

// An existing public link for the file, if there is one.
async function existingLink(token, id) {
  const res = await dropbox(token, "sharing/list_shared_links", {
    path: id,
    direct_only: true,
  });
  return (res.links || []).find(
    (l) => l?.link_permissions?.resolved_visibility?.[".tag"] !== "team_only",
  )?.url;
}

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const token = await getAccessToken(session.shop, "dropbox");
  if (!token) return json({ error: "reconnect" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const id = body?.id;
  if (typeof id !== "string" || !DROPBOX_ID.test(id)) {
    return json({ error: "bad file" }, { status: 400 });
  }

  try {
    const meta = await dropbox(token, "files/get_metadata", { path: id });
    const mimeType = meta?.[".tag"] === "file" ? videoType(meta.name) : null;
    if (!mimeType) return json({ error: "not a video" }, { status: 400 });

    let link;
    try {
      const created = await dropbox(token, "sharing/create_shared_link_with_settings", {
        path: id,
        settings: { requested_visibility: "public", audience: "public", access: "viewer" },
      });
      link = created.url;
    } catch (err) {
      if (!err.summary.startsWith("shared_link_already_exists")) throw err;
      link =
        err.data?.error?.shared_link_already_exists?.metadata?.url ||
        (await existingLink(token, id));
    }
    if (!link) {
      return json({ error: "share" }, { status: 403 });
    }

    const [row] = await saveLibraryFiles(session.shop, "dropbox", [
      { id: meta.id, name: meta.name, link, size: meta.size, mimeType },
    ]);
    if (!row) return json({ error: "share" }, { status: 403 });
    return json({ item: row });
  } catch (err) {
    // Team policies can forbid public links.
    if (err.status === 409 && /settings_error|access_denied|email_not_verified/.test(err.summary)) {
      return json({ error: "share", message: err.message }, { status: 403 });
    }
    return dropboxError(err);
  }
};
