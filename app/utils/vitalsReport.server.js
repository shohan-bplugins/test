// Weekly Core Web Vitals report for the embedded admin, built from WebVital
// rows (see app/utils/webVitals.client.js and app/routes/app.api.vitals.jsx).
// scripts/vitals-to-sheet.mjs reads the rows and writes what this module
// returns to a Google Sheet: a plain-language "Summary" tab and a "Details"
// tab with one row per page per week.
//
// The sheet is read by people who are not developers, so labels are plain
// words, times are in seconds, and every number gets a ✅ / ⚠️ / ❌ verdict.
//
// Pure functions only (no Prisma, no Google): everything here is unit-tested
// in tests/unit/vitalsReport.test.mjs.
//
// Numbers are p75 ("3 out of 4 visits were this fast or faster"), the same
// percentile Shopify and Google use. All shops are reported together.

export const METRICS = ["LCP", "INP", "CLS", "TTFB", "FCP"];

// Built for Shopify admin-performance limits (p75, ms; CLS unitless). Check
// them against the Partner Dashboard now and then: Shopify can change them.
export const LIMITS = { LCP: 2500, INP: 200, CLS: 0.1 };
// Google's "poor" line for the same metrics; between the two is "needs work".
export const POOR = { LCP: 4000, INP: 500, CLS: 0.25 };
// Share of visits with a good LCP that counts as a healthy page.
export const FAST_LOADS_TARGET = 75;
export const FAST_LOADS_POOR = 50;

export const ALL_PAGES = "All pages";

