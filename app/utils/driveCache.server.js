import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdir, open, readdir, rm, stat } from "node:fs/promises";
import { hostname, tmpdir } from "node:os";
import path from "node:path";

// Disk cache for storefront Google Drive streams.
//
// Every Drive API media request costs ~1.2–1.6 s before the first byte, no
// matter how small. Chrome streams a video with one long request, so it only
// pays that once. Safari (AVFoundation) reads a video as a chain of small,
// sequential range requests — often 64 KB each — so with a request to Drive
// per range it paid that delay dozens of times: the video took many seconds
// to start, stalled, and the player's controls stopped responding.
//
// So the first request for a file downloads it from Drive ONCE into this
// cache, and range requests are answered from disk as soon as the bytes they
// need have arrived. A range far ahead of the download (a seek near the end)
// is not made to wait: the caller streams it straight from Drive instead.

const ROOT =
  process.env.DRIVE_CACHE_DIR || path.join(tmpdir(), "svp-drive-cache");
const MAX_BYTES =
  Math.max(64, Number(process.env.DRIVE_CACHE_MAX_MB) || 2048) * 1024 * 1024;
// One file at most this big is cached; larger ones always pass through.
const MAX_FILE = Math.min(MAX_BYTES / 2, 1024 * 1024 * 1024);
// Drive files can be replaced under the same id: re-download after this.
const TTL_MS = 6 * 60 * 60 * 1000;
// A range starting further than this past the downloaded bytes goes to Drive.
export const AHEAD_LIMIT = 4 * 1024 * 1024;
// A download that makes no progress for this long is abandoned.
const STALL_MS = 30 * 1000;

// Each process keeps its files in a folder of its own: another one starting
// (a second server, a deploy, a test run) must not delete files in use here.
// On global, so that a dev reload of this module keeps the same index.
const HOST = hostname().replace(/[^\w-]/g, "_");
const state = (global.__svpDriveCache ??= {
  entries: new Map(),
  dir: path.join(ROOT, `${HOST}~${process.pid}~${randomUUID().slice(0, 8)}`),
  cleaned: false,
});
const { entries, dir: DIR } = state;

async function ensureDir() {
  if (!state.cleaned) {
    state.cleaned = true;
    removeLeftovers().catch(() => {});
  }
  // Every time: the system may empty its temporary folder while we run.
  await mkdir(DIR, { recursive: true });
}

const isRunning = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
};

/** Delete what processes that are gone left behind. */
async function removeLeftovers() {
  for (const name of await readdir(ROOT)) {
    const full = path.join(ROOT, name);
    if (full === DIR) continue;
    const [, host, pid] = /^([\w-]+)~(\d+)~[\w-]+$/.exec(name) || [];
    // Only our own kinds of files: the folder may be shared (DRIVE_CACHE_DIR).
    if (!pid && !name.endsWith(".bin")) continue;
    // Our own pid in another folder: a previous process that had this number.
    const gone =
      host === HOST
        ? Number(pid) === process.pid || !isRunning(Number(pid))
        : // Another machine's, or from before each process had a folder.
          Date.now() - (await stat(full)).mtimeMs > 24 * 60 * 60 * 1000;
    if (gone) await rm(full, { recursive: true, force: true });
  }
}

/** Whether the file of a started download is still there. */
const onDisk = (entry) =>
  entry.written === 0 ||
  stat(entry.file).then(
    () => true,
    () => false,
  );

function totalBytes() {
  let n = 0;
  for (const e of entries.values()) n += e.size || 0;
  return n;
}

function drop(entry) {
  if (entries.get(entry.key) === entry) entries.delete(entry.key);
  entry.dead = true;
  entry.events.emit("progress");
  rm(entry.file, { force: true }).catch(() => {});
}

/** Free room for `need` more bytes: least recently used, idle files first. */
function evict(need) {
  const idle = [...entries.values()]
    .filter((e) => e.done && e.readers === 0)
    .sort((a, b) => a.lastUsed - b.lastUsed);
  while (totalBytes() + need > MAX_BYTES && idle.length) drop(idle.shift());
}

/**
 * The cache entry for a Drive file, starting its download if needed.
 * `fetchFull()` must return the upstream Response for the WHOLE file (no
 * Range). Resolves to null when the file can't be cached (too big, unknown
 * size, upstream error): the caller then streams from Drive directly.
 */
export async function getCachedFile(key, fetchFull) {
  const now = Date.now();
  let entry = entries.get(key);
  if (entry && !entry.dead && now - entry.created < TTL_MS) {
    entry.lastUsed = now;
    if (await onDisk(entry)) return entry.ready;
    // Deleted from outside: download it again, unless another request that
    // noticed too has already started to.
    if (entries.get(key) !== entry) return getCachedFile(key, fetchFull);
  }
  if (entry) drop(entry);

  entry = {
    key,
    file: path.join(DIR, `${key.replace(/[^\w-]/g, "_")}-${now}.bin`),
    created: now,
    lastUsed: now,
    size: 0,
    written: 0,
    contentType: "video/mp4",
    done: false,
    dead: false,
    readers: 0,
    events: new EventEmitter(),
  };
  entry.events.setMaxListeners(0);
  entries.set(key, entry);
  entry.ready = startDownload(entry, fetchFull);
  return entry.ready;
}

