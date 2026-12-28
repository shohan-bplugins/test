import prisma from "../db.server";
import { SyncError, setAutoSync, syncAccount } from "./socialSync.server";
import { stripTags } from "./sanitize";
import { parseProfile } from "./tiktokProfile";
import {
  isTikTokShortLink,
  isTikTokVideoId,
  parseTikTokUrl,
  tiktokPlayerUrl,
  tiktokVideoId,
  tiktokVideoPageUrl,
} from "./tiktok";

// TikTok import for the media modal. Four sources, one result: a
// LibraryVideo row (provider "tiktok") whose `url` is TikTok's official embed
// player, so the video plays from TikTok and is never downloaded.
//
//   • connected account → TikTok Display API (video.list / video.query),
//                         the merchant's own public videos.
//   • video link        → TikTok's public oEmbed endpoint (no key needed).
//
//   • a username        → the latest videos in TikTok's public profile widget
//                         (tiktokProfile.js). Not a documented API: it can
//                         break, and the UI then falls back to links.
//
// Only TikTok's own endpoints are used — no third-party services.
//
// Note on oEmbed: it answers "video" even for ids that don't exist (it does
// not validate), and only includes the title/cover when the URL carries the
// author's real @username. So the author handle is kept with every import
// (in the thumbnail URL), and safety never relies on oEmbed: the stored URL
// is always TikTok's player built from a numeric id, which at worst shows
// TikTok's own "video unavailable".

const DISPLAY_API = "https://open.tiktokapis.com/v2";
const VIDEO_FIELDS =
  "id,title,video_description,duration,cover_image_url,share_url,create_time,width,height";

// One error type across the TikTok helpers and the shared sync engine.
export const TikTokError = SyncError;

function authorFromUrl(url) {
  const m = String(url || "").match(/tiktok\.com\/@([A-Za-z0-9._]{2,24})\//i);
  return m ? m[1] : null;
}

// ── Display API (connected account) ─────────────────────────────────────

async function displayApi(token, endpoint, body) {
  const res = await fetch(`${DISPLAY_API}/${endpoint}?fields=${VIDEO_FIELDS}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const code = data?.error?.code;
  if (!res.ok || (code && code !== "ok")) {
    console.error("[tiktok] display api", endpoint, res.status, code, data?.error?.log_id);
    // Expired/revoked token, or a scope the merchant did not grant.
    if (res.status === 401 || /access_token|scope_not_authorized/.test(String(code))) {
      throw new TikTokError("reconnect", data?.error?.message, 401);
    }
    throw new TikTokError("tiktok", data?.error?.message || `TikTok ${res.status}`);
  }
  return data?.data || {};
}

function fromDisplayApi(v) {
  return {
    id: String(v.id),
    title: v.title || v.video_description || "",
    thumbnail: v.cover_image_url || null,
    duration: Number(v.duration) || null,
    createdAt: v.create_time ? new Date(v.create_time * 1000).toISOString() : null,
    pageUrl: v.share_url || null,
    author: authorFromUrl(v.share_url),
  };
}

/** One page of the connected account's videos, newest first. */
export async function listAccountVideos(token, cursor) {
  const body = { max_count: 20 };
  if (cursor && /^\d{1,20}$/.test(String(cursor))) body.cursor = Number(cursor);
  const data = await displayApi(token, "video/list/", body);
  return {
    videos: (data.videos || []).filter((v) => isTikTokVideoId(String(v.id))).map(fromDisplayApi),
    cursor: data.has_more ? String(data.cursor) : null,
  };
}

/** The connected account's videos with these ids (others are dropped). */
export async function queryAccountVideos(token, ids) {
  if (!ids.length) return [];
  const data = await displayApi(token, "video/query/", {
    filters: { video_ids: ids.slice(0, 20) },
  });
  return (data.videos || []).map(fromDisplayApi);
}

// ── Profile widget (any public account) ─────────────────────────────────

const PROFILE_TTL = 5 * 60 * 1000;
const profileCache = new Map(); // username → { at, value }

/** @username (already normalised): { profile, videos }, newest video first. */
export async function readProfile(username) {
  const key = username.toLowerCase();
  const hit = profileCache.get(key);
  if (hit && Date.now() - hit.at < PROFILE_TTL) return hit.value;

  const res = await fetch(`https://www.tiktok.com/embed/@${encodeURIComponent(username)}`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; VideoPlayerApp/1.0)" },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 400 || res.status === 404) {
    throw new TikTokError("profileNotFound", "profile is private or doesn't exist", 404);
  }
  if (res.status === 429) throw new TikTokError("rateLimited", "TikTok 429", 429);
  const value = res.ok ? parseProfile(await res.text(), username) : null;
  if (!value) {
    console.error("[tiktok] profile widget not readable:", res.status);
    throw new TikTokError("profileUnavailable", `TikTok ${res.status}`);
  }
  if (profileCache.size > 500) profileCache.clear();
  profileCache.set(key, { at: Date.now(), value });
  return value;
}

// ── oEmbed (any public video) ───────────────────────────────────────────

const OEMBED_TTL = 60 * 60 * 1000;
const oembedCache = new Map(); // page url → { at, value }

/**
 * Public metadata for one video from TikTok's oEmbed endpoint, or null when
 * TikTok refuses it (or it is a photo post). Title/cover may be empty — see
 * the note at the top of this file.
 */
export async function oembed(id, pageUrl) {
  const key = pageUrl || id;
  const hit = oembedCache.get(key);
  if (hit && Date.now() - hit.at < OEMBED_TTL) return hit.value;

  const target = pageUrl || tiktokVideoPageUrl(id);
  const res = await fetch(
    `https://www.tiktok.com/oembed?url=${encodeURIComponent(target)}`,
    { headers: { Accept: "application/json" } },
  );
  let value = null;
  if (res.ok) {
    const body = await res.json().catch(() => null);
    const embedId = String(body?.embed_product_id || "");
    if (body && body.embed_type !== "photo" && (!embedId || embedId === id)) {
      value = {
        id,
        title: body.title || "",
        author: body.author_unique_id || authorFromUrl(target),
        thumbnail: body.thumbnail_url || null,
      };
    }
  }
  if (oembedCache.size > 2000) oembedCache.clear();
  oembedCache.set(key, { at: Date.now(), value });
  return value;
}

/**
 * Follow a short share link (vm.tiktok.com/…, tiktok.com/t/…) to the video
 * page. Only TikTok hosts are ever requested, hop by hop, so a crafted link
 * cannot make the server fetch anything else.
 */
async function resolveShortLink(u) {
  let current = u;
  for (let hop = 0; hop < 4; hop += 1) {
    const res = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; VideoPlayerApp/1.0)" },
    });
    const location = res.headers.get("location");
    if (!location) return current.toString();
    const next = parseTikTokUrl(new URL(location, current).toString());
    if (!next) return null;
    if (tiktokVideoId(next.toString())) return next.toString();
    current = next;
  }
  return null;
}

