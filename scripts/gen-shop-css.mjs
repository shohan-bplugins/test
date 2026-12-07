#!/usr/bin/env node
/*
 * Copies the storefront shoppable-video stylesheet (svpShopInjectCss() in
 * extensions/star-video-player/assets/svp-player.js) into
 * app/components/ShoppableSettings/shopCss.js, so the admin preview's product
 * cards and hotspots look exactly like the store's. The theme extension
 * can't import app code, hence the copy.
 *
 *   node scripts/gen-shop-css.mjs          write the file
 *   node scripts/gen-shop-css.mjs --check  exit 1 if it is out of date
 */
import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../extensions/star-video-player/assets/svp-player.js", import.meta.url);
const OUT = new URL("../app/components/ShoppableSettings/shopCss.js", import.meta.url);

const src = readFileSync(SRC, "utf8");
const m = src.match(/function svpShopInjectCss\(\) \{[\s\S]*?var css =\n([\s\S]*?);\n {2}var st = document/);
if (!m) {
  console.error("gen-shop-css: svpShopInjectCss() not found");
  process.exit(1);
}
// The source is a plain concatenation of string literals (and comments).
const css = new Function(`return (${m[1]});`)();

const out = `/**
 * The storefront shoppable-video stylesheet, for the admin preview.
 * GENERATED from svpShopInjectCss() in
 * extensions/star-video-player/assets/svp-player.js by
 * scripts/gen-shop-css.mjs — regenerate after changing the storefront
 * styles; never edit by hand.
 */
export const SHOP_CSS = ${JSON.stringify(css)};
`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(OUT, "utf8");
  } catch {
    // missing counts as stale
  }
  if (current !== out) {
    console.error("gen-shop-css: shopCss.js is out of date — run node scripts/gen-shop-css.mjs");
    process.exit(1);
  }
  console.log("gen-shop-css: up to date");
} else {
  writeFileSync(OUT, out);
  console.log(`gen-shop-css: wrote ${css.length} chars`);
}
