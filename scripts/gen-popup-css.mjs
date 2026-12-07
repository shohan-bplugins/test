#!/usr/bin/env node
/*
 * Copies the storefront popup / lightbox stylesheet (svpPopupInjectCss() in
 * extensions/star-video-player/assets/svp-player.js) into
 * app/components/PopupSettings/popupCss.js, so the admin preview looks exactly
 * like the store. The theme extension can't import app code, hence the copy.
 *
 *   node scripts/gen-popup-css.mjs          write the file
 *   node scripts/gen-popup-css.mjs --check  exit 1 if it is out of date
 */
import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../extensions/star-video-player/assets/svp-player.js", import.meta.url);
const OUT = new URL("../app/components/PopupSettings/popupCss.js", import.meta.url);

const src = readFileSync(SRC, "utf8");
const m = src.match(/function svpPopupInjectCss\(\) \{[\s\S]*?var css =\n([\s\S]*?);\n {2}var st = document/);
if (!m) {
  console.error("gen-popup-css: svpPopupInjectCss() not found");
  process.exit(1);
}
// The source is a plain concatenation of string literals.
const css = new Function(`return (${m[1]});`)();

const out = `/**
 * The storefront popup / lightbox stylesheet, for the admin preview.
 * GENERATED from svpPopupInjectCss() in
 * extensions/star-video-player/assets/svp-player.js by
 * scripts/gen-popup-css.mjs — regenerate after changing the storefront
 * styles; never edit by hand.
 */
export const POPUP_CSS = ${JSON.stringify(css)};
`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(OUT, "utf8");
  } catch {
    // missing counts as stale
  }
  if (current !== out) {
    console.error("gen-popup-css: popupCss.js is out of date — run node scripts/gen-popup-css.mjs");
    process.exit(1);
  }
  console.log("gen-popup-css: up to date");
} else {
  writeFileSync(OUT, out);
  console.log(`gen-popup-css: wrote ${css.length} chars`);
}
