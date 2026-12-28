import prisma from "../db.server";
import { stripTags } from "./sanitize";
import { SyncError, setAutoSync, syncAccount } from "./socialSync.server";
import {
  instagramEmbedUrl,
  instagramShortcode,
  isInstagramShortcode,
} from "./instagram";

// Instagram import for the media modal — the same three ways in as TikTok,
// and the same result: a LibraryVideo row (provider "instagram") whose `url`
// is Instagram's official embed, so nothing is downloaded or re-hosted.
//
//   • connected account → Instagram API with Instagram Login: the merchant's
//                         own videos and reels (Business/Creator accounts).
//   • post / reel link  → parsed locally. Instagram's oEmbed needs a separate
//                         approved Meta feature, so link imports carry no
//                         title or cover (the card shows a placeholder).
//   • @username         → no official API lists another account's media, so
//                         the UI opens the profile to copy links from.
//
// Only Instagram's own endpoints are used — no third-party services.
//
// `externalId` is the post's shortcode for every source, so a video added by
// link and the same video synced from the account are one row.

const GRAPH = "https://graph.instagram.com";
const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp,username";
const MEDIA_ID = /^\d{5,30}$/;

export const InstagramError = SyncError;

async function graph(path, token, params = {}) {
  const url = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const code = body.error?.code;
    console.error("[instagram] graph", path, res.status, code, body.error?.fbtrace_id);
    // 190 = invalid/expired token; 10/200-299 = permission missing.
    if (res.status === 401 || code === 190 || (code >= 200 && code < 300) || code === 10) {
      throw new InstagramError("reconnect", body.error?.message, 401);
    }
    if (code === 4 || code === 17 || code === 32 || code === 613) {
      throw new InstagramError("rateLimited", body.error?.message, 429);
    }
    throw new InstagramError("instagram", body.error?.message || `Instagram ${res.status}`);
  }
  return body;
}

function fromMedia(m) {
  const code = instagramShortcode(m.permalink);
  if (!code) return null;
  return {
    id: code,
    ref: String(m.id), // what the import call sends back (verified server-side)
    mediaId: String(m.id),
    title: String(m.caption || "").split("\n")[0].slice(0, 200),
    thumbnail: m.thumbnail_url || null,
    createdAt: m.timestamp || null,
    author: m.username || null,
  };
}

const isVideo = (m) => m?.media_type === "VIDEO";

/** One page of the connected account's videos and reels, newest first. */
export async function listAccountVideos(token, cursor) {
  const params = { fields: MEDIA_FIELDS, limit: "50" };
  if (cursor && /^[A-Za-z0-9_=-]{1,512}$/.test(String(cursor))) params.after = String(cursor);
  const body = await graph("me/media", token, params);
  return {
    videos: (body.data || []).filter(isVideo).map(fromMedia).filter(Boolean),
    cursor: body.paging?.next ? body.paging?.cursors?.after || null : null,
  };
}

/** The connected account's videos with these media ids (others dropped). */
export async function queryAccountVideos(token, mediaIds) {
  const out = [];
  for (const id of mediaIds.filter((x) => MEDIA_ID.test(String(x))).slice(0, 20)) {
    try {
      const m = await graph(String(id), token, { fields: MEDIA_FIELDS });
      if (isVideo(m)) {
        const v = fromMedia(m);
        if (v) out.push(v);
      }
    } catch (err) {
      if (err.code === "reconnect" || err.code === "rateLimited") throw err;
      // Not the merchant's media, or deleted: skip it.
    }
  }
  return out;
}

/** A pasted link → { id } (the shortcode), or an error. */
export function resolveVideoLink(value) {
  const code = instagramShortcode(String(value || "").slice(0, 2048));
  if (!code) throw new InstagramError("badLink", "not an Instagram post or reel link", 400);
  return { id: code };
}

/**
 * Stable cover URL for a synced video: our route asks Instagram (with the
 * owner's token) for a fresh thumbnail_url, which itself expires.
 */
export function thumbnailRoute(mediaId) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  return `${base}/instagram/thumb/${mediaId}`;
}

/**
 * Upsert videos into the shop's library and return the rows. The playable
 * URL is always built here from the shortcode, never taken from the request.
 */
export async function saveInstagramVideos(shop, videos, { source = "link" } = {}) {
  const saved = [];
  for (const v of videos) {
    if (!isInstagramShortcode(v?.id)) continue;
    const name =
      stripTags(String(v.title || "")).replace(/\s+/g, " ").trim().slice(0, 255) ||
      (v.author ? `@${v.author} · Instagram` : "Instagram video");
    const data = {
      name,
      url: instagramEmbedUrl(v.id),
      thumbnail: v.mediaId && MEDIA_ID.test(v.mediaId) ? thumbnailRoute(v.mediaId) : null,
      mimeType: "video/instagram",
      size: null,
    };
    const existing = await prisma.libraryVideo.findUnique({
      where: { shop_provider_externalId: { shop, provider: "instagram", externalId: v.id } },
    });
    // A link import never wipes the cover/title a synced row already has.
    if (existing && !data.thumbnail) {
      data.thumbnail = existing.thumbnail;
      if (!v.title) data.name = existing.name;
    }
    const row = await prisma.libraryVideo.upsert({
      where: { shop_provider_externalId: { shop, provider: "instagram", externalId: v.id } },
      create: { shop, provider: "instagram", externalId: v.id, source, ...data },
      update: { ...data, hidden: false },
    });
    saved.push(row);
  }
  return saved;
}

/** Fresh cover image URL for one of the shop's synced media, or null. */
export async function freshThumbnail(token, mediaId) {
  if (!MEDIA_ID.test(String(mediaId))) return null;
  const m = await graph(String(mediaId), token, { fields: "thumbnail_url,media_url,media_type" });
  return m.thumbnail_url || (m.media_type === "IMAGE" ? m.media_url : null) || null;
}

// ── Auto-sync ───────────────────────────────────────────────────────────
// Instagram allows ~200 API calls per account per hour, so syncs are spaced
// further apart than TikTok's and most are incremental (see socialSync).

export function syncInstagramAccount(shop, { force = false } = {}) {
  return syncAccount({
    shop,
    provider: "instagram",
    list: listAccountVideos,
    save: saveInstagramVideos,
    force,
    minInterval: 90_000,
    fullEvery: 15 * 60_000,
    maxPages: 20, // × 50 media (videos are a subset) = the newest 1000 posts
  });
}

export function setInstagramAutoSync(shop, on) {
  return setAutoSync(shop, "instagram", on);
}
