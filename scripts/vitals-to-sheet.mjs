// Weekly app speed report (Core Web Vitals) → Google Sheet.
//
// Reads last week's WebVital rows (all shops together), works out p75 per
// metric for all pages and for each admin page (app/utils/vitalsReport.server.js),
// and writes two tabs:
//
//   Summary  plain-language overview of the latest week for anyone on the
//            team: a verdict, this week vs last week, the slowest pages and
//            what to do. Rebuilt on every run.
//   Details  one row per page per week, appended every week.
//
// pm2 runs it every day at 7am Dhaka time (ecosystem.config.cjs): it refreshes
// "This week so far" and, on Saturday, adds the week that just finished.
//
// The week is always the last COMPLETE Saturday–Friday week (Dhaka time), and
// a week already in Details is skipped, so running it again, or a pm2
// restart mid-week, never writes duplicate or half-week rows.
//
//   npm run vitals:sheet
//   npm run vitals:sheet -- --dry-run      # print, don't write
//   npm run vitals:sheet -- --force        # write even if the week is there
//   npm run vitals:sheet -- --style-only   # only rebuild Summary and restyle
//   npm run vitals:sheet -- --backfill     # add every complete week that has data
//
// Any day or date range (Bangladesh dates, both ends included). Written to a
// separate "Custom range" tab; Summary and Details are not touched:
//   npm run vitals:sheet -- --date=2026-12-20
//   npm run vitals:sheet -- --from=2026-12-01 --to=2026-12-15
//   (add --dry-run to only print it)
//
// Or pick the dates in the sheet: "Custom range" has a date picker and a
// "Make the report" checkbox at the top. pm2 runs this every minute with
// --watch-sheet; when the box is ticked it makes the report and unticks it.
//   npm run vitals:sheet -- --watch-sheet
//
// Needs (see .env.example):
//   GOOGLE_SHEET_ID              the id in the sheet's URL (/spreadsheets/d/<id>/edit)
//   GOOGLE_SERVICE_ACCOUNT_JSON  the service account's JSON key, inline or as a file path;
//                                share the sheet with its client_email as Editor
//   VITALS_SHEET_TAB             optional name for the Details tab, default "Details"

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { google } from "googleapis";
import {
  DEVELOPER_COLUMNS,
  HIDDEN_COLUMNS,
  ROW_DEPTH,
  currentWeek,
  isSoFar,
  buildWeekBlock,
  FAST_LOADS_POOR,
  FAST_LOADS_TARGET,
  LIMITS,
  POOR,
  SHEET_HEADER,
  buildSummary,
  customRange,
  dhakaDate,
  isoToSerial,
  reportWeek,
  serialToIso,
  summarizeVitals,
  toSheetRows,
} from "../app/utils/vitalsReport.server.js";

const DRY_RUN = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");
const STYLE_ONLY = process.argv.includes("--style-only");
const TAB = process.env.VITALS_SHEET_TAB || "Details";
const SUMMARY_TAB = "Summary";
const CUSTOM_TAB = "Custom range";
const arg = (name) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const WATCH = process.argv.includes("--watch-sheet");
const BACKFILL = process.argv.includes("--backfill");
const CUSTOM =
  arg("date") || arg("from") || arg("to")
    ? {
        from: arg("date") || arg("from") || arg("to"),
        to: arg("date") || arg("to") || arg("from"),
      }
    : null;
const BATCH = 5000;

// ── Data ────────────────────────────────────────────────────────────────

