/**
 * Shoppable video — shared settings model.
 *
 * Stored on a player as `data.shoppable` (Pro only): a list of product tags
 * plus a few display choices. Isomorphic: the customize page uses it for
 * defaults and the time helpers; the server runs `normalizeShoppable` on save
 * so only whitelisted values are ever stored.
 *
 * A tag stores the product's id and handle. The storefront reads everything a
 * shopper sees (price, variants, stock, images) live from the theme's own
 * /products/<handle>.js, so prices follow the shopper's currency and market
 * and a sold-out variant is never offered. `title`, `image` and `price` are
 * only a cache for the admin preview (refreshed from Shopify on every save).
 *
 * extensions/star-video-player/assets/svp-player.js carries its own reader
 * (svpShopConfig) — keep the two in step.
 */
import { safeUrl, stripTags, cssValue } from "./sanitize.js";

// "card": a product card slides in at a corner of the video.
// "hotspot": a pulsing dot on the product in the frame; tap to see it.
export const SHOP_LAYOUTS = ["card", "hotspot"];
// Cards: a corner, the bottom centre, a full-width bar along the bottom, or
// "below" — under the video, outside the player (a bar inside it in
// fullscreen and popups). Mirrors SVP_SHOP_POSITIONS in svp-player.js.
export const SHOP_POSITIONS = [
  "bottom-left",
  "bottom-right",
  "top-left",
  "top-right",
  "bottom-center",
  "bottom-full",
  "below",
];
// What happens after a shopper adds a product to the cart:
//   stay     — a confirmation in the video, the theme's cart count updates
//   drawer   — open the theme's cart drawer (falls back to "stay")
//   cart     — go to the cart page
//   checkout — go straight to checkout
export const SHOP_AFTER_ADD = ["stay", "drawer", "cart", "checkout"];
// How a product card looks (card layout): the standard white card, a small
// price pill, a detailed card with a full "Add to cart" button, a dark glass
// card, or a square image tile with a price badge. Mirrors
// SVP_SHOP_CARD_STYLES in svp-player.js.
export const SHOP_CARD_STYLES = ["card", "pill", "detailed", "glass", "tile", "bar"];
export const SHOP_TIMINGS = ["always", "range"];
export const SHOP_MAX_TAGS = 30;
// Longest video we time tags against: 24 hours.
const MAX_SECONDS = 86400;

export const DEFAULT_SHOPPABLE = Object.freeze({
  enabled: false,
  layout: "card",
  position: "bottom-left",
  cardStyle: "card",
  showBag: true,
  afterAdd: "stay",
  accent: "#111111",
  accentText: "#ffffff",
  tags: [],
});

export const DEFAULT_TAG = Object.freeze({
  id: "",
  item: "",
  productId: "",
  handle: "",
  title: "",
  image: "",
  price: "",
  timing: "always",
  start: 0,
  end: 0,
  x: 50,
  y: 50,
});

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const PRODUCT_GID = /^gid:\/\/shopify\/Product\/\d{1,20}$/;
const SAFE_ID = /^[A-Za-z0-9_-]{1,40}$/;
// A product handle goes into a storefront URL path; anything that could leave
// that path segment (slashes, query, fragment, whitespace, quotes) is refused.
const HANDLE_BAD = /[\s/\\?#%"'<>`{}|^]/;

const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v, fallback) => (typeof v === "boolean" ? v : fallback);
const num = (v, min, max, fallback, step = 1) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped / step) * step;
};
const color = (v, fallback) => {
  const s = typeof v === "string" ? cssValue(v).trim() : "";
  return HEX.test(s) ? s : fallback;
};
const text = (v, max) => (typeof v === "string" ? stripTags(v).trim().slice(0, max) : "");

export function cleanHandle(v) {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 255);
  return !s || HANDLE_BAD.test(s) ? "" : s;
}

