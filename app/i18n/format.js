/**
 * Message lookup and formatting, shared by the React hook (index.jsx) and the
 * server helper (i18n.server.js). Client-safe.
 *
 * Messages are flat JSON per namespace: { "key": "Text with {name}" }.
 *  - {name} placeholders are filled from `vars`.
 *  - Plurals: with a numeric `vars.count`, `key_one` / `key_few` / … (the
 *    locale's Intl.PluralRules category) is used when present, else
 *    `key_other`, else `key`.
 *  - Rich text: <tag>chunk</tag> pairs, rendered by the caller (see t.rich in
 *    index.jsx). Not nested.
 *
 * Catalog shape: { [namespace]: { [key]: message } }.
 */

/** Builds a namespace -> messages map from an import.meta.glob result. */
export function catalogFromGlob(files, locale) {
  const out = {};
  const prefix = `/locales/${locale}/`;
  for (const [path, messages] of Object.entries(files)) {
    const at = path.indexOf(prefix);
    if (at === -1) continue;
    const ns = path.slice(at + prefix.length).replace(/\.json$/, "");
    out[ns] = messages;
  }
  return out;
}

const pluralRulesCache = new Map();
function pluralCategory(locale, count) {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    try {
      rules = new Intl.PluralRules(locale);
    } catch {
      rules = new Intl.PluralRules("en");
    }
    pluralRulesCache.set(locale, rules);
  }
  return rules.select(count);
}

function lookup(messages, key, locale, vars) {
  if (!messages) return undefined;
  if (vars && typeof vars.count === "number") {
    const plural =
      messages[`${key}_${pluralCategory(locale, vars.count)}`] ??
      messages[`${key}_other`];
    if (plural !== undefined) return plural;
  }
  return messages[key];
}

/** The raw message: the locale's, else English, else the key itself. */
export function resolveMessage(catalog, fallback, locale, ns, key, vars) {
  const found =
    lookup(catalog[ns], key, locale, vars) ??
    lookup(fallback[ns], key, "en", vars);
  if (found === undefined) {
    if (import.meta.env?.DEV) console.warn(`[i18n] missing ${ns}:${key}`);
    return key;
  }
  return found;
}

/** Fills {name} placeholders. Numbers are formatted for the locale. */
export function interpolate(message, locale, vars) {
  if (!vars) return message;
  return message.replace(/\{(\w+)\}/g, (m, name) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return m;
    const v = vars[name];
    if (typeof v === "number") {
      try {
        return new Intl.NumberFormat(locale).format(v);
      } catch {
        return String(v);
      }
    }
    return v;
  });
}

/** Splits "a <b>bold</b> c" into ["a ", { tag: "b", text: "bold" }, " c"]. */
export function splitRich(message) {
  const parts = [];
  const re = /<(\w+)>([\s\S]*?)<\/\1>/g;
  let last = 0;
  let m;
  while ((m = re.exec(message))) {
    if (m.index > last) parts.push(message.slice(last, m.index));
    parts.push({ tag: m[1], text: m[2] });
    last = m.index + m[0].length;
  }
  if (last < message.length) parts.push(message.slice(last));
  return parts;
}
