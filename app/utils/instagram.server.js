import prisma from "../db.server";
import { getAccessToken } from "./cloudAccounts.server";
import { stripTags } from "./sanitize";
import { instagramAccountId, instagramGraphUrl } from "./instagramGraph.server";
import { isBrokenEmbed, parsePost, parseProfile } from "./instagramProfile";
import { instagramVideoUrl, isInstagramFile, markInstagramFiles } from "./instagramPlayback.server";
import { SyncError, setAutoSync, syncAccount } from "./socialSync.server";
import {
  instagramEmbedUrl,
  instagramShortcode,
  isInstagramShortcode,
} from "./instagram";

// Instagram import for the media modal — the same three ways in as TikTok,
// and the same result: a LibraryVideo row (provider "instagram") whose `url`
// is Instagram's official embed, or for the connected account's own videos
// the file itself, streamed through this app (instagramPlayback.server.js).
//
//   • connected account → Instagram API with Unified Login: the merchant's
//                         own videos and reels (Business/Creator accounts).
//   • post / reel link  → parsed locally; the title and cover come from the
//                         public post embed when it can be read (else the
//                         card shows a placeholder).
//   • @username         → the videos among the latest posts in Instagram's
//                         public profile embed (instagramProfile.js), without
//                         any login. Not a documented API: it can break, and
//                         the UI then falls back to links.
//
// Only Instagram's own endpoints are used — no third-party services.
//
// `externalId` is the post's shortcode for every source, so a video added by
// link and the same video synced from the account are one row.

const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,username";
const MEDIA_ID = /^\d{5,30}$/;

export const InstagramError = SyncError;

async function graph(path, token, params = {}) {
  const res = await fetch(instagramGraphUrl(path, token, params));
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
    // Meta leaves media_url out for some posts, e.g. with copyrighted audio.
    file: /^https:\/\//.test(m.media_url || ""),
    createdAt: m.timestamp || null,
    author: m.username || null,
  };
}

const isVideo = (m) => m?.media_type === "VIDEO";

/** One page of the connected account's videos and reels, newest first. */
export async function listAccountVideos(token, cursor) {
  const params = { fields: MEDIA_FIELDS, limit: "50" };
  if (cursor && /^[A-Za-z0-9_=-]{1,512}$/.test(String(cursor))) params.after = String(cursor);
  const account = await instagramAccountId(token, (path, p) => graph(path, token, p));
  if (!account) throw new InstagramError("reconnect", "no Instagram account shared", 401);
  const body = await graph(`${account}/media`, token, params);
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

// ── Other professional accounts (Business Discovery) ────────────────────
// Meta's API also lists the posts of any other Business/Creator account, with
// a link to the file of most reels (not those with licensed music, or whose
// owner turned downloads off). It is asked through a connected account that
// has instagram_manage_insights and pages_read_engagement. Personal accounts
// aren't covered. A post can't be read on its own, only as part of its
// account's list, so what a list returned is remembered for a while.

const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const MEDIA_TTL = 30 * 60_000; // the file links live for hours
const FIND_PAGES = 8; // × 50 posts, when looking for one post
const discovered = new Map(); // "user/shortcode" and "user/media id" → { at, media }

/**
 * The token that may look up other accounts for this shop: its own connected
 * account, else the one of INSTAGRAM_READER_SHOP (the app owner's store), so
 * merchants without a connection only have to type a username.
 */
export async function readerToken(shop) {
  const own = await getAccessToken(shop, "instagram").catch(() => null);
  const reader = process.env.INSTAGRAM_READER_SHOP;
  if (own || !reader || reader === shop) return own;
  return getAccessToken(reader, "instagram").catch(() => null);
}

/** One page of another professional account's videos, newest first. */
export async function discoverProfile(token, username, cursor) {
  if (!USERNAME.test(username)) throw new InstagramError("badUsername", "bad username", 400);
  const after = /^[A-Za-z0-9_=-]{1,512}$/.test(String(cursor || "")) ? `.after(${cursor})` : "";
  const account = await instagramAccountId(token, (path, p) => graph(path, token, p));
  if (!account) throw new InstagramError("reconnect", "no Instagram account shared", 401);
  const { business_discovery: found } = await graph(account, token, {
    fields:
      `business_discovery.username(${username}){username,name,profile_picture_url,followers_count,` +
      `media${after}.limit(50){${MEDIA_FIELDS}}}`,
  });
  const user = username.toLowerCase();
  if (discovered.size > 20_000) discovered.clear();
  const videos = [];
  for (const m of (found?.media?.data || []).filter(isVideo)) {
    const v = fromMedia(m);
    if (!v) continue;
    const { ref: _ref, ...video } = v; // imported by shortcode, not media id
    const entry = { at: Date.now(), media: m, video: { ...video, author: found.username, user } };
    discovered.set(`${user}/${v.id}`, entry);
    discovered.set(`${user}/${v.mediaId}`, entry);
    videos.push(entry.video);
  }
  return {
    profile: {
      name: found?.name || found?.username || username,
      avatar: found?.profile_picture_url || null,
      followers: Number(found?.followers_count) || 0,
    },
    videos,
    cursor: (found?.media?.data?.length && found.media.paging?.cursors?.after) || null,
  };
}

/** One video of another account, by shortcode or media id, or null. */
async function discoverVideo(token, username, id) {
  const key = `${username.toLowerCase()}/${id}`;
  let cursor = null;
  for (let page = 0; page < FIND_PAGES; page += 1) {
    const known = discovered.get(key);
    if (known && Date.now() - known.at < MEDIA_TTL) return known;
    if (page && !cursor) return null;
    ({ cursor } = await discoverProfile(token, username, cursor));
  }
  const last = discovered.get(key);
  return last && Date.now() - last.at < MEDIA_TTL ? last : null;
}

/** These videos (shortcodes) of another account, as saveInstagramVideos takes them. */
export async function queryProfileVideos(token, username, codes) {
  const out = [];
  for (const code of codes.filter(isInstagramShortcode).slice(0, 20)) {
    const found = await discoverVideo(token, username, code);
    if (found) out.push(found.video);
  }
  return out;
}

// ── Public embeds (no login) ────────────────────────────────────────────

function readEmbed(path) {
  return fetch(`https://www.instagram.com/${path}/embed/`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; VideoPlayerApp/1.0)" },
    redirect: "manual", // a redirect is Instagram asking for a login
    signal: AbortSignal.timeout(15_000),
  });
}

