import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { instagramPlayback, playUploadedFile } from "../utils/instagramPlayback.server";
import { getAccessToken, profileImport } from "../utils/cloudAccounts.server";
import { hit } from "../utils/rateLimit.server";
import { normalizeInstagramUsername } from "../utils/instagram";
import {
  discoverProfile,
  InstagramError,
  listAccountVideos,
  queryAccountVideos,
  queryProfileVideos,
  readerToken,
  readPost,
  readProfile,
  resolveVideoLink,
  saveInstagramVideos,
  setInstagramAutoSync,
  syncInstagramAccount,
} from "../utils/instagram.server";

// The media modal's Instagram folder — same contract as /app/api/tiktok.
// Connecting/disconnecting goes through /app/api/cloud (provider "instagram").
//
//   GET ?source=account&cursor=               → the connected account's videos
//   GET ?source=user&username=&cursor=        → a public profile's videos
//                                               (only when profileImport())
//   POST { intent:"link", url }               → add one post/reel by link
//   POST { intent:"import", source:"account", ids }  (Instagram media ids)
//   POST { intent:"import", source:"user", username, ids }  (shortcodes)
//   POST { intent:"file", id, fileId }        → play a library video from a
//                                               video in Shopify Files instead
//   POST { intent:"sync", force? }            → auto-sync the connected account
//   POST { intent:"settings", autoSync }      → turn auto-sync on/off
//
// Only Instagram's own API and public embeds are read. Account imports are re-read with the
// merchant's token, so only their own media can be added from that source.

const LIMIT = { limit: 60, windowMs: 60_000 };

function fail(err) {
  if (err instanceof InstagramError) {
    return json({ error: err.code, message: err.message }, { status: err.status });
  }
  console.error("[instagram]", err);
  return json({ error: "instagram" }, { status: 502 });
}

/** With a file where Meta gives one; else the public list, which has none. */
async function profilePage(shop, username, cursor) {
  const token = await readerToken(shop);
  if (token) {
    try {
      return await discoverProfile(token, username, cursor);
    } catch (err) {
      // Not a professional account, or the connection lacks the permission.
      if (cursor || err.code === "rateLimited") throw err;
    }
  }
  const page = await readProfile(username);
  return { ...page, videos: page.videos.map((v) => ({ ...v, file: false })) };
}

function limited(shop) {
  const r = hit(`instagram:${shop}`, LIMIT);
  return r.ok
    ? null
    : json({ error: "rateLimited" }, { status: 429, headers: { "Retry-After": String(r.retryAfter) } });
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const params = new URL(request.url).searchParams;
  const blocked = limited(shop);
  if (blocked) return blocked;

  try {
    if (params.get("source") === "account") {
      const token = await getAccessToken(shop, "instagram");
      if (!token) return json({ error: "reconnect" }, { status: 401 });
      return json(await listAccountVideos(token, (params.get("cursor") || "").slice(0, 512)));
    }
    if (params.get("source") === "user" && profileImport("instagram")) {
      const username = normalizeInstagramUsername(params.get("username"));
      if (!username) return json({ error: "badUsername" }, { status: 400 });
      return json(await profilePage(shop, username, (params.get("cursor") || "").slice(0, 512)));
    }
    return json({ error: "unknown source" }, { status: 400 });
  } catch (err) {
    return fail(err);
  }
};

export const action = async ({ request }) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  if (request.method !== "POST") {
    return json({ error: "method not allowed" }, { status: 405 });
  }
  const blocked = limited(shop);
  if (blocked) return blocked;
  const body = await request.json().catch(() => ({}));

  try {
    if (body?.intent === "sync") {
      return json(await syncInstagramAccount(shop, { force: body.force === true }));
    }

    if (body?.intent === "settings") {
      await setInstagramAutoSync(shop, body.autoSync === true);
      if (body.autoSync === true) {
        return json(await syncInstagramAccount(shop, { force: true }));
      }
      return json({ autoSync: false });
    }

    if (body?.intent === "file") {
      const item = await playUploadedFile(admin, shop, body);
      return item ? json({ items: [item] }) : json({ error: "noVideos" }, { status: 400 });
    }

    if (body?.intent === "link") {
      const video = resolveVideoLink(body.url);
      // The link alone carries no title or cover. Without them the video still
      // plays, and a sync fills them in if it is the merchant's own.
      const post = profileImport("instagram")
        ? await readPost(video.id).catch(() => null)
        : null;
      // Its author may be a professional account Meta gives the file for.
      const token = post?.author && (await readerToken(shop));
      const [found] = token
        ? await queryProfileVideos(token, post.author, [video.id]).catch(() => [])
        : [];
      return json({ items: await instagramPlayback(shop, await saveInstagramVideos(shop, [found?.file ? found : post || video])) });
    }

    if (body?.intent === "import" && body.source === "account") {
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))].slice(0, 20);
      if (!ids.length) return json({ error: "noVideos" }, { status: 400 });
      const token = await getAccessToken(shop, "instagram");
      if (!token) return json({ error: "reconnect" }, { status: 401 });
      const videos = await queryAccountVideos(token, ids);
      return json({ items: await instagramPlayback(shop, await saveInstagramVideos(shop, videos, { source: "account" })) });
    }

    // Read again on the server, so only that profile's videos are added.
    if (body?.intent === "import" && body.source === "user" && profileImport("instagram")) {
      const username = normalizeInstagramUsername(body.username);
      if (!username) return json({ error: "badUsername" }, { status: 400 });
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).slice(0, 20).map(String))];
      const token = await readerToken(shop);
      const found = token ? await queryProfileVideos(token, username, ids) : [];
      const chosen = found.filter((v) => v.file); // only ones our player can play
      if (!chosen.length) return json({ error: "noVideos" }, { status: 400 });
      return json({ items: await instagramPlayback(shop, await saveInstagramVideos(shop, chosen)) });
    }

    return json({ error: "unknown intent" }, { status: 400 });
  } catch (err) {
    return fail(err);
  }
};
