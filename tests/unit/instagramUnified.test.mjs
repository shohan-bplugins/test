import test from "node:test";
import assert from "node:assert/strict";
import { stubPrisma } from "../support/fakes.mjs";

Object.assign(process.env, {
  SHOPIFY_API_SECRET: process.env.SHOPIFY_API_SECRET || "test-secret",
  SHOPIFY_APP_URL: "https://app.example",
  INSTAGRAM_APP_ID: "111",
  INSTAGRAM_APP_SECRET: "shh",
  INSTAGRAM_CONFIG_ID: "222",
});
const { authorizeUrl, completeConnection, getAccessToken, isConfigured } = await import(
  "../../app/utils/cloudAccounts.server.js"
);
const { listAccountVideos } = await import("../../app/utils/instagram.server.js");
const { encryptToken } = await import("../../app/utils/tokenCrypto.server.js");

function meta(t, token, accounts) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const u = new URL(String(url));
    calls.push({ u, body: init?.body?.toString() });
    const reply = (x) => new Response(JSON.stringify(x));
    if (u.pathname.endsWith("/oauth/access_token")) return reply({ access_token: token });
    if (u.pathname.endsWith("/assigned_instagram_accounts")) return reply({ data: accounts });
    if (u.pathname.endsWith("/1789/media")) {
      return reply({
        data: [
          { id: "90001", media_type: "VIDEO", permalink: "https://www.instagram.com/reel/AbC_123/", caption: "Hi\nmore" },
          { id: "90002", media_type: "IMAGE", permalink: "https://www.instagram.com/p/XyZ_123/" },
        ],
        paging: { cursors: { after: "NEXT" }, next: "https://graph.facebook.com/next" },
      });
    }
    if (u.pathname.endsWith("/1789")) return reply({ username: "shop", profile_picture_url: "https://cdn.example/p.jpg" });
    return new Response("{}", { status: 404 });
  });
  return calls;
}

test("the login address uses the configuration, not a scope", () => {
  const u = new URL(authorizeUrl("s.myshopify.com", "instagram"));
  assert.equal(u.origin + u.pathname, "https://www.facebook.com/v27.0/dialog/oauth");
  assert.equal(u.searchParams.get("client_id"), "111");
  assert.equal(u.searchParams.get("config_id"), "222");
  assert.equal(u.searchParams.get("redirect_uri"), "https://app.example/cloud/callback/instagram");
  assert.equal(u.searchParams.get("response_type"), "code");
  assert.ok(u.searchParams.get("state"));
  assert.equal(u.searchParams.has("scope"), false);
});

test("needs the configuration id", (t) => {
  t.after(() => (process.env.INSTAGRAM_CONFIG_ID = "222"));
  assert.equal(isConfigured("instagram"), true);
  process.env.INSTAGRAM_CONFIG_ID = "";
  assert.equal(isConfigured("instagram"), false);
});

test("connecting stores the shared account's name", async (t) => {
  let saved;
  stubPrisma(t, { cloudConnection: { upsert: async (q) => (saved = q.create) } });
  const calls = meta(t, "tok-a", [{ id: "1789", username: "shop" }]);
  await completeConnection("s", "instagram", "code");
  assert.equal(saved.accountName, "@shop");
  assert.equal(saved.expiresAt, null);
  assert.notEqual(saved.accessToken, "tok-a");
  assert.match(calls[0].body, /redirect_uri=/);
  assert.ok(calls.slice(1).every((c) => c.u.searchParams.get("appsecret_proof")?.length === 64));
});

test("connecting without sharing an account stores nothing", async (t) => {
  stubPrisma(t, { cloudConnection: {} });
  meta(t, "tok-b", []);
  await assert.rejects(completeConnection("s", "instagram", "code"), { code: "noInstagramAccount" });
});

test("lists only videos of the shared account", async (t) => {
  const calls = meta(t, "tok-c", [{ id: "1789" }]);
  const page = await listAccountVideos("tok-c");
  assert.deepEqual(page.videos.map((v) => [v.id, v.title]), [["AbC_123", "Hi"]]);
  assert.equal(page.cursor, "NEXT");
  await listAccountVideos("tok-c", "NEXT");
  assert.equal(calls.filter((c) => c.u.pathname.endsWith("assigned_instagram_accounts")).length, 1);
});

test("a token without an expiry keeps working; an expired one is dropped", async (t) => {
  let deleted = 0;
  const conn = { id: "1", accessToken: encryptToken("tok-d"), refreshToken: null, expiresAt: null };
  stubPrisma(t, {
    cloudConnection: { findUnique: async () => conn, deleteMany: async () => (deleted += 1) },
  });
  assert.equal(await getAccessToken("s", "instagram"), "tok-d");
  conn.expiresAt = new Date(Date.now() - 1000);
  assert.equal(await getAccessToken("s", "instagram"), null);
  assert.equal(deleted, 1);
});

test("another professional account: videos, covers and files, found again by username", async (t) => {
  const { discoverProfile, freshVideoUrl, freshThumbnail, mediaOf, queryProfileVideos, thumbnailRoute } =
    await import("../../app/utils/instagram.server.js");
  const post = (id, code, extra) => ({
    id, media_type: "VIDEO", permalink: `https://www.instagram.com/reel/${code}/`,
    thumbnail_url: `https://cdn.example/${code}.jpg`, ...extra,
  });
  let lists = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = new URL(String(url));
    if (u.pathname.endsWith("/assigned_instagram_accounts")) return new Response('{"data":[{"id":"1789"}]}');
    lists += 1;
    const second = u.searchParams.get("fields").includes(".after(P2)");
    assert.match(u.searchParams.get("fields"), /business_discovery\.username\(Brand\)|username\(brand\)/);
    const data = second
      ? [post("70003", "OldOne_3", { media_url: "https://cdn.example/3.mp4" })]
      : [post("70001", "WithFile1", { media_url: "https://cdn.example/1.mp4" }), post("70002", "NoFile_22")];
    return new Response(JSON.stringify({
      business_discovery: { username: "brand", media: { data, paging: second ? {} : { cursors: { after: "P2" } } } },
    }));
  });
  const page = await discoverProfile("tok-x", "Brand");
  assert.deepEqual(page.videos.map((v) => [v.id, v.file, v.ref]), [["WithFile1", true, undefined], ["NoFile_22", false, undefined]]);
  assert.equal(page.cursor, "P2");
  const [old] = await queryProfileVideos("tok-x", "brand", ["OldOne_3"]); // on the next page
  assert.equal(old.mediaId, "70003");
  const before = lists;
  const { mediaId, user } = mediaOf(thumbnailRoute(old.mediaId, old.user));
  assert.equal(await freshVideoUrl("tok-x", mediaId, user), "https://cdn.example/3.mp4");
  assert.equal(await freshThumbnail("tok-x", mediaId, user), "https://cdn.example/OldOne_3.jpg");
  assert.equal(await freshVideoUrl("tok-x", "70002", user), null);
  assert.equal(lists, before); // remembered
  await assert.rejects(discoverProfile("tok-x", "a){id}"), { code: "badUsername" });
});

test("cover addresses", async () => {
  const { mediaOf } = await import("../../app/utils/instagram.server.js");
  assert.deepEqual(mediaOf("https://a.example/instagram/thumb/12345"), { mediaId: "12345", user: null });
  assert.deepEqual(mediaOf("https://a.example/instagram/thumb/12345?u=a.b_c"), { mediaId: "12345", user: "a.b_c" });
  assert.equal(mediaOf("https://a.example/instagram/thumb/12345?u=a/b"), null);
});
