import prisma from "../db.server";

// Shoppable add-to-cart and product-click counts for the same filter as the
// plays (shop, video / product scope, date range). Free on every plan and every
// range. Read from their own collection, so play metrics are unaffected; any
// failure (e.g. a client generated before VideoEvent existed) reads as zero
// instead of breaking the page.
export async function countShopEvents(where) {
  const zero = { addToCarts: 0, productClicks: 0, viewerRevenue: 0 };
  if (!prisma.videoEvent) return zero;
  try {
    // Total Viewer Revenue: the cart value added from videos (store currency).
    // Handles its own failure so a failed sum never hides the two counts.
    const sumRevenue = async () => {
      try {
        const agg = await prisma.videoEvent.aggregate({
          where: { ...where, type: "add_to_cart" },
          _sum: { value: true },
        });
        return Math.round((Number(agg?._sum?.value) || 0) * 100) / 100;
      } catch (e) {
        console.log("[analytics] viewer revenue sum failed", e?.message);
        return 0;
      }
    };
    const [addToCarts, productClicks, viewerRevenue] = await Promise.all([
      prisma.videoEvent.count({ where: { ...where, type: "add_to_cart" } }),
      prisma.videoEvent.count({ where: { ...where, type: "product_click" } }),
      sumRevenue(),
    ]);
    return { addToCarts, productClicks, viewerRevenue };
  } catch (e) {
    console.log("[analytics] shop events count failed", e?.message);
    return zero;
  }
}

// The store's currency code (e.g. "USD"), to format Total Viewer Revenue.
// Needs no extra scope. Null on any failure: the card then shows a plain number.
export async function shopCurrency(admin) {
  try {
    const resp = await admin.graphql(`#graphql
      query ShopCurrency { shop { currencyCode } }`);
    const body = await resp.json();
    return body?.data?.shop?.currencyCode || null;
  } catch (e) {
    return null;
  }
}