/** A pasted link → { id, pageUrl }, or a TikTokError explaining why not. */
export async function resolveVideoLink(value) {
  const u = parseTikTokUrl(value);
  if (!u) throw new TikTokError("badLink", "not a TikTok link", 400);
  let page = u.toString();
  if (!tiktokVideoId(page) && isTikTokShortLink(u)) {
    page = await resolveShortLink(u).catch(() => null);
  }
  const id = tiktokVideoId(page);
  if (!id) throw new TikTokError("badLink", "no video in this link", 400);
  // The canonical page form; tracking parameters dropped.
  const clean = page.match(/tiktok\.com\/@[^/?#]+\/video\/\d+/i);
  return { id, pageUrl: clean ? `https://www.${clean[0]}` : null };
}

// ── Library ─────────────────────────────────────────────────────────────

/**
 * Stable thumbnail URL: our route re-resolves TikTok's expiring cover. The
 * author handle rides along because oEmbed only returns a cover for the
 * video's real @username.
 */
export function thumbnailRoute(id, author) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  const u = /^[A-Za-z0-9._]{2,24}$/.test(String(author || "")) ? `?u=${author}` : "";
  return `${base}/tiktok/thumb/${id}${u}`;
}

/**
 * Upsert videos into the shop's library and return the rows. Only the id,
 * title and author handle are used; the playable URL is always built here
 * from the numeric id, never taken from the request. Adding a video the
 * merchant had removed (hidden) brings it back.
 */
export async function saveTikTokVideos(shop, videos, { source = "link" } = {}) {
  const saved = [];
  for (const v of videos) {
    if (!isTikTokVideoId(v?.id)) continue;
    const name =
      stripTags(String(v.title || "")).replace(/\s+/g, " ").trim().slice(0, 255) ||
      (v.author ? `@${v.author} · TikTok` : "TikTok video");
    const data = {
      name,
      url: tiktokPlayerUrl(v.id),
      // TikTok's own cover links are signed and expire within days.
      thumbnail: thumbnailRoute(v.id, v.author),
      mimeType: "video/tiktok",
      size: null,
    };
    const row = await prisma.libraryVideo.upsert({
      where: { shop_provider_externalId: { shop, provider: "tiktok", externalId: v.id } },
      create: { shop, provider: "tiktok", externalId: v.id, source, ...data },
      update: { ...data, hidden: false },
    });
    saved.push(row);
  }
  return saved;
}

// ── Auto-sync (connected account) ───────────────────────────────────────
// The shared engine (socialSync.server.js) does the work; see there.

export function syncTikTokAccount(shop, { force = false } = {}) {
  return syncAccount({
    shop,
    provider: "tiktok",
    list: listAccountVideos,
    save: saveTikTokVideos,
    force,
    minInterval: 45_000,
    maxPages: 25, // × 20 = the newest 500
  });
}

export function setTikTokAutoSync(shop, on) {
  return setAutoSync(shop, "tiktok", on);
}