// What the report counts. The live app and the dev app write to the same
// database, and both are installed on test stores. Left out:
//   - rows the dev app sent (appEnv "development");
//   - rows from Partner development stores: marked devStore by the collector,
//     and every row of a shop that has ever been marked so (older rows of
//     that shop have no mark);
//   - rows from the stores listed in VITALS_DEV_SHOPS (comma separated), for
//     test stores that predate the marks.
const DEV_SHOPS = (process.env.VITALS_DEV_SHOPS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
let productionFilter;

async function productionOnly(prisma) {
  if (productionFilter) return productionFilter;
  const marked = await prisma.webVital.groupBy({
    by: ["shop"],
    where: { devStore: true },
  });
  const excluded = [...new Set([...DEV_SHOPS, ...marked.map((m) => m.shop)])];
  if (marked.length) {
    console.log(
      `[vitals-to-sheet] leaving out ${excluded.length} development store(s)`,
    );
  }
  productionFilter = {
    shop: { notIn: excluded },
    AND: [
      { OR: [{ appEnv: "production" }, { appEnv: { isSet: false } }] },
      { OR: [{ devStore: false }, { devStore: { isSet: false } }] },
    ],
  };
  return productionFilter;
}

async function loadRows(prisma, week) {
  const rows = [];
  let cursor;
  for (;;) {
    const page = await prisma.webVital.findMany({
      where: {
        createdAt: { gte: week.start, lt: week.end },
        ...(await productionOnly(prisma)),
      },
      select: {
        id: true,
        metric: true,
        value: true,
        rating: true,
        path: true,
        createdAt: true,
        ttfb: true,
        resourceLoadDelay: true,
        resourceLoadDuration: true,
        elementRenderDelay: true,
      },
      orderBy: { id: "asc" },
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    rows.push(...page);
    if (page.length < BATCH) return rows;
    cursor = page.at(-1).id;
  }
}

// ── Google ──────────────────────────────────────────────────────────────

function credentials() {
  const raw = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  if (raw.startsWith("{")) return JSON.parse(raw);
  // A relative path is taken from the project root, not the current folder,
  // so it works however pm2 (or a shell) starts the script.
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  return JSON.parse(readFileSync(path.resolve(root, raw), "utf8"));
}

async function sheetsClient() {
  const key = credentials();
  const auth = new google.auth.JWT({
    email: key.client_email,
    key: key.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}

const colLetter = (i) => String.fromCharCode(65 + i); // 0 → A (header < 26 columns)

// ── Look ────────────────────────────────────────────────────────────────

const rgb = (hex) => ({
  red: parseInt(hex.slice(1, 3), 16) / 255,
  green: parseInt(hex.slice(3, 5), 16) / 255,
  blue: parseInt(hex.slice(5, 7), 16) / 255,
});

// Kept in one place so a restyle is a one-line change.
const FONT = "Inter";
const MONO = "Roboto Mono";
const STYLE = {
  headerBg: rgb("#0F2742"),
  headerText: rgb("#FFFFFF"),
  accent: rgb("#3B82F6"),
  ink: rgb("#0F172A"),
  bandA: rgb("#FFFFFF"),
  bandB: rgb("#F6F8FB"),
  line: rgb("#E3E8EF"),
  divider: rgb("#B8C4D6"),
  allPagesBg: rgb("#E6EEFA"),
  sectionBg: rgb("#EEF2F7"),
  muted: rgb("#64748B"),
  good: { bg: rgb("#DCFCE7"), text: rgb("#166534") },
  warn: { bg: rgb("#FEF3C7"), text: rgb("#92400E") },
  bad: { bg: rgb("#FDE2E1"), text: rgb("#B42318") },
  summaryTab: rgb("#16A34A"),
  customTab: rgb("#7C3AED"),
  detailsTab: rgb("#3B82F6"),
};

const SECONDS1 = '0.0" s"';
const SECONDS2 = '0.00" s"';

// Details columns: width (px), number format, alignment, by header name.
const COLUMNS = {
  Period: { width: 280 },
  Screen: { width: 200 },
  Overall: { width: 440 },
  "Loading time (sec)": { width: 110, format: SECONDS1, align: "CENTER" },
  "Click response (sec)": { width: 110, format: SECONDS2, align: "CENTER" },
  "Page jumping (score)": { width: 110, format: "0.00", align: "CENTER" },
  "Server time (sec)": { width: 100, format: SECONDS1, align: "CENTER" },
  "First content shown (sec)": {
    width: 120,
    format: SECONDS1,
    align: "CENTER",
  },
  "Visits measured": {
    width: 100,
    format: "#,##0",
    align: "CENTER",
    muted: true,
  },
  "Fast loads (%)": { width: 100, format: '0"%"', align: "CENTER" },
  "What slows it down": { width: 250 },
  "Page address": { width: 190, mono: true, muted: true },
};

// Hover notes on the Details header, in plain words.
const NOTES = {
  Period:
    "The week (Saturday to Friday, Bangladesh time) or the day.\nClick + on the left of a week to see its screens and each day; + on a day shows that day's screens.",
  Screen: 'Which screen of the app. "All pages" is every screen together.',
  Overall:
    "✅ Good: within Shopify's targets.\n⚠️ Needs work: slower than the target.\n❌ Slow: much slower; fix first.",
  "Loading time (sec)": `How long the page takes to show its main content.\nTarget: ${LIMITS.LCP / 1000} s or less. Over ${POOR.LCP / 1000} s is slow.\n(Technical name: LCP)`,
  "Click response (sec)": `How fast the page reacts when you click something.\nTarget: ${LIMITS.INP / 1000} s or less. Over ${POOR.INP / 1000} s is slow.\n(Technical name: INP)`,
  "Page jumping (score)": `How much things move around while the page loads. Lower is better.\nTarget: ${LIMITS.CLS} or less. Over ${POOR.CLS} is bad.\n(Technical name: CLS)`,
  "Server time (sec)":
    "How long our server takes to start answering. Part of the loading time.\n(Technical name: TTFB)",
  "First content shown (sec)":
    "How long until anything at all appears on screen.\n(Technical name: FCP)",
  "Visits measured":
    "How many page visits these numbers come from. Screens with fewer than 20 are left out.",
  "Fast loads (%)": `Out of 100 visits, how many loaded fast. Target: ${FAST_LOADS_TARGET}% or more.`,
  "What slows it down":
    "The biggest part of the loading time. Fix this first.\nClick the + above the next columns to see the numbers for developers.",
  "Page address": "The screen's address inside the app, for developers.",
};

const col = (name) => SHEET_HEADER.indexOf(name);
const solid = (style, color) => ({ style, colorStyle: { rgbColor: color } });
const text = (extra = {}) => ({
  fontFamily: FONT,
  fontSize: 10,
  foregroundColor: STYLE.ink,
  bold: false,
  ...extra,
});

/** Details colour rules: three steps per speed number, the Overall verdict, a gradient for fast loads. */
function detailRules(sheetId) {
  const range = (c) => ({
    sheetId,
    startRowIndex: 1,
    startColumnIndex: c,
    endColumnIndex: c + 1,
  });
  const fmt = (level, bold = false) => ({
    backgroundColor: STYLE[level].bg,
    textFormat: { foregroundColor: STYLE[level].text, bold },
  });
  // Each rule goes in at index 0, so the LAST one added wins where two match.
  const rule = (c, type, value, format) => ({
    addConditionalFormatRule: {
      index: 0,
      rule: {
        ranges: [range(c)],
        booleanRule: {
          condition: { type, values: [{ userEnteredValue: String(value) }] },
          format,
        },
      },
    },
  });

  const requests = [];
  for (const [name, good, poor] of [
    ["Loading time (sec)", LIMITS.LCP / 1000, POOR.LCP / 1000],
    ["Click response (sec)", LIMITS.INP / 1000, POOR.INP / 1000],
    ["Page jumping (score)", LIMITS.CLS, POOR.CLS],
  ]) {
    requests.push(rule(col(name), "NUMBER_LESS_THAN_EQ", good, fmt("good")));
    requests.push(rule(col(name), "NUMBER_GREATER", good, fmt("warn", true)));
    requests.push(rule(col(name), "NUMBER_GREATER", poor, fmt("bad", true)));
  }
  requests.push(
    rule(col("Overall"), "TEXT_STARTS_WITH", "✅", fmt("good", true)),
  );
  requests.push(
    rule(col("Overall"), "TEXT_STARTS_WITH", "⚠️", fmt("warn", true)),
  );
  requests.push(
    rule(col("Overall"), "TEXT_STARTS_WITH", "❌", fmt("bad", true)),
  );
  requests.push({
    addConditionalFormatRule: {
      index: 0,
      rule: {
        ranges: [range(col("Fast loads (%)"))],
        gradientRule: {
          minpoint: {
            type: "NUMBER",
            value: "0",
            colorStyle: { rgbColor: rgb("#F8C9C5") },
          },
          midpoint: {
            type: "NUMBER",
            value: String(FAST_LOADS_POOR),
            colorStyle: { rgbColor: rgb("#FDECC8") },
          },
          maxpoint: {
            type: "NUMBER",
            value: "100",
            colorStyle: { rgbColor: rgb("#C9EFD5") },
          },
        },
      },
    },
  });
  return requests;
}

// ── Tabs ────────────────────────────────────────────────────────────────

/**
 * Make sure both tabs exist (Summary first) and Details has its header.
 * Returns their sheetIds and the weeks already in Details.
 */
async function prepareTabs(sheets, spreadsheetId) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties",
  });
  const find = (title) =>
    meta.data.sheets?.find((s) => s.properties?.title === title)?.properties;

  const add = [];
  if (!find(SUMMARY_TAB))
    add.push({ addSheet: { properties: { title: SUMMARY_TAB, index: 0 } } });
  if (!find(TAB))
    add.push({ addSheet: { properties: { title: TAB, index: 1 } } });
  const created = {};
  if (add.length) {
    const res = await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: add },
    });
    for (const r of res.data.replies)
      created[r.addSheet.properties.title] = r.addSheet.properties;
  }
  const summary = find(SUMMARY_TAB) || created[SUMMARY_TAB];
  const details = find(TAB) || created[TAB];

  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${TAB}'!A1:${colLetter(SHEET_HEADER.length - 1)}`,
  });
  const all = existing.data.values || [];
  const weekCol = col("Week");
  const typeCol = col("Row type");
  const weeks = new Set(
    all
      .slice(1)
      .filter((r) => r[typeCol] === "week")
      .map((r) => r[weekCol]),
  );
  // Sheet row indexes (0-based, header = 0) of the old "so far" rows.
  const soFarRows = all
    .map((r, i) => (i > 0 && isSoFar(r[weekCol]) ? i : -1))
    .filter((i) => i > 0);
  if (!all.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${TAB}'!A1:${colLetter(SHEET_HEADER.length - 1)}1`,
      valueInputOption: "RAW",
      requestBody: { values: [SHEET_HEADER] },
    });
  }

  return {
    summaryId: summary.sheetId,
    detailsId: details.sheetId,
    weeks,
    soFarRows,
  };
}

