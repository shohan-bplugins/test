import prisma from "../db.server";
import { sanitizeVideoRecord } from "./sanitize";
import { rewriteDriveUrls } from "./driveStream.server";
import { instagramPlayback } from "./instagramPlayback.server";
import { driveFileIds, shopifyUrlsForDrive } from "./driveImport.server";

/**
 * The player settings a shopper's browser may see, for the given player ids.
 *
 * The one place that decides what is public: used by the settings API
 * (app.api.video.jsx) and by the iframe page (embed.$id.jsx), which sends the
 * same records with its HTML. Unknown ids are simply absent from the result.
 *
 * @param {string[]} ids well-formed player ids
 * @returns {Promise<object[]>}
 */
export async function loadPlayerSettings(ids) {
  let data = await prisma.video.findMany({
    where: { id: { in: ids } },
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
    const files = driveFileIds(item);
    if (!files.size) continue;
    if (!byShop.has(item.shop)) byShop.set(item.shop, new Set());
    files.forEach((id) => byShop.get(item.shop).add(id));
  }
  const shopifyUrls = new Map();
  for (const [shop, files] of byShop) {
    shopifyUrls.set(shop, await shopifyUrlsForDrive(shop, files));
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

  return data;
}
