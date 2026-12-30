import { json } from "@remix-run/node";
import {
  CustomBox,
  CustomSpan,
  CustomButton,
} from "../utils/polarisWebComponents";
import {
  useLoaderData,
  useSearchParams,
  useNavigation,
  useNavigate,
  useRevalidator,
  useRouteError,
} from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import PageHeader from "../components/PageHeader/PageHeader";
import {
  Suspense,
  lazy,
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Box,
  Text,
  Badge,
  Button,
  Grid,
  InlineGrid,
  IndexTable,
  Combobox,
  Listbox,
  Icon,
  Spinner,
} from "@shopify/polaris";
import {
  SearchIcon,
  ChevronDownIcon,
  PlayCircleIcon,
  PersonIcon,
  ClockIcon,
  GlobeIcon,
  DesktopIcon,
  MobileIcon,
  LocationIcon,
  ChartVerticalIcon,
  ProductIcon,
  LockIcon,
  RefreshIcon,
  CartIcon,
  CursorIcon,
  CashDollarIcon,
} from "@shopify/polaris-icons";
import { ClientOnly } from "remix-utils/client-only";
import prisma from "../db.server";
import { isPaidCredits, isPaidPlanName } from "../utils/planLimits";
import { authenticate } from "../shopify.server";
import { countryName, flagEmoji } from "../utils/countries";
import { rankVideosByScore, formatWatchSeconds } from "../utils/topPlayerScore";
import AnalyticsDateRange from "../components/AnalyticsDateRange/AnalyticsDateRange";
import "../styles/styles.css";
import "../styles/analytics.css";
import { withVerifiedPlan } from "../utils/planSync.server";
import { countShopEvents, shopCurrency } from "../utils/shopEvents.server";
import { formatMoney } from "../utils/formatMoney";
import { getServerT } from "../i18n/i18n.server";
import { useLocale, useT } from "../i18n";
import { useGoBack } from "../utils/useGoBack";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { localeDir } from "../i18n/config";

const WorldMap = lazy(() => import("../components/WorldMap"));