/**
 * Style Details. Safe to repeat: filter, colour rules and row groups are
 * replaced, the rest is set outright.
 *
 * Each week shows as ONE line (its "All pages" row, bold on a blue tint).
 * Under it, folded away: the week's screens and each day; under each day,
 * folded again: that day's screens. The + / − buttons sit on the left, at
 * the top of each group.
 */
async function styleDetails(sheets, spreadsheetId, sheetId) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields:
      "sheets(properties(sheetId),conditionalFormats,bandedRanges(bandedRangeId),columnGroups,rowGroups)",
  });
  const tab = meta.data.sheets.find((s) => s.properties.sheetId === sheetId);
  const typeLetter = colLetter(col("Row type"));
  const values = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${TAB}'!${typeLetter}:${typeLetter}`,
  });
  // types[r] = row type of sheet row r (0 = header).
  const types = (values.data.values || []).map((r) => r[0] || "");
  const width = SHEET_HEADER.length;
  const rowsEnd = Math.max(types.length, 1);
  const area = (r0, r1, c0 = 0, c1 = width) => ({
    sheetId,
    startRowIndex: r0,
    endRowIndex: r1,
    startColumnIndex: c0,
    endColumnIndex: c1,
  });
  const fmt = (range, f) => ({
    repeatCell: {
      range,
      cell: { userEnteredFormat: f },
      fields: `userEnteredFormat(${Object.keys(f).join(",")})`,
    },
  });

  const requests = [
    ...(tab.bandedRanges || []).map((b) => ({
      deleteBanding: { bandedRangeId: b.bandedRangeId },
    })),
    ...(tab.conditionalFormats || []).map(() => ({
      deleteConditionalFormatRule: { sheetId, index: 0 },
    })),
    // Old groups go first, deepest first, so the new ones start clean.
    ...[...(tab.rowGroups || []), ...(tab.columnGroups || [])]
      .sort((a, b) => (b.depth || 0) - (a.depth || 0))
      .map((g) => ({ deleteDimensionGroup: { range: g.range } })),
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          index: 1,
          tabColorStyle: { rgbColor: STYLE.detailsTab },
          gridProperties: {
            frozenRowCount: 1,
            frozenColumnCount: 2,
            hideGridlines: true,
            rowGroupControlAfter: false,
            columnGroupControlAfter: false,
          },
        },
        fields:
          "index,tabColorStyle,gridProperties.frozenRowCount,gridProperties.frozenColumnCount,gridProperties.hideGridlines,gridProperties.rowGroupControlAfter,gridProperties.columnGroupControlAfter",
      },
    },
    // Header.
    fmt(area(0, 1), {
      backgroundColor: STYLE.headerBg,
      horizontalAlignment: "CENTER",
      verticalAlignment: "MIDDLE",
      wrapStrategy: "WRAP",
      textFormat: text({ foregroundColor: STYLE.headerText, bold: true }),
    }),
    {
      updateCells: {
        start: { sheetId, rowIndex: 0, columnIndex: 0 },
        rows: [{ values: SHEET_HEADER.map((h) => ({ note: NOTES[h] || "" })) }],
        fields: "note",
      },
    },
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 1 },
        properties: { pixelSize: 48 },
        fields: "pixelSize",
      },
    },
    // Body baseline.
    fmt(
      { sheetId, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: width },
      {
        verticalAlignment: "MIDDLE",
        horizontalAlignment: "LEFT",
        textFormat: text(),
        backgroundColor: STYLE.bandA,
        borders: {},
        padding: { left: 8, right: 8, top: 2, bottom: 2 },
      },
    ),
    {
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "ROWS",
          startIndex: 1,
          endIndex: Math.max(types.length, 2),
        },
        properties: { pixelSize: 30 },
        fields: "pixelSize",
      },
    },
  ];

  for (const [name, c] of Object.entries(COLUMNS)) {
    const i = col(name);
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: i,
          endIndex: i + 1,
        },
        properties: { pixelSize: c.width },
        fields: "pixelSize",
      },
    });
    const f = {};
    if (c.format) f.numberFormat = { type: "NUMBER", pattern: c.format };
    if (c.align) f.horizontalAlignment = c.align;
    if (c.mono || c.muted) {
      f.textFormat = text({
        fontFamily: c.mono ? MONO : FONT,
        foregroundColor: c.muted ? STYLE.muted : STYLE.ink,
      });
    }
    if (Object.keys(f).length) {
      requests.push(
        fmt(
          {
            sheetId,
            startRowIndex: 1,
            startColumnIndex: i,
            endColumnIndex: i + 1,
          },
          f,
        ),
      );
    }
  }

  // Bookkeeping columns stay hidden.
  for (const name of HIDDEN_COLUMNS) {
    const i = col(name);
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: i,
          endIndex: i + 1,
        },
        properties: { hiddenByUser: true },
        fields: "hiddenByUser",
      },
    });
  }

  // Per-row look by type, indenting the first two columns by depth.
  const P = col("Period");
  const S = col("Screen");
  const indent = (r, depth, bold, color) =>
    fmt(area(r, r + 1, P, S + 1), {
      padding: { left: 8 + depth * 22, right: 8, top: 2, bottom: 2 },
      textFormat: text({ bold, foregroundColor: color }),
    });
  for (let r = 1; r < types.length; r += 1) {
    const type = types[r];
    if (type === "week") {
      requests.push(fmt(area(r, r + 1), { backgroundColor: STYLE.allPagesBg }));
      requests.push(indent(r, 0, true, STYLE.headerBg));
      requests.push(
        fmt(area(r, r + 1, 2, width), { textFormat: text({ bold: true }) }),
      );
      if (r > 1) {
        requests.push({
          updateBorders: {
            range: area(r, r + 1),
            top: solid("SOLID_MEDIUM", STYLE.headerBg),
          },
        });
      }
      requests.push({
        updateDimensionProperties: {
          range: { sheetId, dimension: "ROWS", startIndex: r, endIndex: r + 1 },
          properties: { pixelSize: 36 },
          fields: "pixelSize",
        },
      });
    } else if (type === "day") {
      requests.push(fmt(area(r, r + 1), { backgroundColor: STYLE.bandB }));
      requests.push(indent(r, 1, true, STYLE.ink));
    } else if (type === "week-screen" || type === "day-screen") {
      requests.push(indent(r, ROW_DEPTH[type], false, STYLE.ink));
      requests.push(
        fmt(area(r, r + 1, P, P + 1), {
          padding: {
            left: 8 + ROW_DEPTH[type] * 22,
            right: 8,
            top: 2,
            bottom: 2,
          },
          textFormat: text({ foregroundColor: STYLE.muted }),
        }),
      );
    }
  }

  // Folding: each week's rows under its week row; each day's screens under the day.
  const groups = [];
  for (let r = 1; r < types.length; r += 1) {
    if (types[r] === "week") {
      let end = r + 1;
      while (end < types.length && types[end] !== "week") end += 1;
      if (end > r + 1) groups.push({ start: r + 1, end });
    } else if (types[r] === "day") {
      let end = r + 1;
      while (end < types.length && types[end] === "day-screen") end += 1;
      if (end > r + 1) groups.push({ start: r + 1, end });
    }
  }
  for (const g of groups) {
    requests.push({
      addDimensionGroup: {
        range: {
          sheetId,
          dimension: "ROWS",
          startIndex: g.start,
          endIndex: g.end,
        },
      },
    });
  }

  // Hairlines and dividers.
  if (types.length > 1) {
    requests.push({
      updateBorders: {
        range: area(1, rowsEnd),
        innerHorizontal: solid("SOLID", STYLE.line),
        bottom: solid("SOLID", STYLE.divider),
      },
    });
    for (const c of [col("Overall"), col("What slows it down")]) {
      requests.push({
        updateBorders: {
          range: area(1, rowsEnd, c, c + 1),
          right: solid("SOLID", STYLE.divider),
        },
      });
    }
  }
  requests.push({
    updateBorders: {
      range: area(0, 1),
      bottom: solid("SOLID_THICK", STYLE.accent),
    },
  });
  requests.push(...detailRules(sheetId));

  // Developer columns: a collapsed column group.
  const devRange = {
    sheetId,
    dimension: "COLUMNS",
    startIndex: col(DEVELOPER_COLUMNS[0]),
    endIndex: col(DEVELOPER_COLUMNS.at(-1)) + 1,
  };
  requests.push({ addDimensionGroup: { range: devRange } });

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests },
  });

  // Close every group (a second call: groups must exist before they fold).
  const after = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets(properties(sheetId),rowGroups,columnGroups)",
  });
  const now = after.data.sheets.find((s) => s.properties.sheetId === sheetId);
  const fold = [...(now.rowGroups || []), ...(now.columnGroups || [])].map(
    (g) => ({
      updateDimensionGroup: {
        dimensionGroup: { range: g.range, depth: g.depth, collapsed: true },
        fields: "collapsed",
      },
    }),
  );
  if (fold.length) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: fold },
    });
  }
}

