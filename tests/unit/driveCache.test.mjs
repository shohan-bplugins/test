import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.DRIVE_CACHE_DIR = mkdtempSync(path.join(tmpdir(), "svp-dc-test-"));
const {
  AHEAD_LIMIT,
  _resetDriveCache,
  cachedResponse,
  getCachedFile,
  parseRange,
  servableFromCache,
} = await import("../../app/utils/driveCache.server.js");

const bytes = (n) => Uint8Array.from({ length: n }, (_, i) => i % 251);

// An upstream "Drive" response whose body is released chunk by chunk.
function slowUpstream(data, chunk) {
  let release;
  let i = 0;
  const body = new ReadableStream({
    async pull(c) {
      if (i >= data.length) return c.close();
      await new Promise((r) => (release = r));
      c.enqueue(data.slice(i, i + chunk));
      i += chunk;
    },
  });
  const res = new Response(body, {
    status: 200,
    headers: { "content-length": String(data.length), "content-type": "video/mp4" },
  });
  return { res, step: () => release?.() };
}

test("parseRange handles the forms browsers send", () => {
  assert.deepEqual(parseRange("bytes=0-1", 100), { start: 0, end: 1 });
  assert.deepEqual(parseRange("bytes=10-", 100), { start: 10, end: 99 });
  assert.deepEqual(parseRange("bytes=90-500", 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange("bytes=-10", 100), { start: 90, end: 99 });
  assert.equal(parseRange("bytes=100-", 100), "unsatisfiable");
  assert.equal(parseRange(null, 100), null);
  assert.equal(parseRange("bytes=0-1,5-6", 100), null);
});

test("ranges are served from the cache while it is still downloading", async () => {
  _resetDriveCache();
  const data = bytes(1000);
  const up = slowUpstream(data, 100);
  let fetches = 0;
  const entry = await getCachedFile("s:f1", async () => (fetches++, up.res));
  assert.equal(entry.size, 1000);

  // The second caller shares the same download.
  assert.equal(await getCachedFile("s:f1", async () => (fetches++, null)), entry);

  const res = cachedResponse(entry, "bytes=50-249", undefined, { "x-a": "1" });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 50-249/1000");
  assert.equal(res.headers.get("content-length"), "200");
  assert.equal(res.headers.get("x-a"), "1");
  const reading = res.arrayBuffer();
  const pump = setInterval(up.step, 5);
  const got = new Uint8Array(await reading);
  clearInterval(pump);
  assert.deepEqual(got, data.slice(50, 250));
  assert.equal(fetches, 1);
  // Let the download finish.
  while (!entry.done) {
    up.step();
    await new Promise((r) => setTimeout(r, 2));
  }
  const all = new Uint8Array(await cachedResponse(entry, null).arrayBuffer());
  assert.deepEqual(all, data);
  assert.equal(cachedResponse(entry, "bytes=1000-").status, 416);
});

test("a range far past the download is left to Drive", () => {
  const entry = { done: false, written: 0 };
  assert.equal(servableFromCache(entry, { start: 10, end: 20 }), true);
  assert.equal(servableFromCache(entry, { start: AHEAD_LIMIT + 1, end: AHEAD_LIMIT + 9 }), false);
  assert.equal(servableFromCache({ done: true, written: 5 }, { start: 9e9, end: 9e9 }), true);
});

test("files that can't be cached return null (caller passes through)", async () => {
  _resetDriveCache();
  const noLength = new Response("x", { status: 200 });
  noLength.headers.delete("content-length");
  assert.equal(await getCachedFile("s:f2", async () => noLength), null);
  assert.equal(await getCachedFile("s:f3", async () => new Response("no", { status: 403 })), null);
});

const quick = (data) => async () =>
  new Response(data, { status: 200, headers: { "content-length": String(data.length) } });
const finished = async (entry) => {
  while (!entry.done) await new Promise((r) => setTimeout(r, 2));
  return entry;
};

test("a file deleted from outside is downloaded again", async () => {
  _resetDriveCache();
  const data = bytes(500);
  let fetches = 0;
  const get = () => getCachedFile("s:gone", () => (fetches++, quick(data)()));
  const first = await finished(await get());
  rmSync(path.dirname(first.file), { recursive: true });
  // Two requests at once share the new download.
  const [a, b] = await Promise.all([get(), get()]);
  assert.equal(a, b);
  assert.equal(fetches, 2);
  assert.deepEqual(new Uint8Array(await cachedResponse(a, null).arrayBuffer()), data);
});

test("another process starting leaves our files alone, and clears old ones", async () => {
  _resetDriveCache();
  const mine = await finished(await getCachedFile("s:mine", quick(bytes(100))));
  const root = process.env.DRIVE_CACHE_DIR;
  const prefix = path.basename(path.dirname(mine.file)).split("~")[0];
  const old = path.join(root, `${prefix}~99999999~abc`);
  mkdirSync(old);
  writeFileSync(path.join(root, "notes.txt"), "not ours");
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", `
    const m = await import(${JSON.stringify(new URL("../../app/utils/driveCache.server.js", import.meta.url).href)});
    await m.getCachedFile("s:other", async () => new Response("abc", { status: 200, headers: { "content-length": "3" } }));
    await new Promise((r) => setTimeout(r, 300));
  `], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(existsSync(mine.file));
  assert.ok(!existsSync(old));
  assert.ok(existsSync(path.join(root, "notes.txt")));
});

test("a closed connection ends the video quietly, not as an error", async () => {
  const { streamResponse } = await import("../../app/utils/driveStream.server.js");
  _resetDriveCache();
  const up = slowUpstream(bytes(1000), 500);
  const entry = await getCachedFile("quiet", async () => up.res);
  const visitor = new AbortController();
  const fromCache = cachedResponse(entry, null, visitor.signal).text(); // rejects if the stream errors
  visitor.abort();
  await fromCache;
  assert.equal(entry.readers, 0);
  _resetDriveCache();

  const source = (abort) =>
    new Response(new ReadableStream({ pull: () => { abort?.(); throw new Error("connection lost"); } }));
  const gone = new AbortController();
  assert.equal(await streamResponse(source(() => gone.abort()), {}, gone.signal).text(), "");
  // Still an error while the visitor is there.
  await assert.rejects(streamResponse(source(), {}, new AbortController().signal).text());
});