// Brand accent — kept in sync with --app-primary in app/styles/variables.css.
// (Darker shade + bar tracks live in app/styles/analytics.css.)
const THEME = "#1a8d5a";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function parseDateParam(str) {
  if (!str || !DATE_RE.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setHours(0, 0, 0, 0);
  return isNaN(date.getTime()) ? null : date;
}
function fmtDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// The merchant's "today" as YYYY-MM-DD. The browser sends its timezone offset
// (`tzo`, minutes, as Date#getTimezoneOffset returns it) so the free "Today"
// view matches the merchant's calendar, not the server's. Offsets are capped at
// ±14h, so a forged value can only ever move "today" by a day.
function merchantToday(tzoParam) {
  const tzo = Number(tzoParam);
  if (tzoParam == null || tzoParam === "" || !Number.isFinite(tzo) || Math.abs(tzo) > 14 * 60) {
    return fmtDate(startOfToday());
  }
  return new Date(Date.now() - tzo * 60000).toISOString().slice(0, 10);
}

// The offset the browser stored on an earlier visit, so the first request of
// the next one already asks for the merchant's today. Null when there is none.
const TZ_COOKIE = "svp_tzo";
function timezoneCookie(request) {
  const match = (request.headers.get("Cookie") || "").match(
    new RegExp(`(?:^|;\\s*)${TZ_COOKIE}=(-?\\d{1,3})(?:;|$)`),
  );
  return match ? match[1] : null;
}

// Percentage change vs a previous value; null when there's no baseline.
function pctDelta(curr, prev) {
  if (!prev) return null;
  return Math.round(((curr - prev) / prev) * 100);
}

function groupBy(rows, field, { unknownLabel = "Unknown" } = {}) {
  const map = new Map();
  for (const r of rows) {
    const key = r[field] || unknownLabel;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
}

// Safe, fully-shaped payload used when the analytics queries fail for any
// reason — keeps the route rendering (with empty data) instead of throwing the
// whole embedded app into the "Application Error" boundary.
function emptyAnalyticsPayload(shop, isPro = false) {
  const today = startOfToday();
  const since = today; // same default range as the loader: Today
  return {
    isPro,
    unlocked: isPro,
    access: isPro ? "full" : "locked",
    shop: shop || "",
    scope: "all",
    since: fmtDate(since),
    until: fmtDate(today),
    rangeLabel: `${fmtDate(since)} → ${fmtDate(today)}`,
    selectedVideo: "all",
    selectedTitle: "All videos",
    videos: [],
    totalPlays: 0,
    addToCarts: 0,
    productClicks: 0,
    viewerRevenue: 0,
    currencyCode: null,
    uniqueVisitors: null,
    avgPlayTime: null,
    totalWatchHours: null,
    spanDays: 1,
    deltaPlays: null,
    deltaViewers: null,
    deltaWatch: null,
    topCountry: null,
    topDevice: null,
    byBrowser: [],
    byDevice: [],
    byOS: [],
    byCountry: [],
    unknownCountry: 0,
    byVideo: [],
    trend: [],
    loadError: true,
  };
}

// Collect every video id that is assigned to at least one product, by paging
// through the shop's products and reading the `bplugins.product_video`
// metafield (a single id or a JSON list). Used by the "Product Video" scope so
// analytics can be restricted to videos that actually appear on a product page.
async function collectAssignedVideoIds(admin, untitledLabel = "Untitled Product") {
  const assigned = new Map();
  let cursor = null;
  // Safety cap: 20 pages × 250 = 5,000 products.
  for (let page = 0; page < 20; page++) {
    const resp = await admin.graphql(
      `#graphql
      query AssignedVideos($after: String) {
        products(first: 250, after: $after) {
          edges {
            node {
              title
              metafield(namespace: "bplugins", key: "product_video") { value type }
            }
          }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { variables: { after: cursor } },
    );
    const r = await resp.json();
    const edges = r?.data?.products?.edges || [];

    const addId = (id, title) => {
      if (!id) return;
      const existing = assigned.get(id);
      assigned.set(id, existing ? `${existing}, ${title}` : title);
    };

    for (const e of edges) {
      const mf = e.node?.metafield;
      if (!mf?.value) continue;
      const title = e.node?.title || untitledLabel;
      if (mf.type && mf.type.startsWith("list.")) {
        try {
          const arr = JSON.parse(mf.value);
          if (Array.isArray(arr)) arr.forEach((x) => addId(x, title));
        } catch {
          /* ignore malformed metafield */
        }
      } else {
        addId(mf.value, title);
      }
    }
    const pi = r?.data?.products?.pageInfo;
    if (!pi?.hasNextPage) break;
    cursor = pi.endCursor;
  }
  return assigned;
}

// Base fields every running Prisma client knows about. `ipHash` is newer, so
// each reader falls back to a query without it (a dev server started before the
// schema change still has the old client until it restarts). Without this guard
// the query would throw and the whole loader would fall back to the locked view.
const PLAY_FIELDS = {
  videoId: true,
  videoTitle: true,
  visitorId: true,
  browser: true,
  os: true,
  device: true,
  country: true,
  watchedSeconds: true,
  createdAt: true,
};
async function readPlays(where) {
  const query = (select) =>
    prisma.videoPlay.findMany({
      where,
      select,
      orderBy: { createdAt: "desc" },
      take: 50000,
    });
  try {
    return await query({ ...PLAY_FIELDS, ipHash: true });
  } catch {
    return query(PLAY_FIELDS);
  }
}

// Previous equal-length window (immediately before the current one) so each
// headline KPI can show a period-over-period trend.
async function readPrevPlays(where, spanDays) {
  const since = where.createdAt.gte;
  const prevSince = new Date(since);
  prevSince.setDate(prevSince.getDate() - spanDays);
  const query = (select) =>
    prisma.videoPlay.findMany({
      where: { ...where, createdAt: { gte: prevSince, lt: since } },
      select,
      take: 50000,
    });
  try {
    return await query({ visitorId: true, ipHash: true, watchedSeconds: true });
  } catch {
    return query({ visitorId: true, watchedSeconds: true });
  }
}

// Starts a read now that is awaited later. The catch only stops Node from
// reporting a failure as unhandled in the meantime; awaiting it still throws.
function startRead(promise) {
  promise.catch(() => {});
  return promise;
}

export const loader = async ({ request }) => {
  // Keep authentication OUTSIDE the try below: Shopify performs auth via thrown
  // redirect Responses, which must propagate (not be swallowed as an error).
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  // Labels the loader bakes into data (fallback titles); everything else is
  // sent raw and formatted in the merchant's language on the client.
  const st = getServerT(request, "analytics");

  // Whether this shop is on a paid plan. Detected BEFORE the main try so that a
  // later failure while computing metrics can't silently downgrade a paying
  // merchant to "free" — the catch preserves this value. Detect three
  // independent ways; ANY one unlocks full analytics.
  let isPro = false;
  let proDebug = {};

  const url = new URL(request.url);

  // Date range: explicit since/until (YYYY-MM-DD), default "Today".
  // Every plan opens on "Today" (for Free, the one range they get in full).
  const todayStart = startOfToday();
  const today = merchantToday(
    url.searchParams.get("tzo") ?? timezoneCookie(request),
  );
  let sinceStart = parseDateParam(url.searchParams.get("since"));
  let untilStart = parseDateParam(url.searchParams.get("until"));
  if (!sinceStart || !untilStart || sinceStart > untilStart) {
    untilStart = parseDateParam(today) || todayStart;
    sinceStart = new Date(untilStart);
  }
  const dayOffset = (n) => {
    const d = parseDateParam(today) || new Date(todayStart);
    d.setDate(d.getDate() + n);
    return fmtDate(d);
  };
  const rangeIs = (since, until) =>
    fmtDate(sinceStart) === since && fmtDate(untilStart) === until;
  const isTodayRange = rangeIs(today, today);
  // Yesterday or Last 7 days: open to Free plans with fewer details.
  const isWeekRange =
    rangeIs(dayOffset(-1), dayOffset(-1)) || rangeIs(dayOffset(-6), today);
  const untilEnd = new Date(untilStart);
  untilEnd.setHours(23, 59, 59, 999);
  const spanDays = Math.round((untilStart - sinceStart) / 86400000) + 1;

  // Scope: "all" (every video) or "product" (only videos assigned to a product
  // via the product_video metafield). Drives both the selector list and the
  // play-event filter below.
  const scope =
    url.searchParams.get("scope") === "product" ? "product" : "all";

  // Everything below that doesn't depend on the plan is read while the plan is
  // being checked, so the page waits for the slowest read and not for the sum.
  // Nothing read here is sent unless the plan check allows it.

  // Video list for the selector (most recent first).
  const videosPromise = startRead(
    prisma.video.findMany({
      where: { shop },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
  );
  const currencyPromise = startRead(shopCurrency(admin));
  const assignedPromise =
    scope === "product"
      ? startRead(collectAssignedVideoIds(admin, st("untitledProduct")))
      : null;
  // With every video selected the filter is already known. Plays are read early
  // only for ranges every plan can open: for the rest a Free plan needs just a
  // count, not up to 50,000 rows.
  const dateWhere = { shop, createdAt: { gte: sinceStart, lte: untilEnd } };
  const knownFilter = scope === "all" && !url.searchParams.get("video");
  const openRange = isTodayRange || isWeekRange;
  const eventsPromise = knownFilter ? startRead(countShopEvents(dateWhere)) : null;
  const playsPromise =
    knownFilter && openRange ? startRead(readPlays(dateWhere)) : null;
  const prevPlaysPromise =
    knownFilter && openRange
      ? startRead(readPrevPlays(dateWhere, spanDays))
      : null;

  // (1) Credits on the Users record — the source of truth the rest of the app
  //     uses. The Free allowance lives in planLimits, not inlined here.
  //     findMany + some() so that
  //     duplicate user rows for the same shop can't return a stale "free" row.
  //     The stored plan is confirmed against Shopify billing first.
  let check = null;
  try {
    const verified = await withVerifiedPlan(admin, shop, () =>
      prisma.Users.findMany({
        where: { shop },
        select: { cardits: true, planId: true, chargeId: true },
      }),
    );
    check = verified.check;
    const dbUsers = verified.user;
    proDebug.users = dbUsers;
    if (dbUsers.some((u) => isPaidCredits(u?.cardits))) isPro = true;
  } catch (e) {
    proDebug.usersError = e.message;
  }

  // (2) Live Billing API — ask Shopify directly for any ACTIVE subscription
  //     whose name starts with "Pro" (covers "Pro", "Pro Plus", casing/spaces).
  //     The plan check has just asked the same question, so this only runs when
  //     that check could not get an answer.
  if (!isPro && isPaidPlanName(check?.subscription?.name)) isPro = true;
  if (!isPro && (!check || check.reason === "error")) {
    try {
      const r = await admin.graphql(
        `#graphql
        query ActiveSubscriptions {
          currentAppInstallation { activeSubscriptions { name status } }
        }`,
      );
      const j = await r.json();
      const active = j?.data?.currentAppInstallation?.activeSubscriptions || [];
      proDebug.activeSubscriptions = active;
      if (
        active.some((s) => s?.status === "ACTIVE" && isPaidPlanName(s?.name))
      ) {
        isPro = true;
      }
    } catch (e) {
      proDebug.subsError = e.message;
    }
  }

  // (3) Plans table lookup via the user's planId — last-resort match by name.
  if (!isPro) {
    try {
      const planIds = (proDebug.users || [])
        .map((u) => u?.planId)
        .filter(Boolean);
      if (planIds.length) {
        const plans = await prisma.Plans.findMany({
          where: { id: { in: planIds } },
          select: { name: true },
        });
        proDebug.plans = plans;
        if (plans.some((p) => isPaidPlanName(p?.name))) {
          isPro = true;
        }
      }
    } catch (e) {
      proDebug.plansError = e.message;
    }
  }

  // Temporary visibility: shows in server logs so we can confirm detection.
  console.log("[analytics] Pro detection", shop, "=>", isPro, proDebug);

  try {
    // What the range unlocks:
    //   "full"    — Pro (any range), or Free on Today
    //   "limited" — Free on Yesterday / Last 7 days: headline metrics, trend
    //               and top videos; audience breakdowns stay Pro
    //   "locked"  — Free on any other range: Total plays only
    let access = isPro || isTodayRange
      ? "full"
      : isWeekRange
        ? "limited"
        : "locked";
    // Product Video tab: free for Today only. On any other range it is Pro —
    // nothing for product videos (not even Total plays) is sent to Free plans.
    const productLocked = !isPro && scope === "product" && !isTodayRange;
    if (productLocked) access = "locked";
    const unlocked = access !== "locked";

    let videos = await videosPromise;

    // Under "Product Video" scope, narrow the universe to assigned videos only.
    // An empty map means no product has a video yet → every metric reads zero.
    let assignedMap = null;
    if (scope === "product") {
      try {
        assignedMap = await assignedPromise;
      } catch (e) {
        console.log(
          "[analytics] collectAssignedVideoIds FAILED",
          shop,
          e?.message,
        );
        assignedMap = new Map();
      }
      videos = videos
        .filter((v) => assignedMap.has(v.id))
        .map((v) => ({ ...v, title: assignedMap.get(v.id) }));
    }

    // Default to "All videos" (aggregates every video); a specific video is used
    // only when explicitly requested via the ?video=<id> param.
    const requested = url.searchParams.get("video");
    const validIds = new Set(videos.map((v) => v.id));
    const selectedVideo =
      requested && validIds.has(requested) ? requested : "all";

    // Restrict play events to the assigned-video set when no single video is
    // chosen under product scope.
    const scopeVideoFilter =
      scope === "product"
        ? { videoId: { in: [...(assignedMap?.keys() || [])] } }
        : {};

    const where = { ...dateWhere };
    if (selectedVideo !== "all") where.videoId = selectedVideo;
    else Object.assign(where, scopeVideoFilter);

    const selectedTitleFor = (id) =>
      id === "all"
        ? st("select.allVideos")
        : videos.find((v) => v.id === id)?.title || st("untitled");

    // Free plan outside "Today": return ONLY the Total plays headline. No other
    // metric is computed or sent — the locked cards render placeholders.
    if (!unlocked) {
      const [totalPlays, shopEvents, currencyCode] = await Promise.all([
        productLocked ? 0 : prisma.videoPlay.count({ where }),
        eventsPromise ?? countShopEvents(where),
        currencyPromise,
      ]);
      return json({
        isPro: false,
        unlocked: false,
        access,
        productLocked,
        isTodayRange,
        shop,
        scope,
        since: fmtDate(sinceStart),
        until: fmtDate(untilStart),
        rangeLabel: `${fmtDate(sinceStart)} → ${fmtDate(untilStart)}`,
        selectedVideo,
        selectedTitle: selectedTitleFor(selectedVideo),
        videos,
        totalPlays,
        ...shopEvents,
        currencyCode,
        uniqueVisitors: null,
        avgPlayTime: null,
        totalWatchHours: null,
        spanDays,
        deltaPlays: null,
        deltaViewers: null,
        deltaWatch: null,
        topCountry: null,
        topDevice: null,
        byBrowser: [],
        byDevice: [],
        byOS: [],
        byCountry: [],
        unknownCountry: 0,
        byVideo: [],
        trend: [],
      });
    }

    // Independent reads, so the page waits for the slowest one, not the sum.
    const [plays, prevPlaysRows, shopEvents, currencyCode] = await Promise.all([
      playsPromise ?? readPlays(where),
      prevPlaysPromise ?? readPrevPlays(where, spanDays),
      eventsPromise ?? countShopEvents(where),
      currencyPromise,
    ]);

    const totalPlays = plays.length;
    // A unique view is one distinct (device, network) pair: the persistent
    // visitorId identifies the device, the ipHash identifies the network. The
    // same device on a different network (e.g. after turning on a VPN) is a new
    // unique view. Rows missing both identifiers can't be attributed, so skip.
    const uniqueKey = (p) =>
      p.visitorId || p.ipHash ? `${p.visitorId || ""}|${p.ipHash || ""}` : null;
    const uniqueVisitors = new Set(plays.map(uniqueKey).filter(Boolean)).size;

    // Watch time: total seconds across all plays; average over plays that
    // actually reported a duration (so legacy rows with no data don't skew it).
    const totalWatchSeconds = plays.reduce(
      (sum, p) => sum + (p.watchedSeconds || 0),
      0,
    );
    const timedPlays = plays.filter((p) => (p.watchedSeconds || 0) > 0).length;
    const avgWatchSeconds = timedPlays ? totalWatchSeconds / timedPlays : 0;
    const totalWatchHours = totalWatchSeconds / 3600;

    const prevPlays = prevPlaysRows.length;
    const prevUnique = new Set(prevPlaysRows.map(uniqueKey).filter(Boolean))
      .size;
    const prevWatchSeconds = prevPlaysRows.reduce(
      (sum, p) => sum + (p.watchedSeconds || 0),
      0,
    );

    const byBrowser = groupBy(plays, "browser");
    const byDevice = groupBy(plays, "device");
    const byOS = groupBy(plays, "os");
    const byCountryRaw = groupBy(plays, "country", { unknownLabel: "ZZ" });
    const byCountry = byCountryRaw
      .filter((c) => c.key !== "ZZ")
      .map((c) => ({ code: c.key, count: c.count }));
    const unknownCountry = byCountryRaw.find((c) => c.key === "ZZ")?.count || 0;

    // Per-video breakdown (used for the "All videos" table).
    // Rank videos by the composite "top player" score (plays + unique viewers +
    // watch time), not by plays alone — see app/utils/topPlayerScore.js.
    const byVideo = rankVideosByScore(plays, (videoId, p) =>
      scope === "product" && assignedMap?.has(videoId)
        ? assignedMap.get(videoId)
        : p.videoTitle || st("untitled"),
    );

    // ── Trend buckets ────────────────────────────────────────────────────
    // Granularity follows the selected range, so every preset produces a shape
    // worth looking at:
    //
    //   Today / Yesterday -> 24 hourly bars
    //   up to 31 days     -> one bar per DAY
    //   up to 92 days     -> one bar per 15 DAYS
    //   up to 366 days    -> one bar per calendar MONTH
    //   longer (All time) -> one bar per calendar YEAR, the last 5 only
    //
    // The previous rule was a flat `spanDays / 31`, which gave All time
    // 315-day bars and collapsed a shop's whole history into the final one.
    // Each bucket is sent as raw dates/numbers (`kind` + fields below); the
    // page formats ticks, tooltips and the bucket note in the merchant's
    // language. `label` stays a stable, locale-free React key.
    const trend = [];
    // { unit: "hour" | "day" | "month" | "year", size } — "Each bar = …".
    let trendBucket = { unit: "day", size: 1 };
    // Set when the chart deliberately shows LESS than the selected range, so
    // the card can say so instead of quietly disagreeing with the KPIs.
    // { years: n } — "last n years".
    let trendWindow = null;

    const countIn = (from, to) =>
      plays.filter((p) => p.createdAt >= from && p.createdAt < to).length;

    if (spanDays <= 1) {
      trendBucket = { unit: "hour", size: 1 };
      for (let h = 0; h < 24; h++) {
        const from = new Date(sinceStart);
        from.setHours(h);
        const to = new Date(from);
        to.setHours(h + 1);
        const hh = String(h).padStart(2, "0");
        trend.push({
          kind: "hour",
          label: `${hh}h`,
          hour: h,
          count: countIn(from, to),
        });
      }
    } else if (spanDays > 366) {
      // Calendar years, capped at the five most recent. "All time" starts in
      // 2000, so without the cap 26 mostly-empty buckets crowd out the years
      // that actually have plays.
      trendBucket = { unit: "year", size: 1 };
      trendWindow = { years: 5 };
      const endYear = untilStart.getFullYear();
      for (let y = endYear - 4; y <= endYear; y++) {
        trend.push({
          kind: "year",
          label: String(y),
          year: y,
          count: countIn(new Date(y, 0, 1), new Date(y + 1, 0, 1)),
        });
      }
    } else if (spanDays > 92) {
      // Calendar months — aligned to real month boundaries, so a bar is "May",
      // not "a 30-day window that happens to start on the 12th".
      trendBucket = { unit: "month", size: 1 };
      const cursor = new Date(
        sinceStart.getFullYear(),
        sinceStart.getMonth(),
        1,
      );
      const lastMonth = new Date(
        untilStart.getFullYear(),
        untilStart.getMonth(),
        1,
      );
      while (cursor <= lastMonth) {
        const from = new Date(cursor);
        const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        // The year is only printed where it changes — on the first bar and
        // each January. Repeating it on all 13 ticks is what overflowed a
        // narrow card, and "Sep" is unambiguous once the reader has seen
        // which year the axis started in.
        const showsYear = trend.length === 0 || from.getMonth() === 0;
        trend.push({
          kind: "month",
          label: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}`,
          year: from.getFullYear(),
          month: from.getMonth(),
          showsYear,
          count: countIn(from, to),
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    } else {
      const bucketDays = spanDays <= 31 ? 1 : 15;
      trendBucket = { unit: "day", size: bucketDays };
      const cursor = new Date(sinceStart);
      while (cursor <= untilStart) {
        const from = new Date(cursor);
        const to = new Date(cursor);
        to.setDate(to.getDate() + bucketDays);
        // The bucket is [from, to), so its last day is `to` minus one, clamped
        // to untilStart — the final bucket usually runs past the end of the
        // selected range, and a tooltip must not claim unqueried days.
        const lastDay = new Date(
          Math.min(to.getTime() - 86400000, untilStart.getTime()),
        );
        // Every bucket is labelled, so a daily tick has to be narrow: 30 of
        // "08-27" will not fit across a card. The day number alone does, with
        // the month named on the first bar and at each month rollover so the
        // axis never loses its place.
        const isFirstBar = trend.length === 0;
        const startsMonth = from.getDate() === 1;
        trend.push({
          kind: "day",
          label: fmtDate(from),
          from: fmtDate(from),
          to: fmtDate(lastDay),
          bucketDays,
          showsMonth: isFirstBar || startsMonth,
          count: countIn(from, to),
        });
        cursor.setDate(cursor.getDate() + bucketDays);
      }
    }

    const selectedTitle = selectedTitleFor(selectedVideo);

    // Limited (Free, Yesterday / Last 7 days): the audience breakdowns are
    // not sent at all, so they can't be read from the response either.
    const limited = access === "limited";

    return json({
      isPro,
      unlocked: true,
      access,
      productLocked: false,
      isTodayRange,
      shop,
      scope,
      since: fmtDate(sinceStart),
      until: fmtDate(untilStart),
      rangeLabel: `${fmtDate(sinceStart)} → ${fmtDate(untilStart)}`,
      selectedVideo,
      selectedTitle,
      videos,
      totalPlays,
      ...shopEvents,
        currencyCode,
      uniqueVisitors,
      // Raw numbers; formatted for the merchant's locale on the client.
      avgPlayTime: avgWatchSeconds,
      totalWatchHours,
      spanDays,
      deltaPlays: pctDelta(totalPlays, prevPlays),
      deltaViewers: pctDelta(uniqueVisitors, prevUnique),
      deltaWatch: pctDelta(totalWatchSeconds, prevWatchSeconds),
      topCountry: limited ? null : byCountry[0]?.code || null,
      topDevice: limited ? null : byDevice[0]?.key || null,
      byBrowser: limited ? [] : byBrowser,
      byDevice: limited ? [] : byDevice,
      byOS: limited ? [] : byOS,
      byCountry: limited ? [] : byCountry,
      unknownCountry: limited ? 0 : unknownCountry,
      byVideo,
      trend,
      trendBucket,
      trendWindow,
    });
  } catch (error) {
    console.error("Analytics loader failed:", error);
    // Preserve the already-detected plan: a metrics-computation failure must
    // NOT downgrade a paying merchant to the locked "free" view.
    return json(emptyAnalyticsPayload(shop, isPro));
  }
};

/* ---------- Locale formatting ---------- */

function parseYmd(str) {
  const [y, m, d] = String(str).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function safeDateFormat(locale, options, date) {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}

// Tick (x-axis) and range (tooltip / table) labels for one trend bucket, in
// the merchant's language. Buckets arrive raw from the loader (see `kind`).
function trendLabels(bucket, t, locale) {
  const two = (n) =>
    new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(n);
  switch (bucket.kind) {
    case "hour": {
      const hh = two(bucket.hour);
      return {
        // All 24 are labelled, so only the first carries the unit — 24x"00h"
        // does not fit on a narrow card, 24x"00" does.
        tick: bucket.hour === 0 ? t("trend.firstHourTick", { hour: hh }) : hh,
        range: `${hh}:${two(0)} – ${two(bucket.hour + 1)}:${two(0)}`,
      };
    }
    case "year": {
      const y = safeDateFormat(
        locale,
        { year: "numeric" },
        new Date(bucket.year, 0, 1),
      );
      return { tick: y, range: y };
    }
    case "month": {
      const d = new Date(bucket.year, bucket.month, 1);
      return {
        tick: safeDateFormat(
          locale,
          bucket.showsYear
            ? { month: "short", year: "2-digit" }
            : { month: "short" },
          d,
        ),
        range: safeDateFormat(locale, { month: "short", year: "numeric" }, d),
      };
    }
    case "day": {
      const from = parseYmd(bucket.from);
      const to = parseYmd(bucket.to);
      const single = bucket.bucketDays === 1;
      let range;
      if (single) {
        range = safeDateFormat(locale, { dateStyle: "medium" }, from);
      } else {
        try {
          range = new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
          }).formatRange(from, to);
        } catch {
          range = `${bucket.from} → ${bucket.to}`;
        }
      }
      return {
        tick: single
          ? safeDateFormat(
              locale,
              bucket.showsMonth
                ? { month: "short", day: "numeric" }
                : { day: "numeric" },
              from,
            )
          : safeDateFormat(locale, { month: "numeric", day: "numeric" }, from),
        range,
      };
    }
    default:
      return { tick: bucket.tick ?? bucket.label, range: bucket.range ?? bucket.label };
  }
}

// "Each bar = …" for the loader's { unit, size }.
function trendBucketText(bucket, t) {
  switch (bucket?.unit) {
    case "hour":
      return t("trend.eachBarHour");
    case "month":
      return t("trend.eachBarMonth");
    case "year":
      return t("trend.eachBarYear");
    default:
      return t("trend.eachBarDays", { count: bucket?.size || 1 });
  }
}

// Watch hours: whole hours from 10 up, one decimal below ("12 h", "3.4 h").
function formatHours(hours, locale) {
  const digits = hours >= 10 ? 0 : 1;
  try {
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "hour",
      unitDisplay: "narrow",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(hours);
  } catch {
    return `${hours.toFixed(digits)} h`;
  }
}

/* ---------- UI pieces ---------- */

function SearchSelect({
  label,
  options,
  value,
  onChange,
  disabled,
  placeholder,
}) {
  const t = useT("analytics");
  const [selectedOption, setSelectedOption] = useState(value);
  const [inputValue, setInputValue] = useState("");
  const [optionsState, setOptionsState] = useState(options);

  useEffect(() => {
    setSelectedOption(value);
  }, [value]);

  useEffect(() => {
    setOptionsState(options);
  }, [options]);

  const updateText = useCallback(
    (val) => {
      setInputValue(val);
      if (val === "") {
        setOptionsState(options);
        return;
      }
      const filterRegex = new RegExp(val, "i");
      const resultOptions = options.filter((option) =>
        option.label.match(filterRegex),
      );
      setOptionsState(resultOptions);
    },
    [options],
  );

  const updateSelection = useCallback(
    (selected) => {
      setSelectedOption(selected);
      onChange(selected);
      setInputValue("");
    },
    [onChange],
  );

  const handleFocus = useCallback(() => {
    setInputValue("");
    setOptionsState(options);
  }, [options]);

  const optionsMarkup =
    optionsState.length > 0 ? (
      optionsState.map((option) => (
        <Listbox.Option
          key={option.value}
          value={option.value}
          selected={selectedOption === option.value}
          accessibilityLabel={option.label}
        >
          {option.label}
        </Listbox.Option>
      ))
    ) : (
      <Listbox.Loading accessibilityLabel={t("select.noMatches")} />
    );

  const displayValue =
    inputValue || options.find((o) => o.value === selectedOption)?.label || "";

  return (
    <BlockStack gap="100">
      <Text as="label" variant="bodyMd">
        {label}
      </Text>
      <Combobox
        activator={
          <Combobox.TextField
            prefix={<Icon source={SearchIcon} />}
            onChange={updateText}
            label={label}
            labelHidden
            value={displayValue}
            placeholder={placeholder ?? t("select.searchVideos")}
            autoComplete="off"
            disabled={disabled}
            onFocus={handleFocus}
          />
        }
      >
        {optionsState.length > 0 ? (
          <Listbox onSelect={updateSelection}>{optionsMarkup}</Listbox>
        ) : null}
      </Combobox>
    </BlockStack>
  );
}

const ProBadge = () => <Badge tone="info">PRO</Badge>;

// Client-side navigation to the Pricing page with an inline spinner while the
// redirect is in flight (the destination loader runs before the page swaps).
function UpgradeButton({ children }) {
  const t = useT("analytics");
  const navigate = useNavigate();
  const navigation = useNavigation();
  const [clicked, setClicked] = useState(false);
  const redirecting =
    clicked &&
    navigation.state === "loading" &&
    navigation.location?.pathname === "/app/pricing";

  const handleClick = useCallback(() => {
    if (redirecting) return;
    setClicked(true);
    navigate("/app/pricing");
  }, [redirecting, navigate]);

  return (
    <Button onClick={handleClick} loading={redirecting} variant="primary">
      {children ?? t("upgradeToPro")}
    </Button>
  );
}

function ProLock({ text }) {
  const t = useT("analytics");
  return (
    <BlockStack align="center" inlineAlign="center" gap="400">
      <Box paddingBlockStart="800" paddingBlockEnd="800">
        <BlockStack align="center" inlineAlign="center" gap="300">
          <Icon source={LockIcon} tone="base" />
          <Text as="p" tone="subdued">
            {text ?? t("proLock")}
          </Text>
          <UpgradeButton />
        </BlockStack>
      </Box>
    </BlockStack>
  );
}

function Kpi({ label, value, sub, icon, delta, locked, loading, title }) {
  const locale = useLocale();
  // While the page is loading (date/video change or reload) the numbers are
  // stale, so we hide them behind "—" until fresh data arrives.
  const muted = locked || loading;
  const dir =
    muted || delta == null
      ? null
      : delta > 0
        ? "up"
        : delta < 0
          ? "down"
          : "flat";
  return (
    <Card roundedAbove="sm">
      <BlockStack gap="400">
        <InlineStack align="space-between" blockAlign="start">
          <Box
            padding="200"
            borderRadius="200"
            background="bg-surface-secondary"
          >
            <Icon source={icon} tone="base" />
          </Box>
          {locked ? (
            <ProBadge />
          ) : (
            dir && (
              <Badge
                tone={
                  dir === "up" ? "success" : dir === "down" ? "critical" : "new"
                }
              >
                {dir === "up" ? "↑" : dir === "down" ? "↓" : "→"}{" "}
                {new Intl.NumberFormat(locale, { style: "percent" }).format(
                  Math.abs(delta) / 100,
                )}
              </Badge>
            )
          )}
        </InlineStack>
        <BlockStack gap="100">
          {/* Long values (e.g. money) must never spill out of the card: one
              line, cut with an ellipsis, full value on hover. */}
          <div
            className="svp-kpi-value"
            title={!muted && title ? title : undefined}
            style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            <Text variant="heading3xl" as="h2" truncate>
              {muted ? "—" : value}
            </Text>
          </div>
          <Text tone="subdued" as="p">
            {label}
          </Text>
        </BlockStack>
      </BlockStack>
    </Card>
  );
}

function StatList({ rows, formatLabel }) {
  const t = useT("analytics");
  const locale = useLocale();
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  if (!rows.length) return <Text tone="subdued">{t("noDataYet")}</Text>;
  const top = rows.slice(0, 8);
  const total = rows.reduce((sum, r) => sum + r.count, 0) || 1;
  const max = Math.max(...top.map((r) => r.count), 1);
  return (
    <BlockStack gap="300">
      {top.map((r) => {
        const share = Math.round((r.count / total) * 100);
        return (
          <BlockStack key={r.key} gap="100">
            <InlineStack align="space-between">
              <Text as="span">{formatLabel ? formatLabel(r.key) : r.key}</Text>
              <Text as="span" tone="subdued">
                {percent.format(share / 100)}
              </Text>
            </InlineStack>
            <CustomBox
              style={{
                width: "100%",
                height: "6px",
                backgroundColor: "var(--p-color-bg-surface-secondary)",
                borderRadius: "3px",
                overflow: "hidden",
              }}
            >
              <CustomBox
                style={{
                  width: `${Math.max(3, Math.round((r.count / max) * 100))}%`,
                  height: "100%",
                  backgroundColor: THEME,
                  borderRadius: "3px",
                }}
              />
            </CustomBox>
          </BlockStack>
        );
      })}
    </BlockStack>
  );
}

// Ranks videos by the composite "top player" score (plays + unique viewers +
// watch time) and crowns the #1. `rows` is data.byVideo — already scored and
// sorted in the loader (see app/utils/topPlayerScore.js). The bar reflects the
// composite score, so its length tracks the ranking, not just play count.
// `onView(videoId)` filters the whole page to that player.
function TopVideos({ rows, onView }) {
  const t = useT("analytics");
  const locale = useLocale();
  if (!rows.length) return <Text tone="subdued">{t("noPlaysYet")}</Text>;
  const top = rows.slice(0, 8);

  const resourceName = {
    singular: t("table.video", { count: 1 }),
    plural: t("table.video", { count: 2 }),
  };

  return (
    <IndexTable
      resourceName={resourceName}
      itemCount={top.length}
      headings={[
        { title: t("table.player") },
        { title: t("table.plays") },
        { title: t("table.viewers") },
        { title: t("table.watchTime") },
        { title: "" },
      ]}
      selectable={false}
    >
      {top.map((r, index) => (
        <IndexTable.Row id={r.videoId} key={r.videoId} position={index}>
          <IndexTable.Cell>
            <InlineStack gap="200" blockAlign="center">
              <Text as="span" fontWeight="bold">
                {index === 0 ? "🏆" : index + 1}
              </Text>
              <Text as="span" fontWeight="bold">
                {r.title || t("untitled")}
              </Text>
              {index === 0 && <Badge tone="success">{t("table.top")}</Badge>}
            </InlineStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <BlockStack gap="100">
              <Text as="span" fontWeight="bold">
                {r.plays.toLocaleString(locale)}
              </Text>
              <Text as="span" tone="subdued">
                {t("table.playUnit", { count: r.plays })}
              </Text>
            </BlockStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <BlockStack gap="100">
              <Text as="span" fontWeight="bold">
                {r.unique.toLocaleString(locale)}
              </Text>
              <Text as="span" tone="subdued">
                {t("table.viewerUnit", { count: r.unique })}
              </Text>
            </BlockStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <BlockStack gap="100">
              <Text as="span" fontWeight="bold">
                {formatWatchSeconds(r.watchSeconds, locale)}
              </Text>
              <Text as="span" tone="subdued">
                {t("table.watchTimeUnit")}
              </Text>
            </BlockStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            {onView && (
              <Button onClick={() => onView(r.videoId)} variant="plain">
                {t("table.viewDetails")}
              </Button>
            )}
          </IndexTable.Cell>
        </IndexTable.Row>
      ))}
    </IndexTable>
  );
}

function SectionCard({ title, action, children, icon, locked }) {
  return (
    <CustomBox className="stretch-card">
      <Card roundedAbove="sm">
        <BlockStack gap="400">
          <InlineStack align="space-between" blockAlign="center">
            <InlineStack gap="300" blockAlign="center">
              {icon && <Icon source={icon} tone="base" />}
              <Text variant="headingMd" as="h3">
                {title}
              </Text>
            </InlineStack>
            {locked ? <ProBadge /> : action}
          </InlineStack>
          <Box>{locked ? <ProLock /> : children}</Box>
        </BlockStack>
      </Card>
    </CustomBox>
  );
}

export default function Analytics() {
  const t = useT("analytics");
  const tNav = useT("nav");
  const tc = useT("common");
  const tDate = useT("dateRange");
  const locale = useLocale();
  const isRtl = localeDir(locale) === "rtl";
  const data = useLoaderData();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const goBack = useGoBack();
  const revalidator = useRevalidator();
  const loading =
    navigation.state === "loading" || revalidator.state === "loading";

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next);
  };

  // Switching scope resets the video selector, since the valid video list
  // differs between "all" and "product".
  const setScope = (value) => {
    if ((data.scope || "all") === value) return;
    const next = new URLSearchParams(searchParams);
    next.set("scope", value);
    next.delete("video");
    setSearchParams(next);
  };

  const applyRange = ({ since, until }) => {
    const next = new URLSearchParams(searchParams);
    next.set("since", since);
    next.set("until", until);
    // Lets the server tell "Today" (free in full) by the merchant's calendar.
    next.set("tzo", String(new Date().getTimezoneOffset()));
    setSearchParams(next);
  };

  // A load without a timezone in its URL uses the cookie from an earlier visit
  // or, failing that, the server's own clock to decide what "today" is. Only
  // when that turns out to be a different day than the browser's is the page
  // re-asked with the real offset, so the default Today view (and Free's
  // unlocked Today) is the merchant's. The usual load fetches everything once.
  useEffect(() => {
    const tzo = String(new Date().getTimezoneOffset());
    // Partitioned + SameSite=None: the app runs in the admin's cross-site
    // iframe (same attributes as the language cookie, see i18n.server.js).
    document.cookie = `${TZ_COOKIE}=${tzo}; Path=/; Max-Age=31536000; SameSite=None; Secure; Partitioned`;
    if (searchParams.has("tzo")) return;
    const today = fmtDate(new Date());
    if (
      !searchParams.has("since") &&
      data.since === today &&
      data.until === today
    ) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set("tzo", tzo);
    if (!searchParams.has("since")) {
      next.set("since", today);
      next.set("until", today);
    }
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, data.since, data.until]);

  // Pro: everything. Free: everything for Today; headline metrics, trend and
  // top videos for Yesterday / Last 7 days; Total plays only otherwise.
  const access = data.access ?? (data.isPro ? "full" : "locked");
  const locked = access === "locked";
  // Audience breakdowns (countries, browsers, devices, OS) need full access.
  const breakdownLocked = access !== "full";
  // Free plans: the Product Video tab is free for Today only, Pro otherwise.
  const productLocked = Boolean(data.productLocked);
  const productTabIsPro = !data.isPro && !data.isTodayRange;
  const scope = data.scope === "product" ? "product" : "all";

  const videoOptions = [
    {
      label:
        scope === "product"
          ? t("select.allProducts")
          : t("select.allVideos"),
      value: "all",
    },
    ...data.videos.map((v) => ({
      label: v.title || t("untitled"),
      value: v.id,
    })),
  ];
  const maxTrend = Math.max(1, ...data.trend.map((b) => b.count));
  const trendTotal = data.trend.reduce((sum, b) => sum + b.count, 0);
  // Bar heights are scaled to `maxTrend`, so a 3-play peak and a 30,000-play
  // peak draw identically. Naming the bucket width and the peak is what makes
  // the shape readable — without them the chart is decoration. The loader
  // picks the bucketing; the wording is translated here.
  const trendBucketLabel = trendBucketText(data.trendBucket, t);
  const trendWindowNote = data.trendWindow?.years
    ? t("trend.lastYears", { count: data.trendWindow.years })
    : null;
  // Localized tick + range text for every bucket.
  const trendText = data.trend.map((b) => trendLabels(b, t, locale));
  // Breakdown keys are stored raw ("Unknown", "Desktop"…); only the display
  // is translated. Browser and OS names are product names and stay as-is.
  const labelUnknown = (key) => (key === "Unknown" ? t("unknown") : key);
  const deviceLabel = (key) =>
    ["Desktop", "Mobile", "Tablet"].includes(key)
      ? t(`device.${key}`)
      : labelUnknown(key);
  // Which bar the pointer or keyboard focus is on, for the tooltip.
  const [hoverBar, setHoverBar] = useState(null);
  // A tooltip must never be the ONLY way to read a value, so every bucket is
  // also available as plain text.
  const [showTrendTable, setShowTrendTable] = useState(false);

  const countryRows = data.byCountry.slice(0, 8);
  const countriesReached = data.byCountry.length;

  const mapSpinner = (
    <Box padding="800">
      <InlineStack align="center">
        <Spinner accessibilityLabel={t("loadingMap")} size="large" />
      </InlineStack>
    </Box>
  );

  const pageActions = (
    <Button
      icon={RefreshIcon}
      onClick={() => revalidator.revalidate()}
      disabled={revalidator.state === "loading"}
      loading={revalidator.state === "loading"}
    >
      {t("reload")}
    </Button>
  );

  return (
    <Page
      backAction={{
        content: tc("back"),
        onAction: goBack,
      }}
      title={tNav("analytics")}
      subtitle={t("subtitle")}
      primaryAction={pageActions}
    >
      <AppTitleBar title={tNav("analytics")} />
      <Layout>
        <Layout.Section>
          <BlockStack gap="500">
            {/* Scope selector */}
            <Grid>
              <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 6, xl: 6 }}>
                <CustomBox
                  onClick={() => setScope("all")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setScope("all");
                    }
                  }}
                  style={{
                    cursor: loading ? "default" : "pointer",
                    opacity: loading ? 0.7 : 1,
                    border:
                      scope === "all"
                        ? `2px solid ${THEME}`
                        : "1px solid var(--p-color-border)",
                    borderRadius: "var(--p-border-radius-300)",
                    padding: "var(--p-space-400)",
                    backgroundColor:
                      scope === "all"
                        ? "var(--p-color-bg-surface-secondary-active)"
                        : "var(--p-color-bg-surface)",
                    height: "100%",
                    outline: "none",
                  }}
                >
                  <InlineStack
                    blockAlign="center"
                    align="space-between"
                    wrap={false}
                  >
                    <InlineStack gap="400" blockAlign="center" wrap={false}>
                      <Icon
                        source={ChartVerticalIcon}
                        tone={scope === "all" ? "success" : "base"}
                      />
                      <BlockStack gap="100">
                        <Text as="h3" variant="headingSm">
                          {t("scope.allTitle")}
                        </Text>
                        <Text as="p" tone="subdued">
                          {t("scope.allDescription")}
                        </Text>
                      </BlockStack>
                    </InlineStack>
                    {scope === "all" && <Badge tone="success">{t("active")}</Badge>}
                  </InlineStack>
                </CustomBox>
              </Grid.Cell>
              <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 6, xl: 6 }}>
                <CustomBox
                  onClick={() => setScope("product")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setScope("product");
                    }
                  }}
                  style={{
                    cursor: loading ? "default" : "pointer",
                    opacity: loading ? 0.7 : 1,
                    border:
                      scope === "product"
                        ? `2px solid ${THEME}`
                        : "1px solid var(--p-color-border)",
                    borderRadius: "var(--p-border-radius-300)",
                    padding: "var(--p-space-400)",
                    backgroundColor:
                      scope === "product"
                        ? "var(--p-color-bg-surface-secondary-active)"
                        : "var(--p-color-bg-surface)",
                    height: "100%",
                    outline: "none",
                  }}
                >
                  <InlineStack
                    blockAlign="center"
                    align="space-between"
                    wrap={false}
                  >
                    <InlineStack gap="400" blockAlign="center" wrap={false}>
                      <Icon
                        source={ProductIcon}
                        tone={scope === "product" ? "success" : "base"}
                      />
                      <BlockStack gap="100">
                        <Text as="h3" variant="headingSm">
                          {tNav("productVideo")}
                        </Text>
                        <Text as="p" tone="subdued">
                          {data.isPro
                            ? t("scope.productDescription")
                            : t("scope.productDescriptionFree")}
                        </Text>
                      </BlockStack>
                    </InlineStack>
                    <InlineStack gap="200" wrap={false}>
                      {productTabIsPro && <ProBadge />}
                      {scope === "product" && (
                        <Badge tone="success">{t("active")}</Badge>
                      )}
                    </InlineStack>
                  </InlineStack>
                </CustomBox>
              </Grid.Cell>
            </Grid>

            {/* Controls */}
            <Card roundedAbove="sm">
              <Grid>
                <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 8, xl: 8 }}>
                  <SearchSelect
                    label={
                      scope === "product"
                        ? t("select.product")
                        : t("select.video")
                    }
                    options={videoOptions}
                    value={data.selectedVideo}
                    onChange={(v) => setParam("video", v)}
                    disabled={loading}
                    placeholder={
                      scope === "product"
                        ? t("select.searchProducts")
                        : t("select.searchVideos")
                    }
                  />
                </Grid.Cell>
                <Grid.Cell columnSpan={{ xs: 6, sm: 2, md: 2, lg: 4, xl: 4 }}>
                  <BlockStack gap="100">
                    <Text as="label" variant="bodyMd">
                      {tDate("label")}
                    </Text>
                    <AnalyticsDateRange
                      value={{ since: data.since, until: data.until }}
                      onApply={applyRange}
                      disabled={loading}
                      freeOnlyToday={!data.isPro}
                    />
                  </BlockStack>
                </Grid.Cell>
              </Grid>
            </Card>

            {access !== "full" && (
              <Card background="bg-surface-secondary">
                <InlineStack
                  align="space-between"
                  blockAlign="center"
                  wrap={false}
                >
                  <InlineStack gap="400" blockAlign="center" wrap={false}>
                    <Icon source={LockIcon} tone="base" />
                    <BlockStack gap="100">
                      <Text as="h3" variant="headingSm">
                        {t("upsell.title")}
                      </Text>
                      <Text as="p" tone="subdued">
                        {productLocked
                          ? t("upsell.productLocked")
                          : access === "limited"
                          ? t("upsell.limited")
                          : t("upsell.locked")}
                      </Text>
                    </BlockStack>
                  </InlineStack>
                  <InlineStack gap="200" wrap={false}>
                    {productLocked && (
                      <Button
                        onClick={() => {
                          const d = new Date();
                          const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                          applyRange({ since: today, until: today });
                        }}
                        disabled={loading}
                      >
                        {t("upsell.viewToday")}
                      </Button>
                    )}
                    <UpgradeButton />
                  </InlineStack>
                </InlineStack>
              </Card>
            )}

            {/* KPI cards */}
            <InlineGrid
              columns={{ xs: 2, sm: 2, md: 4, lg: 4, xl: 4 }}
              gap="400"
            >
              {/* Shoppable revenue first; free on every plan and every range. */}
              <Kpi
                icon={CashDollarIcon}
                label={t("kpi.viewerRevenue")}
                value={formatMoney(data.viewerRevenue ?? 0, data.currencyCode, locale, true)}
                title={formatMoney(data.viewerRevenue ?? 0, data.currencyCode, locale)}
                sub={t("kpi.viewerRevenueSub")}
                loading={loading}
              />
              <Kpi
                icon={PlayCircleIcon}
                label={t("kpi.totalPlays")}
                value={data.totalPlays.toLocaleString(locale)}
                sub={t("kpi.totalPlaysSub")}
                delta={data.deltaPlays}
                locked={productLocked}
                loading={loading}
              />
              <Kpi
                icon={PersonIcon}
                label={t("kpi.uniqueViewers")}
                value={(data.uniqueVisitors ?? 0).toLocaleString(locale)}
                sub={t("kpi.uniqueViewersSub")}
                delta={data.deltaViewers}
                locked={locked}
                loading={loading}
              />
              <Kpi
                icon={ClockIcon}
                label={t("kpi.avgPlayTime")}
                value={
                  data.avgPlayTime == null
                    ? null
                    : formatWatchSeconds(data.avgPlayTime, locale)
                }
                sub={t("kpi.avgPlayTimeSub")}
                locked={locked}
                loading={loading}
              />
              <Kpi
                icon={PlayCircleIcon}
                label={t("kpi.totalWatchTime")}
                value={
                  data.totalWatchHours == null
                    ? null
                    : formatHours(data.totalWatchHours, locale)
                }
                sub={t("kpi.totalWatchTimeSub")}
                delta={data.deltaWatch}
                locked={locked}
                loading={loading}
              />
              <Kpi
                icon={GlobeIcon}
                label={t("kpi.countriesReached")}
                value={countriesReached.toLocaleString(locale)}
                sub={t("kpi.countriesReachedSub")}
                locked={breakdownLocked}
                loading={loading}
              />
              {/* Shoppable: free on every plan and every date range. */}
              <Kpi
                icon={CartIcon}
                label={t("kpi.addToCarts")}
                value={(data.addToCarts ?? 0).toLocaleString(locale)}
                sub={t("kpi.addToCartsSub")}
                loading={loading}
              />
              <Kpi
                icon={CursorIcon}
                label={t("kpi.productClicks")}
                value={(data.productClicks ?? 0).toLocaleString(locale)}
                sub={t("kpi.productClicksSub")}
                loading={loading}
              />
            </InlineGrid>

            {/* Breakdowns */}
            <Grid>
              <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 2, lg: 4, xl: 4 }}>
                <SectionCard title={t("section.browsers")} icon={GlobeIcon} locked={breakdownLocked}>
                  <StatList rows={data.byBrowser} formatLabel={labelUnknown} />
                </SectionCard>
              </Grid.Cell>
              <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 2, lg: 4, xl: 4 }}>
                <SectionCard title={t("section.devices")} icon={DesktopIcon} locked={breakdownLocked}>
                  <StatList rows={data.byDevice} formatLabel={deviceLabel} />
                </SectionCard>
              </Grid.Cell>
              <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 2, lg: 4, xl: 4 }}>
                <SectionCard
                  title={t("section.operatingSystems")}
                  icon={MobileIcon}
                  locked={breakdownLocked}
                >
                  <StatList rows={data.byOS} formatLabel={labelUnknown} />
                </SectionCard>
              </Grid.Cell>
            </Grid>

            {/* Map + top countries, side by side */}
            <Grid>
              <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 4, lg: 8, xl: 8 }}>
                <SectionCard
                  title={t("section.playsByCountry")}
                  icon={GlobeIcon}
                  locked={breakdownLocked}
                  action={
                    data.unknownCountry ? (
                      <Badge>
                        {t("unknownCountries", { count: data.unknownCountry })}
                      </Badge>
                    ) : null
                  }
                >
                  <ClientOnly fallback={mapSpinner}>
                    {() => (
                      <Suspense fallback={mapSpinner}>
                        <WorldMap data={data.byCountry} themeColor={THEME} />
                      </Suspense>
                    )}
                  </ClientOnly>
                </SectionCard>
              </Grid.Cell>
              <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 2, lg: 4, xl: 4 }}>
                <SectionCard
                  title={t("section.topCountries")}
                  icon={LocationIcon}
                  locked={breakdownLocked}
                >
                  <StatList
                    rows={countryRows.map((c) => ({
                      key: c.code,
                      count: c.count,
                    }))}
                    formatLabel={(code) =>
                      `${flagEmoji(code)} ${countryName(code, locale, t("unknown"))}`
                    }
                  />
                </SectionCard>
              </Grid.Cell>
            </Grid>

            {/* Plays over time — full width */}
            <SectionCard
              icon={ChartVerticalIcon}
              locked={locked}
              title={
                data.since === data.until
                  ? t("section.playsHourly")
                  : t("section.playsOverTime")
              }
              action={
                !locked && trendTotal > 0 ? (
                  <s-button
                    variant="secondary"
                    onClick={() => setShowTrendTable((v) => !v)}
                  >
                    {showTrendTable ? t("trend.showChart") : t("trend.showTable")}
                  </s-button>
                ) : null
              }
            >
              <BlockStack gap="300">
                {/* The two facts the bars themselves never state: how wide
                    one bucket is, and what the tallest bar is worth. */}
