import prisma from "../db.server";
import { getAccessToken } from "./cloudAccounts.server";

// Auto-sync for connected social accounts (TikTok, Instagram): keeps the
// media modal's folder in step with the account. New videos are added,
// videos deleted (or made private) on the platform are removed, and edited
// captions update the name. Neither platform sends a webhook for new posts,
// so the modal asks for a sync when it opens and periodically while open;
// the server throttles that per shop.
//
// Scans: a FULL scan (every page, up to maxPages) is the only kind that may
// remove videos, because a partial listing can't tell "deleted" from "not
// reached yet". Between full scans (fullEvery), an incremental scan stops at
// the first page that contains a video we already have — new posts are
// always at the top — which keeps API usage low (Instagram allows ~200
// calls/hour).

const syncing = new Map(); // `${provider}:${shop}` → in-flight promise
const lastFull = new Map(); // `${provider}:${shop}` → time of last full scan

export class SyncError extends Error {
  constructor(code, message, status = 502) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

export function autoSyncOn(conn) {
  return conn?.autoSync !== false;
}

async function runSync({ shop, provider, conn, list, save, maxPages, fullEvery, force }) {
  const token = await getAccessToken(shop, provider);
  if (!token) throw new SyncError("reconnect", "not connected", 401);

  const key = `${provider}:${shop}`;
  const existing = await prisma.libraryVideo.findMany({
    where: { shop, provider },
    select: { id: true, externalId: true, name: true, source: true },
  });
  const byId = new Map(existing.map((r) => [r.externalId, r]));

  const full = force || Date.now() - (lastFull.get(key) || 0) > fullEvery;
  const seen = [];
  let cursor = null;
  let complete = false;
  for (let page = 0; page < maxPages; page += 1) {
    const res = await list(token, cursor);
    seen.push(...res.videos);
    if (!res.cursor) {
      complete = true;
      break;
    }
    // Listings are newest first: once a page reaches a video we already
    // have, everything after it is known too.
    if (!full && res.videos.some((v) => byId.has(v.id))) break;
    cursor = res.cursor;
  }

  // Oldest first, so the newest video gets the newest createdAt and sorts
  // to the top of the folder.
  const fresh = seen.filter((v) => !byId.has(v.id)).reverse();
  await save(shop, fresh, { source: "account" });

  for (const v of seen) {
    const row = byId.get(v.id);
    const title = String(v.title || "").replace(/\s+/g, " ").trim().slice(0, 255);
    if (row && row.source === "account" && title && row.name !== title) {
      await prisma.libraryVideo.update({ where: { id: row.id }, data: { name: title } });
    }
  }

  let removed = 0;
  if (full && complete) {
    lastFull.set(key, Date.now());
    const live = new Set(seen.map((v) => v.id));
    const gone = existing
      .filter((r) => r.source === "account" && !live.has(r.externalId))
      .map((r) => r.id);
    if (gone.length) {
      removed = (
        await prisma.libraryVideo.deleteMany({ where: { shop, id: { in: gone } } })
      ).count;
    }
  }

  const syncedAt = new Date();
  await prisma.cloudConnection.update({ where: { id: conn.id }, data: { syncedAt } });
  return {
    added: fresh.length,
    removed,
    // The account's video count is only known after a full listing.
    total: full && complete ? seen.length : undefined,
    syncedAt,
  };
}

/**
 * Sync a shop's connected account into its library.
 *   list(token, cursor) → { videos: [{ id, title, … }], cursor }
 *   save(shop, videos, { source }) → rows
 * Returns { added, removed, total?, syncedAt }, or { skipped: true } when a
 * sync ran moments ago (unless `force`), or { autoSync: false } when the
 * merchant turned auto-sync off.
 */
export async function syncAccount({
  shop,
  provider,
  list,
  save,
  force = false,
  minInterval = 45_000,
  fullEvery = 10 * 60_000,
  maxPages = 25,
}) {
  const conn = await prisma.cloudConnection.findUnique({
    where: { shop_provider: { shop, provider } },
  });
  if (!conn) throw new SyncError("reconnect", "not connected", 401);
  if (!autoSyncOn(conn) && !force) return { autoSync: false, syncedAt: conn.syncedAt };
  if (!force && conn.syncedAt && Date.now() - conn.syncedAt.getTime() < minInterval) {
    return { skipped: true, syncedAt: conn.syncedAt };
  }

  const key = `${provider}:${shop}`;
  if (syncing.has(key)) return syncing.get(key);
  const job = runSync({ shop, provider, conn, list, save, maxPages, fullEvery, force }).finally(
    () => syncing.delete(key),
  );
  syncing.set(key, job);
  return job;
}

export async function setAutoSync(shop, provider, on) {
  await prisma.cloudConnection.updateMany({
    where: { shop, provider },
    data: { autoSync: !!on },
  });
}
