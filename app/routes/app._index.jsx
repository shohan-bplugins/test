import { BlockStack, Box, InlineStack, Page, Text } from "@shopify/polaris";
import { useLoaderData, useNavigate } from "@remix-run/react";

import Dashboard from "../components/Dashboard/Dashboard";
import { defer } from "@remix-run/node";
import prisma from "../db.server";
import { countShopEvents, shopCurrency } from "../utils/shopEvents.server";
import { authenticate } from "../shopify.server";
import { rankVideosByScore } from "../utils/topPlayerScore";
import { verifyShopPlan } from "../utils/planSync.server";
import { fetchAppSubscription } from "../utils/shopInfo.server";
import LanguagePicker from "../components/LanguagePicker/LanguagePicker";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { useT } from "../i18n";
import { isPlayerReady } from "../utils/playerReady";
import { getServerT } from "../i18n/i18n.server";
import {
  THEME_FILE_BODY_FIELDS,
  countAppBlocks,
  parseThemeJson,
  readAppEmbedState,
  readThemeFileBody,
} from "../utils/themeStatus.server";

// How many recent play rows the top-player highlight ranks over. It is a
// "best of" badge, not a reported figure, so bounding the scan keeps the cost
// flat as a merchant's play volume grows.
const TOP_PLAYER_SCAN_LIMIT = 5000;

// The app-block check costs several serial Admin GraphQL calls (main theme ->
// template file names -> template bodies -> settings_data.json) and it sits in the blocking
// path of every dashboard load. A merchant only changes it in the theme editor,
// so a short TTL keeps the banner accurate while taking it off most loads.
const CONFIG_TTL_MS = 60 * 1000;
const configCache = new Map(); // shop -> { config, at }
// Past this many shops, expired entries are swept so the cache can't grow
// without bound in a long-running process.
const CONFIG_CACHE_SWEEP_AT = 500;


// LCP diagnostics, off by default. Set LOADER_TIMINGS=1 to print how long each
// branch of this loader takes to the server console.
const TIMINGS = process.env.LOADER_TIMINGS === "1";

function timed(marks, label, thenable) {
  if (!TIMINGS) return thenable;
  const start = Date.now();
  return Promise.resolve(thenable).then(
    (v) => {
      marks[label] = Date.now() - start;
      return v;
    },
    (e) => {
      marks[label] = `${Date.now() - start} (threw)`;
      throw e;
    },
  );
}

