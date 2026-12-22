#!/usr/bin/env node
/*
 * Keeps the storefront player's shopper-facing strings in step everywhere
 * they live:
 *
 *  - every extensions/star-video-player/locales/*.json has exactly the keys of
 *    en.default.json (and every *.schema.json those of en.default.schema.json),
 *    with the same {placeholders} — including Plyr's own ({seektime}, {title},
 *    {currentTime}, {duration}), which Plyr fills itself;
 *  - snippets/svp_i18n.liquid sends every svp_player.ui key to the script;
 *  - DEFAULT_STRINGS in assets/svp-player.js matches en.default.json, word for
 *    word, so a block cached from before a change still reads the same;
 *  - every svpT("key") in svp-player.js exists in the catalog;
 *  - every t:key in a block's schema exists in en.default.schema.json, and
 *    every 'svp_player.ui.key' | t in a block exists in en.default.json;
 *  - DEFAULT_STOREFRONT_STRINGS in app/utils/storefrontStrings.js (the app's
 *    copy, since browser code cannot import from extensions/) matches too.
 *
 * Run with `npm run check-locales`. Exits non-zero with a list of problems.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath, not .pathname: .pathname keeps %20 for spaces in the path.
const EXT = fileURLToPath(new URL("../extensions/star-video-player/", import.meta.url));
const LOCALES = join(EXT, "locales");
const problems = [];

const readJson = (file) => JSON.parse(readFileSync(join(LOCALES, file), "utf8"));

function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

const placeholders = (s) =>
  [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

function compareFamily(defaultFile, suffix) {
  const base = flatten(readJson(defaultFile));
  const files = readdirSync(LOCALES).filter(
    (f) =>
      f !== defaultFile &&
      f.endsWith(suffix) &&
      (suffix === ".schema.json" || !f.endsWith(".schema.json")),
  );
  for (const file of files) {
    let other;
    try {
      other = flatten(readJson(file));
    } catch (e) {
      problems.push(`${file}: invalid JSON (${e.message})`);
      continue;
    }
    for (const key of Object.keys(base)) {
      if (!(key in other)) problems.push(`${file}: missing ${key}`);
      else if (!other[key].trim()) problems.push(`${file}: ${key} is empty`);
      else if (placeholders(base[key]) !== placeholders(other[key])) {
        problems.push(
          `${file}: ${key} has placeholders {${placeholders(other[key])}}, expected {${placeholders(base[key])}}`,
        );
      }
    }
    for (const key of Object.keys(other)) {
      if (!(key in base)) problems.push(`${file}: ${key} is not in ${defaultFile}`);
    }
  }
  return base;
}

const en = compareFamily("en.default.json", ".json");
const enSchema = compareFamily("en.default.schema.json", ".schema.json");

const PREFIX = "svp_player.ui.";
const uiKeys = Object.keys(en)
  .filter((k) => k.startsWith(PREFIX))
  .map((k) => k.slice(PREFIX.length));
if (!uiKeys.length) problems.push("en.default.json: no svp_player.ui keys");

// The snippet that hands the strings to the script.
const snippet = readFileSync(join(EXT, "snippets/svp_i18n.liquid"), "utf8");
for (const key of uiKeys) {
  if (!snippet.includes(`"${key}":{{ '${PREFIX}${key}' | t | json }}`)) {
    problems.push(`snippets/svp_i18n.liquid: does not send ${key}`);
  }
}
for (const m of snippet.matchAll(/'svp_player\.ui\.(\w+)' \| t/g)) {
  if (!uiKeys.includes(m[1])) problems.push(`snippets/svp_i18n.liquid: ${m[1]} is not in en.default.json`);
}

// The script's own English fallback, and the keys it asks for.
const js = readFileSync(join(EXT, "assets/svp-player.js"), "utf8");
const block = js.match(/var DEFAULT_STRINGS = \{([\s\S]*?)\n {2}\};/);
if (!block) {
  problems.push("assets/svp-player.js: DEFAULT_STRINGS not found");
} else {
  const defaults = {};
  // The value may sit on the next line (Prettier wraps long ones).
  for (const m of block[1].matchAll(/^\s*(\w+):\s*("(?:[^"\\]|\\.)*"),?$/gm)) {
    defaults[m[1]] = JSON.parse(m[2]);
  }
  for (const key of uiKeys) {
    const want = en[`${PREFIX}${key}`];
    if (!(key in defaults)) problems.push(`svp-player.js DEFAULT_STRINGS: missing ${key}`);
    else if (defaults[key] !== want) {
      problems.push(`svp-player.js DEFAULT_STRINGS.${key} is "${defaults[key]}", en.default.json has "${want}"`);
    }
  }
  for (const key of Object.keys(defaults)) {
    if (!uiKeys.includes(key)) problems.push(`svp-player.js DEFAULT_STRINGS.${key} is not in en.default.json`);
  }
}
let svpTCalls = 0;
for (const m of js.matchAll(/\bsvpT\(\s*["'`]([^"'`]+)["'`]/g)) {
  svpTCalls += 1;
  if (!uiKeys.includes(m[1])) problems.push(`svp-player.js: svpT("${m[1]}") is not in en.default.json`);
}

// The blocks: schema t: keys, and storefront | t keys.
for (const file of readdirSync(join(EXT, "blocks")).filter((f) => f.endsWith(".liquid"))) {
  const src = readFileSync(join(EXT, "blocks", file), "utf8");
  const schema = src.split("{% schema %}")[1] || "";
  for (const m of schema.matchAll(/"t:([\w.]+)"/g)) {
    if (!(m[1] in enSchema)) problems.push(`blocks/${file}: t:${m[1]} is not in en.default.schema.json`);
  }
  for (const m of src.matchAll(/'([\w.]+)' \| t\b/g)) {
    if (!(m[1] in en)) problems.push(`blocks/${file}: '${m[1]}' | t is not in en.default.json`);
  }
}

// The app's copy of the English (browser code cannot import from extensions/).
const appStrings = readFileSync(
  new URL("../app/utils/storefrontStrings.js", import.meta.url),
  "utf8",
);
const appBlock = appStrings.match(/DEFAULT_STOREFRONT_STRINGS = \{([\s\S]*?)\n\};/);
if (!appBlock) {
  problems.push("app/utils/storefrontStrings.js: DEFAULT_STOREFRONT_STRINGS not found");
} else {
  const appDefaults = {};
  for (const m of appBlock[1].matchAll(/^\s*(\w+): ("(?:[^"\\]|\\.)*"),$/gm)) {
    appDefaults[m[1]] = JSON.parse(m[2]);
  }
  for (const key of uiKeys) {
    const want = en[`${PREFIX}${key}`];
    if (appDefaults[key] !== want) {
      problems.push(`storefrontStrings.js DEFAULT_STOREFRONT_STRINGS.${key} is ${JSON.stringify(appDefaults[key])}, en.default.json has "${want}"`);
    }
  }
  for (const key of Object.keys(appDefaults)) {
    if (!uiKeys.includes(key)) problems.push(`storefrontStrings.js DEFAULT_STOREFRONT_STRINGS.${key} is not in en.default.json`);
  }
}

if (problems.length) {
  console.error(`check-locales: ${problems.length} problem(s)\n  ` + problems.join("\n  "));
  process.exit(1);
}
console.log(
  `check-locales: ${uiKeys.length} player strings, ${Object.keys(enSchema).length} schema strings, ${svpTCalls} svpT calls — in step across all locales`,
);