// Bangladesh has no daylight saving, so a fixed offset is exact.
export const REPORT_TZ_OFFSET_MS = 6 * 60 * 60 * 1000; // UTC+6, Asia/Dhaka
const DAY_MS = 24 * 60 * 60 * 1000;
const SATURDAY = 6;
const MONTHS = [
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

export const VERDICT = {
  good: "✅ Good",
  warn: "⚠️ Needs work",
  bad: "❌ Slow",
};

// Plain names for the metrics, used in the Details header, the Summary and
// the "Overall" column.
export const LABELS = {
  LCP: "Loading time",
  INP: "Click response",
  CLS: "Page jumping",
};

// Everyday columns first; then three for developers (a collapsed column
// group in the sheet); the last two are hidden bookkeeping: which week a row
// belongs to and what kind of row it is (see ROW_TYPES).
export const SHEET_HEADER = [
  "Period",
  "Screen",
  "Overall",
  "Loading time (sec)",
  "Click response (sec)",
  "Page jumping (score)",
  "Fast loads (%)",
  "Visits measured",
  "What slows it down",
  "Server time (sec)",
  "First content shown (sec)",
  "Page address",
  "Week",
  "Row type",
];
export const DEVELOPER_COLUMNS = [
  "Server time (sec)",
  "First content shown (sec)",
  "Page address",
];
export const HIDDEN_COLUMNS = ["Week", "Row type"];

// Details rows, in the order a week's block is written. The week row is the
// one line that shows; everything else is folded under it.
//   week         the whole week, all screens        (always visible)
//   week-screen  the whole week, one screen         (folded under the week)
//   day          one day, all screens               (folded under the week)
//   day-screen   one day, one screen                (folded under its day)
export const ROW_TYPES = ["week", "week-screen", "day", "day-screen"];
export const ROW_DEPTH = { week: 0, "week-screen": 1, day: 1, "day-screen": 2 };

/**
 * The last complete report week: Saturday 00:00 to the next Saturday 00:00,
 * Dhaka time, ending at or before `now`. Any run during the week reports the
 * same finished week, so a re-run (or a pm2 restart) can't write a half week.
 * `label` ("19 Dec – 25 Dec 2026") is what the sheet shows and what it uses
 * to tell weeks apart.
 */
export function reportWeek(now = new Date()) {
  const local = now.getTime() + REPORT_TZ_OFFSET_MS;
  const localMidnight = Math.floor(local / DAY_MS) * DAY_MS;
  const dow = new Date(localMidnight).getUTCDay();
  const endLocal = localMidnight - ((dow - SATURDAY + 7) % 7) * DAY_MS;
  const startLocal = endLocal - 7 * DAY_MS;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const startLabel = iso(startLocal);
  const endLabel = iso(endLocal - DAY_MS);
  return {
    start: new Date(startLocal - REPORT_TZ_OFFSET_MS),
    end: new Date(endLocal - REPORT_TZ_OFFSET_MS),
    startLabel,
    endLabel,
    label: weekLabel(startLabel, endLabel),
  };
}

/** How the unfinished current week is marked in the sheet. */
export const SO_FAR_PREFIX = "This week so far";
export const isSoFar = (label) => String(label || "").startsWith(SO_FAR_PREFIX);

/**
 * The week that is still going on: from the start of this week (Saturday,
 * Dhaka) up to `now`. Rewritten on every run, and replaced by the finished
 * week once it ends.
 */
export function currentWeek(now = new Date()) {
  const start = reportWeek(now).end;
  const startLabel = new Date(start.getTime() + REPORT_TZ_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
  const endLabel = new Date(now.getTime() + REPORT_TZ_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
  return {
    start,
    end: now,
    startLabel,
    endLabel,
    label: `${SO_FAR_PREFIX} (${weekLabel(startLabel, endLabel)})`,
    soFar: true,
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A custom report period from Dhaka calendar dates, both ends included:
 * customRange("2026-12-01", "2026-12-15"), or one day: customRange("2026-12-20").
 * Same shape as reportWeek(). Throws a plain-English error for bad input.
 */
export function customRange(from, to = from) {
  for (const d of [from, to]) {
    if (
      !ISO_DATE.test(String(d)) ||
      Number.isNaN(Date.parse(`${d}T00:00:00Z`)) ||
      new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d
    ) {
      throw new Error(
        `"${d}" is not a date. Use YYYY-MM-DD, for example 2026-12-20.`,
      );
    }
  }
  if (from > to)
    throw new Error(`The start date (${from}) is after the end date (${to}).`);
  const startLocal = Date.parse(`${from}T00:00:00Z`);
  const endLocal = Date.parse(`${to}T00:00:00Z`) + DAY_MS;
  return {
    start: new Date(startLocal - REPORT_TZ_OFFSET_MS),
    end: new Date(endLocal - REPORT_TZ_OFFSET_MS),
    startLabel: from,
    endLabel: to,
    label: from === to ? dayLabel(from) : weekLabel(from, to),
    days: Math.round((endLocal - startLocal) / DAY_MS),
  };
}

// Google Sheets stores a date as days since 30 Dec 1899.
const SHEETS_EPOCH_MS = Date.UTC(1899, 11, 30);

/** A Sheets date serial (e.g. 46376) → "2026-12-20"; null if it isn't one. */
export function serialToIso(serial) {
  if (typeof serial !== "number" || !Number.isFinite(serial) || serial < 1)
    return null;
  return new Date(SHEETS_EPOCH_MS + Math.floor(serial) * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** "2026-12-20" → its Sheets date serial. */
export function isoToSerial(iso) {
  return Math.round(
    (Date.parse(`${iso}T00:00:00Z`) - SHEETS_EPOCH_MS) / DAY_MS,
  );
}

/** Today's date in Dhaka, shifted by `days`, as "YYYY-MM-DD". */
export function dhakaDate(days = 0, now = new Date()) {
  return new Date(now.getTime() + REPORT_TZ_OFFSET_MS + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** "2026-12-20" → "20 Dec 2026". */
export function dayLabel(iso) {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

/** "2026-12-19", "2026-12-25" → "19 Dec – 25 Dec 2026" (both years when they differ). */
export function weekLabel(startIso, endIso) {
  const part = (iso) =>
    `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
  const y1 = startIso.slice(0, 4);
  const y2 = endIso.slice(0, 4);
  return y1 === y2
    ? `${part(startIso)} – ${part(endIso)} ${y2}`
    : `${part(startIso)} ${y1} – ${part(endIso)} ${y2}`;
}

/** Nearest-rank percentile (p in 0–1) of a list of numbers; null when empty. */
export function percentile(values, p) {
  const nums = values.filter(
    (v) => typeof v === "number" && Number.isFinite(v),
  );
  if (!nums.length) return null;
  nums.sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(p * nums.length));
  return nums[rank - 1];
}

const ID_SEGMENT =
  /^(?:[0-9a-f]{24}|\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|gid:.*)$/i;

/**
 * Group record-specific routes: /app/videos/66a1…f3 → /app/videos/:id, so
 * every video's edit page lands in one row instead of hundreds.
 */
export function normalizePath(path) {
  const p = String(path || "")
    .split(/[?#]/)[0]
    .trim();
  if (!p) return "(unknown)";
  const out = p
    .split("/")
    .map((seg) => (seg && ID_SEGMENT.test(seg) ? ":id" : seg))
    .join("/");
  return out.length > 1 ? out.replace(/\/+$/, "") : out;
}

// The admin's pages under the names merchants see in the app's nav.
const PAGE_NAMES = {
  "/app": "Home",
  "/app/videos": "Videos",
  "/app/videos/:id": "Edit a video",
  "/app/product-video": "Product videos",
  "/app/product-video/:id": "Edit a product video",
  "/app/customize/:id": "Customize player",
  "/app/analytics": "Analytics",
  "/app/documentation": "Documentation",
  "/app/setup": "Setup guide",
  "/app/pricing": "Pricing",
  "/app/language": "Language",
  "/app/SuccessBilling": "Billing confirmation",
};

/** "/app/videos/:id" → "Edit a video"; unknown routes get a readable fallback. */
export function friendlyPage(path) {
  if (path === ALL_PAGES) return ALL_PAGES;
  if (PAGE_NAMES[path]) return PAGE_NAMES[path];
  const words = String(path || "")
    .replace(/^\/app\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((seg) => (seg === ":id" ? "(one item)" : seg.replace(/[-_]+/g, " ")))
    .join(" › ");
  return words
    ? words.charAt(0).toUpperCase() + words.slice(1)
    : String(path || "Unknown page");
}

const LCP_PARTS = [
  ["ttfb", "server"],
  ["resourceLoadDelay", "load delay"],
  ["resourceLoadDuration", "load"],
  ["elementRenderDelay", "client render"],
];

// What each LCP part means, for the "What slows it down" column.
export const CAUSES = {
  server: "Server is slow to answer",
  "load delay": "Main content starts loading late",
  load: "Main content is heavy to download",
  "client render": "Page takes long to draw",
};

// What to do about it, for the Summary.
export const ADVICE = {
  server:
    "Most of the waiting happens before the page even starts: our server is slow to answer. A developer should speed up how these pages load their data (database queries and Shopify API calls).",
  "load delay":
    "The browser waits too long before it starts loading the page's main content. A developer should make it start loading earlier.",
  load: "The page's main content (an image or a big block) is heavy. A developer should make it smaller.",
  "client render":
    "The page arrives quickly but takes long to draw on screen. A developer should make the page's code lighter, so less runs when it first opens.",
};

/** Which of LCP's four phases is largest at the median, or "" if unknown. */
export function lcpBiggestPart(lcpRows) {
  let best = "";
  let bestValue = -Infinity;
  for (const [field, name] of LCP_PARTS) {
    const median = percentile(
      lcpRows.map((r) => r[field]),
      0.5,
    );
    if (median != null && median > bestValue) {
      bestValue = median;
      best = name;
    }
  }
  return best;
}

/** good | warn | bad for one metric value (ms, or unitless for CLS); null if no value. */
export function rate(metric, value) {
  if (value == null || !(metric in LIMITS)) return null;
  if (value > POOR[metric]) return "bad";
  if (value > LIMITS[metric]) return "warn";
  return "good";
}

/** good | warn | bad for a "fast loads" percentage. */
export function rateFastLoads(pct) {
  if (pct == null) return null;
  if (pct >= FAST_LOADS_TARGET) return "good";
  if (pct >= FAST_LOADS_POOR) return "warn";
  return "bad";
}

/** "✅ Good", or the worst verdict plus what caused it: "❌ Slow: Loading time". */
/** Shown when not one speed number could be measured. */
export const NO_VERDICT = "➖ Too few visits to judge";

export function overallVerdict(p75) {
  const rated = Object.keys(LIMITS).map((m) => [m, rate(m, p75[m])]);
  if (rated.every(([, r]) => r == null)) return NO_VERDICT;
  const worst = rated.some(([, r]) => r === "bad")
    ? "bad"
    : rated.some(([, r]) => r === "warn")
      ? "warn"
      : "good";
  if (worst === "good") return VERDICT.good;
  const which = rated
    .filter(([, r]) => r === "bad" || r === "warn")
    .map(([m]) => LABELS[m]);
  return `${VERDICT[worst]}: ${which.join(", ")}`;
}

function summarizeGroup(page, rows) {
  const byMetric = Object.fromEntries(METRICS.map((m) => [m, []]));
  for (const r of rows) byMetric[r.metric]?.push(r);

  const p75 = Object.fromEntries(
    METRICS.map((m) => [
      m,
      percentile(
        byMetric[m].map((r) => r.value),
        0.75,
      ),
    ]),
  );
  const lcp = byMetric.LCP;
  const rated = lcp.filter((r) => r.rating);

  return {
    page,
    p75,
    // Every page load reports TTFB and FCP early, so the largest per-metric
    // count is the best estimate of page loads in this group.
    samples: Math.max(...METRICS.map((m) => byMetric[m].length)),
    lcpGoodPct: rated.length
      ? Math.round(
          (rated.filter((r) => r.rating === "good").length / rated.length) *
            100,
        )
      : null,
    lcpBiggestPart: lcpBiggestPart(lcp),
    over: Object.keys(LIMITS).filter(
      (m) => p75[m] != null && p75[m] > LIMITS[m],
    ),
  };
}

/**
 * WebVital rows → one summary for all pages, then one per page (most visits
 * first). Pages with fewer than `minSamples` visits are left out: their
 * numbers say little. `maxPages` caps the per-page rows.
 */
export function summarizeVitals(rows, { minSamples = 20, maxPages = 25 } = {}) {
  const valid = rows.filter(
    (r) => METRICS.includes(r?.metric) && typeof r.value === "number",
  );
  if (!valid.length) return [];

  const byPage = new Map();
  for (const r of valid) {
    const key = normalizePath(r.path);
    if (!byPage.has(key)) byPage.set(key, []);
    byPage.get(key).push(r);
  }

  const pages = [...byPage]
    .map(([page, list]) => summarizeGroup(page, list))
    .filter((s) => s.samples >= minSamples)
    .sort((a, b) => b.samples - a.samples || a.page.localeCompare(b.page))
    .slice(0, maxPages);

  return [summarizeGroup(ALL_PAGES, valid), ...pages];
}

const sec = (ms) => (ms == null ? "" : Math.round(ms) / 1000);
const score = (v) => (v == null ? "" : Math.round(v * 1000) / 1000);

/** One Details row. Times in seconds. */
function detailRow(summary, { period, week, type }) {
  return [
    period,
    friendlyPage(summary.page),
    overallVerdict(summary.p75),
    sec(summary.p75.LCP),
    sec(summary.p75.INP),
    score(summary.p75.CLS),
    summary.lcpGoodPct ?? "",
    summary.samples,
    CAUSES[summary.lcpBiggestPart] || "",
    sec(summary.p75.TTFB),
    sec(summary.p75.FCP),
    summary.page === ALL_PAGES ? "" : summary.page,
    week,
    type,
  ];
}

/**
 * Summaries for one period → its "week" row (all pages) and "week-screen"
 * rows, in SHEET_HEADER order. Used for the Summary and Custom range tabs.
 */
export function toSheetRows(summaries, week) {
  return summaries.map((s) =>
    s.page === ALL_PAGES
      ? detailRow(s, { period: week.label, week: week.label, type: "week" })
      : detailRow(s, {
          period: "Whole week",
          week: week.label,
          type: "week-screen",
        }),
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-19" → "Sat 19 Dec". */
export function weekdayLabel(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAYS.at(d.getUTCDay())} ${d.getUTCDate()} ${MONTHS.at(d.getUTCMonth())}`;
}

/** The Dhaka calendar date a moment falls on, "YYYY-MM-DD". */
export function dhakaDay(date) {
  return new Date(new Date(date).getTime() + REPORT_TZ_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

/**
 * One week's block for the Details tab, from that week's raw WebVital rows
 * (each with createdAt): the week row, the week's screens, then each day
 * (oldest first) followed by that day's screens. Returns
 * [{ values, type, depth }]; values follow SHEET_HEADER.
 */
export function buildWeekBlock(
  rows,
  week,
  { minSamples = 20, minDaySamples = 5 } = {},
) {
  const block = [];
  const push = (summary, period, type) =>
    block.push({
      values: detailRow(summary, { period, week: week.label, type }),
      type,
      depth: ROW_DEPTH[type],
    });

  const whole = summarizeVitals(rows, { minSamples });
  if (!whole.length) return [];
  for (const s of whole) {
    if (s.page === ALL_PAGES) push(s, week.label, "week");
    else push(s, week.soFar ? "So far" : "Whole week", "week-screen");
  }

  const byDay = new Map();
  for (const r of rows) {
    if (!r.createdAt) continue;
    const day = dhakaDay(r.createdAt);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(r);
  }
  for (const day of [...byDay.keys()].sort()) {
    const daily = summarizeVitals(byDay.get(day), {
      minSamples: minDaySamples,
    });
    if (!daily.length) continue;
    const label = weekdayLabel(day);
    for (const s of daily) {
      if (s.page === ALL_PAGES) push(s, label, "day");
      else push(s, label, "day-screen");
    }
  }
  return block;
}

// ── Summary tab ─────────────────────────────────────────────────────────

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * Details rows (as read back from the sheet) → [{ label, all, pages }] per
 * week, in sheet order. Details keeps the newest week on top, so [0] is the
 * latest.
 */
export function groupWeeks(detailRows) {
  const i = (name) => SHEET_HEADER.indexOf(name);
  const weeks = [];
  for (const r of detailRows) {
    const type = r[i("Row type")];
    if (type !== "week" && type !== "week-screen") continue;
    const label = String(r[i("Week")] || "");
    // The unfinished week is not a week yet: Summary compares full weeks.
    if (!label || isSoFar(label)) continue;
    let w = weeks.find((x) => x.label === label);
    if (!w) {
      w = { label, all: null, pages: [] };
      weeks.push(w);
    }
    const row = {
      page: String(r[i("Screen")] ?? ""),
      overall: String(r[i("Overall")] || ""),
      lcp: num(r[i("Loading time (sec)")]),
      inp: num(r[i("Click response (sec)")]),
      cls: num(r[i("Page jumping (score)")]),
      visits: num(r[i("Visits measured")]),
      fast: num(r[i("Fast loads (%)")]),
      cause: String(r[i("What slows it down")] || ""),
    };
    if (type === "week") w.all = row;
    else w.pages.push(row);
  }
  return weeks;
}

function change(
  now,
  before,
  { unit, digits, noise, better = "faster", worse = "slower" },
) {
  if (now == null || before == null) return "First week";
  const diff = now - before;
  if (Math.abs(diff) < noise) return "About the same as last week";
  const amount = `${Math.abs(diff).toFixed(digits)}${unit}`;
  return diff < 0
    ? `🟢 ${amount} ${better} than last week`
    : `🔺 ${amount} ${worse} than last week`;
}

const verdictWord = (r) => (r ? VERDICT[r] : "No data");
const ms = (seconds) => (seconds == null ? null : seconds * 1000);
const LEVEL_ORDER = { bad: 0, warn: 1, good: 2 };

/** Up to `max` plain to-dos for the latest week, the worst first. */
export function buildActions(week, max = 5) {
  const items = [];
  for (const p of week.pages) {
    const lcp = rate("LCP", ms(p.lcp));
    const inp = rate("INP", ms(p.inp));
    const cls = rate("CLS", p.cls);
    if (lcp === "bad" || lcp === "warn") {
      items.push({
        level: lcp,
        weight: p.lcp,
        text: `Speed up the "${p.page}" screen: it takes ${p.lcp.toFixed(1)} s to load (target ${(LIMITS.LCP / 1000).toFixed(1)} s).${p.cause ? ` Main cause: ${p.cause.toLowerCase()}.` : ""}`,
      });
    }
    if (inp === "bad" || inp === "warn") {
      items.push({
        level: inp,
        weight: p.inp,
        text: `Make clicks faster on "${p.page}": it takes ${p.inp.toFixed(2)} s to react (target ${(LIMITS.INP / 1000).toFixed(1)} s).`,
      });
    }
    if (cls === "bad" || cls === "warn") {
      items.push({
        level: cls,
        weight: p.cls,
        text: `Stop "${p.page}" from jumping while it loads (score ${p.cls.toFixed(2)}, target ${LIMITS.CLS}).`,
      });
    }
  }
  return items
    .sort(
      (a, b) =>
        LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.weight - a.weight,
    )
    .slice(0, max)
    .map(({ level, text }) => ({ level, text }));
}

/**
 * Everything the Summary tab says, worked out from the Details rows: the
 * latest week, compared with the one before, plus a short history. Returns
 * plain values; the script lays them out and styles them.
 */
export function buildSummary(
  detailRows,
  { trendWeeks = 8, period = "this week" } = {},
) {
  const weeks = groupWeeks(detailRows);
  const latest = weeks[0];
  if (!latest?.all) return null;
  const prev = weeks[1]?.all || null;
  const a = latest.all;

  const lcpRate = rate("LCP", ms(a.lcp));
  const inpRate = rate("INP", ms(a.inp));
  const clsRate = rate("CLS", a.cls);
  const rates = [lcpRate, inpRate, clsRate];
  const level = rates.includes("bad")
    ? "bad"
    : rates.includes("warn")
      ? "warn"
      : "good";

  const headline = {
    good: `✅ The app is fast ${period}: everything is within Shopify's targets.`,
    warn: `⚠️ The app is a bit slower than Shopify's targets ${period}.`,
    bad: `❌ The app is too slow ${period}: it misses Shopify's targets.`,
  }[level];

  const detail =
    a.lcp == null
      ? `Not enough visits were measured ${period}.`
      : `Shopify wants app pages to load in ${(LIMITS.LCP / 1000).toFixed(1)} seconds or less. ` +
        `${period.charAt(0).toUpperCase()}${period.slice(1)}, most visits (3 out of 4) loaded within ${a.lcp.toFixed(1)} seconds.`;

  const cards = [
    {
      title: "Loading time",
      what: "How long a page takes to load",
      value: a.lcp,
      format: "seconds1",
      target: `Target: ${(LIMITS.LCP / 1000).toFixed(1)} s or less`,
      level: lcpRate,
      result: verdictWord(lcpRate),
      change: change(a.lcp, prev?.lcp, { unit: " s", digits: 1, noise: 0.05 }),
    },
    {
      title: "Click response",
      what: "How fast it reacts to a click",
      value: a.inp,
      format: "seconds2",
      target: `Target: ${(LIMITS.INP / 1000).toFixed(1)} s or less`,
      level: inpRate,
      result: verdictWord(inpRate),
      change: change(a.inp, prev?.inp, { unit: " s", digits: 2, noise: 0.01 }),
    },
    {
      title: "Page jumping",
      what: "How much things move while loading",
      value: a.cls,
      format: "score",
      target: `Target: ${LIMITS.CLS} or less`,
      level: clsRate,
      result: verdictWord(clsRate),
      change: change(a.cls, prev?.cls, {
        unit: "",
        digits: 2,
        noise: 0.01,
        better: "steadier",
        worse: "jumpier",
      }),
    },
  ];

  const basis =
    a.visits == null
      ? ""
      : `Based on ${a.visits.toLocaleString("en-US")} visits.` +
        (a.fast == null
          ? ""
          : ` ${a.fast}% of visits loaded fast (target: ${FAST_LOADS_TARGET}% or more).`);

  const screens = latest.pages
    .filter((p) => p.lcp != null)
    .sort((x, y) => y.lcp - x.lcp)
    .map((p) => {
      const r = rate("LCP", ms(p.lcp));
      return {
        page: p.page,
        lcp: p.lcp,
        level: r,
        result: verdictWord(r),
        cause: p.cause,
      };
    });

  const trend = weeks.slice(0, trendWeeks).map((w) => {
    const all = w.all || {};
    const lv = [
      rate("LCP", ms(all.lcp)),
      rate("INP", ms(all.inp)),
      rate("CLS", all.cls),
    ];
    const worst = lv.includes("bad")
      ? "bad"
      : lv.includes("warn")
        ? "warn"
        : lv.includes("good")
          ? "good"
          : null;
    return {
      week: w.label,
      lcp: all.lcp ?? null,
      inp: all.inp ?? null,
      cls: all.cls ?? null,
      level: worst,
      result: verdictWord(worst),
    };
  });

  const causeKey = Object.keys(CAUSES).find((k) => CAUSES[k] === a.cause);
  return {
    week: latest.label,
    previousWeek: weeks[1]?.label || null,
    level,
    headline,
    detail,
    cards,
    basis,
    actions: buildActions(latest),
    screens,
    trend,
    reason: a.cause || "Not enough detail this week",
    advice: causeKey
      ? ADVICE[causeKey]
      : "Not enough detail this week to say what slows the app down.",
  };
}