/**
 * The Summary tab's cells and their styles, from buildSummary()'s result.
 * Six equal columns; score cards take two each, tables merge where a cell
 * needs room.
 */
function summaryLayout(s, { custom = false } = {}) {
  const W = 6;
  const values = [];
  const styles = []; // { r, c0, c1, kind, level?, format? }
  const merges = []; // [r, c0, c1]
  const heights = {}; // r → px
  const row = (cells, opts = {}) => {
    const r = values.length;
    values.push([...cells, ...Array(Math.max(0, W - cells.length)).fill("")]);
    for (const m of opts.merges || (opts.merge ? [opts.merge] : []))
      merges.push([r, m[0], m[1]]);
    if (opts.kind)
      styles.push({ r, c0: 0, c1: W, kind: opts.kind, level: opts.level });
    if (opts.height) heights[r] = opts.height;
    return r;
  };
  const style = (r, c0, c1, kind, extra = {}) =>
    styles.push({ r, c0, c1, kind, ...extra });
  const gap = (h = 16) => row([], { height: h });
  const section = (title) =>
    row([title], { merge: [0, W], kind: "section", height: 34 });
  const pairs = [
    [0, 2],
    [2, 4],
    [4, 6],
  ];
  // Cells for one row of the three cards: values at columns 0, 2, 4.
  const cardRow = (pick) => {
    const cells = Array(W).fill("");
    s.cards.forEach((c, i) => {
      cells[i * 2] = pick(c);
    });
    return cells;
  };

  // 1. Title and the one-line answer.
  row([custom ? "App Speed Report: chosen dates" : "App Speed Report"], {
    merge: [0, W],
    kind: "title",
    height: 46,
  });
  const when = custom
    ? "Dates chosen in the boxes above"
    : "Full weeks are added every Saturday at 7am (Bangladesh time)";
  row([`${s.week}   ·   All stores together   ·   ${when}`], {
    merge: [0, W],
    kind: "subtitle",
    height: 24,
  });
  gap(12);
  row([s.headline], {
    merge: [0, W],
    kind: "headline",
    level: s.level,
    height: 48,
  });
  row([s.detail], { merge: [0, W], kind: "detail", height: 36 });
  gap();

  // 2. Score cards.
  section(custom ? "These dates at a glance" : "This week at a glance");
  gap(8);
  const top = row(
    cardRow((c) => c.title),
    { merges: pairs, height: 28 },
  );
  const what = row(
    cardRow((c) => c.what),
    { merges: pairs, height: 22 },
  );
  const big = row(
    cardRow((c) => c.value ?? "—"),
    { merges: pairs, height: 58 },
  );
  const target = row(
    cardRow((c) => c.target),
    { merges: pairs, height: 22 },
  );
  const verdict = row(
    cardRow((c) => c.result),
    { merges: pairs, height: 30 },
  );
  const delta = custom
    ? verdict
    : row(
        cardRow((c) => c.change),
        { merges: pairs, height: 26 },
      );
  s.cards.forEach((c, i) => {
    const [c0, c1] = pairs[i];
    style(top, c0, c1, "cardTitle");
    style(what, c0, c1, "cardWhat");
    style(big, c0, c1, "cardValue", { level: c.level, format: c.format });
    style(target, c0, c1, "cardWhat");
    style(verdict, c0, c1, "cardVerdict", { level: c.level });
    if (!custom)
      style(
        delta,
        c0,
        c1,
        c.change.startsWith("🟢")
          ? "cardChangeGood"
          : c.change.startsWith("🔺")
            ? "cardChangeBad"
            : "cardWhat",
      );
    styles.push({ r: top, r1: delta + 1, c0, c1, kind: "cardBox" });
  });
  if (s.basis) row([s.basis], { merge: [0, W], kind: "note", height: 28 });
  gap();

  // 3. To-do list.
  section("What to do next");
  if (s.actions.length) {
    s.actions.forEach((a, i) => {
      const r = row([`${i + 1}.  ${a.text}`], {
        merge: [0, W],
        kind: "action",
        height: 34,
      });
      style(r, 0, W, "actionMark", { level: a.level });
    });
  } else {
    row(["✅ Nothing to fix this week. Keep it up!"], {
      merge: [0, W],
      kind: "action",
      height: 34,
    });
  }
  row([`Why it is slow: ${s.reason}. ${s.advice}`], {
    merge: [0, W],
    kind: "note",
    height: 52,
  });
  gap();

  // 4. Every screen this week.
  section(
    custom
      ? "All screens on these dates (slowest first)"
      : "All screens this week (slowest first)",
  );
  if (s.screens.length) {
    row(["Screen", "", "Loading time", "Result", "What slows it down"], {
      kind: "tableHead",
      merges: [
        [0, 2],
        [4, 6],
      ],
      height: 30,
    });
    for (const p of s.screens) {
      const r = row([p.page, "", p.lcp, p.result, p.cause], {
        kind: "tableRow",
        merges: [
          [0, 2],
          [4, 6],
        ],
        height: 30,
      });
      style(r, 2, 3, "number", { format: "seconds1" });
      if (p.level) style(r, 3, 4, "verdict", { level: p.level });
    }
  } else {
    row(["Not enough visits per screen this week."], {
      merge: [0, W],
      kind: "note",
    });
  }
  gap();

  // 5. History (weekly report only).
  if (!custom) {
    section("Weekly history (newest first)");
    row(
      ["Week", "", "Loading time", "Click response", "Page jumping", "Result"],
      {
        kind: "tableHead",
        merges: [[0, 2]],
        height: 30,
      },
    );
    for (const t of s.trend) {
      const r = row(
        [t.week, "", t.lcp ?? "—", t.inp ?? "—", t.cls ?? "—", t.result],
        {
          kind: "tableRow",
          merges: [[0, 2]],
          height: 30,
        },
      );
      style(r, 2, 3, "number", { format: "seconds1" });
      style(r, 3, 4, "number", { format: "seconds2" });
      style(r, 4, 5, "number", { format: "score" });
      if (t.level) style(r, 5, 6, "verdict", { level: t.level });
    }
    gap();
  }

  // 6. Key.
  section("How to read this report");
  const legend = [
    ["✅ Good", "Within Shopify's target. Nothing to do.", "good"],
    ["⚠️ Needs work", "Slower than Shopify's target. Plan a fix.", "warn"],
    ["❌ Slow", "Much slower than the target. Fix this first.", "bad"],
    [
      "Most visits",
      "Numbers show what 3 out of 4 visits got, or better. Lower times are better.",
      null,
    ],
    [
      "Shopify's target",
      'Apps must stay within these to keep the "Built for Shopify" badge.',
      null,
    ],
    [
      "More detail",
      `The "${TAB}" tab has every screen for every week. Click + above its last columns for developer numbers.`,
      null,
    ],
  ];
  for (const [label, words, level] of legend) {
    const r = row([label, "", words], {
      kind: "legend",
      merges: [
        [0, 2],
        [2, W],
      ],
      height: 28,
    });
    if (level) style(r, 0, 2, "verdict", { level });
  }

  return { values, styles, merges, heights, width: W };
}

