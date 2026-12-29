import { openAsBlob } from "node:fs";
import prisma from "../db.server";
import { getAccessToken } from "./cloudAccounts.server";
import { getCachedFile, whenCached } from "./driveCache.server";
import { fetchDriveMedia } from "./driveStream.server";

// Copy merchants' Google Drive videos into their Shopify Files.
//
// Streaming a Drive video from this app's server is slow to start in Safari:
// Safari reads a video as many small sequential range requests, and each one
// pays the round trip to our server (~8 s before the first frame, measured,
// against ~0.4 s for a Shopify-hosted video). Shopify videos are transcoded
// and served from Shopify's CDN, close to every shopper.
//
// So each Drive video in the library is copied into the store: the server
// downloads it from Drive (through the same disk cache the stream route
// uses), uploads it to a Shopify staged upload target, and calls fileCreate
// with that (Shopify rejects other URLs as a video's source). Once Shopify
// has processed it, the
// storefront settings API serves the Shopify MP4 instead of the Drive stream
// (resolveDriveUrls). Until then — and if the import fails — the stream URL
// keeps working, so nothing is ever left without a source.
//
// Videos of a connected Instagram account are copied the same way, but only
// once they are in a player (see instagramPlayback.server.js), and so is a
// file the merchant uploads for an Instagram link (attachShopifyVideo).
//
// Imports start when a merchant adds a Drive video, and lazily for videos
// added before this existed, the first time a storefront asks for them.

const MAX_ATTEMPTS = 3;
// Re-check a processing import at most this often (storefront-triggered).
const RECHECK_MS = 30 * 1000;
// A failed import is retried after this long, up to MAX_ATTEMPTS.
const RETRY_FAILED_MS = 60 * 60 * 1000;
// Background polling right after an import starts.
const POLL_EVERY_MS = 10 * 1000;
const POLL_FOR_MS = 15 * 60 * 1000;
// A finished Instagram copy is looked up again this often: if the merchant
// deleted it from Files, the player goes back to Instagram.
const VERIFY_MS = 24 * 60 * 60 * 1000;

// Imports in flight in this process, by "shop:fileId": a page view firing
// many storefront requests must not start (or check) the same import twice.
const busy = new Set();

async function adminFor(shop) {
  // Loaded on first use: the storefront APIs import this module, and only
  // an actual import needs the Shopify app (and its session storage).
  const { unauthenticated } = await import("../shopify.server");
  const { admin } = await unauthenticated.admin(shop);
  return admin;
}

async function gql(admin, query, variables) {
  const res = await admin.graphql(query, { variables });
  return res.json();
}

/** The MP4 to play from a processed Shopify Video's sources. */
export function pickVideoSource(sources) {
  const mp4 = (Array.isArray(sources) ? sources : []).filter(
    (s) =>
      s?.url &&
      (String(s.format).toLowerCase() === "mp4" ||
        String(s.mimeType).toLowerCase() === "video/mp4"),
  );
  if (!mp4.length) return null;
  // The sharpest one up to 1080p: enough for any player tile, and the
  // heavier 4K renditions would only slow the start down.
  const fit = mp4.filter((s) => !s.height || s.height <= 1080);
  const pool = fit.length ? fit : mp4;
  return pool.reduce((best, s) =>
    (s.height || 0) > (best.height || 0) ? s : best,
  ).url;
}

const FILE_CREATE = `#graphql
  mutation importDriveVideo($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { id fileStatus }
      userErrors { field message code }
    }
  }`;

const FILE_STATUS = `#graphql
  query driveImportStatus($id: ID!) {
    node(id: $id) {
      ... on Video {
        fileStatus
        fileErrors { code message }
        sources { url format mimeType height }
      }
    }
  }`;

const STAGED_UPLOAD = `#graphql
  mutation stageDriveVideo($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { field message }
    }
  }`;