async function startDownload(entry, fetchFull) {
  try {
    await ensureDir();
    const res = await fetchFull();
    const size = Number(res?.headers.get("content-length"));
    if (!res || res.status !== 200 || !res.body || !(size > 0) || size > MAX_FILE) {
      res?.body?.cancel().catch(() => {});
      drop(entry);
      return null;
    }
    evict(size);
    entry.size = size;
    const out = await open(entry.file, "w");
    entry.contentType = res.headers.get("content-type") || entry.contentType;

    // Fill the file in the background; readers follow `written`, which only
    // counts bytes already written to disk (a buffered write stream would
    // let a reader see bytes it cannot read yet).
    (async () => {
      try {
        for await (const chunk of res.body) {
          if (entry.dead) break;
          await out.write(chunk);
          entry.written += chunk.length;
          entry.events.emit("progress");
        }
        await out.close();
        if (entry.dead) return;
        if (entry.written !== entry.size) throw new Error("short download");
        entry.done = true;
        entry.events.emit("progress");
      } catch (err) {
        out.close().catch(() => {});
        console.error("[drive cache] download failed", entry.key, err?.message);
        drop(entry);
      }
    })();
    return entry;
  } catch (err) {
    console.error("[drive cache]", entry.key, err?.message);
    drop(entry);
    return null;
  }
}

/**
 * A single "bytes=a-b" / "bytes=a-" / "bytes=-n" range against `size`.
 * Returns { start, end } (inclusive), "unsatisfiable", or null for no / an
 * unsupported Range header (multiple ranges): then the whole file is sent.
 */
export function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start;
  let end;
  if (m[1] === "") {
    const n = Number(m[2]);
    if (n === 0) return "unsatisfiable";
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || end < start) return "unsatisfiable";
  return { start, end };
}

/** Whether `range` should wait for the cache rather than go to Drive. */
export function servableFromCache(entry, range) {
  if (entry.done) return true;
  const start = range && range !== "unsatisfiable" ? range.start : 0;
  return start <= entry.written + AHEAD_LIMIT;
}

/**
 * The Response for `rangeHeader` read from a cache entry, following the
 * download as it fills. `extraHeaders` are added to it.
 */
export function cachedResponse(entry, rangeHeader, signal, extraHeaders = {}) {
  const range = parseRange(rangeHeader, entry.size);
  const headers = new Headers(extraHeaders);
  headers.set("accept-ranges", "bytes");
  headers.set("content-type", entry.contentType);

  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${entry.size}`);
    return new Response(null, { status: 416, headers });
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : entry.size - 1;
  headers.set("content-length", String(end - start + 1));
  if (range) headers.set("content-range", `bytes ${start}-${end}/${entry.size}`);

  let pos = start;
  let fh = null;
  let released = false;
  entry.readers += 1;
  entry.lastUsed = Date.now();
  const release = () => {
    if (released) return;
    released = true;
    entry.readers -= 1;
    fh?.close().catch(() => {});
  };

  // Resolves once byte `pos` is on disk (or the entry died / timed out).
  const waitFor = () =>
    new Promise((resolve) => {
      const ok = () => entry.dead || entry.done || entry.written > pos;
      if (ok()) return resolve();
      const timer = setTimeout(done, STALL_MS);
      function done() {
        clearTimeout(timer);
        entry.events.off("progress", check);
        signal?.removeEventListener("abort", done);
        resolve();
      }
      function check() {
        if (ok()) done();
      }
      entry.events.on("progress", check);
      signal?.addEventListener("abort", done, { once: true });
    });

  const body = new ReadableStream({
    async pull(controller) {
      try {
        if (pos > end) {
          release();
          controller.close();
          return;
        }
        await waitFor();
        if (signal?.aborted) {
          // The browser closed the connection, as it does whenever it has
          // read enough of a video. Not an error.
          release();
          controller.close();
          return;
        }
        if (entry.dead || entry.written <= pos)
          throw new Error("drive cache: download stopped");
        if (!fh) fh = await open(entry.file, "r");
        const want = Math.min(end + 1, entry.written) - pos;
        const buf = Buffer.allocUnsafe(Math.min(want, 256 * 1024));
        const { bytesRead } = await fh.read(buf, 0, buf.length, pos);
        if (!bytesRead) throw new Error("drive cache: read nothing");
        pos += bytesRead;
        controller.enqueue(new Uint8Array(buf.buffer, buf.byteOffset, bytesRead));
      } catch (err) {
        release();
        controller.error(err);
      }
    },
    cancel() {
      release();
    },
  });

  return new Response(body, { status: range ? 206 : 200, headers });
}

/** Resolves true once `entry` is fully on disk, false if it failed. */
export function whenCached(entry) {
  return new Promise((resolve) => {
    const check = () => {
      if (entry.done || entry.dead) {
        entry.events.off("progress", check);
        resolve(entry.done && !entry.dead);
      }
    };
    entry.events.on("progress", check);
    check();
  });
}

/** Test hook: forget every entry. */
export function _resetDriveCache() {
  for (const e of [...entries.values()]) drop(e);
}