const SUMMARY_FORMATS = {
  seconds1: SECONDS1,
  seconds2: SECONDS2,
  score: "0.00",
  percent: '0"%"',
  count: "#,##0",
};

/**
 * Rebuild a summary-style tab: the weekly Summary from what is in Details,
 * or (custom) the "Custom range" tab from rows worked out for chosen dates.
 */
async function writeSummary(
  sheets,
  spreadsheetId,
  sheetId,
  { tabName = SUMMARY_TAB, rows, custom = false, offset = 0 } = {},
) {
  let detailRows = rows;
  if (!detailRows) {
    const details = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${TAB}'!A2:${colLetter(SHEET_HEADER.length - 1)}`,
      valueRenderOption: "UNFORMATTED_VALUE",
    });
    detailRows = details.data.values || [];
  }
  const s = buildSummary(detailRows, {
    period: custom ? "on these dates" : "this week",
  });
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets(properties(sheetId),merges)",
  });
  const tab = meta.data.sheets.find((x) => x.properties.sheetId === sheetId);

  // Start from a blank area: no values, merges, borders or formats. Rows
  // above `offset` (the date picker on "Custom range") are left alone.
  const below = { sheetId, startRowIndex: offset };
  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `'${tabName}'!A${offset + 1}:Z`,
  });
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        ...(tab.merges?.some((m) => (m.startRowIndex || 0) >= offset)
          ? [{ unmergeCells: { range: below } }]
          : []),
        {
          repeatCell: {
            range: below,
            cell: { userEnteredFormat: {} },
            fields: "userEnteredFormat",
          },
        },
      ],
    },
  });

  if (!s) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${tabName}'!A${offset + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            custom
              ? "No data for these dates."
              : "No data yet. The first report arrives on Saturday.",
          ],
        ],
      },
    });
    return;
  }

  const L = summaryLayout(s, { custom });
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${tabName}'!A${offset + 1}`,
    valueInputOption: "RAW",
    requestBody: { values: L.values },
  });

  const area = (r, c0 = 0, c1 = L.width, r1 = r + 1) => ({
    sheetId,
    startRowIndex: r + offset,
    endRowIndex: r1 + offset,
    startColumnIndex: c0,
    endColumnIndex: c1,
  });
  const fmt = (range, userEnteredFormat) => ({
    repeatCell: {
      range,
      cell: { userEnteredFormat },
      fields: `userEnteredFormat(${Object.keys(userEnteredFormat).join(",")})`,
    },
  });
  const pad = { left: 12, right: 12, top: 4, bottom: 4 };
  const center = { horizontalAlignment: "CENTER" };

  const requests = [
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          index: custom ? 2 : 0,
          tabColorStyle: {
            rgbColor: custom ? STYLE.customTab : STYLE.summaryTab,
          },
          gridProperties: {
            hideGridlines: true,
            frozenRowCount: 0,
            frozenColumnCount: 0,
          },
        },
        fields:
          "index,tabColorStyle,gridProperties.hideGridlines,gridProperties.frozenRowCount,gridProperties.frozenColumnCount",
      },
    },
    fmt(
      {
        sheetId,
        startRowIndex: offset,
        endRowIndex: offset + L.values.length + 5,
        startColumnIndex: 0,
        endColumnIndex: L.width,
      },
      {
        verticalAlignment: "MIDDLE",
        wrapStrategy: "WRAP",
        textFormat: text(),
        padding: pad,
      },
    ),
  ];

  for (let i = 0; i < L.width; i += 1) {
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: i,
          endIndex: i + 1,
        },
        properties: { pixelSize: 150 },
        fields: "pixelSize",
      },
    });
  }
  for (const [r, px] of Object.entries(L.heights)) {
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "ROWS",
          startIndex: Number(r) + offset,
          endIndex: Number(r) + offset + 1,
        },
        properties: { pixelSize: px },
        fields: "pixelSize",
      },
    });
  }
  for (const [r, c0, c1] of L.merges) {
    requests.push({
      mergeCells: { range: area(r, c0, c1), mergeType: "MERGE_ALL" },
    });
  }

  for (const st of L.styles) {
    const range = area(st.r, st.c0, st.c1);
    const lv = st.level ? STYLE[st.level] : null;
    switch (st.kind) {
      case "title":
        requests.push(
          fmt(range, {
            textFormat: text({
              fontSize: 22,
              bold: true,
              foregroundColor: STYLE.headerBg,
            }),
          }),
        );
        break;
      case "subtitle":
        requests.push(
          fmt(range, { textFormat: text({ foregroundColor: STYLE.muted }) }),
        );
        break;
      case "headline":
        requests.push(
          fmt(range, {
            backgroundColor: lv.bg,
            textFormat: text({
              fontSize: 14,
              bold: true,
              foregroundColor: lv.text,
            }),
          }),
        );
        requests.push({
          updateBorders: { range, left: solid("SOLID_THICK", lv.text) },
        });
        break;
      case "detail":
        requests.push(fmt(range, { textFormat: text({ fontSize: 11 }) }));
        break;
      case "note":
        requests.push(
          fmt(range, {
            textFormat: text({ foregroundColor: STYLE.muted, italic: true }),
          }),
        );
        break;
      case "section":
        requests.push(
          fmt(range, {
            backgroundColor: STYLE.sectionBg,
            textFormat: text({
              fontSize: 12,
              bold: true,
              foregroundColor: STYLE.headerBg,
            }),
          }),
        );
        requests.push({
          updateBorders: { range, left: solid("SOLID_THICK", STYLE.accent) },
        });
        break;
      case "cardTitle":
        requests.push(
          fmt(range, {
            ...center,
            textFormat: text({
              fontSize: 12,
              bold: true,
              foregroundColor: STYLE.headerBg,
            }),
          }),
        );
        break;
      case "cardWhat":
        requests.push(
          fmt(range, {
            ...center,
            textFormat: text({ foregroundColor: STYLE.muted }),
          }),
        );
        break;
      case "cardValue":
        requests.push(
          fmt(range, {
            ...center,
            numberFormat: {
              type: "NUMBER",
              pattern: SUMMARY_FORMATS[st.format] || "General",
            },
            textFormat: text({
              fontSize: 28,
              bold: true,
              foregroundColor: lv ? lv.text : STYLE.ink,
            }),
          }),
        );
        break;
      case "cardVerdict":
        requests.push(
          fmt(range, {
            ...center,
            backgroundColor: lv ? lv.bg : STYLE.sectionBg,
            textFormat: text({
              bold: true,
              foregroundColor: lv ? lv.text : STYLE.muted,
            }),
          }),
        );
        break;
      case "cardChangeGood":
        requests.push(
          fmt(range, {
            ...center,
            textFormat: text({ foregroundColor: STYLE.good.text }),
          }),
        );
        break;
      case "cardChangeBad":
        requests.push(
          fmt(range, {
            ...center,
            textFormat: text({ foregroundColor: STYLE.bad.text }),
          }),
        );
        break;
      case "cardBox":
        requests.push({
          updateBorders: {
            range: area(st.r, st.c0, st.c1, st.r1),
            top: solid("SOLID_MEDIUM", STYLE.divider),
            bottom: solid("SOLID_MEDIUM", STYLE.divider),
            left: solid("SOLID_MEDIUM", STYLE.divider),
            right: solid("SOLID_MEDIUM", STYLE.divider),
          },
        });
        break;
      case "action":
        requests.push(fmt(range, { textFormat: text({ fontSize: 11 }) }));
        requests.push({
          updateBorders: { range, bottom: solid("SOLID", STYLE.line) },
        });
        break;
      case "actionMark":
        requests.push({
          updateBorders: { range, left: solid("SOLID_THICK", lv.text) },
        });
        break;
      case "tableHead":
        requests.push(
          fmt(range, {
            ...center,
            backgroundColor: STYLE.headerBg,
            textFormat: text({ bold: true, foregroundColor: STYLE.headerText }),
          }),
        );
        requests.push(fmt(area(st.r, 0, 2), { horizontalAlignment: "LEFT" }));
        break;
      case "tableRow":
        requests.push(fmt(range, center));
        requests.push(
          fmt(area(st.r, 0, 2), {
            horizontalAlignment: "LEFT",
            textFormat: text({ bold: true }),
          }),
        );
        requests.push({
          updateBorders: { range, bottom: solid("SOLID", STYLE.line) },
        });
        break;
      case "legend":
        requests.push(
          fmt(area(st.r, 0, 2), { textFormat: text({ bold: true }) }),
        );
        requests.push(
          fmt(area(st.r, 2, L.width), {
            textFormat: text({ foregroundColor: STYLE.muted }),
          }),
        );
        break;
      case "number":
        requests.push(
          fmt(range, {
            numberFormat: {
              type: "NUMBER",
              pattern: SUMMARY_FORMATS[st.format] || "General",
            },
          }),
        );
        break;
      case "verdict":
        requests.push(
          fmt(range, {
            ...center,
            backgroundColor: lv.bg,
            textFormat: text({ bold: true, foregroundColor: lv.text }),
          }),
        );
        break;
      default:
        break;
    }
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests },
  });
}

