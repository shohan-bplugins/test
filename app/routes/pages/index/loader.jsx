import prisma from "../../../db.server";
import { authenticate } from "../../../shopify.server";
import { json, redirect } from "@remix-run/node";
import { withVerifiedPlan } from "../../../utils/planSync.server";
import { isPlayerReady } from "../../../utils/playerReady";

function toIso(value) {
  const raw = value?.$numberLong ? Number(value.$numberLong) : value;
  const date = raw ? new Date(raw) : null;
  return date && !isNaN(date) ? date.toISOString() : null;
}

// One list row. `data` can be large (grid items, styles), so only what the
// table shows is derived from it here; the record itself is never shipped.
function toListRow({ poster, data, createdAt, ...rest }) {
  const d = data && typeof data === "object" ? data : {};
  const playerType = d.playerType === "multiple" ? "multiple" : "single";
  const isUrl = (v) => typeof v === "string" && /^https?:\/\//.test(v.trim());
  const thumbnail =
    (isUrl(poster) && poster) ||
    (playerType === "multiple" && Array.isArray(d.items)
      ? d.items.find((item) => isUrl(item?.poster))?.poster
      : null) ||
    null;
  return {
    ...rest,
    playerType,
    thumbnail,
    createdAt: toIso(createdAt),
    ready: isPlayerReady({ url: rest.url, poster, data }),
  };
}

const METAFIELD_DEFINITIONS = [
  {
    name: "Select Video",
    namespace: "Video_player",
    key: "custom",
    description: "Add a Video For Product Page.",
    type: "file_reference",
    pin: true,
    ownerType: "PRODUCT",
  },
  {
    name: "Select Video Poster",
    namespace: "video_poster",
    key: "custom",
    description: "Input a Video Poster.",
    type: "file_reference",
    pin: true,
    ownerType: "PRODUCT",
  },
];
const definitionsEnsured = new Set(); // shops done since this process started

/**
 * Create the app's product metafield definitions, once per shop and server
 * start. Not awaited: the page doesn't need them to render, and a failure is
 * only logged (the next visit tries again).
 */
function ensureMetafieldDefinitions(admin, shop) {
  if (definitionsEnsured.has(shop)) return;
  definitionsEnsured.add(shop);
  Promise.all(
    METAFIELD_DEFINITIONS.map((definition) =>
      admin.graphql(
        `#graphql
        mutation CreateMetafieldDefinition($definition: MetafieldDefinitionInput!) {
          metafieldDefinitionCreate(definition: $definition) {
            createdDefinition { id name }
            userErrors { field message code }
          }
        }`,
        { variables: { definition } },
      ),
    ),
  ).catch((error) => {
    definitionsEnsured.delete(shop);
    console.error("Non-critical error ensuring metafield definitions:", error);
  });
}

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  try {
    ensureMetafieldDefinitions(admin, session.shop);

    const url = new URL(request.url);
    // Bounded: 0, negative or non-numeric pages used to produce a negative/NaN
    // skip and a 500.
    const page = Math.min(
      Math.max(parseInt(url.searchParams.get("page") || "1", 10) || 1, 1),
      10000,
    );
    const search = url.searchParams.get("search")?.trim() || "";
    const videoTypes = (url.searchParams.get("videoType") || "")
      .split(",")
      .filter(Boolean);
    const sort = url.searchParams.get("sort") || "newest";
    const limit = 10;
    const skip = (page - 1) * limit;

    const videoWhere = {
      shop: session.shop,
      ...(search && { title: { contains: search, mode: "insensitive" } }),
      ...(videoTypes.length > 0 && { videoType: { in: videoTypes } }),
    };

    // Title sorting must go through aggregateRaw: Prisma orderBy on MongoDB is
    // case-sensitive (all uppercase titles would sort before any lowercase
    // ones), and only the raw aggregate command accepts a collation.
    async function findVideosSortedByTitle(direction) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const raw = await prisma.video.aggregateRaw({
        pipeline: [
          {
            $match: {
              shop: session.shop,
              ...(search && {
                title: { $regex: escapedSearch, $options: "i" },
              }),
              ...(videoTypes.length > 0 && {
                videoType: { $in: videoTypes },
              }),
            },
          },
          { $sort: { title: direction, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              title: 1,
              url: 1,
              shop: 1,
              videoType: 1,
              poster: 1,
              data: 1,
              createdAt: 1,
            },
          },
        ],
        options: { collation: { locale: "en", strength: 2 } },
      });
      return raw.map((doc) =>
        toListRow({
          id: doc._id?.$oid || String(doc._id),
          title: doc.title,
          url: doc.url,
          shop: doc.shop,
          videoType: doc.videoType,
          // aggregateRaw returns extended JSON: { $date: ... }
          createdAt: doc.createdAt?.$date ?? doc.createdAt ?? null,
          poster: doc.poster,
          data: doc.data,
        }),
      );
    }

    const findVideosSortedByDate = (direction) =>
      prisma.video.findMany({
        where: videoWhere,
        select: {
          id: true,
          title: true,
          url: true,
          shop: true,
          videoType: true,
          poster: true,
          data: true,
          createdAt: true,
        },
        // id tiebreak keeps pages stable when rows share the same createdAt
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: limit,
        skip: skip,
      }).then((rows) => rows.map(toListRow));

    const [user, allPlans, video, totalVideos, totalAllVideos] = await Promise.all([
      // Confirm the stored plan against Shopify billing before reading it.
      withVerifiedPlan(admin, session.shop, () =>
        prisma.Users.findMany({ where: { shop: session.shop } }),
      ).then((r) => r.user),
      // The plan catalogue: this page enforces the player limit, so it needs
      // the same numbers the dashboard displays.
      prisma.plans.findMany({ orderBy: { price: "asc" } }),
      sort === "title-asc"
        ? findVideosSortedByTitle(1)
        : sort === "title-desc"
          ? findVideosSortedByTitle(-1)
          : findVideosSortedByDate(sort === "oldest" ? "asc" : "desc"),
      prisma.video.count({
        where: videoWhere,
      }),
      // Unfiltered count for the plan-limit check, so an active search/filter
      // can't make the shop look like it has fewer players than it does
      prisma.video.count({
        where: { shop: session.shop },
      }),
    ]);

    if (totalVideos > 0 && skip >= totalVideos) {
      const lastValidPage = Math.max(1, Math.ceil(totalVideos / limit));
      url.searchParams.set("page", lastValidPage);
      return redirect(url.pathname + url.search);
    }

    const paginationInfo = {
      hasNextPage: skip + limit < totalVideos,
      hasPreviousPage: page > 1,
      page,
      totalVideos,
    };

    return json({
      videos: video,
      totalAllVideos,
      paginationInfo,
      user: user[0],
      allPlans: allPlans || [],
      shop: session.shop,
      apiKey: process.env.SHOPIFY_API_KEY,
    });
  } catch (error) {
    console.error("Error fetching Audios Loading:", error);
    throw error;
  }
};
