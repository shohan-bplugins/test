import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stubPrisma } from "../support/fakes.mjs";

Object.assign(process.env, {
  SHOPIFY_API_SECRET: process.env.SHOPIFY_API_SECRET || "test-secret",
  SHOPIFY_APP_URL: "https://app.example",
  INSTAGRAM_APP_SECRET: "shh",
  // Not the folder of the app running on this machine.
  DRIVE_CACHE_DIR: mkdtempSync(path.join(tmpdir(), "svp-ig-test-")),
});
const { instagramPlayback: playback, markInstagramFiles, signedVideoUrl } = await import(
  "../../app/utils/instagramPlayback.server.js"
);
const { saveInstagramVideos, thumbnailRoute } = await import("../../app/utils/instagram.server.js");
const { encryptToken } = await import("../../app/utils/tokenCrypto.server.js");
const { _resetDriveCache } = await import("../../app/utils/driveCache.server.js");
const { loader } = await import("../../app/routes/instagram.video.$file.jsx");

// Without the signature, which changes every hour (it has its own test).
const instagramPlayback = async (...args) => {
  const out = await playback(...args);
  if (!/\?e=\d+&s=/.test(JSON.stringify(out))) return out;
  return JSON.parse(JSON.stringify(out).replace(/\.mp4\?e=\d+&s=[\w-]{32}/g, ".mp4"), (k, v) =>
    k === "createdAt" ? new Date(v) : v,
  );
};
const FILE = "https://app.example/instagram/video/AbC_123.mp4";
const EMBED = "https://www.instagram.com/p/AbC_123/embed/";
const library = (t, { connected = true, url = FILE } = {}) =>
  stubPrisma(t, {
    cloudConnection: { findUnique: async () => (connected ? { id: "1" } : null) },
    libraryVideo: { findMany: async () => [{ externalId: "AbC_123", url }] },
  });

test("a saved embed plays as the file once the account is connected", async (t) => {
  library(t);
  const out = await instagramPlayback("s", {
    url: EMBED,
    videoType: "instagram",
    data: { items: [{ video: EMBED }], cta: { url: "https://www.instagram.com/p/AbC_123/" } },
  });
  assert.equal(out.url, FILE);
  assert.equal(out.videoType, "html5");
  assert.equal(out.data.items[0].video, FILE);
  assert.equal(out.data.cta.url, "https://www.instagram.com/p/AbC_123/"); // a merchant's link
});

test("a pasted post link works too", async (t) => {
  library(t);
  const out = await instagramPlayback("s", { url: "https://www.instagram.com/reel/AbC_123/", videoType: "instagram" });
  assert.equal(out.url, FILE);
});

test("falls back to the embed when disconnected or without a file", async (t) => {
  library(t, { connected: false });
  const out = await instagramPlayback("s", { url: FILE, videoType: "html5" });
  assert.deepEqual(out, { url: EMBED, videoType: "instagram" });
  library(t, { url: EMBED });
  assert.equal((await instagramPlayback("s", { url: EMBED, videoType: "instagram" })).url, EMBED);
});

test("other videos are untouched, without a database read", async (t) => {
  stubPrisma(t, { cloudConnection: {}, libraryVideo: {} });
  const record = { url: "https://cdn.shopify.com/a.mp4", videoType: "html5", createdAt: new Date() };
  assert.equal(await instagramPlayback("s", record), record);
});

test("a sync marks which rows have a file", async (t) => {
  const updates = [];
  stubPrisma(t, {
    libraryVideo: {
      findMany: async () => [
        { id: "1", externalId: "AbC_123", url: EMBED, thumbnail: null },
        { id: "2", externalId: "XyZ_123", url: "https://www.instagram.com/p/XyZ_123/embed/", thumbnail: thumbnailRoute("90002") },
      ],
      update: async (q) => updates.push(q),
    },
  });
  await markInstagramFiles(
    "s",
    [{ id: "AbC_123", mediaId: "90001", file: true }, { id: "XyZ_123", mediaId: "90002", file: false }],
    thumbnailRoute,
  );
  assert.deepEqual(updates, [{ where: { id: "1" }, data: { url: FILE, thumbnail: thumbnailRoute("90001") } }]);
});