// ── Run ─────────────────────────────────────────────────────────────────

// ── Custom range: date picker in the sheet ─────────────────────────────

const PANEL_TITLE = "Choose the dates you want to see";
const PANEL_ROWS = 6; // the report starts below these
const CELL = { from: "C2", to: "C3", go: "C4", status: "E4" };

/** The "Custom range" tab's sheetId, creating the tab and its date picker if needed. */
async function ensureCustomTab(sheets, spreadsheetId) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets(properties,merges)",
  });
  const found = meta.data.sheets?.find(
    (s) => s.properties?.title === CUSTOM_TAB,
  );
  let sheetId = found?.properties.sheetId;
  if (!found) {
    const res = await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          { addSheet: { properties: { title: CUSTOM_TAB, index: 2 } } },
        ],
      },
    });
    sheetId = res.data.replies[0].addSheet.properties.sheetId;
  }

  const a1 = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${CUSTOM_TAB}'!A1`,
  });
  if (a1.data.values?.[0]?.[0] === PANEL_TITLE) return sheetId;

  // No picker yet (new tab, or the old layout): start the tab fresh.
  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `'${CUSTOM_TAB}'`,
  });
  const whole = { sheetId };
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        ...(found?.merges?.length ? [{ unmergeCells: { range: whole } }] : []),
        {
          repeatCell: {
            range: whole,
            cell: { userEnteredFormat: {} },
            fields: "userEnteredFormat",
          },
        },
      ],
    },
  });

  // Last 7 full days as a starting point.
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${CUSTOM_TAB}'!A1:F5`,
    valueInputOption: "RAW",
    requestBody: {
      values: [
        [PANEL_TITLE, "", "", "", "", ""],
        [
          "Start date",
          "",
          isoToSerial(dhakaDate(-7)),
          "",
          "Click a date to open the calendar.",
          "",
        ],
        [
          "End date",
          "",
          isoToSerial(dhakaDate(-1)),
          "",
          "Bangladesh dates, both days included.",
          "",
        ],
        [
          "Make the report",
          "",
          false,
          "",
          "Tick the box to make the report.",
          "",
        ],
        [
          "Tick the box, wait about a minute, and the report below updates. The box unticks itself when it is done.",
          "",
          "",
          "",
          "",
          "",
        ],
      ],
    },
  });

  const area = (r, c0, c1) => ({
    sheetId,
    startRowIndex: r,
    endRowIndex: r + 1,
    startColumnIndex: c0,
    endColumnIndex: c1,
  });
  const fmt = (range, f) => ({
    repeatCell: {
      range,
      cell: { userEnteredFormat: f },
      fields: `userEnteredFormat(${Object.keys(f).join(",")})`,
    },
  });
  const box = solid("SOLID_MEDIUM", STYLE.accent);
  const requests = [
    fmt(
      {
        sheetId,
        startRowIndex: 0,
        endRowIndex: PANEL_ROWS,
        startColumnIndex: 0,
        endColumnIndex: 6,
      },
      {
        verticalAlignment: "MIDDLE",
        wrapStrategy: "WRAP",
        textFormat: text(),
        padding: { left: 12, right: 12, top: 2, bottom: 2 },
      },
    ),
    { mergeCells: { range: area(0, 0, 6), mergeType: "MERGE_ALL" } },
    { mergeCells: { range: area(4, 0, 6), mergeType: "MERGE_ALL" } },
    fmt(area(0, 0, 6), {
      backgroundColor: STYLE.headerBg,
      textFormat: text({
        fontSize: 13,
        bold: true,
        foregroundColor: STYLE.headerText,
      }),
    }),
    fmt(area(4, 0, 6), {
      textFormat: text({ italic: true, foregroundColor: STYLE.muted }),
    }),
  ];
  for (const r of [1, 2, 3]) {
    requests.push({
      mergeCells: { range: area(r, 0, 2), mergeType: "MERGE_ALL" },
    });
    requests.push({
      mergeCells: { range: area(r, 2, 4), mergeType: "MERGE_ALL" },
    });
    requests.push({
      mergeCells: { range: area(r, 4, 6), mergeType: "MERGE_ALL" },
    });
    requests.push(
      fmt(area(r, 0, 2), { textFormat: text({ bold: true, fontSize: 11 }) }),
    );
    requests.push(
      fmt(area(r, 4, 6), {
        textFormat: text({ foregroundColor: STYLE.muted }),
      }),
    );
    requests.push(
      fmt(area(r, 2, 4), {
        backgroundColor: rgb("#FFFFFF"),
        horizontalAlignment: "CENTER",
        textFormat: text({
          fontSize: 12,
          bold: true,
          foregroundColor: STYLE.headerBg,
        }),
      }),
    );
    requests.push({
      updateBorders: {
        range: area(r, 2, 4),
        top: box,
        bottom: box,
        left: box,
        right: box,
      },
    });
  }
  for (const r of [1, 2]) {
    requests.push(
      fmt(area(r, 2, 4), {
        numberFormat: { type: "DATE", pattern: "d mmm yyyy" },
      }),
    );
    requests.push({
      setDataValidation: {
        range: area(r, 2, 4),
        rule: {
          condition: { type: "DATE_IS_VALID" },
          inputMessage: "Pick a date from the calendar.",
          strict: true,
          showCustomUi: true,
        },
      },
    });
  }
  requests.push({
    setDataValidation: {
      range: area(3, 2, 4),
      rule: { condition: { type: "BOOLEAN" }, strict: true },
    },
  });
  for (const [r, px] of [
    [0, 40],
    [1, 34],
    [2, 34],
    [3, 34],
    [4, 28],
    [5, 16],
  ]) {
    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: r, endIndex: r + 1 },
        properties: { pixelSize: px },
        fields: "pixelSize",
      },
    });
  }
  for (let i = 0; i < 6; i += 1) {
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: i,
          endIndex: i + 1,
        },
        properties: { pixelSize: 150 },
        fields: "pixelSize",
      },
    });
  }
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests },
  });
  return sheetId;
}