<s-text color="subdued">
                  {trendBucketLabel}
                  {trendWindowNote ? ` · ${trendWindowNote}` : ""}
                  {trendTotal > 0
                    ? ` · ${t("trend.peak", { count: maxTrend })} · ${
                        trendWindowNote
                          ? t("trend.inView", { count: trendTotal })
                          : t("trend.total", { count: trendTotal })
                      }`
                    : ""}
                </s-text>

                {trendTotal === 0 ? (
                  <s-box padding="large-200">
                    <s-stack
                      direction="block"
                      gap="small-300"
                      alignItems="center"
                    >
                      <s-text>{t("trend.emptyTitle")}</s-text>
                      <s-text color="subdued">{t("trend.emptyBody")}</s-text>
                    </s-stack>
                  </s-box>
                ) : showTrendTable ? (
                  <s-stack direction="block" gap="small-400">
                    {data.trend
                      .map((b, i) => ({ ...b, ...trendText[i] }))
                      .filter((b) => b.count > 0)
                      .map((b) => (
                        <s-stack
                          key={b.label}
                          direction="inline"
                          justifyContent="space-between"
                          gap="base"
                        >
                          <s-text color="subdued">{b.range}</s-text>
                          <s-text>
                            {t("trend.plays", { count: b.count })}
                          </s-text>
                        </s-stack>
                      ))}
                  </s-stack>
                ) : (
                  <CustomBox style={{ display: "flex", gap: "8px" }}>
                    {/* y-axis. Two ticks is all a 200px plot can carry
                        without crowding, and it is enough to stop the
                        reader guessing the scale. */}
                    <CustomBox
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        height: "200px",
                        flexShrink: 0,
                        textAlign: "end",
                      }}
                    >
                      <Text as="span" variant="bodySm" tone="subdued">
                        {maxTrend.toLocaleString(locale)}
                      </Text>
                      <Text as="span" variant="bodySm" tone="subdued">
                        {(0).toLocaleString(locale)}
                      </Text>
                    </CustomBox>

                    <CustomBox style={{ flex: 1 }}>
                      {/* The plot area is its own positioning context and
                          is exactly as tall as the bars, so the `top: 100%`
                          gridline lands on the baseline rather than under
                          the x-axis labels below. */}
                      <CustomBox style={{ position: "relative" }}>
                        {[0, 100].map((top) => (
                          <CustomBox
                            key={top}
                            style={{
                              position: "absolute",
                              top: `${top}%`,
                              left: 0,
                              right: 0,
                              borderTop:
                                "1px solid var(--p-color-border-secondary)",
                              pointerEvents: "none",
                            }}
                          />
                        ))}
                        <CustomBox
                        style={{
                          display: "flex",
                          height: "200px",
                          alignItems: "flex-end",
                          gap: "2px",
                        }}
                      >
                        {data.trend.map((b, i) => {
                          const barPct = Math.max(
                            2,
                            Math.round((b.count / maxTrend) * 100),
                          );
                          return (
                          // The whole column is the hit target, not just
                          // the painted bar — a 4px-tall bar is otherwise
                          // impossible to hover. tabIndex keeps the value
                          // reachable by keyboard.
                          <CustomBox
                            key={b.label}
                            tabIndex={0}
                            role="img"
                            aria-label={t("trend.barLabel", {
                              range: trendText[i].range,
                              count: b.count,
                            })}
                            onMouseEnter={() => setHoverBar(i)}
                            onMouseLeave={() => setHoverBar(null)}
                            onFocus={() => setHoverBar(i)}
                            onBlur={() => setHoverBar(null)}
                            style={{
                              flex: 1,
                              height: "100%",
                              display: "flex",
                              alignItems: "flex-end",
                              // Centred so a width-capped bar stays under its
                              // axis tick, which centres on the slot.
                              justifyContent: "center",
                              position: "relative",
                              cursor: "default",
                              outline: "none",
                            }}
                          >
                            <CustomBox
                              style={{
                                width: "100%",
                                // A 5-bar year view would otherwise draw
                                // 200px slabs of solid brand colour.
                                maxWidth: "56px",
                                backgroundColor:
                                  b.count > 0 ? THEME : "transparent",
                                // Dim the others rather than brighten the
                                // hovered bar: the peak stays the peak.
                                opacity:
                                  hoverBar === null || hoverBar === i
                                    ? 1
                                    : 0.4,
                                borderRadius: "4px 4px 0 0",
                                height: `${barPct}%`,
                                minHeight: b.count > 0 ? "4px" : "0",
                                transition:
                                  "height 0.3s ease, opacity 0.15s ease",
                              }}
                            />
                            {hoverBar === i && (
                              <CustomBox
                                style={{
                                  position: "absolute",
                                  // Sits just above its own bar. The min()
                                  // keeps the tallest bar's tooltip inside
                                  // the plot instead of over the heading.
                                  bottom: `min(calc(${barPct}% + 6px), calc(100% - 46px))`,
                                  // Edge bars anchor to their own side so
                                  // the tooltip never hangs off the card.
                                  // Logical sides: in RTL the bars run
                                  // right to left, so the "first" edge flips.
                                  ...(i <= 1
                                    ? { insetInlineStart: 0 }
                                    : i >= data.trend.length - 2
                                      ? { insetInlineEnd: 0 }
                                      : {
                                          insetInlineStart: "50%",
                                          transform: `translateX(${isRtl ? "50%" : "-50%"})`,
                                        }),
                                  zIndex: 5,
                                  pointerEvents: "none",
                                  whiteSpace: "nowrap",
                                  background:
                                    "var(--p-color-bg-surface-inverse, #1a1a1a)",
                                  color:
                                    "var(--p-color-text-inverse, #ffffff)",
                                  padding: "6px 10px",
                                  borderRadius: "8px",
                                  boxShadow:
                                    "0 4px 12px rgba(0, 0, 0, 0.18)",
                                  fontSize: "12px",
                                  lineHeight: 1.4,
                                }}
                              >
                                {/* Value first, label second — the reader
                                    already knows which bar they are on. */}
                                <CustomBox style={{ fontWeight: 600 }}>
                                  {t("trend.plays", { count: b.count })}
                                </CustomBox>
                                <CustomBox style={{ opacity: 0.75 }}>
                                  {trendText[i].range}
                                </CustomBox>
                              </CustomBox>
                            )}
                          </CustomBox>
                          );
                        })}
                        </CustomBox>
                      </CustomBox>

                      {/* Ticks are positioned absolutely rather than sitting
                          in per-bar flex slots. A slot is only ~35px wide and a
                          tick like "2025-11" is ~50px, and `text-align` does
                          nothing once the line is wider than its container —
                          the text starts at the left content edge and overflows
                          RIGHT, which is what pushed the final tick off the
                          card. Anchoring the last tick to `right: 0` and the
                          first to `left: 0` makes clipping impossible.
                          Polaris <Text> is avoided here because it drops
                          `style`, which is why the old opacity-based thinning
                          silently rendered every tick. */}
                      <CustomBox
                        style={{
                          position: "relative",
                          height: "16px",
                          marginTop: "6px",
                        }}
                      >
                        {data.trend.map((b, i) => {
                          // Every bucket is labelled — no thinning. The tick
                          // formats above are chosen to stay narrow enough for
                          // the densest case (30 daily bars).
                          const isFirst = i === 0;
                          const isLast = i === data.trend.length - 1;
                          // Exact centre of bar i, accounting for the 2px gaps
                          // the bar row uses, so a tick lines up with its bar.
                          const gaps = (data.trend.length - 1) * 2;
                          const frac = (i + 0.5) / data.trend.length;
                          return (
                            <CustomSpan
                              key={b.label}
                              style={{
                                position: "absolute",
                                top: 0,
                                ...(isLast
                                  ? { insetInlineEnd: 0 }
                                  : isFirst
                                    ? { insetInlineStart: 0 }
                                    : {
                                        // Inline-start based so ticks follow
                                        // the bars' direction in RTL.
                                        insetInlineStart: `calc((100% - ${gaps}px) * ${frac.toFixed(6)} + ${i * 2}px)`,
                                        transform: `translateX(${isRtl ? "50%" : "-50%"})`,
                                      }),
                                fontSize: "11px",
                                lineHeight: 1.3,
                                whiteSpace: "nowrap",
                                color: "var(--p-color-text-secondary)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {trendText[i].tick}
                            </CustomSpan>
                          );
                        })}
                      </CustomBox>
                    </CustomBox>
                  </CustomBox>
                )}
              </BlockStack>
            </SectionCard>

            {/* Top videos table */}
            <SectionCard
              title={t("section.topVideos")}
              icon={PlayCircleIcon}
              locked={locked}
            >
              <TopVideos
                rows={data.byVideo}
                onView={(id) => setParam("video", id)}
              />
            </SectionCard>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

// Scoped error boundary: keeps a failure on this page contained here (with the
// real message visible) instead of bubbling up to the app-wide "Application
// Error" screen. Thrown Responses (e.g. Shopify auth redirects) are handed back
// to Shopify's boundary so their headers propagate correctly.
export function ErrorBoundary() {
  const t = useT("analytics");
  const error = useRouteError();

  if (error instanceof Response || error?.status) {
    return boundary.error(error);
  }

  const message =
    error?.message || t("error.fallback");

  return (
    <Page>
      <Layout>
        <Layout.Section>
          <Card padding="500">
            <BlockStack gap="400">
              <Text as="h1" variant="headingLg">
                {t("error.title")}
              </Text>
              <Text as="p" tone="subdued">
                {message}
              </Text>
              <InlineStack>
                <Button onClick={() => window.location.reload()}>
                  {t("error.reloadPage")}
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
