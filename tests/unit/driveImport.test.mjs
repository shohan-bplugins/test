import { test } from "node:test";
import assert from "node:assert/strict";
import { stubPrisma } from "../support/fakes.mjs";
import {
  attachShopifyVideo,
  driveFileIds,
  importAction,
  pickVideoSource,
  shopifyUrlsForDrive,
} from "../../app/utils/driveImport.server.js";
import { driveProxyUrl, rewriteDriveUrls } from "../../app/utils/driveStream.server.js";

const SHOP = "demo.myshopify.com";
const A = "1AAAAAAAAAAAAAAAAAAAAA";
const B = "1BBBBBBBBBBBBBBBBBBBBB";
const drive = (id) => `https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=K`;

test("pickVideoSource takes the sharpest MP4 up to 1080p", () => {
  const src = (height, format = "mp4") => ({ url: `u${height}${format}`, format, height });
  assert.equal(pickVideoSource([src(480), src(1080), src(720), src(2160), src(1080, "m3u8")]), "u1080mp4");
  assert.equal(pickVideoSource([src(2160)]), "u2160mp4", "only 4K: still plays");
  assert.equal(pickVideoSource([src(720, "m3u8")]), null);
  assert.equal(pickVideoSource(null), null);
});

test("importAction: start, re-check, or leave alone", () => {
  const now = Date.now();
  const row = (o) => ({ provider: "gdrive", importAttempts: 0, ...o });
  assert.equal(importAction(row({})), "start");
  assert.equal(importAction(row({ provider: "dropbox" })), null);
  assert.equal(importAction(row({ importStatus: "ready", shopifyUrl: "x" })), null);
  assert.equal(importAction(row({ importStatus: "processing", shopifyFileId: "f", importCheckedAt: new Date(now - 5000) }), now), null);
  assert.equal(importAction(row({ importStatus: "processing", shopifyFileId: "f", importCheckedAt: new Date(now - 60000) }), now), "check");
  assert.equal(importAction(row({ importStatus: "failed", importCheckedAt: new Date(now - 60000), importAttempts: 1 }), now), null);
  assert.equal(importAction(row({ importStatus: "failed", importCheckedAt: new Date(now - 2 * 3600e3), importAttempts: 1 }), now), "start");
  assert.equal(importAction(row({ importStatus: "failed", importCheckedAt: new Date(0), importAttempts: 3 }), now), null);
});

test("driveFileIds finds Drive ids anywhere in a record", () => {
  const ids = driveFileIds({ url: drive(A), data: { items: [{ video: drive(B) }, { video: "https://cdn.shopify.com/v.mp4" }] } });
  assert.deepEqual([...ids].sort(), [A, B]);
});

test("rewriteDriveUrls prefers the Shopify copy, else the stream route", () => {
  const out = rewriteDriveUrls({ items: [{ video: drive(A) }, { video: drive(B) }] }, SHOP, new Map([[A, "https://cdn.shopify.com/a.mp4"]]));
  assert.equal(out.items[0].video, "https://cdn.shopify.com/a.mp4");
  assert.equal(out.items[1].video, driveProxyUrl(SHOP, B));
});

test("shopifyUrlsForDrive returns ready imports only, and survives DB errors", async (t) => {
  let where;
  stubPrisma(t, {
    libraryVideo: {
      findMany: async (q) => {
        where = q.where;
        return [
          { id: "1", shop: SHOP, provider: "gdrive", externalId: A, importStatus: "ready", shopifyUrl: "https://cdn.shopify.com/a.mp4" },
          // Out of attempts: nothing is started in the background.
          { id: "2", shop: SHOP, provider: "gdrive", externalId: B, importStatus: "failed", importAttempts: 3, importCheckedAt: new Date(0) },
        ];
      },
    },
  });
  const map = await shopifyUrlsForDrive(SHOP, new Set([A, B]));
  assert.deepEqual(where, { shop: SHOP, provider: "gdrive", externalId: { in: [A, B] } });
  assert.deepEqual([...map], [[A, "https://cdn.shopify.com/a.mp4"]]);
  assert.equal((await shopifyUrlsForDrive(SHOP, new Set())).size, 0);
});

test("shopifyUrlsForDrive: a failing lookup leaves videos on the stream", async (t) => {
  stubPrisma(t, { libraryVideo: { findMany: async () => { throw new Error("db down"); } } });
  assert.equal((await shopifyUrlsForDrive(SHOP, new Set([A]))).size, 0);
});

test("importAction for Instagram: only videos with a file, and copies are verified daily", () => {
  const now = Date.now();
  const row = (o) => ({ provider: "instagram", importAttempts: 0, url: "https://a.example/instagram/video/AbC_1.mp4", ...o });
  assert.equal(importAction(row({}), now), "start");
  assert.equal(importAction(row({ url: "https://www.instagram.com/p/AbC_1/embed/" }), now), null);
  const ready = { importStatus: "ready", shopifyUrl: "x", shopifyFileId: "f" };
  assert.equal(importAction(row({ ...ready, importCheckedAt: new Date(now - 3600e3) }), now), null);
  assert.equal(importAction(row({ ...ready, importCheckedAt: new Date(now - 25 * 3600e3) }), now), "check");
});

test("attachShopifyVideo takes only a ready Shopify video", async (t) => {
  let saved;
  stubPrisma(t, { libraryVideo: { update: async (q) => (saved = q.data) } });
  const admin = (sources) => ({ graphql: async () => ({ json: async () => ({ data: { node: { sources } } }) }) });
  const mp4 = [{ url: "https://cdn.shopify.com/a.mp4", format: "mp4", height: 720 }];
  assert.equal(await attachShopifyVideo(admin(mp4), { id: "1" }, "gid://shopify/MediaImage/1"), null);
  assert.equal(await attachShopifyVideo(admin([]), { id: "1" }, "gid://shopify/Video/1"), null);
  assert.equal(saved, undefined);
  await attachShopifyVideo(admin(mp4), { id: "1" }, "gid://shopify/Video/1");
  assert.deepEqual([saved.shopifyUrl, saved.importStatus], ["https://cdn.shopify.com/a.mp4", "ready"]);
});