test("adding a synced video again by link keeps its file", async (t) => {
  let saved;
  stubPrisma(t, {
    libraryVideo: {
      findUnique: async () => ({ url: FILE, thumbnail: thumbnailRoute("90001"), name: "Hi" }),
      upsert: async (q) => (saved = q.update),
    },
  });
  await saveInstagramVideos("s", [{ id: "AbC_123", mediaId: "555555", title: "Hi" }]);
  assert.equal(saved.url, FILE);
  assert.equal(saved.thumbnail, thumbnailRoute("90001"));
});

const get = (file, headers, address = signedVideoUrl(file.replace(".mp4", ""))) =>
  loader({ request: new Request(address, { headers }), params: { file } });

test("the video address streams the owner's file, with ranges", async (t) => {
  t.after(_resetDriveCache);
  stubPrisma(t, {
    libraryVideo: { findFirst: async () => null, findMany: async () => [{ shop: "s", thumbnail: thumbnailRoute("90001") }] },
    cloudConnection: { findUnique: async () => ({ id: "1", accessToken: encryptToken("tok"), expiresAt: null }) },
  });
  let downloads = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url) === "https://cdn.example/v.mp4") {
      downloads += 1;
      return new Response("0123456789", { headers: { "content-length": "10", "content-type": "video/mp4" } });
    }
    return new Response(JSON.stringify({ media_type: "VIDEO", media_url: "https://cdn.example/v.mp4" }));
  });
  const res = await get("AbC_123.mp4");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.equal(await res.text(), "0123456789");
  const part = await get("AbC_123.mp4", { range: "bytes=2-4" });
  assert.equal(part.status, 206);
  assert.equal(await part.text(), "234");
  assert.equal(downloads, 1);
});

test("unknown videos are not found", async (t) => {
  stubPrisma(t, { libraryVideo: { findFirst: async () => null, findMany: async () => [] } });
  assert.equal((await get("Nope_123.mp4")).status, 404);
  assert.equal((await get("bad.txt")).status, 404);
});

const COPY = "https://cdn.shopify.com/videos/c/vp/0123456789abcdef0123456789abcdef/0123456789abcdef0123456789abcdef.HD-720p-1.6Mbps-1.mp4";
const rowsOf = (t, row, connected) =>
  stubPrisma(t, {
    cloudConnection: { findUnique: async () => (connected ? { id: "1" } : null) },
    libraryVideo: {
      findMany: async () => [
        { shop: "s", provider: "instagram", externalId: "AbC_123", importCheckedAt: new Date(), ...row },
      ],
    },
  });

test("storefronts play the Shopify copy; the editor keeps our address while connected", async (t) => {
  const copied = { url: FILE, importStatus: "ready", shopifyUrl: COPY, shopifyFileId: "gid://shopify/Video/1" };
  rowsOf(t, copied, true);
  const player = { url: EMBED, videoType: "instagram", data: { items: [{ video: FILE }] } };
  const store = await instagramPlayback("s", player, { storefront: true });
  assert.equal(store.url, `${COPY}#hls`);
  assert.equal(store.videoType, "html5");
  assert.equal(store.data.items[0].video, `${COPY}#hls`);
  assert.equal((await instagramPlayback("s", player, { forPlayer: true })).url, FILE);

  rowsOf(t, copied, false); // disconnected: the copy still plays
  assert.equal((await instagramPlayback("s", player, { storefront: true })).url, `${COPY}#hls`);
  assert.equal((await instagramPlayback("s", player)).url, COPY);
});

test("a link plays the file the merchant uploaded for it", async (t) => {
  rowsOf(t, { url: EMBED, importStatus: "ready", shopifyUrl: COPY }, false);
  const out = await instagramPlayback("s", { url: EMBED, videoType: "instagram" });
  assert.deepEqual([out.url, out.videoType], [COPY, "html5"]);
});

