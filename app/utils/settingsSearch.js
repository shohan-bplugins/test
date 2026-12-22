/**
 * Matching for the customize page's settings search (components/Collapse).
 * Pure functions, no React — shared by the UI and its unit tests.
 *
 * A query is split into words (filler words like "how", "to", "change" are
 * dropped). Each word is looked for in a section's title, control labels and
 * body text; a hit is, best first:
 *   - the whole word                 ("loop"      → "Loop")
 *   - the start of a word            ("auto"      → "Autoplay")
 *   - an English synonym             ("subtitles" → "Captions")
 *   - inside a word, 3+ letters only ("play"      → "Autoplay")
 *   - a typo of a word with the same first letter, 5+ letters only
 *                                    ("autoplya"  → "Autoplay")
 * Case and accents are ignored. A hit in the title beats one in a control
 * label, which beats one in help text or keywords.
 *
 * Sections are compared with each other by the Accordion (see pickVisible):
 * sections that match every word win; if none does, the sections matching
 * the most words are shown as "closest matches". Among those, weaker kinds
 * of match only show when nothing stronger exists (see `tier`): a section
 * that only mentions "gap" stays hidden when another has a "Margin" setting,
 * and a typo can't bury real results.
 */

export const normalizeSearch = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");

const WORD_SPLIT = /[^\p{L}\p{N}]+/u;
const wordsOf = (text) => text.split(WORD_SPLIT).filter(Boolean);

// Filler words in a question-style query ("how do I change the color").
// Dropped only when the query has other words, so searching for one of them
// on its own still works.
const STOP_WORDS = new Set([
  "a", "an", "the", "to", "of", "for", "in", "at", "by", "with", "and", "or",
  "i", "me", "my", "is", "it", "this", "that", "do", "does", "can", "how",
  "where", "what", "want", "please", "change", "set", "setting", "settings",
  "enable", "disable", "turn", "on", "off", "make", "edit", "option", "options",
]);

/** The words of a query, normalized, de-duplicated, filler removed. */
export const searchTerms = (query) => {
  const all = [...new Set(wordsOf(normalizeSearch(query)))];
  const kept = all.filter((w) => !STOP_WORDS.has(w));
  return kept.length ? kept : all;
};

// Words a merchant may type for a setting named differently. Every word in a
// group finds every other one. English only: the UI's own (translated) text
// is always searched as well, so other languages match on their own words.
// Keep groups narrow: a broad word ("button", "size") here makes one query
// light up most sections.
const SYNONYM_GROUPS = [
  ["color", "colour", "brand", "tint", "theme"],
  ["mute", "muted", "sound", "volume", "audio", "silent"],
  ["autoplay", "automatic", "autostart"],
  ["loop", "repeat", "replay"],
  ["share", "sharing", "social", "facebook", "whatsapp", "pinterest", "twitter"],
  ["captions", "caption", "subtitles", "subtitle", "cc", "vtt", "srt", "transcript"],
  ["watermark", "logo"],
  ["password", "protect", "protected", "lock", "private"],
  ["overlay", "cta", "headline"],
  // Popup and Lightbox are separate sections: "lightbox" is not a synonym
  // of "popup", so each search finds its own section first.
  ["popup", "modal"],
  ["shoppable", "product", "products", "cart", "buy", "shop"],
  ["controls", "control", "toolbar"],
  ["ratio", "aspect", "proportion"],
  ["poster", "thumbnail", "cover"],
  ["banner", "hero"],
  ["speed", "rate"],
  ["fullscreen", "maximize"],
  ["pip", "picture"],
  ["carousel", "slider", "slideshow", "slides"],
  ["grid", "gallery", "columns"],
  ["arrows", "arrow", "navigation", "nav"],
  ["dots", "pagination", "bullets", "indicators"],
  ["radius", "rounded", "round", "corners", "corner"],
  ["margin", "spacing", "padding", "gap"],
  ["width", "dimension", "dimensions"],
];

const SYNONYMS = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const word of group) {
    const others = group.filter((w) => w !== word);
    SYNONYMS.set(word, [...(SYNONYMS.get(word) || []), ...others]);
  }
}

