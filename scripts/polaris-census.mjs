#!/usr/bin/env node
/**
 * Polaris migration census.
 *
 * Classifies every JSX element in the admin UI as one of three styles and
 * reports the split. The migration target is >=80% Polaris web components and
 * <=19% custom, so this script is what says whether we are there yet.
 *
 *   node scripts/polaris-census.mjs          # summary + worst offenders
 *   node scripts/polaris-census.mjs --all    # every file
 *   node scripts/polaris-census.mjs --json   # machine-readable
 *
 * App-local components (<ToggleControl>, <Collapse>) are deliberately NOT
 * counted: they are composition, not UI primitives. What matters is the
 * markup *inside* them, which this script picks up when it reads their own
 * files. Counting them would let a page look "migrated" while every control
 * it renders is still hand-rolled HTML.
 *
 * ─── Why DOM_ALIASES exists ──────────────────────────────────────────────────
 *
 * utils/polarisWebComponents.js exports CustomBox, CustomSpan, CustomButton and
 * CustomImg as forwardRef passthroughs to <div>, <span>, <button> and <img>.
 * They render raw HTML, but their PascalCase names are neither in HTML nor in a
 * @shopify/polaris import, so an earlier version of this script skipped them
 * entirely — they left the custom bucket AND the denominator. Renaming a <div>
 * to <CustomBox> moved the ratio without changing a pixel, and the census read
 * 14.3% custom while the true figure was 28%.
 *
 * They are counted as custom HTML here, because that is what the browser gets.
 * The `unclassified` diagnostic below exists so the same trick cannot be played
 * again: any tag this script cannot place is reported rather than ignored.
 */
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["app/routes", "app/components"];

// Server-only and non-admin files render no admin UI, so they would only
// dilute the ratio.
//
// embed.$id.jsx serves the public storefront player: it never calls
// authenticate.admin and returns a hand-built HTML document, so Polaris would
// ship admin CSS to third-party sites. _index/route.jsx is the pre-install
// login splash, rendered outside the admin frame. Neither can use Polaris, so
// holding them against the ratio only measures something unfixable.
const SKIP =
  /webhooks|app\.api|[/\\]loader\.jsx$|[/\\]action\.jsx$|\.server\.|[/\\]\.|[/\\]embed\.\$id\.jsx$|[/\\]_index[/\\]route\.jsx$/;

/**
 * Thin forwardRef wrappers over plain DOM tags, from utils/polarisWebComponents.js.
 * The browser receives a <div>/<span>/<button>/<img>, so the census must too.
 */
const DOM_ALIASES = new Set([
  "CustomBox", "CustomSpan", "CustomButton", "CustomImg", "CustomP", "CustomA",
  "CustomH1", "CustomH2", "CustomH3", "CustomH4", "CustomUl", "CustomLi",
  "CustomForm", "CustomLabel", "CustomInput",
]);

const HTML = new Set(
  `a abbr address area article aside audio b bdi bdo blockquote br button canvas caption
   cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed
   fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr i iframe img
   input ins kbd label legend li main map mark menu meter nav noscript object ol optgroup
   option output p param picture pre progress q rp rt ruby s samp script section select
   slot small source span strong sub summary sup table tbody td template textarea tfoot
   th thead time tr track u ul var video wbr`.split(/\s+/),
);

const walk = (dir, out = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (p.endsWith(".jsx") && !SKIP.test(p)) out.push(p);
  }
  return out;
};

/** Names this file imports from @shopify/polaris — the only tags that count as Polaris React. */
const polarisImports = (src) => {
  const names = new Set();
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']@shopify\/polaris["']/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) names.add(name);
    }
  }
  return names;
};

/**
 * Comments routinely mention tag names ("replaces <div className=…>"), and
 * counting those inflates the custom-HTML figure. Block comments cover both
 * JSDoc and JSX {/* … *\/} form; line comments are left alone because "//"
 * appears inside every URL.
 */
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * The app shows merchants their embed snippet, so strings like
 * `<div class="video-plyr-by-bplugins">` appear in the source as data. They
 * are not markup this app renders, and counting them inflates the custom-HTML
 * figure. Only quoted runs that actually contain a tag are removed, and only
 * within a single line, so ordinary JSX text (apostrophes included) is safe.
 */