async function readPanel(sheets, spreadsheetId) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${CUSTOM_TAB}'!C2:C4`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  const v = res.data.values || [];
  return {
    from: serialToIso(v[0]?.[0]),
    to: serialToIso(v[1]?.[0]),
    go: v[2]?.[0] === true,
  };
}

async function writePanel(sheets, spreadsheetId, { status, go, from, to }) {
  const data = [];
  const cell = (c) => `'${CUSTOM_TAB}'!${c}`;
  if (status != null)
    data.push({ range: cell(CELL.status), values: [[status]] });
  if (go != null) data.push({ range: cell(CELL.go), values: [[go]] });
  if (from)
    data.push({ range: cell(CELL.from), values: [[isoToSerial(from)]] });
  if (to) data.push({ range: cell(CELL.to), values: [[isoToSerial(to)]] });
  if (data.length) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: { valueInputOption: "RAW", data },
    });
  }
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "27 Dec, 3:20 pm" in Dhaka time. */
function stamp() {
  const d = new Date(Date.now() + 6 * 3600e3);
  const hh = d.getUTCHours();
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const month = MONTH_NAMES.at(d.getUTCMonth());
  return `${d.getUTCDate()} ${month}, ${hh % 12 || 12}:${mm} ${hh < 12 ? "am" : "pm"}`;
}