export const loader = async ({ request }) => {
  const marks = {};
  const loaderStart = Date.now();

  const authStart = Date.now();
  const { admin, session } = await authenticate.admin(request);
  marks["authenticate.admin"] = Date.now() - authStart;
  const t = getServerT(request, "home");
  // Confirm the stored plan against Shopify billing before the user row (plan,
  // credits) is read. Nothing else below depends on it, so nothing else waits.
  const planVerified = verifyShopPlan(admin, session.shop);

  const shop = session.shop;

  // Run independent tasks perfectly in parallel
  const userPromise = planVerified.then(() =>
    prisma.users.findUnique({ where: { shop } }),
  );
  // url/poster/data are read only to work out `ready` (can this player's ID
  // or embed code be copied yet?) and are not sent to the client.
  const videosPromise = prisma.video
    .findMany({
      where: { shop },
      select: {
        id: true,
        title: true,
        videoType: true,
        createdAt: true,
        url: true,
        poster: true,
        data: true,
      },
      orderBy: { createdAt: "desc" },
    })
    .then((rows) =>
      rows.map(({ url, poster, data, ...rest }) => ({
        ...rest,
        ready: isPlayerReady({ url, poster, data }),
      })),
    );
  const plansPromise = prisma.plans.findMany({ orderBy: { price: "asc" } });

  // Chained off userPromise (a single indexed lookup) rather than awaited after
  // the Promise.all below — so this round trip to Shopify overlaps the rest of
  // the loader instead of adding its latency on top of the slowest branch.
  const subscriptionPromise = userPromise.then((u) =>
    // GraphQL (App Store requirement 2.2.4); same REST-shaped object as before,
    // and null on any failure, exactly like the old fetch.
    u?.chargeId ? fetchAppSubscription(admin, u.chargeId) : null,
  );

  // Total play counts for the dashboard overview: all time, today, last 7 and
  // last 30 days (each window starts at midnight local time).
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const start7 = new Date();
  start7.setDate(start7.getDate() - 7);
  start7.setHours(0, 0, 0, 0);
  const start30 = new Date();
  start30.setDate(start30.getDate() - 30);
  start30.setHours(0, 0, 0, 0);
  // A play counts as a "product page" play when the played video is assigned
  // to a product (works for existing rows), OR the page it played on contains
  // "/products/" (pageUrl for new rows, referrer as a fallback). Everything
  // else is a single video player play. Player subset = total − product.
  //
  // Everything below runs INSIDE analyticsPromise, which is streamed to the
  // client via defer() rather than awaited here. The catalog walk and the
  // videoPlay scans are the slowest work in this loader and none of it is
  // needed to paint the page, so keeping it off the critical path is what
  // decouples TTFB (and therefore LCP) from play volume and product count.
  // Deliberately separate from analyticsPromise. The KPI numbers are the
  // dashboard's LCP element (.vp-wc-kpi-value is 1.6rem/700, the largest text on the
  // page), so anything bundled with them delays LCP. The eight counts are
  // indexed and resolve in milliseconds; ranking the top player has to touch
  // every play row for the shop and never will. Streaming them separately lets
  // the tiles paint as soon as the counts land.
  const topPlayerPromise = (async () => {
    try {
      const sel = {
        videoId: true,
        videoTitle: true,
        visitorId: true,
        watchedSeconds: true,
      };
      // Capped: ranking is a "best of" highlight, not an exact figure, so a
      // bounded scan is the right trade. Without a cap this grows with a
      // merchant's traffic forever.
      let rows;
      const rowsStart = Date.now();
      try {
        rows = await prisma.videoPlay.findMany({
          where: { shop },
          select: { ...sel, ipHash: true },
          orderBy: { createdAt: "desc" },
          take: TOP_PLAYER_SCAN_LIMIT,
        });
      } catch {
        rows = await prisma.videoPlay.findMany({
          where: { shop },
          select: sel,
          orderBy: { createdAt: "desc" },
          take: TOP_PLAYER_SCAN_LIMIT,
        });
      }
      marks["3. topPlayer scan (streamed separately)"] =
        `${Date.now() - rowsStart} · ${rows.length} rows`;

      const ranked = rankVideosByScore(rows);
      if (!ranked.length) return null;
      const top = ranked[0];
      const v = await prisma.video.findUnique({
        where: { id: top.videoId },
        select: { title: true },
      });
      return {
        videoId: top.videoId,
        title: v?.title || top.title || t("untitled"),
        plays: top.plays,
        unique: top.unique,
        watchSeconds: top.watchSeconds,
      };
    } catch {
      return null;
    }
  })();

  const analyticsPromise = (async () => {
    const [total, today, week, month, pTotal, pToday, pWeek, pMonth] =
      await timed(
        marks,
        "2. videoPlay counts x8 (all indexed)",
        Promise.all([
          prisma.videoPlay.count({ where: { shop } }),
          prisma.videoPlay.count({
            where: { shop, createdAt: { gte: startToday } },
          }),
          prisma.videoPlay.count({
            where: { shop, createdAt: { gte: start7 } },
          }),
          prisma.videoPlay.count({
            where: { shop, createdAt: { gte: start30 } },
          }),
          prisma.videoPlay.count({ where: { shop, isProductPage: true } }),
          prisma.videoPlay.count({
            where: {
              shop,
              isProductPage: true,
              createdAt: { gte: startToday },
            },
          }),
          prisma.videoPlay.count({
            where: { shop, isProductPage: true, createdAt: { gte: start7 } },
          }),
          prisma.videoPlay.count({
            where: { shop, isProductPage: true, createdAt: { gte: start30 } },
          }),
        ]),
      );
    // Shoppable: revenue, add to carts and product clicks, all time and last
    // 30 days. Each helper returns zeros / null on any failure, so these can
    // never take the play counts above down with them.
    const [shopAll, shop30, currencyCode] = await timed(
      marks,
      "2b. shoppable events",
      Promise.all([
        countShopEvents({ shop }),
        countShopEvents({ shop, createdAt: { gte: start30 } }),
        shopCurrency(admin),
      ]),
    );
    return {
      total: { product: pTotal, player: total - pTotal },
      today: { product: pToday, player: today - pToday },
      week: { product: pWeek, player: week - pWeek },
      month: { product: pMonth, player: month - pMonth },
      shop: { all: shopAll, month: shop30, currencyCode },
    };
  })();

  // settings_data.json -> true/false, or null (and a server log line saying
  // why) when it can't be parsed, so the dashboard shows "unknown".
  const parseSettingsEmbed = (content) => {
    try {
      return readAppEmbedState(parseThemeJson(content));
    } catch (e) {
      console.warn(`[theme-check] ${shop}: settings_data.json: ${e.message}`);
      return null;
    }
  };

  const checkAppBlockConfig = async () => {
    try {
      const response = await admin.graphql(
        `#graphql
        query getThemes {
          themes(roles: [MAIN], first: 1) {
            nodes {
              id
              name
            }
          }
        }`,
      );

      const responseData = await response.json();
      const mainTheme = responseData?.data?.themes?.nodes?.[0];
      const themeId = mainTheme?.id;

      if (!themeId) {
        console.warn(`[theme-check] ${shop}: no published (MAIN) theme`);
        return {
          themeId: null,
          appEmbed: null,
          themeName: null,
          themeSupportsAppBlocks: true,
          appBlockUsage: null,
        };
      }

      // Ask for the JSON templates by pattern rather than scanning the first
      // page of all files: files come back alphabetically, and themes like
      // Horizon have hundreds of assets/blocks/sections/snippets ahead of
      // templates/, so an unfiltered first page never reaches them.
      const templateKeys = [];
      let after = null;
      do {
        const templatesResponse = await admin.graphql(
          `#graphql
          query getTemplateFiles($id: ID!, $after: String) {
            theme(id: $id) {
              files(filenames: ["templates/*.json"], first: 250, after: $after) {
                nodes {
                  filename
                }
                pageInfo {
                  hasNextPage
                  endCursor
                }
              }
            }
          }`,
          { variables: { id: themeId, after } },
        );
        const templatesData = await templatesResponse.json();
        const files = templatesData?.data?.theme?.files;
        (files?.nodes || []).forEach((f) => templateKeys.push(f.filename));
        after = files?.pageInfo?.hasNextPage ? files.pageInfo.endCursor : null;
      } while (after);

      let themeSupportsAppBlocks = templateKeys.length > 0;

      let appBlockUsage = null;
      // true = on, false = off or never added, null = couldn't read
      // settings_data.json (stays null if the file or its JSON is missing).
      let appEmbed = null;

      if (themeSupportsAppBlocks) {
        const filenamesToFetch = [...templateKeys, "config/settings_data.json"];

        const chunks = [];
        for (let i = 0; i < filenamesToFetch.length; i += 50) {
          chunks.push(filenamesToFetch.slice(i, i + 50));
        }

        let allFetchedFiles = [];
        for (const chunk of chunks) {
          const filesResponse = await admin.graphql(
            `#graphql
            query getFiles($id: ID!, $filenames: [String!]!) {
              theme(id: $id) {
                files(filenames: $filenames) {
                  nodes {
                    filename
                    ${THEME_FILE_BODY_FIELDS}
                  }
                }
              }
            }`,
            {
              variables: {
                id: themeId,
                filenames: chunk,
              },
            },
          );

          const filesData = await filesResponse.json();
          const nodes = filesData?.data?.theme?.files?.nodes || [];
          allFetchedFiles = [...allFetchedFiles, ...nodes];
        }

        const counts = {
          product_video: 0,
          video_player_block: 0,
          video_player_by_bplugins: 0,
        };

        for (const file of allFetchedFiles) {
          let content = null;
          try {
            content = await readThemeFileBody(file?.body);
          } catch (e) {
            console.warn(`[theme-check] ${shop}: ${file?.filename}: ${e.message}`);
          }
          if (!content) continue;

          if (file.filename === "config/settings_data.json") {
            appEmbed = parseSettingsEmbed(content);
            continue;
          }

          try {
            countAppBlocks(parseThemeJson(content), counts);
          } catch (e) {
            // One unreadable template shouldn't hide the rest.
            console.warn(`[theme-check] ${shop}: ${file.filename}: ${e.message}`);
          }
        }

        appBlockUsage = counts;
      } else {
        // Just fetch settings_data.json if no blocks supported
        const filesResponse = await admin.graphql(
          `#graphql
            query getFiles($id: ID!, $filenames: [String!]!) {
              theme(id: $id) {
                files(filenames: $filenames) {
                  nodes {
                    filename
                    ${THEME_FILE_BODY_FIELDS}
                  }
                }
              }
            }`,
          {
            variables: {
              id: themeId,
              filenames: ["config/settings_data.json"],
            },
          },
        );
        const filesData = await filesResponse.json();
        const file = filesData?.data?.theme?.files?.nodes?.[0];
        const content = await readThemeFileBody(file?.body);
        if (content) appEmbed = parseSettingsEmbed(content);
      }

      const tId = themeId.split("/").pop();
      return {
        themeId: tId,
        appEmbed,
        themeName: mainTheme.name,
        themeSupportsAppBlocks,
        appBlockUsage,
      };
    } catch (e) {
      console.error("Error in checkAppBlockConfig:", e);
      return {
        themeId: null,
        appEmbed: null,
        themeName: null,
        themeSupportsAppBlocks: true,
        appBlockUsage: null,
      };
    }
  };

  // Helper function to fetch files
  async function fetchFilesByMediaType(mediaType) {
    const query = `
    #graphql
    query FetchFiles {
      files(reverse: true, first: 50, query:"${mediaType}") {
        edges {
          node {
            id
            alt
            createdAt
            preview {
              image {
                url(transform: {})
                src
              }
            }
            ... on GenericFile {
              id
              url
              mimeType
              alt
              originalFileSize
            }
            ... on MediaImage {
              id
              preview {
                image {
                  src
                }
              }
              mediaContentType
            }
            ... on ExternalVideo {
              id
              alt
              createdAt
              embedUrl
              embeddedUrl
              host
              mediaContentType
              originUrl
            }
            ... on Video {
              id
              mediaContentType
              sources {
                fileSize
                url
              }
              preview {
                image {
                  src
                }
              }
              sources {
                fileSize
                format
                mimeType
                url
              }
              filename
              originalSource {
                fileSize
                mimeType
              }
            }
          }
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  `;
    const response = await admin.graphql(query);
    const result = await response.json();
    return {
      files: result?.data?.files?.edges || [],
      pageInfo: result?.data?.files?.pageInfo,
    };
  }

  // Only Onboarding reads the Shopify file lists, and it only mounts when the
  // store has no players yet (see Dashboard.jsx). So for every established
  // store these two Admin API round trips can be skipped outright rather than
  // waited on in the blocking path.
  const filesPromise = videosPromise.then((vids) =>
    (vids?.length || 0) > 0
      ? [null, null]
      : Promise.all([
          fetchFilesByMediaType("media_type:Video OR media_type:ExternalVideo"),
          fetchFilesByMediaType("media_type:Image"),
        ]),
  );

  // Theme status (app embed, app blocks). A fresh cache hit is sent with the
  // HTML; a miss is STREAMED rather than awaited, because the check is several
  // serial Admin API calls and would otherwise hold back the whole page's first
  // paint (TTFB, and so LCP). The dashboard shows same-sized placeholders until
  // it lands, so nothing shifts (CLS).
  //
  // "Recheck" adds ?recheck=… to the URL, which skips the cache so the
  // merchant sees the theme as it is right now.
  const forceRecheck = new URL(request.url).searchParams.has("recheck");
  const cachedConfig = forceRecheck ? null : configCache.get(shop);
  const freshConfig =
    cachedConfig && Date.now() - cachedConfig.at < CONFIG_TTL_MS
      ? cachedConfig.config
      : null;
  // The check is several serial Admin API calls (plus a signed-URL download
  // for large files), and any one of them can fail transiently: throttling, a
  // slow CDN, a token refresh. That used to surface as "Couldn't check your
  // theme" until the merchant pressed Recheck, which only worked because it
  // simply ran the check again. So retry here first. This runs in the
  // streamed promise, so it never delays the page's first paint.
  const checkWithRetry = async () => {
    const delays = [400, 1200];
    let cfg = await checkAppBlockConfig();
    for (const ms of delays) {
      if (cfg.appEmbed !== null) break;
      await new Promise((r) => setTimeout(r, ms));
      cfg = await checkAppBlockConfig();
    }
    return cfg;
  };
  const configPromise = freshConfig || (async () => {
    const cfg = await timed(
      marks,
      "4. app-block config (GraphQL, streamed on cache miss)",
      checkWithRetry(),
    );
    const now = Date.now();
    // An unknown result (theme unreachable) isn't cached: the next load or
    // Recheck tries again instead of replaying the failure for a minute.
    if (cfg.appEmbed === null) {
      configCache.delete(shop);
      return cfg;
    }
    configCache.set(shop, { config: cfg, at: now });
    if (configCache.size > CONFIG_CACHE_SWEEP_AT) {
      for (const [key, entry] of configCache) {
        if (now - entry.at >= CONFIG_TTL_MS) configCache.delete(key);
      }
    }
    return cfg;
  })();

  const [user, videos, allPlans, files, subscription] =
    await Promise.all([
      timed(marks, "user (mongo)", userPromise),
      timed(marks, "videos (mongo)", videosPromise),
      timed(marks, "plans (mongo)", plansPromise),
      timed(
        marks,
        "5. shopify files (skipped if store has players)",
        filesPromise,
      ),
      timed(marks, "6. subscription (GraphQL)", subscriptionPromise),
    ]);

  const [videoFilesData, imageFilesData] = files;

  if (TIMINGS) {
    const total = Date.now() - loaderStart;
    const rows = Object.entries(marks)
      .sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0))
      .map(([step, ms]) => ({ step, ms }));
    console.log(
      `\n\u2500\u2500 /app loader: ${total}ms total \u2500\u2500 (slowest first)`,
    );
    console.table(rows);
    console.log("This total is your TTFB. LCP cannot be faster than it.\n");
  }

  return defer({
    shop,
    apiKey: process.env.SHOPIFY_API_KEY,
    user: user || {},
    videos: videos || [],
    // { themeId, appEmbed, themeName, themeSupportsAppBlocks, appBlockUsage }:
    // a plain object on a cache hit, a streamed promise on a miss.
    themeConfig: configPromise,
    allPlans: allPlans || [],
    subscription,
    // Streamed: the dashboard renders without these and fills them in.
    analytics: analyticsPromise,
    topPlayer: topPlayerPromise,
    allFiles: [
      ...(videoFilesData?.files || []),
      ...(imageFilesData?.files || []),
    ],
    videoFiles: videoFilesData?.files || [],
    imageFiles: imageFilesData?.files || [],
    pageInfoVideo: videoFilesData?.pageInfo,
    pageInfoImage: imageFilesData?.pageInfo,
  });
};