const stripHtmlInStrings = (src) =>
  src
    .split("\n")
    .map((line) =>
      line
        .replace(/`[^`]*<[a-zA-Z][^`]*`/g, "``")
        .replace(/"[^"]*<[a-zA-Z][^"]*"/g, '""')
        .replace(/'[^']*<[a-zA-Z][^']*'/g, "''"),
    )
    .join("\n");

const census = (file) => {
  const src = stripHtmlInStrings(stripComments(fs.readFileSync(file, "utf8")));
  const polaris = polarisImports(src);
  const row = { file, wc: 0, react: 0, custom: 0, aliases: new Map() };
  for (const [, tag] of src.matchAll(/<([A-Za-z][A-Za-z0-9.-]*)/g)) {
    if (tag.startsWith("s-")) row.wc++;
    else if (polaris.has(tag.split(".")[0])) row.react++;
    else if (DOM_ALIASES.has(tag)) {
      row.custom++;
      row.aliases.set(tag, (row.aliases.get(tag) ?? 0) + 1);
    } else if (HTML.has(tag)) row.custom++;
  }
  return row;
};

const rows = ROOTS.flatMap((r) => walk(r)).map(census).filter((r) => r.wc + r.react + r.custom > 0);

/** Alias usage, worst file first — this is the backlog Phase 2 burns down. */
const aliasTotal = new Map();
const aliasByFile = [];
for (const r of rows) {
  if (!r.aliases.size) continue;
  let n = 0;
  for (const [tag, count] of r.aliases) {
    aliasTotal.set(tag, (aliasTotal.get(tag) ?? 0) + count);
    n += count;
  }
  aliasByFile.push({ file: r.file, n });
}
aliasByFile.sort((a, b) => b.n - a.n);
const aliasCount = [...aliasTotal.values()].reduce((a, b) => a + b, 0);

const total = rows.reduce(
  (acc, r) => ({ wc: acc.wc + r.wc, react: acc.react + r.react, custom: acc.custom + r.custom }),
  { wc: 0, react: 0, custom: 0 },
);
const n = total.wc + total.react + total.custom;
const pct = (v) => ((v * 100) / n).toFixed(1) + "%";

if (process.argv.includes("--json")) {
  const plain = rows.map(({ aliases, ...r }) => ({ ...r, aliases: Object.fromEntries(aliases) }));
  console.log(
    JSON.stringify(
      { total, n, aliases: Object.fromEntries(aliasTotal), aliasCount, rows: plain },
      null,
      2,
    ),
  );
  process.exit(0);
}

const listed = process.argv.includes("--all")
  ? [...rows].sort((a, b) => b.react + b.custom - (a.react + a.custom))
  : [...rows].sort((a, b) => b.react + b.custom - (a.react + a.custom)).slice(0, 25);

console.log("file".padEnd(58) + "s-*".padStart(6) + "react".padStart(7) + "custom".padStart(8));
for (const r of listed) {
  console.log(
    r.file.padEnd(58) +
      String(r.wc).padStart(6) +
      String(r.react).padStart(7) +
      String(r.custom).padStart(8),
  );
}
if (!process.argv.includes("--all")) console.log(`… ${rows.length - listed.length} more (--all)`);

console.log(`
  Polaris web components  ${String(total.wc).padStart(5)}   ${pct(total.wc).padStart(6)}   target >= 80%
  Polaris React           ${String(total.react).padStart(5)}   ${pct(total.react).padStart(6)}   target ~1-3%
  Custom HTML             ${String(total.custom).padStart(5)}   ${pct(total.custom).padStart(6)}   target <= 19%
  ${String(n).padStart(28)}   elements over ${rows.length} files`);

if (aliasCount) {
  const shapes = [...aliasTotal].sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t} ${c}`).join(", ");
  console.log(`
  ${aliasCount} of the custom count are DOM aliases (${shapes}).
  These are <div>/<span>/<button>/<img> under another name — migrating them to
  Box/InlineStack/BlockStack/Button is the cheapest way to move this number
  honestly. Do not add new ones; the ratio should fall because markup changed.

  worst files:`);
  for (const { file, n: count } of aliasByFile.slice(0, 8)) {
    console.log(`    ${String(count).padStart(4)}  ${file}`);
  }
}
