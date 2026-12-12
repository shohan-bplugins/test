/**
 * Looks up the products a shoppable player tags, from the Admin API.
 *
 * Used on save (so the stored handle, title and image always come from
 * Shopify, never from the browser, and follow a renamed product) and by the
 * customize loader (so the panel can warn about a product that was deleted,
 * is still a draft, or isn't on the Online Store — shoppers wouldn't see it).
 *
 * Never throws: on any error it returns an empty map and callers keep what
 * they had.
 */
const PRODUCTS_QUERY = `#graphql
  query ShoppableProducts($ids: [ID!]!) {
    nodes(ids: $ids) {
      ... on Product {
        id
        handle
        title
        status
        onlineStoreUrl
        totalInventory
        tracksInventory
        featuredMedia {
          preview {
            image {
              url(transform: { maxWidth: 240, maxHeight: 240 })
            }
          }
        }
        priceRangeV2 {
          minVariantPrice {
            amount
            currencyCode
          }
        }
      }
    }
  }`;

/**
 * @param {object} admin  the authenticated admin client
 * @param {string[]} ids  product GIDs
 * @returns {Promise<Record<string, {
 *   id: string, handle: string, title: string, image: string, price: string,
 *   status: "active"|"draft"|"archived"|"unlisted"|"soldout"|"deleted"
 * }>>}
 */
export async function fetchShopProducts(admin, ids) {
  const wanted = [...new Set((ids || []).filter((id) => typeof id === "string"))].slice(0, 100);
  const out = {};
  if (!admin || !wanted.length) return out;
  try {
    const res = await admin.graphql(PRODUCTS_QUERY, { variables: { ids: wanted } });
    const body = await res.json();
    const nodes = body?.data?.nodes || [];
    wanted.forEach((id, i) => {
      const p = nodes[i];
      if (!p || !p.id) {
        out[id] = { id, handle: "", title: "", image: "", price: "", status: "deleted" };
        return;
      }
      const min = p.priceRangeV2?.minVariantPrice;
      let status = "active";
      if (p.status === "DRAFT") status = "draft";
      else if (p.status === "ARCHIVED") status = "archived";
      else if (!p.onlineStoreUrl) status = "unlisted";
      else if (p.tracksInventory && p.totalInventory <= 0) status = "soldout";
      out[id] = {
        id: p.id,
        handle: p.handle || "",
        title: p.title || "",
        image: p.featuredMedia?.preview?.image?.url || "",
        price: min ? formatPrice(min.amount, min.currencyCode) : "",
        status,
      };
    });
  } catch (error) {
    console.error("shoppable: product lookup failed", error);
    return {};
  }
  return out;
}

function formatPrice(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "";
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency || ""}`.trim();
  }
}

/**
 * Overwrite each tag's handle / title / image / price with Shopify's current
 * values, and drop tags whose product no longer exists. Tags are kept as they
 * were when the lookup failed (an empty map).
 */
export function refreshTags(tags, products) {
  if (!products || !Object.keys(products).length) return tags;
  return tags
    .map((tag) => {
      const p = products[tag.productId];
      if (!p) return tag;
      if (p.status === "deleted") return null;
      return {
        ...tag,
        handle: p.handle || tag.handle,
        title: p.title || tag.title,
        image: p.image || tag.image,
        price: p.price || tag.price,
      };
    })
    .filter(Boolean);
}
