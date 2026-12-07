/**
 * Shopper-facing player strings in every bundled language, for the public
 * pages the app serves itself (the /embed/:id iframe page and the headless
 * /svp/i18n.json catalog).
 *
 * One source of truth: these are the theme app extension's own locale files,
 * the same ones the storefront blocks render through `| t`. Server-only on
 * purpose — the browser cannot load files from extensions/ in `shopify app
 * dev` (see storefrontStrings.js), so loaders pick the language and hand the
 * strings to the page as data.
 */
import ar from "../../extensions/star-video-player/locales/ar.json";
import bn from "../../extensions/star-video-player/locales/bn.json";
import de from "../../extensions/star-video-player/locales/de.json";
import en from "../../extensions/star-video-player/locales/en.default.json";
import es from "../../extensions/star-video-player/locales/es.json";
import fr from "../../extensions/star-video-player/locales/fr.json";
import it from "../../extensions/star-video-player/locales/it.json";
import ja from "../../extensions/star-video-player/locales/ja.json";
import ko from "../../extensions/star-video-player/locales/ko.json";
import nl from "../../extensions/star-video-player/locales/nl.json";
import ptBR from "../../extensions/star-video-player/locales/pt-BR.json";
import zhCN from "../../extensions/star-video-player/locales/zh-CN.json";
import {
  DEFAULT_STOREFRONT_STRINGS,
  LOCALE_PATTERN,
} from "./storefrontStrings.js";

const CATALOG = {
  en: en.svp_player.ui,
  ar: ar.svp_player.ui,
  bn: bn.svp_player.ui,
  de: de.svp_player.ui,
  es: es.svp_player.ui,
  fr: fr.svp_player.ui,
  it: it.svp_player.ui,
  ja: ja.svp_player.ui,
  ko: ko.svp_player.ui,
  nl: nl.svp_player.ui,
  "pt-br": ptBR.svp_player.ui,
  "zh-cn": zhCN.svp_player.ui,
};

/**
 * The catalog entry for a locale: the exact one (pt-BR), else its language
 * (fr-CA -> fr), else a regional one for a bare language (pt -> pt-BR,
 * zh-TW -> zh-CN).
 */
function catalogKey(locale) {
  const lower = String(locale).toLowerCase();
  if (CATALOG[lower]) return lower;
  const lang = lower.split("-")[0];
  if (CATALOG[lang]) return lang;
  return Object.keys(CATALOG).find((k) => k.split("-")[0] === lang) ?? null;
}

function canonical(key) {
  const [lang, region] = key.split("-");
  return region ? `${lang}-${region.toUpperCase()}` : lang;
}

/** Every string in `locale`, English filling anything not translated. */
export function getStorefrontStrings(locale) {
  const key =
    locale && LOCALE_PATTERN.test(String(locale)) ? catalogKey(locale) : null;
  return key
    ? { ...DEFAULT_STOREFRONT_STRINGS, ...CATALOG[key] }
    : { ...DEFAULT_STOREFRONT_STRINGS };
}

/**
 * The locale for a public page: an explicit ?lang= wins, then the browser's
 * Accept-Language (first bundled match, in the browser's order), then English.
 * Returned as the catalog's canonical code ("pt-BR"), safe for <html lang>.
 */
export function resolveStorefrontLocale(langParam, acceptLanguage) {
  const candidates = [];
  if (langParam) candidates.push(String(langParam).trim());
  if (acceptLanguage) {
    for (const part of String(acceptLanguage).split(",")) {
      const tag = part.split(";")[0].trim();
      if (tag && tag !== "*") candidates.push(tag);
    }
  }
  for (const c of candidates) {
    if (!LOCALE_PATTERN.test(c)) continue;
    const key = catalogKey(c);
    if (key) return canonical(key);
  }
  return "en";
}
