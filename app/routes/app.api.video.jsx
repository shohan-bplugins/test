import prisma from "../db.server";
import { sanitizeVideoRecord } from "../utils/sanitize";
import { rewriteDriveUrls } from "../utils/driveStream.server";
import { instagramPlayback } from "../utils/instagramPlayback.server";
import { driveFileIds, shopifyUrlsForDrive } from "../utils/driveImport.server";


export async function loader({ request }) {
  // Handle preflight requests
if (request.method === "OPTIONS") {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "*", // ✅ allow all headers
    },
  });
}

  try {
    const url = new URL(request.url);
    let ids = [];
    try {
      ids = JSON.parse(url.searchParams.get("ids") || "[]");
    } catch {
      ids = [];
    }
    // Only well-formed ObjectIds, and a sane number of them per page.
    const filteredIds = (Array.isArray(ids) ? ids : [])
      .filter((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))
      .slice(0, 50);

    let data = await prisma.video.findMany({
      where: { id: { in: filteredIds } },
      select: {
        id: true,
        shop: true,
        title: true,
        youtube: true,
        vimeo: true,
        videoType: true,
        url: true,
        resetOnEnd: true,
        poster: true,
        autoPlay: true,
        repeat: true,
        controls: true,
        styles: true,
        options: true,
        data: true,
        playerVersion: true,
      },
    });

    // Clean every stored setting before it reaches a storefront, so a payload
    // saved before input sanitising existed cannot run there.
    data = data.map(sanitizeVideoRecord);

    // Google Drive files play from their Shopify copy once imported, and
    // through this app's stream route until then (browsers streaming the
    // direct Drive API URL get a 403 from Google).
    const byShop = new Map();
    for (const item of data) {
      const ids = driveFileIds(item);
      if (!ids.size) continue;
      if (!byShop.has(item.shop)) byShop.set(item.shop, new Set());
      ids.forEach((id) => byShop.get(item.shop).add(id));
    }
    const shopifyUrls = new Map();
    for (const [shop, ids] of byShop) {
      shopifyUrls.set(shop, await shopifyUrlsForDrive(shop, ids));
    }
    data = data.map((item) =>
      rewriteDriveUrls(item, item.shop, shopifyUrls.get(item.shop)),
    );

    // A connected Instagram account's videos play as plain files.
    data = await Promise.all(data.map((item) => instagramPlayback(item.shop, item, { storefront: true })));

    // Hide video URLs if password-protected. The poster is kept on purpose:
    // it is what the storefront paints behind the password form, so a locked
    // video shows its thumbnail instead of a black box. The video itself (url)
    // only comes from /api/video/:id once the password is accepted.
    data = data.map(item => {
      if (item?.data?.passwordProtected?.enabled) {
        return {
          ...item,
          url: null,
          data: {
            ...item.data,
            passwordProtected: {
              ...item.data.passwordProtected,
              password: null,
            },
          },
        };
      }
      return item;
    });

    return new Response(JSON.stringify({ data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*", // Allow any origin
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "*",
      },
    });
  } catch (err) {
    console.error("video settings API error:", err);
    return new Response(JSON.stringify({ error: "Could not load player settings" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
}

export async function action({ request }) {
  return new Response(JSON.stringify({ message: "403 forbidden!!", video: [] }), {
    status: 403,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
