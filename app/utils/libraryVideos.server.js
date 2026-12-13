import prisma from "../db.server";
import { stripTags } from "./sanitize";
import { driveStreamUrl, dropboxStreamUrl, isDriveFileId } from "./cloudVideo";
import { ensureDriveImport } from "./driveImport.server";

/**
 * Store picked Google Drive / Dropbox videos in the shop's library (upsert by
 * provider file id) and return the rows. The playable URL is always built
 * here from the file id / shared link, never taken from the client.
 */
export async function saveLibraryFiles(shop, provider, files) {
  const apiKey = process.env.GOOGLE_API_KEY;
  const saved = [];
  for (const f of files) {
    const name = stripTags(String(f?.name || "")).slice(0, 255) || "Untitled";
    let externalId;
    let url;
    let thumbnail = null;

    if (provider === "gdrive") {
      if (!isDriveFileId(f?.id)) continue;
      externalId = f.id;
      url = driveStreamUrl(f.id, apiKey);
      // Stable for public files, unlike the API's expiring thumbnailLink.
      thumbnail = `https://drive.google.com/thumbnail?id=${f.id}&sz=w320`;
    } else {
      url = dropboxStreamUrl(f?.link);
      if (!url) continue;
      // Dropbox's Chooser id ("id:abc…") when present, else the link itself.
      externalId =
        typeof f?.id === "string" && f.id.length < 200 ? f.id : url;
    }

    const data = {
      name,
      url,
      // Dropbox Chooser thumbnails expire after a few hours, so they are not
      // stored; the card shows its placeholder instead.
      thumbnail,
      mimeType:
        typeof f?.mimeType === "string" ? f.mimeType.slice(0, 100) : null,
      size: Number.isFinite(Number(f?.size)) ? Math.min(Number(f.size), 2 ** 31 - 1) : null,
    };

    const row = await prisma.libraryVideo.upsert({
      where: {
        shop_provider_externalId: { shop, provider, externalId },
      },
      create: { shop, provider, externalId, ...data },
      update: data,
    });
    saved.push(row);
    // Copy it into the store's Shopify Files (background), so storefronts
    // play it from Shopify's CDN instead of streaming it from Drive.
    if (provider === "gdrive") ensureDriveImport(row);
  }

  return saved;
}