const PROFILE_TTL = 5 * 60_000;
const profileCache = new Map(); // username → { at, value }

/** A public profile and the videos among its latest posts. */
export async function readProfile(username) {
  const key = username.toLowerCase();
  const hit = profileCache.get(key);
  if (hit && Date.now() - hit.at < PROFILE_TTL) return hit.value;

  const res = await readEmbed(encodeURIComponent(username));
  if (res.status === 429) throw new InstagramError("rateLimited", "Instagram 429", 429);
  const html = res.ok ? await res.text() : "";
  if (res.status === 404 || isBrokenEmbed(html)) {
    throw new InstagramError("profileNotFound", "profile is private or doesn't exist", 404);
  }
  const value = parseProfile(html, username);
  if (!value) {
    console.error("[instagram] profile embed not readable:", res.status);
    throw new InstagramError("profileUnavailable", `Instagram ${res.status}`);
  }
  if (profileCache.size > 500) profileCache.clear();
  profileCache.set(key, { at: Date.now(), value });
  return value;
}

/** A public post's title, author and current cover, or null. */
export async function readPost(code) {
  if (!isInstagramShortcode(code)) return null;
  const res = await readEmbed(`p/${code}`);
  const post = res.ok ? parsePost(await res.text()) : null;
  return post?.id === code ? post : null;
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
export function thumbnailRoute(mediaId, user) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  // Another account's media can only be found again through its username.
  return `${base}/instagram/thumb/${mediaId}${user ? `?u=${user}` : ""}`;
}

/** What a stored cover address says about the video: { mediaId, user }, or null. */
export function mediaOf(thumbnail) {
  const m = /\/instagram\/thumb\/(\d{5,30})(?:\?u=([A-Za-z0-9._]{1,30}))?$/.exec(thumbnail || "");
  return m && { mediaId: m[1], user: m[2] || null };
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
      url: v.file ? instagramVideoUrl(v.id) : instagramEmbedUrl(v.id),
      thumbnail: v.mediaId && MEDIA_ID.test(v.mediaId) ? thumbnailRoute(v.mediaId, v.user) : null,
      mimeType: "video/instagram",
      size: null,
    };
    const existing = await prisma.libraryVideo.findUnique({
      where: { shop_provider_externalId: { shop, provider: "instagram", externalId: v.id } },
    });
    // Re-adding a synced video by link or profile keeps its file: only the
    // account's own listing (which sets `file`) knows whether there is one.
    if (v.file === undefined && isInstagramFile(existing?.url)) {
      data.url = existing.url;
      data.thumbnail = existing.thumbnail;
    }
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
export async function freshThumbnail(token, mediaId, user) {
  if (!MEDIA_ID.test(String(mediaId))) return null;
  if (user) return (await discoverVideo(token, user, mediaId))?.media.thumbnail_url || null;
  const m = await graph(String(mediaId), token, { fields: "thumbnail_url,media_url,media_type" });
  return m.thumbnail_url || (m.media_type === "IMAGE" ? m.media_url : null) || null;
}

/**
 * Fresh link to a video's file, or null: the connected account's own post, or
 * with `user` a post of that other account.
 */
export async function freshVideoUrl(token, mediaId, user) {
  if (!MEDIA_ID.test(String(mediaId))) return null;
  const m = user
    ? (await discoverVideo(token, user, mediaId))?.media
    : await graph(String(mediaId), token, { fields: "media_url,media_type" });
  return isVideo(m) && /^https:\/\//.test(m.media_url || "") ? m.media_url : null;
}

// ── Auto-sync ───────────────────────────────────────────────────────────
// Instagram allows ~200 API calls per account per hour, so syncs are spaced
// further apart than TikTok's and most are incremental (see socialSync).

export async function syncInstagramAccount(shop, { force = false } = {}) {
  const seen = [];
  const result = await syncAccount({
    shop,
    provider: "instagram",
    list: async (token, cursor) => {
      const page = await listAccountVideos(token, cursor);
      seen.push(...page.videos);
      return page;
    },
    save: saveInstagramVideos,
    force,
    minInterval: 90_000,
    fullEvery: 15 * 60_000,
    maxPages: 20, // × 50 media (videos are a subset) = the newest 1000 posts
  });
  await markInstagramFiles(shop, seen, thumbnailRoute);
  return result;
}

export function setInstagramAutoSync(shop, on) {
  return setAutoSync(shop, "instagram", on);
}
