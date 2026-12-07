/**
 * The merchant's own player text, per storefront language.
 *
 * A player's data (Prisma Video.data) holds text a shopper reads: the password
 * screen (passwordProtected.title / .message / .buttonText), the text overlay
 * (overlay.text) and the text watermark (watermark.text). That base text is in
 * the shop's primary language. `data.translations` adds the merchant's
 * translations, keyed by storefront locale ("fr", "pt-BR"):
 *
 *   data.translations = {
 *     fr: { passwordTitle: "Vidéo privée", overlayText: "Soldes !" },
 *     "pt-BR": { passwordButton: "Desbloquear" },
 *   }
 *
 * Sparse: a field left out shows the base text. Everything else (password,
 * colours, positions, the video itself) is shared by every language.
 *
 * Client-safe (no server or extensions/ imports): the editor uses
 * PLAYER_TEXT_FIELDS and pickPlayerTranslation in the browser, and calls
 * sanitizePlayerTranslations on save. The storefront mirror is
 * svpPlayerTranslation / svpLocalizePlayerData in
 * extensions/star-video-player/assets/svp-player.js — keep the two in step.
 */
import { stripTags } from "./sanitize.js";
import { LOCALE_PATTERN } from "./storefrontStrings.js";

/**
 * The translatable fields: where each one's base text lives in `data`, and
 * the longest translation kept.
 */
export const PLAYER_TEXT_FIELDS = [
  { key: "passwordTitle", path: ["passwordProtected", "title"], maxLength: 200 },
  {
    key: "passwordMessage",
    path: ["passwordProtected", "message"],
    maxLength: 300,
  },
  {
    key: "passwordButton",
    path: ["passwordProtected", "buttonText"],
    maxLength: 60,
  },
  { key: "overlayText", path: ["overlay", "text"], maxLength: 200 },
  { key: "watermarkText", path: ["watermark", "text"], maxLength: 100 },
];

/** More than any shop publishes in practice; bounds the record's size. */
export const MAX_PLAYER_LOCALES = 20;

export { LOCALE_PATTERN };

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/**
 * Keeps well-formed locale keys and non-empty strings with tags stripped and
 * clamped to each field's maxLength; drops everything else. Returns `{}` for
 * nothing usable. Run it on save:
 *
 *   data.translations = sanitizePlayerTranslations(form.translations);
 */
export function sanitizePlayerTranslations(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  let count = 0;
  for (const [locale, value] of Object.entries(raw)) {
    if (count >= MAX_PLAYER_LOCALES) break;
    if (FORBIDDEN_KEYS.has(locale) || !LOCALE_PATTERN.test(locale)) continue;
    if (!isPlainObject(value)) continue;
    const text = {};
    for (const { key, maxLength } of PLAYER_TEXT_FIELDS) {
      const v = value[key];
      if (typeof v !== "string") continue;
      const clean = stripTags(v).trim().slice(0, maxLength);
      if (clean) text[key] = clean;
    }
    if (Object.keys(text).length) {
      out[locale] = text;
      count += 1;
    }
  }
  return out;
}

/**
 * The merchant's translation for `locale`: the exact one (pt-BR), else its
 * language's (pt), else `{}`. Only the known string fields are returned.
 */
export function pickPlayerTranslation(data, locale) {
  const all = data && data.translations;
  if (!isPlainObject(all) || !locale) return {};
  const want = String(locale).toLowerCase();
  const lang = want.split("-")[0];
  let exact;
  let byLang;
  for (const [k, v] of Object.entries(all)) {
    const key = k.toLowerCase();
    if (key === want) exact = v;
    else if (key === lang) byLang = v;
  }
  const picked = exact ?? byLang;
  if (!isPlainObject(picked)) return {};
  const out = {};
  for (const { key } of PLAYER_TEXT_FIELDS) {
    if (typeof picked[key] === "string" && picked[key].trim()) {
      out[key] = picked[key];
    }
  }
  return out;
}

/**
 * `data` as a shopper in `locale` reads it: the five text fields replaced
 * where translated, the base text otherwise. Returns a new object (the input
 * is not mutated), or `data` itself when nothing applies. A section the
 * player doesn't have (no overlay, say) is not created.
 */
export function localizePlayerData(data, locale) {
  if (!isPlainObject(data)) return data;
  const tr = pickPlayerTranslation(data, locale);
  if (!Object.keys(tr).length) return data;
  const out = { ...data };
  for (const { key, path } of PLAYER_TEXT_FIELDS) {
    const [section, field] = path;
    if (!tr[key] || !isPlainObject(data[section])) continue;
    if (out[section] === data[section]) out[section] = { ...data[section] };
    out[section][field] = tr[key];
  }
  return out;
}