/** A file name Shopify accepts for the video: the Drive name, with an extension. */
export function importFileName(name, contentType) {
  const base =
    String(name || "video")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .trim()
      .slice(0, 200) || "video";
  if (/\.(mp4|mov|webm|m4v)$/i.test(base)) return base;
  const ext = /quicktime/i.test(contentType)
    ? ".mov"
    : /webm/i.test(contentType)
      ? ".webm"
      : ".mp4";
  return base + ext;
}

async function markFailed(row, why) {
  console.error("[drive import] failed", row.shop, row.externalId, String(why).slice(0, 300));
  await prisma.libraryVideo.update({
    where: { id: row.id },
    data: {
      importStatus: "failed",
      importAttempts: (row.importAttempts || 0) + 1,
      importCheckedAt: new Date(),
    },
  });
  return null;
}

/** The video's bytes, through the shared disk cache; null if unavailable. */
async function sourceFile({ shop, provider, externalId, thumbnail }) {
  if (provider === "instagram") {
    // Same key as routes/instagram.video.$file.jsx, which streams it meanwhile.
    return getCachedFile(`instagram:${externalId}`, async () => {
      const { freshVideoUrl, mediaOf, readerToken } = await import("./instagram.server");
      const media = mediaOf(thumbnail);
      const token = media && (await readerToken(shop));
      if (!token) return null;
      const url = await freshVideoUrl(token, media.mediaId, media.user);
      return url ? fetch(url) : null;
    });
  }
  return getCachedFile(`${shop}:${externalId}`, async () => {
    const token = await getAccessToken(shop, "gdrive").catch(() => null);
    return fetchDriveMedia(
      externalId,
      [{ token }, { apiKey: process.env.GOOGLE_API_KEY }],
      { headers: new Headers() },
    );
  });
}

/** Copy the source file into Shopify Files. Returns the new file id, or null. */
async function startImport(row) {
  const { shop } = row;

  // 1. The bytes, from the provider.
  const entry = await sourceFile(row);
  if (!entry) return markFailed(row, "could not download the source (or file too large)");
  if (!(await whenCached(entry))) return markFailed(row, "source download stopped");
  entry.readers += 1; // keep it from being evicted while it uploads
  try {
    const filename = importFileName(row.name, entry.contentType);
    const admin = await adminFor(shop);

    // 2. A staged upload target for it.
    const staged = await gql(admin, STAGED_UPLOAD, {
      input: [
        {
          filename,
          mimeType: entry.contentType,
          resource: "VIDEO",
          fileSize: String(entry.size),
          httpMethod: "POST",
        },
      ],
    });
    const target = staged?.data?.stagedUploadsCreate?.stagedTargets?.[0];
    if (!target?.url) {
      return markFailed(row, JSON.stringify(staged?.data?.stagedUploadsCreate?.userErrors || staged?.errors));
    }

    // 3. Upload it, streamed from disk.
    const form = new FormData();
    for (const { name, value } of target.parameters || []) form.append(name, value);
    form.append("file", await openAsBlob(entry.file, { type: entry.contentType }), filename);
    const up = await fetch(target.url, { method: "POST", body: form });
    if (!up.ok) {
      return markFailed(row, `staged upload HTTP ${up.status}: ${(await up.text().catch(() => "")).slice(0, 200)}`);
    }

    // 4. The Shopify file.
    const body = await gql(admin, FILE_CREATE, {
      files: [
        {
          originalSource: target.resourceUrl,
          contentType: "VIDEO",
          alt: String(row.name || "Video").slice(0, 512),
        },
      ],
    });
    const created = body?.data?.fileCreate?.files?.[0];
    if (!created?.id) {
      return markFailed(row, JSON.stringify(body?.data?.fileCreate?.userErrors || body?.errors));
    }
    await prisma.libraryVideo.update({
      where: { id: row.id },
      data: {
        shopifyFileId: created.id,
        importStatus: "processing",
        importAttempts: (row.importAttempts || 0) + 1,
        importCheckedAt: new Date(),
      },
    });
    return created.id;
  } finally {
    entry.readers -= 1;
  }
}