test("an unfinished copy changes nothing", async (t) => {
  rowsOf(t, { url: FILE, importStatus: "processing", shopifyFileId: "x" }, true);
  assert.equal((await instagramPlayback("s", { url: FILE, videoType: "html5" }, { storefront: true })).url, FILE);
  rowsOf(t, { url: EMBED }, true);
  assert.equal((await instagramPlayback("s", { url: EMBED, videoType: "instagram" }, { storefront: true })).url, EMBED);
});

test("the video address works only signed, for that video, until it expires", async (t) => {
  stubPrisma(t, { libraryVideo: { findFirst: async () => null, findMany: async () => [] } });
  const status = async (address) => (await get("Fresh_12.mp4", {}, address)).status;
  assert.equal(await status(signedVideoUrl("Fresh_12")), 404); // allowed; not in this library
  assert.equal(await status("https://app.example/instagram/video/Fresh_12.mp4"), 403);
  assert.equal(await status(signedVideoUrl("Other_123")), 403);
  assert.equal(await status(signedVideoUrl("Fresh_12", Date.now() - 7 * 3600e3)), 403);
  assert.equal(await status(signedVideoUrl("Fresh_12").replace(/e=\d+/, "e=99999999999")), 403);
});

test("a stored signed address is signed anew", async (t) => {
  library(t);
  const old = signedVideoUrl("AbC_123", Date.now() - 48 * 3600e3);
  const out = await playback("s", { url: old, videoType: "html5" });
  assert.equal(out.url, signedVideoUrl("AbC_123"));
});

test("once Shopify has a copy, our addresses only redirect to it", async (t) => {
  const { loader: drive } = await import("../../app/routes/cloud.drive.$fileId.jsx");
  const { driveProxyUrl } = await import("../../app/utils/driveStream.server.js");
  const asked = [];
  let url = COPY;
  stubPrisma(t, {
    libraryVideo: { findFirst: async (q) => (asked.push(q.where), { shopifyUrl: url }) },
  });
  t.mock.method(globalThis, "fetch", async () => assert.fail("nothing is downloaded"));
  const ig = await get("Copied_12.mp4", { range: "bytes=0-" });
  assert.deepEqual([ig.status, ig.headers.get("location")], [302, COPY]);
  assert.equal(ig.headers.get("access-control-allow-origin"), "*");

  const id = "1AbCdEfGhIjKlMnOpQr";
  const address = driveProxyUrl("s.myshopify.com", id);
  const gd = await drive({ request: new Request(address), params: { fileId: id } });
  assert.deepEqual([gd.status, gd.headers.get("location")], [302, COPY]);
  assert.equal(asked[1].shop, "s.myshopify.com"); // only that shop's copy
  const forged = await drive({ request: new Request(address.replace(/sig=.*/, "sig=x")), params: { fileId: id } });
  assert.equal(forged.status, 404);

  url = "https://evil.example/v.mp4";
  const { redirectToCopy } = await import("../../app/utils/driveImport.server.js");
  assert.equal(await redirectToCopy({ provider: "instagram", externalId: "Odd_12345" }), null);
});

test("an uploaded file the editor saved is still streamed on the storefront", async (t) => {
  rowsOf(t, { url: EMBED, importStatus: "ready", shopifyUrl: COPY, shopifyFileId: "f" }, false);
  const out = await playback("s", { url: COPY, videoType: "html5" }, { storefront: true });
  assert.equal(out.url, `${COPY}#hls`);
});

test("other Shopify videos stay as they are", async (t) => {
  stubPrisma(t, { cloudConnection: { findUnique: async () => null }, libraryVideo: { findMany: async () => [] } });
  const record = { url: COPY, videoType: "html5" };
  assert.deepEqual(await playback("s", record, { storefront: true }), record);
});
