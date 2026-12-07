/**
 * Opens Shopify's product picker and returns the shoppable settings with the
 * chosen products tagged on one video (`itemId`: a grid item's _id, "" for a
 * single player). Shared by the Shoppable panel and each grid item's
 * "Products" section.
 *
 * Resolves to null when nothing was added (picker closed, or every pick was
 * already tagged on that video), otherwise { next, firstId, skipped }.
 */
import { SHOP_MAX_TAGS, tagFromPickerProduct, tagsForItem } from "../../utils/shoppable";

export async function pickProducts(shoppable, itemId = "") {
  const picker = typeof window !== "undefined" ? window.shopify?.resourcePicker : null;
  if (!picker) return null;
  const room = SHOP_MAX_TAGS - shoppable.tags.length;
  if (room <= 0) return null;
  let picked;
  try {
    picked = await picker({
      type: "product",
      action: "add",
      multiple: room,
      // Only products shoppers can actually buy.
      filter: { variants: false, draft: false, archived: false },
    });
  } catch {
    // Closing the picker rejects in some App Bridge versions.
    return null;
  }
  if (!picked?.length) return null;
  const taken = new Set(tagsForItem(shoppable, itemId).map((tag) => tag.productId));
  const fresh = picked
    .filter((p) => !taken.has(p.id))
    .map((p) => tagFromPickerProduct(p, { item: itemId }))
    .filter(Boolean)
    .slice(0, room);
  const skipped = fresh.length < picked.length;
  if (!fresh.length) return { next: null, firstId: "", skipped };
  return {
    // Adding a product is a clear sign the merchant wants it on.
    next: { ...shoppable, enabled: true, tags: [...shoppable.tags, ...fresh] },
    firstId: fresh[0].id,
    skipped,
  };
}
