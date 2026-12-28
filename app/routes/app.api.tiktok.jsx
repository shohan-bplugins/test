import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken, tiktokProfileImport } from "../utils/cloudAccounts.server";
import { hit } from "../utils/rateLimit.server";
import { isTikTokVideoId, normalizeTikTokUsername } from "../utils/tiktok";
import {
  TikTokError,
  listAccountVideos,
  oembed,
  queryAccountVideos,
  readProfile,
  resolveVideoLink,
  saveTikTokVideos,
  setTikTokAutoSync,
  syncTikTokAccount,
} from "../utils/tiktok.server";

// The media modal's TikTok folder. Connecting/disconnecting the account goes
// through /app/api/cloud (provider "tiktok"), like Google Drive and Dropbox.
//
//   GET ?source=account&cursor=               → the connected account's videos
//   GET ?source=user&username=                → a public profile's latest videos
//                                               (only when tiktokProfileImport())
//   POST { intent:"link", url }               → import one video by link
//   POST { intent:"import", source:"account", ids }
//   POST { intent:"import", source:"user", username, ids }
//   POST { intent:"sync", force? }            → auto-sync the connected account
//   POST { intent:"settings", autoSync }      → turn auto-sync on/off
//
// Only TikTok's own endpoints are called (Display API, oEmbed, profile widget).
//
// Account imports are re-read from the Display API, so only the merchant's
// own videos are added from that source. Whatever the source, the stored URL
// is TikTok's official player built from a numeric id on the server.

const LIMIT = { limit: 60, windowMs: 60_000 };

function fail(err) {
  if (err instanceof TikTokError) {
    return json({ error: err.code, message: err.message }, { status: err.status });
  }
  console.error("[tiktok]", err);
  return json({ error: "tiktok" }, { status: 502 });
}

function limited(shop) {
  const r = hit(`tiktok:${shop}`, LIMIT);
  return r.ok
    ? null
    : json({ error: "rateLimited" }, { status: 429, headers: { "Retry-After": String(r.retryAfter) } });
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const params = new URL(request.url).searchParams;
  const source = params.get("source");
  const cursor = (params.get("cursor") || "").slice(0, 32);

  const blocked = limited(shop);
  if (blocked) return blocked;

  try {
    if (source === "account") {
      const token = await getAccessToken(shop, "tiktok");
      if (!token) return json({ error: "reconnect" }, { status: 401 });
      return json(await listAccountVideos(token, cursor));
    }
    if (source === "user" && tiktokProfileImport()) {
      const username = normalizeTikTokUsername(params.get("username"));
      if (!username) return json({ error: "badUsername" }, { status: 400 });
      return json(await readProfile(username));
    }
    return json({ error: "unknown source" }, { status: 400 });
  } catch (err) {
    return fail(err);
  }
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  if (request.method !== "POST") {
    return json({ error: "method not allowed" }, { status: 405 });
  }
  const blocked = limited(shop);
  if (blocked) return blocked;
  const body = await request.json().catch(() => ({}));

  try {
    if (body?.intent === "sync") {
      return json(await syncTikTokAccount(shop, { force: body.force === true }));
    }

    if (body?.intent === "settings") {
      await setTikTokAutoSync(shop, body.autoSync === true);
      // Turning it on catches up straight away.
      if (body.autoSync === true) {
        return json(await syncTikTokAccount(shop, { force: true }));
      }
      return json({ autoSync: false });
    }

    if (body?.intent === "link") {
      const { id, pageUrl } = await resolveVideoLink(String(body.url || "").slice(0, 2048));
      const meta = await oembed(id, pageUrl);
      if (!meta) throw new TikTokError("notPublic", "video is private or unavailable", 404);
      const items = await saveTikTokVideos(shop, [meta]);
      return json({ items });
    }

    if (body?.intent === "import") {
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))]
        .filter(isTikTokVideoId)
        .slice(0, 20);
      if (!ids.length) return json({ error: "noVideos" }, { status: 400 });

      if (body.source === "account") {
        const token = await getAccessToken(shop, "tiktok");
        if (!token) return json({ error: "reconnect" }, { status: 401 });
        const videos = await queryAccountVideos(token, ids);
        return json({ items: await saveTikTokVideos(shop, videos) });
      }

      // Read again on the server, so only that profile's videos are added.
      if (body.source === "user" && tiktokProfileImport()) {
        const username = normalizeTikTokUsername(body.username);
        if (!username) return json({ error: "badUsername" }, { status: 400 });
        const { videos } = await readProfile(username);
        const chosen = videos.filter((v) => ids.includes(v.id));
        return json({ items: await saveTikTokVideos(shop, chosen) });
      }
    }

    return json({ error: "unknown intent" }, { status: 400 });
  } catch (err) {
    return fail(err);
  }
};