/** The Details-style rows for any period, from WebVital. */
async function customRows(range) {
  const prisma = new PrismaClient();
  let rows;
  let first;
  try {
    rows = await loadRows(prisma, range);
    first = await prisma.webVital.findFirst({
      where: await productionOnly(prisma),
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
  } finally {
    await prisma.$disconnect();
  }
  console.log(`[vitals-to-sheet] ${rows.length} WebVital row(s)`);
  const since =
    first && first.createdAt > range.start
      ? new Date(first.createdAt.getTime() + 6 * 3600e3)
          .toISOString()
          .slice(0, 10)
      : null;
  // Short periods have few visits per screen, so show screens from 5 visits.
  const out = toSheetRows(
    summarizeVitals(rows, { minSamples: range.days < 7 ? 5 : 20 }),
    range,
  );
  return { out, since };
}

/** Make the "Custom range" report for from–to (Dhaka dates, both included). */
async function makeCustomReport(sheets, spreadsheetId, sheetId, from, to) {
  const range = customRange(from, to);
  console.log(
    `[vitals-to-sheet] custom range ${range.label} (${range.days} day(s), Dhaka)`,
  );
  const { out, since } = await customRows(range);
  await writeSummary(sheets, spreadsheetId, sheetId, {
    tabName: CUSTOM_TAB,
    rows: out,
    custom: true,
    offset: PANEL_ROWS,
  });
  const note = since
    ? ` Speed data starts on ${since}, so earlier days are empty.`
    : "";
  await writePanel(sheets, spreadsheetId, {
    go: false,
    status: out.length
      ? `✅ Done: showing ${range.label} (made ${stamp()}).${note}`
      : `⚠️ No visits were measured on these dates.${note}`,
  });
  console.log(`[vitals-to-sheet] "${CUSTOM_TAB}" now shows ${range.label}`);
}

/** --date / --from / --to from the command line. */
async function runCustom() {
  const range = customRange(CUSTOM.from, CUSTOM.to);
  if (DRY_RUN) {
    const { out, since } = await customRows(range);
    if (since)
      console.log(
        `[vitals-to-sheet] note: speed data only exists from ${since}`,
      );
    console.table(
      out.map((r) => Object.fromEntries(SHEET_HEADER.map((h, i) => [h, r[i]]))),
    );
    return;
  }
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEET_ID is not set");
  const sheets = await sheetsClient();
  const sheetId = await ensureCustomTab(sheets, spreadsheetId);
  await writePanel(sheets, spreadsheetId, {
    from: range.startLabel,
    to: range.endLabel,
  });
  await makeCustomReport(
    sheets,
    spreadsheetId,
    sheetId,
    range.startLabel,
    range.endLabel,
  );
}

/** --watch-sheet: if the "Make the report" box is ticked, make it. pm2 runs this every minute. */
async function watchSheet() {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEET_ID is not set");
  const sheets = await sheetsClient();
  const sheetId = await ensureCustomTab(sheets, spreadsheetId);
  const panel = await readPanel(sheets, spreadsheetId);
  if (!panel.go) return;

  const refuse = (status) =>
    writePanel(sheets, spreadsheetId, { go: false, status });
  if (!panel.from || !panel.to) {
    return refuse(
      "❌ Pick both a start date and an end date, then tick the box again.",
    );
  }
  if (panel.from > panel.to) {
    return refuse(
      "❌ The start date is after the end date. Swap them and tick the box again.",
    );
  }
  if (panel.from > dhakaDate(0)) {
    return refuse(
      "❌ Those dates are in the future, so there is nothing to show yet.",
    );
  }

  await writePanel(sheets, spreadsheetId, {
    status: "⏳ Working on it… this takes about a minute.",
  });
  try {
    await makeCustomReport(
      sheets,
      spreadsheetId,
      sheetId,
      panel.from,
      panel.to,
    );
  } catch (err) {
    await refuse(
      "❌ Something went wrong. Tick the box to try again; if it keeps failing, tell a developer.",
    );
    throw err;
  }
}

/** The weeks to report: the last complete one, or (--backfill) every complete week with data. */
async function weeksToReport(prisma) {
  const latest = reportWeek();
  if (!BACKFILL) return [latest];
  const first = await prisma.webVital.findFirst({
    where: await productionOnly(prisma),
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  if (!first) return [];
  // reportWeek(t) is the last full week that ended before t, so stepping
  // back from each week's own start walks one week at a time.
  const list = [];
  for (let w = latest; w.end > first.createdAt; w = reportWeek(w.start)) {
    list.push(w);
  }
  return list; // newest first
}

async function main() {
  if (WATCH) return watchSheet();
  if (CUSTOM) return runCustom();

  // Each week's block: [{ week, rows }], newest week first.
  const blocks = [];
  if (!STYLE_ONLY) {
    const prisma = new PrismaClient();
    try {
      for (const week of await weeksToReport(prisma)) {
        const rows = await loadRows(prisma, week);
        const block = buildWeekBlock(rows, week).map((b) => b.values);
        console.log(
          `[vitals-to-sheet] week ${week.label}: ${rows.length} WebVital row(s), ${block.length} sheet row(s)`,
        );
        if (block.length) blocks.push({ week, rows: block });
      }
      // The week that is still going on, refreshed on every run.
      const now = currentWeek();
      const nowRows = await loadRows(prisma, now);
      const nowBlock = buildWeekBlock(nowRows, now, { minSamples: 5 }).map(
        (b) => b.values,
      );
      console.log(
        `[vitals-to-sheet] ${now.label}: ${nowRows.length} WebVital row(s), ${nowBlock.length} sheet row(s)`,
      );
      if (nowBlock.length) blocks.unshift({ week: now, rows: nowBlock });
    } finally {
      await prisma.$disconnect();
    }
  }

  if (DRY_RUN) {
    for (const b of blocks) {
      console.table(
        b.rows.map((r) =>
          Object.fromEntries(SHEET_HEADER.map((h, i) => [h, r[i]])),
        ),
      );
    }
    console.log(
      JSON.stringify(buildSummary(blocks.flatMap((b) => b.rows)), null, 2),
    );
    return;
  }

  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEET_ID is not set");
  const sheets = await sheetsClient();
  const { summaryId, detailsId, weeks, soFarRows } = await prepareTabs(
    sheets,
    spreadsheetId,
  );

  // Drop last run's "this week so far" rows; a fresh copy goes back on top.
  if (!STYLE_ONLY && soFarRows.length) {
    const ranges = [];
    for (const i of soFarRows) {
      const last = ranges.at(-1);
      if (last && last.end === i) last.end = i + 1;
      else ranges.push({ start: i, end: i + 1 });
    }
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: ranges.reverse().map((r) => ({
          deleteDimension: {
            range: {
              sheetId: detailsId,
              dimension: "ROWS",
              startIndex: r.start,
              endIndex: r.end,
            },
          },
        })),
      },
    });
  }

  const fresh = blocks.filter((b) => {
    if (b.week.soFar || !weeks.has(b.week.label) || FORCE) return true;
    console.log(
      `[vitals-to-sheet] ${b.week.label} is already in the sheet, skipping`,
    );
    return false;
  });
  const out = fresh.flatMap((b) => b.rows);

  if (STYLE_ONLY) {
    console.log("[vitals-to-sheet] restyling only");
  } else if (!out.length) {
    console.log("[vitals-to-sheet] nothing new to add");
  } else {
    // Newest week on top, right under the header.
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            insertDimension: {
              range: {
                sheetId: detailsId,
                dimension: "ROWS",
                startIndex: 1,
                endIndex: 1 + out.length,
              },
              inheritFromBefore: false,
            },
          },
        ],
      },
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${TAB}'!A2`,
      valueInputOption: "RAW",
      requestBody: { values: out },
    });
    console.log(
      `[vitals-to-sheet] added ${fresh.length} week(s), ${out.length} row(s) to "${TAB}"`,
    );
  }

  await styleDetails(sheets, spreadsheetId, detailsId);
  await writeSummary(sheets, spreadsheetId, summaryId);
  await ensureCustomTab(sheets, spreadsheetId);
  console.log(`[vitals-to-sheet] "${SUMMARY_TAB}" and "${TAB}" are up to date`);
}

main().catch((err) => {
  console.error("[vitals-to-sheet] failed:", err?.message || err);
  process.exitCode = 1;
});
