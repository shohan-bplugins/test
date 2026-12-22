/**
 * Dashboard translations, in React.
 *
 *   const t = useT("videos");
 *   t("heading")                          // "Videos"
 *   t("count", { count: 3 })              // "3 videos" (count_one/count_other)
 *   t.rich("hint", { b: (c) => <Text as="span" fontWeight="bold">{c}</Text> })
 *
 * English is bundled (locales/en/*.json); the merchant's language arrives from
 * the app layout's loader (routes/app.jsx), so only one other language is ever
 * sent to the browser. Anything missing in that language falls back to
 * English, then to the key.
 *
 * The locale is the first one the layout reports, and changes only when the
 * merchant picks another (setLanguage, from the language picker). A later
 * revalidation can come back with a different guess — client navigations
 * don't carry Shopify's ?locale= — so loader updates are deliberately ignored;
 * that stops the UI switching language mid-session on its own.
 */
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import { DEFAULT_LOCALE, localeDir } from "./config";
import {
  catalogFromGlob,
  interpolate,
  resolveMessage,
  splitRich,
} from "./format";

const EN = catalogFromGlob(
  import.meta.glob("./locales/en/*.json", { eager: true, import: "default" }),
  "en",
);

const I18nContext = createContext({
  locale: DEFAULT_LOCALE,
  messages: EN,
  /** The language picker's value: a chosen locale, or "auto". */
  choice: "auto",
  /** Polaris React's own strings for the locale; null means English. */
  polaris: null,
  setLanguage: () => {},
});

const withEnglish = (locale, messages) =>
  locale === "en" || !messages ? EN : messages;

/**
 * @param {{ locale: string, messages?: object | null, polaris?: object | null,
 *   choice?: string, children: import("react").ReactNode }} props
 *   `messages` is the locale's catalog from the loader; omitted or null for
 *   English.
 */
export function I18nProvider({
  locale,
  messages,
  polaris = null,
  choice = "auto",
  children,
}) {
  // First answer wins until the merchant picks; see the note at the top.
  const [state, setState] = useState(() => ({
    locale,
    messages: withEnglish(locale, messages),
    polaris,
    choice,
  }));
  const setLanguage = useCallback((next) => {
    setState({
      locale: next.locale,
      messages: withEnglish(next.locale, next.messages),
      polaris: next.polaris ?? null,
      choice: next.choice,
    });
    document.documentElement.lang = next.locale;
    document.documentElement.dir = localeDir(next.locale);
  }, []);
  const value = useMemo(() => ({ ...state, setLanguage }), [state, setLanguage]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The picker's value and the switch, for the language picker. */
export function useLanguageChoice() {
  const { locale, choice, setLanguage } = useContext(I18nContext);
  return { locale, choice, setLanguage };
}

/** The dashboard's locale, e.g. for Intl.DateTimeFormat. */
export function useLocale() {
  return useContext(I18nContext).locale;
}

/** Polaris React's translations for the current locale (null: English). */
export function usePolarisTranslations() {
  return useContext(I18nContext).polaris;
}

/**
 * A translator: t(key, vars) -> string, and t.rich(key, tags, vars) -> nodes,
 * with each <tag>chunk</tag> rendered by `tags[tag](chunk)`.
 */
export function makeT(locale, messages, ns) {
  const t = (key, vars) =>
    interpolate(resolveMessage(messages, EN, locale, ns, key, vars), locale, vars);
  t.rich = (key, tags, vars) => {
    const text = t(key, vars);
    return splitRich(text).map((part, i) =>
      typeof part === "string" ? (
        <Fragment key={i}>{part}</Fragment>
      ) : (
        <Fragment key={i}>
          {tags[part.tag] ? tags[part.tag](part.text) : part.text}
        </Fragment>
      ),
    );
  };
  return t;
}

/** The translator for one namespace (one JSON file per locale). */
export function useT(ns) {
  const { locale, messages } = useContext(I18nContext);
  return useMemo(() => makeT(locale, messages, ns), [locale, messages, ns]);
}

/**
 * Every string under the given key prefixes of one namespace, as one block of
 * search text: the current language AND English (so "lightbox" still finds
 * the popup settings in German). Placeholders ({count}) and rich-text tags
 * (<b>) are stripped. Used as `keywords` for the customize page's settings
 * search, so sections built from custom components — whose labels the search
 * can't see in the element tree — are still found by their own words.
 *
 *   const popupWords = useSearchText("customize", ["popup."]);
 *
 * `exclude` drops keys under these prefixes (e.g. the Lightbox section's own
 * strings from the Popup section's words).
 */
export function useSearchText(ns, prefixes, exclude = []) {
  const { messages } = useContext(I18nContext);
  const key = prefixes.join("|") + "!" + exclude.join("|");
  return useMemo(() => {
    const out = new Set();
    for (const catalog of [messages?.[ns], EN[ns]]) {
      if (!catalog) continue;
      for (const [k, v] of Object.entries(catalog)) {
        if (typeof v !== "string") continue;
        if (!prefixes.some((p) => k.startsWith(p))) continue;
        if (exclude.some((p) => k.startsWith(p))) continue;
        const clean = v
          .replace(/\{[^}]*\}/g, " ")
          .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
          .trim();
        if (clean) out.add(clean);
      }
    }
    return [...out].join(" \u0001 ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, ns, key]);
}
