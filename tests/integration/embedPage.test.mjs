// The iframe page (/embed/:id) and the player files it links to (/svp/*).
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { stubPrisma } from "../support/fakes.mjs";
import { loader as embed } from "../../app/routes/embed.$id.jsx";
import { loader as svp } from "../../app/routes/svp.$file.jsx";

const ID = "64b7f0c2a1b2c3d4e5f60718";
const page = (row) => async (t) => {
  stubPrisma(t, { video: { findMany: async () => (row ? [{ id: ID, shop: "s.myshopify.com", ...row }] : []) } });
  const res = await embed({ params: { id: ID }, request: new Request(`https://x.test/embed/${ID}`) });
  return { res, html: await res.text() };
};
// What the page's own scripts leave on window for the player.
function settingsIn(html) {
  const script = html.match(/<script>([^]*?__svpVideoCache[^]*?)<\/script>/)[1];
  const window = {};
  vm.runInNewContext(script, { window, document: { referrer: "" } });
  return window;
}

test("the page carries the player's settings and shows its poster at once", async (t) => {
  const { res, html } = await page({ url: "https://cdn.test/v.mp4", poster: "https://cdn.test/p.jpg", data: { playerType: "single" } })(t);
  assert.equal(res.status, 200);
  const w = settingsIn(html);
  assert.equal(w.__svpVideoCache[ID].url, "https://cdn.test/v.mp4");
  assert.equal(w.__svpShopDomain, "s.myshopify.com");
  assert.match(html, /<img id="svp-first" src="https:\/\/cdn\.test\/p\.jpg"/);
});

test("a locked video's address and password never reach the page", async (t) => {
  const { html } = await page({
    url: "https://cdn.test/secret.mp4",
    poster: "https://cdn.test/p.jpg",
    data: { playerType: "single", passwordProtected: { enabled: true, password: "hunter2" } },
  })(t);
  assert.ok(!html.includes("secret.mp4"));
  assert.ok(!html.includes("hunter2"));
  assert.ok(!html.includes('id="svp-first"'), "nothing may cover the password form");
});

test("saved text cannot break out of the settings script", async (t) => {
  const title = "</script><script>alert(1)</script>\u2028x";
  const { html } = await page({ title, url: "https://cdn.test/v.mp4", poster: "", data: { playerType: "single" } })(t);
  assert.ok(!html.includes("<script>alert(1)"));
  assert.ok(settingsIn(html).__svpVideoCache[ID]);
});

test("grids get no poster, unknown players a 404, and a failed lookup still a player", async (t) => {
  const grid = await page({ url: "", poster: "https://cdn.test/p.jpg", data: { playerType: "multiple", items: [] } })(t);
  assert.ok(!grid.html.includes('id="svp-first"'));
  assert.equal((await page(null)(t)).res.status, 404);

  stubPrisma(t, { video: { findMany: async () => { throw new Error("db down"); } } });
  const res = await embed({ params: { id: ID }, request: new Request(`https://x.test/embed/${ID}`) });
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.equal(Object.keys(settingsIn(html).__svpVideoCache).length, 0, "the player asks the API itself");
});

test("player files are kept for good only under their own version", async (t) => {
  const { html } = await page({ url: "https://cdn.test/v.mp4", poster: "", data: {} })(t);
  const src = html.match(/src="(\/svp\/svp-player\.js\?v=[0-9a-f]{16})"/)[1];
  const get = (path) => svp({ params: { file: "svp-player.js" }, request: new Request("https://x.test" + path) });
  assert.match((await get(src)).headers.get("Cache-Control"), /immutable/);
  assert.doesNotMatch((await get("/svp/svp-player.js?v=old")).headers.get("Cache-Control"), /immutable/);
  assert.doesNotMatch((await get("/svp/svp-player.js")).headers.get("Cache-Control"), /immutable/);
  const bad = await svp({ params: { file: "constructor" }, request: new Request("https://x.test/svp/constructor") });
  assert.equal(bad.status, 404);
});
