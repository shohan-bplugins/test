import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// The storefront player's own analytics code, run in a small fake page.
const src = fs.readFileSync("extensions/star-video-player/assets/svp-player.js", "utf8");
const START = "// ── Analytics: the shopper's cookie choice ──";
const END = "\nsvpWatchConsent();";
const code = src.slice(src.indexOf(START), src.indexOf(END) + END.length);

function page({ allowed, api = true, saved } = {}) {
  const store = new Map(saved ? [["svp_visitor_id", saved]] : []);
  const cookies = new Map(saved ? [["svp_visitor_id", saved]] : []);
  const sent = [];
  const listeners = {};
  let loaded;
  const state = { allowed };
  const window = { location: { href: "https://shop.example/products/a" } };
  if (api) {
    window.Shopify = {
      loadFeatures: (features, done) => {
        assert.equal(features[0].name, "consent-tracking-api");
        loaded = (error) => {
          if (!error) window.Shopify.customerPrivacy = { analyticsProcessingAllowed: () => state.allowed };
          done(error);
        };
      },
    };
  }
  const document = {
    referrer: "",
    addEventListener: (name, fn) => (listeners[name] = fn),
    get cookie() {
      return [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(text) {
      const [, k, v] = /^([^=]+)=([^;]*)/.exec(text);
      if (/max-age=0/.test(text)) cookies.delete(k);
      else cookies.set(k, v);
    },
  };
  const send = (url, body) => sent.push(typeof body === "string" ? JSON.parse(body) : body);
  vm.runInNewContext(code, {
    window, document,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    navigator: {},
    fetch: async (url, init) => (send(url, init.body), { ok: true }),
  });
  const on = {};
  const player = { currentTime: 0, on: (e, fn) => (on[e] = fn) };
  window.__svpRegisterWatch("a".repeat(24), player);
  return {
    sent, store, cookies, window,
    load: (error) => loaded(error),
    answer: (yes) => ((state.allowed = yes), listeners.visitorConsentCollected()),
    play: () => on.play(),
    watch: (seconds) => {
      for (let i = 0; i <= seconds; i += 1) (player.currentTime = i), on.timeupdate();
    },
    pause: () => on.pause(),
  };
}
const nothing = (p) => {
  assert.deepEqual(p.sent, []);
  assert.equal(p.store.size, 0);
  assert.equal(p.cookies.size, 0);
};

test("nothing is stored or sent before the choice is known", () => {
  const p = page({ allowed: true });
  p.play();
  p.watch(3);
  p.pause();
  nothing(p);
  p.load();
  assert.equal(p.sent.length, 1); // the play, now counted
  assert.equal(p.sent[0].watchedSeconds, 3);
  assert.match(p.sent[0].visitorId, /^v_/);
  assert.equal(p.cookies.get("svp_visitor_id"), p.sent[0].visitorId);
});

test("a shopper who said no is not tracked, and an old id is deleted", () => {
  const p = page({ allowed: false, saved: "v_old" });
  p.load();
  p.play();
  p.watch(5);
  p.pause();
  nothing(p);
});

test("agreeing while a video plays counts it once; withdrawing stops everything", () => {
  const p = page({ allowed: false });
  p.load();
  p.play();
  p.watch(2);
  p.answer(true);
  assert.equal(p.sent.length, 1);
  p.answer(true);
  p.watch(4);
  p.pause();
  assert.equal(p.sent.length, 2);
  assert.equal(p.sent[1].playId, p.sent[0].playId);
  p.answer(false);
  p.watch(9);
  p.pause();
  assert.equal(p.sent.length, 2);
  assert.equal(p.cookies.size + p.store.size, 0);
});

test("an allowed returning visitor keeps the same id", () => {
  const p = page({ allowed: true, saved: "v_old" });
  p.load();
  p.play();
  assert.equal(p.sent[0].visitorId, "v_old");
});

test("no consent system, or one that fails to load: no tracking", () => {
  const outside = page({ api: false, saved: "v_old" });
  outside.play();
  nothing(outside);
  const failed = page({ allowed: true });
  failed.load(new Error("blocked"));
  failed.play();
  nothing(failed);
});
