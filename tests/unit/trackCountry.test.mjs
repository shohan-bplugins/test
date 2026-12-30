import test from "node:test";
import assert from "node:assert/strict";
import { stubPrisma } from "../support/fakes.mjs";

const { action } = await import("../../app/routes/app.api.track.jsx");

const play = (ip) =>
  action({
    request: new Request("https://app.example/app/api/track", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ videoId: "a".repeat(24), playId: `play-${ip}`, visitorId: "v" }),
    }),
  });

test("a visitor's IP address goes only to country.is, over HTTPS", async (t) => {
  const saved = [];
  const write = async (q) => (saved.push(q.data || q.create), { id: "1" });
  stubPrisma(t, {
    video: { findUnique: async () => ({ id: "a".repeat(24), shop: "s.myshopify.com", title: "T" }) },
    videoPlay: {
      findFirst: async () => null, findUnique: async () => null, findMany: async () => [],
      create: write, upsert: write, update: write, updateMany: async () => ({ count: 0 }), count: async () => 0,
    },
  });
  const asked = [];
  let answer = () => Response.json({ country: "BD" });
  t.mock.method(globalThis, "fetch", async (url) => (asked.push(String(url)), answer()));

  assert.equal((await play("203.0.113.7")).status, 200);
  assert.deepEqual(asked, ["https://api.country.is/203.0.113.7"]);
  assert.equal(saved[0].country, "BD");

  answer = () => new Response("", { status: 429 }); // no other service is tried
  assert.equal((await play("203.0.113.8")).status, 200);
  assert.deepEqual(asked.slice(1), ["https://api.country.is/203.0.113.8"]);
  assert.equal(saved[1].country ?? null, null);
});