/** Ask Shopify how the import is doing; store the result. Returns the status. */
async function checkImport(row) {
  const admin = await adminFor(row.shop);
  const body = await gql(admin, FILE_STATUS, { id: row.shopifyFileId });
  const node = body?.data?.node;
  const now = new Date();
  if (!node) {
    // The merchant deleted the imported file: start over.
    await prisma.libraryVideo.update({
      where: { id: row.id },
      data: { shopifyFileId: null, shopifyUrl: null, importStatus: null, importCheckedAt: now },
    });
    return null;
  }
  const status = String(node.fileStatus || "").toUpperCase();
  if (status === "READY") {
    const url = pickVideoSource(node.sources);
    if (url) {
      await prisma.libraryVideo.update({
        where: { id: row.id },
        data: { shopifyUrl: url, importStatus: "ready", importCheckedAt: now },
      });
      return "ready";
    }
  }
  if (status === "FAILED") {
    console.error("[drive import] Shopify could not process", row.shop, row.externalId, JSON.stringify(node.fileErrors || []).slice(0, 300));
    await prisma.libraryVideo.update({
      where: { id: row.id },
      data: { importStatus: "failed", importCheckedAt: now },
    });
    return "failed";
  }
  await prisma.libraryVideo.update({
    where: { id: row.id },
    data: { importCheckedAt: now },
  });
  return "processing";
}

/**
 * Poll a fresh import in the background until Shopify finishes it. Holds
 * the row's `busy` key the whole time, so nothing else checks it meanwhile.
 */
function pollUntilDone(rowId, key) {
  const until = Date.now() + POLL_FOR_MS;
  busy.add(key);
  const tick = async () => {
    let again = false;
    try {
      const row = await prisma.libraryVideo.findUnique({ where: { id: rowId } });
      if (row?.shopifyFileId && row.importStatus === "processing") {
        again = (await checkImport(row)) === "processing" && Date.now() < until;
      }
    } catch (err) {
      console.error("[drive import] poll", key, err?.message);
      again = Date.now() < until;
    }
    if (again) setTimeout(tick, POLL_EVERY_MS).unref?.();
    else busy.delete(key);
  };
  setTimeout(tick, POLL_EVERY_MS).unref?.();
}

/** Whether `row` needs work now, and which: "start", "check" or null. */
export function importAction(row, now = Date.now()) {
  const instagram = row?.provider === "instagram";
  if (!row || (row.provider !== "gdrive" && !instagram)) return null;
  const checked = row.importCheckedAt ? new Date(row.importCheckedAt).getTime() : 0;
  if (row.importStatus === "ready" && row.shopifyUrl) {
    return instagram && row.shopifyFileId && now - checked >= VERIFY_MS ? "check" : null;
  }
  if (row.importStatus === "processing" && row.shopifyFileId) {
    return now - checked >= RECHECK_MS ? "check" : null;
  }
  // An Instagram video we only have the embed of has no file to copy.
  if (instagram && !/\/instagram\/video\/[\w-]+\.mp4$/.test(row.url || "")) return null;
  if ((row.importAttempts || 0) >= MAX_ATTEMPTS) return null;
  if (row.importStatus === "failed" && now - checked < RETRY_FAILED_MS) return null;
  return "start";
}

/**
 * Start or advance the import of one library row, in the background.
 * Never throws and never blocks the caller.
 */
export function ensureDriveImport(row) {
  const action = importAction(row);
  if (!action) return;
  const key = `${row.shop}:${row.externalId}`;
  if (busy.has(key)) return;
  busy.add(key);
  (async () => {
    let poll = false;
    try {
      if (action === "check") await checkImport(row);
      else poll = !!(await startImport(row));
    } catch (err) {
      console.error("[drive import]", key, err?.message);
    } finally {
      busy.delete(key);
      if (poll) pollUntilDone(row.id, key);
    }
  })();
}