/** Typo distance (Damerau–Levenshtein, adjacent swaps count as one), capped. */
export function editDistance(a, b, max = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (
        prev2 &&
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      )
        v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

// Short words get no typo allowance: "loop" would otherwise find "look"/"logo".
const allowedTypos = (term) => (term.length >= 8 ? 2 : term.length >= 5 ? 1 : 0);

// Non-Latin scripts (CJK in particular) don't separate words with spaces, so
// a match inside a "word" there is normal, at any length.
const isNonLatin = (term) => /[^a-z0-9À-ɏ]/.test(term);
const midWordOk = (term) => term.length >= 3 || isNonLatin(term);

// "colors" → "color", "arrows" → "arrow"
const singular = (term) =>
  term.length > 3 && term.endsWith("s") && !term.endsWith("ss")
    ? term.slice(0, -1)
    : null;

export const HIT = { WORD: 1, PREFIX: 0.9, SYNONYM: 0.7, INSIDE: 0.6, TYPO: 0.4 };

/**
 * How well one query word hits one normalized text (see HIT), 0 for none.
 * `words` is wordsOf(text), passed in when the caller already has it.
 */
export function termHit(term, text, words = null) {
  if (!term || !text) return 0;
  const list = words || wordsOf(text);
  const one = singular(term);

  let best = 0;
  for (const w of list) {
    if (w === term || w === one) return HIT.WORD;
    if (w.startsWith(term) || (one && w.startsWith(one))) best = HIT.PREFIX;
  }
  if (best) return best;

  const syns = SYNONYMS.get(term) || (one && SYNONYMS.get(one));
  if (syns && syns.some((s) => list.some((w) => w.startsWith(s))))
    return HIT.SYNONYM;

  if (midWordOk(term) && text.includes(term)) return HIT.INSIDE;

  const typos = allowedTypos(term);
  if (typos) {
    for (const w of list) {
      // Real typos almost never change the first letter; requiring it keeps
      // "title" from finding "little".
      if (w[0] !== term[0]) continue;
      if (editDistance(term, w, typos) <= typos) return HIT.TYPO;
      // A typo in a partly typed long word ("autoply" → "autoplay").
      if (
        term.length >= 6 &&
        w.length > term.length &&
        editDistance(term, w.slice(0, term.length), typos) <= typos
      )
        return HIT.TYPO;
    }
  }
  return 0;
}

const FIELD_WEIGHT = { title: 100, labels: 60, text: 25 };

// The word itself (whole, start, or inside a word), not a synonym or typo.
const isDirect = (h) => h >= HIT.INSIDE && h !== HIT.SYNONYM;

/**
 * Score a section against a query.
 * @param {{ title: string, labels: string[], text: string[] }} fields
 * @returns {{
 *   match: boolean,   every word found
 *   matched: number,  how many of the words were found
 *   total: number,    how many words the query has
 *   fuzzy: boolean,   some found word was found only as a typo
 *   tier: number,     2 = every found word is in the title or a control
 *                     label as typed; 1 = some only via a synonym or in
 *                     help text; 0 = some only as a typo
 *   score: number,    for ranking sections against each other
 *   hints: string[],  control labels to show under a closed section
 * }}
 */
export function scoreSection(query, fields) {
  const terms = searchTerms(query);
  const none = { match: false, matched: 0, total: terms.length, fuzzy: false, tier: 0, score: 0, hints: [] };
  if (!terms.length) return { ...none, match: true };

  const title = normalizeSearch(fields.title);
  const titleWords = wordsOf(title);
  const labels = (fields.labels || [])
    .filter(Boolean)
    .map((l) => [l, normalizeSearch(l)]);
  const labelText = labels.map(([, n]) => n).join(" \u0001 ");
  const labelWords = [...new Set(wordsOf(labelText))];
  const textNorm = normalizeSearch((fields.text || []).join(" \u0001 "));
  const textWords = [...new Set(wordsOf(textNorm))];

  let score = 0;
  let matched = 0;
  let fuzzy = false;
  let direct = true;
  const found = [];
  for (const term of terms) {
    const t = termHit(term, title, titleWords);
    const l = termHit(term, labelText, labelWords);
    const x = termHit(term, textNorm, textWords);
    const best = Math.max(
      t * FIELD_WEIGHT.title,
      l * FIELD_WEIGHT.labels,
      x * FIELD_WEIGHT.text,
    );
    if (!best) continue;
    matched++;
    found.push(term);
    if (Math.max(t, l, x) <= HIT.TYPO) fuzzy = true;
    if (!isDirect(t) && !isDirect(l)) direct = false;
    score += best;
  }
  if (!matched) return none;

  // Control labels that contain every found word, best hits first.
  const seen = new Set();
  const hints = [];
  for (const [raw, n] of labels) {
    if (seen.has(n)) continue;
    const words = wordsOf(n);
    const hits = found.map((term) => termHit(term, n, words));
    if (hits.every((h) => h > 0)) {
      seen.add(n);
      hints.push([raw, hits.reduce((a, b) => a + b, 0)]);
    }
  }
  hints.sort((a, b) => b[1] - a[1]);

  return {
    match: matched === terms.length,
    matched,
    total: terms.length,
    fuzzy,
    tier: fuzzy ? 0 : direct ? 2 : 1,
    score,
    hints: hints.map(([raw]) => raw),
  };
}

/**
 * Decide which sections to show, given every section's scoreSection result.
 * @param {Record<string, {matched:number, tier:number, score:number}>} reports
 * @returns {{ titles: string[], partial: boolean }} titles best first
 *   (ties keep the given order); partial = none matched every word.
 */
export function pickVisible(reports, total) {
  const entries = Object.entries(reports).filter(([, r]) => r && r.matched > 0);
  if (!entries.length) return { titles: [], partial: false };
  const most = Math.max(...entries.map(([, r]) => r.matched));
  let level = entries.filter(([, r]) => r.matched === most);
  const tierOf = (r) => r.tier ?? (r.fuzzy ? 0 : 2);
  const top = Math.max(...level.map(([, r]) => tierOf(r)));
  level = level.filter(([, r]) => tierOf(r) === top);
  level.sort((a, b) => b[1].score - a[1].score);
  return { titles: level.map(([k]) => k), partial: most < total };
}

/**
 * [start, end) ranges in `text` to highlight for the query: the matched part
 * of a word for exact hits, the whole word for synonym and typo hits.
 */
export function highlightRanges(text, query) {
  const terms = searchTerms(query);
  if (!terms.length || !text) return [];
  // NFKD can change length (accents split off); map positions back by
  // normalizing one character at a time.
  const map = [];
  let norm = "";
  for (let i = 0; i < text.length; i++) {
    const n = normalizeSearch(text[i]);
    for (let k = 0; k < n.length; k++) map.push(i);
    norm += n;
  }
  map.push(text.length);
  const ranges = [];
  const add = (a, b) => ranges.push([map[a], map[b - 1] + 1]);

  for (const m of norm.matchAll(/[\p{L}\p{N}]+/gu)) {
    const w = m[0];
    const at = m.index;
    for (const term of terms) {
      if (w.startsWith(term)) add(at, at + term.length);
      else if (midWordOk(term) && w.includes(term)) {
        const i = w.indexOf(term);
        add(at + i, at + i + term.length);
      } else if (termHit(term, w, [w]) > 0) add(at, at + w.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}
