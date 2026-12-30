import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { clockTime, instagramCoverHtml, instagramCrop, instagramLengthUrl, instagramProbe, instagramUnderCover } from "../../app/utils/instagram.js";

const src = fs.readFileSync("extensions/star-video-player/assets/svp-player.js", "utf8");
const mirror = (name) => {
  const start = src.indexOf(`function ${name}(`);
  return new Function(`${src.slice(start, src.indexOf("\n}\n", start) + 2)}; return ${name};`)();
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test("a tall Reel fills a 9:16 player: bars and black sides are clipped", () => {
  const { clip, frame } = instagramCrop(360, 640, 400, 1.25);
  near(clip.width, 360);
  near(clip.height, 640);
  assert.ok(frame.top + 54 * frame.scale <= 0); // the bar is above the edge
  assert.ok(frame.top + frame.height * frame.scale >= 640);
  assert.ok(frame.left < 0);
});

test("a square video is centred in a 9:16 player", () => {
  const { clip } = instagramCrop(360, 640, 400, 1);
  assert.deepEqual([clip.width, clip.height, clip.top], [360, 360, 140]);
});

test("a tall Reel keeps its whole height in a wide player", () => {
  const { clip } = instagramCrop(1600, 900, 400, 1.25);
  near(clip.height, 900);
  near(clip.width, 720);
});

test("the cover's shape removes the black sides in a wide player", () => {
  const { clip } = instagramCrop(1600, 900, 400, 1.25, 16 / 9);
  near(clip.height, 900);
  near(clip.width, 506.25);
  // A real 4:5 video isn't cut in a 9:16 player.
  near(instagramCrop(360, 640, 400, 1.25, 1.25).clip.height, 450);
});

test("not a video, or an unmeasured box: not cropped", () => {
  assert.equal(instagramCrop(360, 640, 400, null), null);
  assert.equal(instagramCrop(0, 0, 400, 1.25), null);
});

// An embed whose video is `area` × its width, with `rows` px below it.
function run(t, probe, heightAt) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let area;
  let width = 600;
  const p = probe((w, a) => {
    const resized = w !== width;
    width = w;
    area = a;
    if (resized && heightAt(w)) p.heard(heightAt(w));
  });
  p.heard(heightAt(600));
  for (let i = 0; i < 20; i += 1) t.mock.timers.tick(500);
  t.mock.timers.reset();
  return area;
}

for (const [who, probe] of [["app", instagramProbe], ["storefront", mirror("svpInstagramProbe")]]) {
  test(`${who}: the shape doesn't depend on the rows below the video`, (t) => {
    for (const rows of [90, 110, 154, 200]) {
      for (const area of [1.25, 1, 0.5625]) {
        near(run(t, probe, (w) => Math.round(54 + w * area + rows)), area);
      }
    }
  });
  test(`${who}: a removed post is not a video`, (t) => {
    assert.equal(run(t, probe, (w) => (w === 600 ? 380 : 400)), null);
  });
}

test("the storefront's crop gives the same result", () => {
  const crop = mirror("svpInstagramCrop");
  for (const args of [[360, 640, 400, 1.25], [360, 640, 600, 1], [1600, 900, 400, undefined], [300, 300, 400, null], [1600, 900, 400, 1.25, 1.7]]) {
    assert.deepEqual(crop(...args), instagramCrop(...args));
  }
});

test("the cover shows only the controls that are on, the same on the storefront", () => {
  const all = { button: true, play: true, progress: true, duration: true, fullscreen: true };
  const html = instagramCoverHtml(all);
  assert.match(html, /control--overlaid.*plyr__progress.*time--duration.*fullscreen/s);
  assert.equal(instagramCoverHtml({}), "");
  assert.doesNotMatch(instagramCoverHtml({ button: true }), /plyr__controls/);
  for (const show of [all, {}, { button: true }]) {
    assert.equal(mirror("svpInstagramCoverHtml")(show), instagramCoverHtml(show));
  }
});

test("video length", () => {
  assert.deepEqual([10.005, 90, 3725].map(clockTime), ["00:10", "01:30", "1:02:05"]);
  assert.equal(instagramLengthUrl("https://a.example/instagram/thumb/123", "AbC_1"), "https://a.example/instagram/length/AbC_1");
  assert.equal(instagramLengthUrl("https://cdn.shopify.com/x.png", "AbC_1"), null);
});

test("under the cover, Instagram's video spans the whole player", () => {
  for (const [w, h, area] of [[470, 264, 1.25], [360, 640, 1], [300, 300, 0.5625]]) {
    const { frame } = instagramUnderCover(w, h, 400, area);
    assert.ok(frame.left <= 0.001 && frame.left + 400 * frame.scale >= w - 0.001);
    assert.ok(frame.top + 54 * frame.scale <= 0.001);
    assert.ok(frame.top + frame.height * frame.scale >= h - 0.001);
    assert.deepEqual(mirror("svpInstagramUnderCover")(w, h, 400, area), instagramUnderCover(w, h, 400, area));
  }
});

test("the bar shown while playing is the same in the editor and on the store", () => {
  const app = fs.readFileSync("app/utils/instagram.js", "utf8");
  const body = (text, name) => {
    const start = text.indexOf(`function ${name}(`) + `function ${name}`.length;
    return text.slice(start, text.indexOf("\n}\n", start));
  };
  for (const name of ["PlayBar", "Taps"]) {
    assert.ok(body(app, `instagram${name}`).length > 300);
    assert.equal(body(src, `svpInstagram${name}`), body(app, `instagram${name}`));
  }
});
