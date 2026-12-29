import prisma from "../db.server";
import { attachShopifyVideo, ensureDriveImport } from "./driveImport.server";
import { instagramEmbedUrl, instagramShortcode, isInstagramShortcode } from "./instagram";
import { signTag, verifyTag } from "./tokenCrypto.server";

// Videos of a connected Instagram account play as a plain video file in the
// app's own player: Meta's API gives the owner a direct link to each one.
// That link expires and browsers can't load it from other sites, so players
// use a fixed address on this app, /instagram/video/<shortcode>.mp4, which
// streams the file (routes/instagram.video.$file.jsx).
//
// A library row whose `url` is that address is a video Meta gives a file for
// (set by the account sync). Everything else (links, public profiles, posts
// Meta withholds, a disconnected account) plays in Instagram's embed.
//
// Better than both is a copy in the store's own Shopify Files, served from
// Shopify's CDN. One is made in the background once such a video is in a
// player, and the merchant can upload the file of any other video themselves
// (driveImport.server.js). A copy keeps working after a disconnect.

const FILE_URL = /^https?:\/\/[^/]+\/instagram\/video\/([A-Za-z0-9_-]{5,40})\.mp4(?:\?[\w=&-]*)?$/;
const EMBED_URL = /^https:\/\/www\.instagram\.com\/p\/([A-Za-z0-9_-]{5,40})\/embed\/$/;

export function instagramVideoUrl(code) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  return `${base}/instagram/video/${code}.mp4`;
}

const HOUR = 3600;
const tagInput = (code, expires) => `instagram-video:${code}:${expires}`;

/**
 * The address players get: signed, and dead after 5 to 6 hours, so a copied
 * one can't be used to serve the video elsewhere. Rounded to the hour, so
 * browsers can cache it. Stored records are signed anew on every read.
 */
export function signedVideoUrl(code, now = Date.now()) {
  const expires = (Math.floor(now / 1000 / HOUR) + 6) * HOUR;
  return `${instagramVideoUrl(code)}?e=${expires}&s=${signTag(tagInput(code, expires))}`;
}

/** Whether a request for the file carries a valid, unexpired signature. */
export function videoUrlAllowed(code, params, now = Date.now()) {
  const expires = params.get("e") || "";
  return /^\d{1,12}$/.test(expires) && Number(expires) * 1000 > now && verifyTag(tagInput(code, expires), params.get("s"));
}

const fileCode = (url) => (typeof url === "string" ? FILE_URL.exec(url)?.[1] || null : null);

/** Is this the address of a connected account's video file? */
export const isInstagramFile = (url) => !!fileCode(url);

// A file in Shopify Files: also what the editor saves for an uploaded one.
const SHOPIFY_URL = /^https:\/\/cdn\.shopify\.com\/videos\/c\/vp\/[^#]+\.mp4(?:\?[^#]*)?$/;

/** The shortcode of a stored video address: our file route or the embed. */
const storedCode = (v) =>
  typeof v === "string" ? fileCode(v) || EMBED_URL.exec(v)?.[1] || null : null;

function collect(value, codes, depth = 0) {
  if (depth > 12 || value == null) return codes;
  if (typeof value === "string") {
    const code = storedCode(value) || (SHOPIFY_URL.test(value) ? value : null);
    if (code) codes.add(code);
  } else if (typeof value === "object" && !(value instanceof Date)) {
    for (const v of Object.values(value)) collect(v, codes, depth + 1);
  }
  return codes;
}

function rewrite(value, playable, depth = 0) {
  if (depth > 12 || value == null) return value;
  if (typeof value === "string") {
    const code = storedCode(value);
    if (!code) return playable.get(value) || value;
    return playable.get(code) || instagramEmbedUrl(code);
  }
  if (Array.isArray(value)) return value.map((v) => rewrite(v, playable, depth + 1));
  if (typeof value !== "object" || value instanceof Date) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k] = rewrite(v, playable, depth + 1);
  if (typeof out.url === "string" && "videoType" in out) {
    if (EMBED_URL.test(out.url)) out.videoType = "instagram";
    else if (storedCode(value.url)) out.videoType = "html5";
  }
  return out;
}