const copies = new Map(); // "shop:provider:id" → { until, url }
const COPY_TTL = 60_000;

/**
 * A redirect to the video's copy on Shopify's CDN, or null while there is
 * none. The stream routes answer with it, so that an address of ours, also
 * one someone copied to another site, stops using this server's bandwidth
 * as soon as Shopify has the video. `shop` may be omitted (any shop's copy).
 */
export async function redirectToCopy({ shop, provider, externalId }, headers = {}) {
  const key = `${shop || ""}:${provider}:${externalId}`;
  let known = copies.get(key);
  if (!known || known.until <= Date.now()) {
    const row = await prisma.libraryVideo
      .findFirst({
        where: { ...(shop ? { shop } : {}), provider, externalId, importStatus: "ready" },
        select: { shopifyUrl: true },
      })
      .catch(() => null);
    const url = /^https:\/\/cdn\.shopify\.com\//.test(row?.shopifyUrl || "") ? row.shopifyUrl : null;
    if (!url) return null;
    known = { until: Date.now() + COPY_TTL, url };
    if (copies.size > 5000) copies.clear();
    copies.set(key, known);
  }
  return new Response(null, {
    status: 302,
    headers: { ...headers, Location: known.url, "Cache-Control": "public, max-age=300" },
  });
}

/**
 * Play `row` from a video the merchant already has in Shopify Files.
 * Returns the updated row, or null if that file isn't a ready video.
 */
export async function attachShopifyVideo(admin, row, fileId) {
  if (!/^gid:\/\/shopify\/Video\/\d+$/.test(String(fileId))) return null;
  const body = await gql(admin, FILE_STATUS, { id: fileId });
  const url = pickVideoSource(body?.data?.node?.sources);
  if (!url) return null;
  return prisma.libraryVideo.update({
    where: { id: row.id },
    data: {
      shopifyFileId: fileId,
      shopifyUrl: url,
      importStatus: "ready",
      importAttempts: 0,
      importCheckedAt: new Date(),
    },
  });
}

const DRIVE_API_URL =
  /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([\w-]{10,200})\?alt=media(?:&|$)/;
const DRIVE_PROXY_PATH = /\/cloud\/drive\/([\w-]{10,200})\?/;

/** Drive file ids referenced anywhere in a stored video record. */
export function driveFileIds(value, out = new Set(), depth = 0) {
  if (depth > 12 || value == null) return out;
  if (typeof value === "string") {
    const m = DRIVE_API_URL.exec(value) || DRIVE_PROXY_PATH.exec(value);
    if (m) out.add(m[1]);
  } else if (Array.isArray(value)) {
    value.forEach((v) => driveFileIds(v, out, depth + 1));
  } else if (typeof value === "object") {
    Object.values(value).forEach((v) => driveFileIds(v, out, depth + 1));
  }
  return out;
}

/**
 * For the storefront: a map of Drive file id → the imported Shopify MP4 URL,
 * for the ids of `shop` whose import is ready. Kicks off (or advances) the
 * import of the rest in the background. Never throws: on any error the map
 * is just emptier and those videos keep streaming from Drive.
 */
export async function shopifyUrlsForDrive(shop, ids) {
  const map = new Map();
  const list = [...ids].slice(0, 100);
  if (!shop || !list.length) return map;
  try {
    const rows = await prisma.libraryVideo.findMany({
      where: { shop, provider: "gdrive", externalId: { in: list } },
    });
    for (const row of rows) {
      if (row.importStatus === "ready" && row.shopifyUrl) {
        map.set(row.externalId, row.shopifyUrl);
      } else {
        ensureDriveImport(row);
      }
    }
  } catch (err) {
    console.error("[drive import] lookup", shop, err?.message);
  }
  return map;
}
