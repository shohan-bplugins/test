/**
 * Dashboard translations on the server: picking the merchant's language, and
 * translating messages an action returns (toasts, errors).
 *
 *   const t = getServerT(request, "videos");
 *   return json({ ok: true, message: t("saved") });
 */
import { DEFAULT_LOCALE, parseAcceptLanguage, pickLocale } from "./config";
import { catalogFromGlob, interpolate, resolveMessage } from "./format";

import polarisDe from "@shopify/polaris/locales/de.json";
import polarisEs from "@shopify/polaris/locales/es.json";
import polarisFr from "@shopify/polaris/locales/fr.json";
import polarisIt from "@shopify/polaris/locales/it.json";
import polarisJa from "@shopify/polaris/locales/ja.json";
import polarisKo from "@shopify/polaris/locales/ko.json";
import polarisNl from "@shopify/polaris/locales/nl.json";
import polarisPtBR from "@shopify/polaris/locales/pt-BR.json";
import polarisZhCN from "@shopify/polaris/locales/zh-CN.json";

const FILES = import.meta.glob("./locales/*/*.json", {
  eager: true,
  import: "default",
});

const catalogs = new Map();
/** Every namespace of one locale: { [ns]: { [key]: message } }. */
export function catalogFor(locale) {
  let catalog = catalogs.get(locale);
  if (!catalog) {
    catalog = catalogFromGlob(FILES, locale);
    catalogs.set(locale, catalog);
  }
  return catalog;
}

/*
 * Polaris React's built-in strings (pagination, modal close, filters…), sent
 * with the app's own catalog. Polaris has no Arabic; it stays English there.
 */
const POLARIS = {
  de: polarisDe,
  es: polarisEs,
  fr: polarisFr,
  it: polarisIt,
  ja: polarisJa,
  ko: polarisKo,
  nl: polarisNl,
  "pt-BR": polarisPtBR,
  "zh-CN": polarisZhCN,
};
/** Polaris's translations for `locale`, or null for its bundled English. */
export function polarisTranslationsFor(locale) {
  return POLARIS[locale] ?? null;
}

/** Shopify's ?locale=, remembered for requests that don't carry it. */
export const LOCALE_COOKIE = "svp_admin_locale";

/**
 * A language the merchant chose (the dashboard's language picker, or ?lang=),
 * kept until they choose "auto" again.
 */
export const OVERRIDE_COOKIE = "svp_admin_lang";

function cookieValue(request, name) {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * The merchant's admin language, most specific first:
 *
 *  1. An explicit choice: the language picker's `lang` (passed in), or
 *     ?lang= in the URL, else the remembered choice (cookie). Shopify never
 *     sets either. "auto" clears it.
 *  2. ?locale= — Shopify adds this on every load in the admin, from the
 *     admin user's language setting. Adding ?locale= to the admin URL by hand
 *     does not work: Shopify's own value is appended after it and wins.
 *  3. The remembered ?locale= (cookie): client navigations and actions
 *     don't carry the query string.
 *  4. The browser's Accept-Language, then English.
 */
export function resolveAdminLocale(
  request,
  lang = new URL(request.url).searchParams.get("lang"),
) {
  const url = new URL(request.url);
  const override =
    lang === "auto" ? null : lang || cookieValue(request, OVERRIDE_COOKIE);
  return pickLocale([
    override,
    // The last ?locale=, should there be more than one: Shopify appends its
    // own after any query the admin URL carried.
    url.searchParams.getAll("locale").at(-1),
    cookieValue(request, LOCALE_COOKIE),
    ...parseAcceptLanguage(request.headers.get("Accept-Language")),
  ]);
}

/*
 * Partitioned and SameSite=None because the app runs in the admin's
 * cross-site iframe; where a browser refuses the cookie anyway, the fallbacks
 * above still apply.
 */
const COOKIE_ATTRS =
  "Path=/; Max-Age=31536000; SameSite=None; Secure; Partitioned";

/** The picker's current value: the chosen locale, or "auto". */
export function languageChoice(request) {
  const lang = new URL(request.url).searchParams.get("lang");
  if (lang === "auto") return "auto";
  const chosen = lang || cookieValue(request, OVERRIDE_COOKIE);
  return chosen ? pickLocale([chosen]) : "auto";
}

/**
 * Set-Cookie values remembering an explicit choice (`lang`, defaulting to
 * ?lang=) and Shopify's ?locale=, when there are any.
 */
export function localeCookieHeaders(
  request,
  lang = new URL(request.url).searchParams.get("lang"),
) {
  const url = new URL(request.url);
  const out = [];
  if (lang === "auto") {
    out.push(
      `${OVERRIDE_COOKIE}=; Path=/; Max-Age=0; SameSite=None; Secure; Partitioned`,
    );
  } else if (lang) {
    out.push(
      `${OVERRIDE_COOKIE}=${encodeURIComponent(pickLocale([lang]))}; ${COOKIE_ATTRS}`,
    );
  }
  const fromShopify = url.searchParams.getAll("locale").at(-1);
  if (fromShopify) {
    out.push(
      `${LOCALE_COOKIE}=${encodeURIComponent(pickLocale([fromShopify]))}; ${COOKIE_ATTRS}`,
    );
  }
  return out;
}

const EN = () => catalogFor(DEFAULT_LOCALE);

/** A translator for one namespace, for loaders and actions. */
export function getServerT(request, ns) {
  const locale = resolveAdminLocale(request);
  const catalog = catalogFor(locale);
  return (key, vars) =>
    interpolate(resolveMessage(catalog, EN(), locale, ns, key, vars), locale, vars);
}
