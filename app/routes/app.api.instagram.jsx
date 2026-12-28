import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getAccessToken } from "../utils/cloudAccounts.server";
import { hit } from "../utils/rateLimit.server";
import {
  InstagramError,
  listAccountVideos,
  queryAccountVideos,
  resolveVideoLink,
  saveInstagramVideos,
  setInstagramAutoSync,
  syncInstagramAccount,
} from "../utils/instagram.server";

// The media modal's Instagram folder — same contract as /app/api/tiktok.
// Connecting/disconnecting goes through /app/api/cloud (provider "instagram").
//
//   GET ?source=account&cursor=               → the connected account's videos
//   POST { intent:"link", url }               → add one post/reel by link
//   POST { intent:"import", source:"account", ids }  (Instagram media ids)
//   POST { intent:"sync", force? }            → auto-sync the connected account
//   POST { intent:"settings", autoSync }      → turn auto-sync on/off
//
// Only Instagram's own API is called. Account imports are re-read with the
// merchant's token, so only their own media can be added from that source.

const LIMIT = { limit: 60, windowMs: 60_000 };

function fail(err) {
  if (err instanceof InstagramError) {
    return json({ error: err.code, message: err.message }, { status: err.status });
  }
  console.error("[instagram]", err);
  return json({ error: "instagram" }, { status: 502 });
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
      return json(await syncInstagramAccount(shop, { force: body.force === true }));
    }

    if (body?.intent === "settings") {
      await setInstagramAutoSync(shop, body.autoSync === true);
      if (body.autoSync === true) {
        return json(await syncInstagramAccount(shop, { force: true }));
      }
      return json({ autoSync: false });
    }

    if (body?.intent === "link") {
      const video = resolveVideoLink(body.url);
      // If it is one of the merchant's own videos, the next sync fills in the
      // title and cover; on its own a link carries neither.
      return json({ items: await saveInstagramVideos(shop, [video]) });
    }

    if (body?.intent === "import" && body.source === "account") {
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))].slice(0, 20);
      if (!ids.length) return json({ error: "noVideos" }, { status: 400 });
      const token = await getAccessToken(shop, "instagram");
      if (!token) return json({ error: "reconnect" }, { status: 401 });
      const videos = await queryAccountVideos(token, ids);
      return json({ items: await saveInstagramVideos(shop, videos, { source: "account" }) });
    }

    return json({ error: "unknown intent" }, { status: 400 });
  } catch (err) {
    return fail(err);
  }
};
