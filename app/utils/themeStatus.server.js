// Reading the merchant's live theme files for the dashboard's status cards:
// is the app embed on, and which app blocks are placed in templates.

// The app embed's block file (extensions/star-video-player/blocks/
// video_player_by_bplugins_script.liquid). The theme editor's activate link
// uses the same handle — keep the two in step.
export const APP_EMBED_HANDLE = "video_player_by_bplugins_script";

// GraphQL selection for a theme file's body. Small text files come back as
// Text; larger or binary ones as Base64 or as a signed download URL, and a
// selection that only asks for Text silently gets an empty body for those.
export const THEME_FILE_BODY_FIELDS = `
  body {
    ... on OnlineStoreThemeFileBodyText { content }
    ... on OnlineStoreThemeFileBodyBase64 { contentBase64 }
    ... on OnlineStoreThemeFileBodyUrl { url }
  }`;

/** The text of a theme file node's body, whichever form Shopify sent. */
export async function readThemeFileBody(body, fetchImpl = fetch) {
  if (!body) return null;
  if (typeof body.content === "string") return body.content;
  if (typeof body.contentBase64 === "string") {
    return Buffer.from(body.contentBase64, "base64").toString("utf8");
  }
  if (typeof body.url === "string") {
    const res = await fetchImpl(body.url);
    if (!res.ok) throw new Error(`theme file download failed: ${res.status}`);
    return res.text();
  }
  return null;
}

/**
 * JSON.parse for theme JSON files. Shopify writes an auto-generated comment
 * header into config/settings_data.json and templates/*.json:
 *
 *   /*
 *    * IMPORTANT: The contents of this file are auto-generated. ...
 *    *\/
 *   { "current": { ... } }
 *
 * Plain JSON.parse throws on it, which made every status read as unknown.
 * Only comments BEFORE the JSON are stripped; string contents are untouched.
 */
export function parseThemeJson(text) {
  if (typeof text !== "string") throw new TypeError("theme file is not text");
  let s = text.replace(/^﻿/, "");
  for (;;) {
    const trimmed = s.trimStart();
    if (trimmed.startsWith("/*")) {
      const end = trimmed.indexOf("*/");
      if (end === -1) throw new SyntaxError("unterminated comment header");
      s = trimmed.slice(end + 2);
    } else if (trimmed.startsWith("//")) {
      const nl = trimmed.indexOf("\n");
      s = nl === -1 ? "" : trimmed.slice(nl + 1);
    } else {
      s = trimmed;
      break;
    }
  }
  return JSON.parse(s);
}

// settings_data.json stores an app embed under current.blocks with
//   type: "shopify://apps/<app-handle>/blocks/<block-handle>/<block-id>"
// The app handle differs between the dev and production apps and the block id
// is per theme, so only the block handle is matched.
//
// Returns true (embed added and on) or false (never added, or switched off).
export function readAppEmbedState(settingsJson) {
  const block = Object.values(settingsJson?.current?.blocks || {}).find(
    (b) =>
      typeof b?.type === "string" &&
      b.type.startsWith("shopify://apps/") &&
      b.type.includes(`/blocks/${APP_EMBED_HANDLE}/`),
  );
  return Boolean(block) && block.disabled !== true;
}

/** Adds this template's app-block placements to `counts` (mutates it). */
export function countAppBlocks(templateJson, counts) {
  // Theme blocks can nest (Horizon puts app blocks inside group blocks), so
  // walk every level, not just the section's own blocks.
  const walk = (blocks) => {
    Object.values(blocks || {}).forEach((block) => {
      const type = block?.type || "";
      if (type.includes("product_video")) counts.product_video++;
      else if (type.includes("video_player_block")) counts.video_player_block++;
      else if (
        type.includes("video_player_by_bplugins") &&
        !type.includes("_script")
      )
        counts.video_player_by_bplugins++;
      walk(block?.blocks);
    });
  };
  Object.values(templateJson?.sections || {}).forEach((section) =>
    walk(section?.blocks),
  );
  return counts;
}