/** A short random id for a new tag. */
export function newTagId() {
  return `t${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Whitelist one tag. Returns null when it can't point at a product.
 */
export function normalizeTag(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const productId = typeof r.productId === "string" ? r.productId.trim() : "";
  const handle = cleanHandle(r.handle);
  if (!PRODUCT_GID.test(productId) || !handle) return null;
  const start = num(r.start, 0, MAX_SECONDS, 0, 0.1);
  let end = num(r.end, 0, MAX_SECONDS, 0, 0.1);
  // An end at or before the start means "until the video ends".
  if (end <= start) end = 0;
  return {
    id: typeof r.id === "string" && SAFE_ID.test(r.id) ? r.id : newTagId(),
    item: typeof r.item === "string" && SAFE_ID.test(r.item) ? r.item : "",
    productId,
    handle,
    title: text(r.title, 255),
    image: safeUrl(typeof r.image === "string" ? r.image : ""),
    price: text(r.price, 40),
    timing: pick(r.timing, SHOP_TIMINGS, "always"),
    start,
    end,
    x: num(r.x, 0, 100, 50, 0.1),
    y: num(r.y, 0, 100, 50, 0.1),
  };
}

/**
 * Whitelist every field, clamp every number and fill gaps from the defaults.
 * Accepts anything (null, a partial object, a hostile payload) and always
 * returns a complete, safe object.
 *
 * @param {*} raw
 * @param {object} [opts]
 * @param {string[]|null} [opts.itemIds] a grid player's item ids. When given,
 *   tags must name one of them (a tag on a deleted video is dropped); for a
 *   single player pass [] and every tag's `item` is cleared.
 */
export function normalizeShoppable(raw, { itemIds = null } = {}) {
  const d = DEFAULT_SHOPPABLE;
  const r = raw && typeof raw === "object" ? raw : {};
  const seen = new Set();
  const ids = Array.isArray(itemIds) ? new Set(itemIds) : null;
  const tags = [];
  for (const t of Array.isArray(r.tags) ? r.tags : []) {
    if (tags.length >= SHOP_MAX_TAGS) break;
    const tag = normalizeTag(t);
    if (!tag) continue;
    if (ids) {
      if (ids.size === 0) tag.item = "";
      else if (!ids.has(tag.item)) continue;
    }
    if (seen.has(tag.id)) tag.id = newTagId();
    seen.add(tag.id);
    tags.push(tag);
  }
  return {
    enabled: bool(r.enabled, d.enabled),
    layout: pick(r.layout, SHOP_LAYOUTS, d.layout),
    position: pick(r.position, SHOP_POSITIONS, d.position),
    cardStyle: pick(r.cardStyle, SHOP_CARD_STYLES, d.cardStyle),
    showBag: bool(r.showBag, d.showBag),
    afterAdd: pick(r.afterAdd, SHOP_AFTER_ADD, d.afterAdd),
    accent: color(r.accent, d.accent),
    accentText: color(r.accentText, d.accentText),
    tags,
  };
}

/** The tags for one video: a grid item's id, or "" for a single player. */
export function tagsForItem(shoppable, itemId = "") {
  const tags = shoppable?.tags || [];
  return tags.filter((t) => (t.item || "") === (itemId || ""));
}

/** Whether a tag is on screen at `time` seconds. */
export function tagActiveAt(tag, time) {
  if (!tag || tag.timing !== "range") return true;
  const t = Number(time) || 0;
  return t >= tag.start && (tag.end <= 0 || t < tag.end);
}

/** 83.4 -> "1:23", 3725 -> "1:02:05". */
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/**
 * "1:23" -> 83, "1:02:05" -> 3725, "90" -> 90, "1:5" -> 65. Returns null for
 * anything that isn't a time, so a field can show an error instead of
 * silently saving 0.
 */
export function parseTime(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  const s = String(value ?? "").trim();
  if (!s) return null;
  if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(s)) return null;
  const parts = s.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

/**
 * Turn what Shopify's product picker returns into a tag (App Bridge
 * `shopify.resourcePicker({ type: "product" })`).
 */
export function tagFromPickerProduct(product, { item = "" } = {}) {
  if (!product || typeof product !== "object") return null;
  const image =
    product.images?.[0]?.originalSrc ||
    product.images?.[0]?.url ||
    product.featuredImage?.url ||
    "";
  const price = product.variants?.[0]?.price;
  return normalizeTag({
    id: newTagId(),
    item,
    productId: product.id,
    handle: product.handle,
    title: product.title,
    image,
    price: price != null ? String(price) : "",
  });
}
