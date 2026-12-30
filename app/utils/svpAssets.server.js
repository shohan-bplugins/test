import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** The storefront player's files, read from the theme extension's folder. */

// Explicit allow-list: never build a filesystem path out of user input.
export const SVP_ASSETS = {
  "plyr.js": "text/javascript; charset=utf-8",
  "plyr.css": "text/css; charset=utf-8",
  "styles.css": "text/css; charset=utf-8",
  "svp-player.js": "text/javascript; charset=utf-8",
};

// Served under its public name, from the smaller generated copy.
const MINIFIED = { "svp-player.js": "svp-player.min.js" };

const ASSET_DIR = path.join(
  process.cwd(),
  "extensions",
  "star-video-player",
  "assets",
);

/** Short fingerprint of a file's content: its ETag, and its ?v= version. */
export const contentHash = (body) =>
  createHash("sha1").update(body).digest("hex").slice(0, 16);

/** One player file's content. Rejects when it isn't on this server. */
export async function readSvpAsset(file) {
  const original = () => readFile(path.join(ASSET_DIR, file));
  return MINIFIED[file]
    ? readFile(path.join(ASSET_DIR, MINIFIED[file])).catch(original)
    : original();
}

const urls = new Map();

/**
 * `/svp/<file>?v=<hash>`: an address that changes whenever the file does, so
 * browsers may keep the file for good (see svp.$file.jsx). Falls back to the
 * plain address if the file can't be read.
 */
export async function svpAssetUrl(file) {
  // The files can't change while a production server runs.
  if (process.env.NODE_ENV === "production" && urls.has(file)) {
    return urls.get(file);
  }
  try {
    const url = `/svp/${file}?v=${contentHash(await readSvpAsset(file))}`;
    urls.set(file, url);
    return url;
  } catch {
    return `/svp/${file}`;
  }
}
