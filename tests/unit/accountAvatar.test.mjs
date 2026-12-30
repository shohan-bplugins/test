import test from "node:test";
import assert from "node:assert/strict";
import { stubPrisma } from "../support/fakes.mjs";

process.env.TOKEN_ENCRYPTION_KEY ||= "test-key-for-account-avatar-tests";
process.env.SHOPIFY_API_SECRET ||= "test-secret";
const { accountAvatar } = await import("../../app/utils/cloudAccounts.server.js");
const { encryptToken } = await import("../../app/utils/tokenCrypto.server.js");

function setup(t, token, reply) {
  stubPrisma(t, {
    cloudConnection: {
      findUnique: async () =>
        token && { id: "1", accessToken: encryptToken(token), expiresAt: null, updatedAt: new Date() },
    },
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify(reply));
  });
  return calls;
}

test("reads the TikTok photo once and then from cache", async (t) => {
  const calls = setup(t, "tt-1", { data: { user: { avatar_url: "https://p16.example/a.jpg" } } });
  assert.equal(await accountAvatar("s", "tiktok"), "https://p16.example/a.jpg");
  assert.equal(await accountAvatar("s", "tiktok"), "https://p16.example/a.jpg");
  assert.equal(calls.length, 1);
});

test("reads the Instagram photo", async (t) => {
  const calls = setup(t, "ig-1", {
    data: [{ id: "1789" }],
    username: "x",
    profile_picture_url: "https://cdn.example/b.jpg",
  });
  assert.equal(await accountAvatar("s", "instagram"), "https://cdn.example/b.jpg");
  assert.match(calls[1], /1789\?.*profile_picture_url/);
});

test("null without a connection, a photo, or for other providers", async (t) => {
  const calls = setup(t, null, {});
  assert.equal(await accountAvatar("s", "tiktok"), null);
  assert.equal(await accountAvatar("s", "gdrive"), null);
  assert.equal(calls.length, 0);
});

test("ignores a photo link that is not https", async (t) => {
  setup(t, "tt-2", { data: { user: { avatar_url: "javascript:alert(1)" } } });
  assert.equal(await accountAvatar("s", "tiktok"), null);
});