export default function Index() {
  const loaderData = useLoaderData();
  const navigate = useNavigate();
  const apiKey = loaderData?.apiKey;
  const t = useT("home");

  return (
    <Page>
      <AppTitleBar title={t("pageTitle")}>
        <button onClick={() => navigate("/app/videos")} variant="primary">
          {t("manageVideo")}
        </button>
      </AppTitleBar>
      <BlockStack gap="500">
        {/* Page header: a short intro on the left, the language switch on the
            right. Anchoring the picker to a heading makes it read as a page
            control rather than part of the card below it, and it stays first
            in reading order for a merchant who lands in a language they can't
            read. Wraps onto two lines on narrow screens. */}
        <InlineStack align="space-between" blockAlign="center" gap="400">
          <BlockStack gap="100">
            <Text as="h1" variant="headingLg">
              {t("header.title")}
            </Text>
            <Text as="p" tone="subdued">
              {t("header.subtitle")}
            </Text>
          </BlockStack>
          <Box minWidth="240px">
            <LanguagePicker compact />
          </Box>
        </InlineStack>
        {/* Server-rendered: the dashboard paints with the HTML instead of waiting
            for the client bundle to download and hydrate. The one part that needs
            App Bridge at render time (Onboarding) is wrapped in ClientOnly inside
            Dashboard itself. */}
        <Dashboard loaderData={loaderData} apiKey={apiKey} />
      </BlockStack>
    </Page>
  );
}
