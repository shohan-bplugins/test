// Collector for the Core Web Vitals reported by app/utils/webVitals.client.js.
//
// Authenticated like any other admin route: App Bridge attaches the session
// token to the same-origin fetch, so a report can only be written for the shop
// that is actually signed in.

import prisma from "../db.server";
import { authenticate } from "../shopify.server";

const METRICS = new Set(["LCP", "CLS", "INP", "TTFB", "FCP"]);

// Is the shop a Partner development store? One small GraphQL read per shop
// per day (a page load sends up to five metrics), kept in memory.
const DEV_STORE_TTL_MS = 24 * 60 * 60 * 1000;
const devStoreCache = new Map(); // shop -> { dev: boolean, at: number }

async function isDevStore(shop, admin) {
  const hit = devStoreCache.get(shop);
  if (hit && Date.now() - hit.at < DEV_STORE_TTL_MS) return hit.dev;
  try {
    const res = await admin.graphql(
      `#graphql
      query VitalsDevStore { shop { plan { partnerDevelopment } } }`,
    );
    const body = await res.json();
    const dev = body?.data?.shop?.plan?.partnerDevelopment;
    if (typeof dev !== "boolean") return null;
    devStoreCache.set(shop, { dev, at: Date.now() });
    return dev;
  } catch {
    return null; // unknown; the row is saved without it
  }
}

export const action = async ({ request }) => {
  const { session, admin } = await authenticate.admin(request);

  try {
    const b = await request.json();

    // Reject anything that isn't one of the five metrics rather than letting
    // arbitrary rows accumulate.
    if (!METRICS.has(b?.metric) || typeof b?.value !== "number") {
      return new Response(null, { status: 204 });
    }

    const devStore = await isDevStore(session.shop, admin);

    await prisma.webVital.create({
      data: {
        shop: session.shop,
        metric: b.metric,
        value: b.value,
        rating: typeof b.rating === "string" ? b.rating.slice(0, 20) : null,
        // Keep the path bounded — it is a route, not a URL with a query string.
        path: typeof b.path === "string" ? b.path.slice(0, 200) : null,
        navType: typeof b.navType === "string" ? b.navType.slice(0, 30) : null,
        ttfb: numOrNull(b.ttfb),
        resourceLoadDelay: numOrNull(b.resourceLoadDelay),
        resourceLoadDuration: numOrNull(b.resourceLoadDuration),
        elementRenderDelay: numOrNull(b.elementRenderDelay),
        target: typeof b.target === "string" ? b.target.slice(0, 300) : null,
        // The live app and the dev app share this database; the weekly
        // report (scripts/vitals-to-sheet.mjs) counts production only.
        appEnv:
          process.env.NODE_ENV === "production" ? "production" : "development",
        // Development stores are left out of the report too.
        ...(devStore == null ? {} : { devStore }),
      },
    });
  } catch {
    // A dropped metric is not worth a 500 on a page that is already unloading.
  }

  return new Response(null, { status: 204 });
};

function numOrNull(n) {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

// Nothing to render; a GET here is not meaningful.
export const loader = () => new Response(null, { status: 405 });
