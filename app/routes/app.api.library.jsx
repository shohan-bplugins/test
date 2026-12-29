import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { instagramPlayback } from "../utils/instagramPlayback.server";
import { saveLibraryFiles } from "../utils/libraryVideos.server";

// The media picker's "Google Drive" and "Dropbox" folders: videos the merchant
// linked from their own drive. Files are never copied — each row stores the
// direct stream URL the storefront player plays from.
//
// The playable URL is always built HERE from the provider's file id / shared
// link, never taken from the request, so a crafted request cannot plant an
// arbitrary URL in the library.

const PROVIDERS = new Set(["gdrive", "dropbox"]);

function publicConfig() {
  return {
    googleApiKey: process.env.GOOGLE_API_KEY || "",
    googleClientId: process.env.GOOGLE_CLIENT_ID || "",
    googleAppId: process.env.GOOGLE_APP_ID || "",
    dropboxAppKey: process.env.DROPBOX_APP_KEY || "",
  };
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const items = await prisma.libraryVideo.findMany({
    // Hidden = a synced TikTok video the merchant removed (see DELETE).
    // Spelled out: Prisma's `NOT { hidden: true }` follows SQL null rules and
    // would also drop every row that has no `hidden` field (all older rows).
    where: {
      shop: session.shop,
      OR: [{ hidden: false }, { hidden: null }, { hidden: { isSet: false } }],
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  // After a disconnect, Instagram rows fall back to the official embed.
  return json({ items: await instagramPlayback(session.shop, items), config: publicConfig() });
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const body = await request.json().catch(() => ({}));

  if (request.method === "DELETE") {
    if (typeof body?.id !== "string") {
      return json({ error: "missing id" }, { status: 400 });
    }
    // Scoped by shop, so one store can never remove another's rows.
    // A video synced from the connected TikTok account is hidden instead of
    // deleted, so the next auto-sync doesn't add it straight back.
    const hidden = await prisma.libraryVideo.updateMany({
      where: { id: body.id, shop, provider: "tiktok", source: "account" },
      data: { hidden: true },
    });
    if (!hidden.count) {
      await prisma.libraryVideo.deleteMany({ where: { id: body.id, shop } });
    }
    return json({ ok: true });
  }

  if (request.method !== "POST") {
    return json({ error: "method not allowed" }, { status: 405 });
  }

  const files = Array.isArray(body?.files) ? body.files.slice(0, 50) : [];
  const provider = body?.provider;
  if (!PROVIDERS.has(provider) || !files.length) {
    return json({ error: "invalid request" }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_API_KEY;
  if (provider === "gdrive" && !apiKey) {
    return json({ error: "Google Drive is not configured" }, { status: 503 });
  }

  const saved = await saveLibraryFiles(shop, provider, files);
  return json({ items: saved });
};