/**
 * Point every imported Instagram video inside a stored record at what can
 * play it now: the file while the account is connected, else the embed. So
 * players saved before the account was connected get the plain video, and
 * disconnecting never leaves one blank. Only the exact addresses the app
 * itself saves are touched, plus a post link pasted as the record's own url.
 *
 * `forPlayer`: the record is a player, so its videos are worth copying to
 * Shopify. `storefront`: play that copy. "#hls" tells the storefront player
 * it may stream it (svpHls). The editor keeps our own address while there is
 * one, so that saving a player doesn't tie it to one copy.
 */
export async function instagramPlayback(shop, record, { forPlayer = false, storefront = false } = {}) {
  const pasted =
    record && !Array.isArray(record) && !storedCode(record.url)
      ? instagramShortcode(record.url)
      : null;
  const value = pasted ? { ...record, url: instagramEmbedUrl(pasted) } : record;
  const codes = collect(value, new Set());
  if (!codes.size || !shop) return record;

  const list = [...codes];
  const files = list.filter((c) => SHOPIFY_URL.test(c));
  // Files matter only to storefronts, which may stream the ones uploaded here.
  if (files.length === list.length && !storefront) return record;
  const [connection, rows] = await Promise.all([
    prisma.cloudConnection.findUnique({
      where: { shop_provider: { shop, provider: "instagram" } },
      select: { id: true },
    }),
    prisma.libraryVideo.findMany({
      where: {
        shop,
        provider: "instagram",
        OR: [{ externalId: { in: list } }, ...(files.length ? [{ shopifyUrl: { in: files } }] : [])],
      },
    }),
  ]);
  const playable = new Map();
  for (const row of rows) {
    // Another account's video can also be read through the app owner's store.
    const readable = connection || (process.env.INSTAGRAM_READER_SHOP && /\?u=/.test(row.thumbnail || ""));
    const file = readable && fileCode(row.url) ? signedVideoUrl(row.externalId) : null;
    const copy = row.importStatus === "ready" && row.shopifyUrl ? row.shopifyUrl : null;
    if ((forPlayer || storefront) && (file || copy)) ensureDriveImport(row);
    const url = storefront ? (copy ? `${copy}#hls` : file) : file || copy;
    if (url) playable.set(row.externalId, url);
    if (storefront && copy) playable.set(copy, `${copy}#hls`);
  }
  return rewrite(value, playable);
}

/** Play a library video from a file the merchant uploaded: its item, or null. */
export async function playUploadedFile(admin, shop, { id, fileId }) {
  if (!/^[a-f0-9]{24}$/i.test(String(id))) return null;
  const row = await prisma.libraryVideo.findFirst({ where: { id, shop, provider: "instagram" } });
  const updated = row && (await attachShopifyVideo(admin, row, fileId));
  return updated ? (await instagramPlayback(shop, [updated]))[0] : null;
}

/**
 * After a sync: note on each library row whether Meta gives a file for it.
 * Covers rows added earlier by link or from a public profile.
 */
export async function markInstagramFiles(shop, videos, thumbnailOf) {
  const byCode = new Map(videos.filter((v) => isInstagramShortcode(v.id)).map((v) => [v.id, v]));
  if (!byCode.size) return;
  const rows = await prisma.libraryVideo.findMany({
    where: { shop, provider: "instagram", externalId: { in: [...byCode.keys()] } },
    select: { id: true, externalId: true, url: true, thumbnail: true },
  });
  for (const row of rows) {
    const v = byCode.get(row.externalId);
    const url = v.file ? instagramVideoUrl(v.id) : instagramEmbedUrl(v.id);
    const thumbnail = thumbnailOf(v.mediaId);
    if (row.url === url && row.thumbnail === thumbnail) continue;
    await prisma.libraryVideo.update({ where: { id: row.id }, data: { url, thumbnail } });
  }
}
