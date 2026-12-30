import {
  useState,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useDeferredValue,
  isValidElement,
} from "react";
import { useNavigate } from "@remix-run/react";
import {
  Text,
  Badge,
  Icon,
  BlockStack,
  Tooltip,
  TextField,
} from "@shopify/polaris";
import {
  ChevronDownIcon,
  LockIcon,
  SearchIcon,
} from "@shopify/polaris-icons";
import { useT } from "../../i18n";
import {
  highlightRanges,
  normalizeSearch,
  pickVisible,
  scoreSection,
  searchTerms,
  termHit,
} from "../../utils/settingsSearch";
import "./Collapse.css";

export const AccordionContext = createContext(null);

const SEARCH_INPUT_ID = "svp-settings-search";

/* ------------------------------------------------------------------ search */

// Props whose string values are user-visible text worth searching.
const TEXT_PROPS = [
  "label",
  "title",
  "helpText",
  "placeholder",
  "content",
  "details",
  "heading",
];
// Of those, the ones that name a single setting (shown as match hints).
const LABEL_PROPS = new Set(["label", "title", "heading"]);

/**
 * Walk a React element tree (props only — nothing is rendered) and collect the
 * visible strings: control labels, help text, plain text children and select
 * option labels. Collapsed sections never render their children, so this is
 * how search can see inside them. Custom components are covered as far as the
 * props they receive (e.g. label="Autoplay"); their internal output is not.
 */
function collectText(node, out, depth = 0) {
  if (node == null || typeof node === "boolean" || depth > 40) return;
  if (typeof node === "string" || typeof node === "number") {
    const s = String(node).trim();
    if (s) out.all.push(s);
    return;
  }
  if (Array.isArray(node)) {
    for (const n of node) collectText(n, out, depth + 1);
    return;
  }
  if (!isValidElement(node)) return;
  const p = node.props || {};
  for (const key of TEXT_PROPS) {
    const v = p[key];
    if (typeof v === "string" && v.trim()) {
      out.all.push(v.trim());
      if (LABEL_PROPS.has(key)) out.labels.push(v.trim());
    } else if (isValidElement(v) || Array.isArray(v)) {
      collectText(v, out, depth + 1);
    }
  }
  if (Array.isArray(p.options)) {
    for (const o of p.options) {
      const l = typeof o === "string" ? o : o?.label;
      if (typeof l === "string") out.all.push(l);
    }
  }
  collectText(p.children, out, depth + 1);
}

// Every exact occurrence of every query word, marked.
function Highlight({ text, query }) {
  const ranges = highlightRanges(text, query);
  if (!ranges.length) return text;
  const parts = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(
      <mark key={i} className="svp-collapse__mark">
        {text.slice(a, b)}
      </mark>,
    );
    at = b;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

// Inside an opened section, find the visible text that best matches the
// query (most words, labels before help text, then page order), mark it
// briefly and scroll it into view.
/**
 * Scroll `el` into view inside its own scroll box (the settings sidebar) and
 * nowhere else. Element.scrollIntoView also scrolls every ancestor, including
 * the customize page's document, which is overflow:hidden: Safari and Firefox
 * do move it, and the merchant then has no way to scroll it back.
 * `block` is "nearest" or "center", as in scrollIntoView.
 */
function scrollWithin(el, block = "nearest") {
  if (!el) return;
  let box = el.parentElement;
  while (box && box !== document.body) {
    const oy = getComputedStyle(box).overflowY;
    if ((oy === "auto" || oy === "scroll") && box.scrollHeight > box.clientHeight)
      break;
    box = box.parentElement;
  }
  if (!box || box === document.body) return;
  const b = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  let delta = 0;
  if (block === "center") {
    delta = r.top + r.height / 2 - (b.top + box.clientHeight / 2);
  } else if (r.top < b.top) {
    delta = r.top - b.top;
  } else if (r.bottom > b.top + box.clientHeight) {
    delta = Math.min(r.bottom - (b.top + box.clientHeight), r.top - b.top);
  }
  if (delta) box.scrollBy({ top: delta, behavior: "smooth" });
}

const HIT_CLASS = "svp-search-hit";
const LABEL_SELECTOR = "label, legend, h2, h3, h4, .Polaris-Label";
function revealHit(root, query) {
  if (!root) return false;
  const terms = searchTerms(query);
  if (!terms.length) return false;
  root
    .querySelectorAll("." + HIT_CLASS)
    .forEach((el) => el.classList.remove(HIT_CLASS));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let best = null;
  let bestScore = 0;
  let node;
  while ((node = walker.nextNode())) {
    const text = normalizeSearch(node.nodeValue);
    if (!text.trim()) continue;
    let hits = 0;
    let quality = 0;
    for (const term of terms) {
      const h = termHit(term, text);
      if (h) {
        hits++;
        quality += h;
      }
    }
    if (!hits) continue;
    const parent = node.parentElement;
    const isLabel = !!parent?.closest(LABEL_SELECTOR);
    const el =
      parent?.closest(LABEL_SELECTOR) ||
      parent?.closest("p, span, button, div");
    if (!el || !el.offsetParent) continue;
    // Words found dominate, then label vs help text, then hit quality.
    const score = hits * 10 + (isLabel ? 5 : 0) + quality;
    if (score > bestScore) {
      best = el;
      bestScore = score;
    }
  }
  if (!best) return false;
  best.classList.add(HIT_CLASS);
  scrollWithin(best, "center");
  setTimeout(() => best.classList.remove(HIT_CLASS), 2400);
  return true;
}

/* --------------------------------------------------------------- accordion */

export const Accordion = ({
  children,
  defaultOpenId = null,
  searchable = true,
  // Icon-only rail (customize page on mobile): sections show just their
  // icon, and tapping one opens it and calls onCompactPick so the page can
  // expand the sidebar again.
  compact = false,
  // Whether to carry the rail's styling class. It only has an effect on small
  // screens, so the page can set it before the screen width is known.
  compactLook = compact,
  onCompactPick,
}) => {
  const t = useT("controls");
  const [openId, setOpenId] = useState(defaultOpenId);
  const [query, setQuery] = useState("");
  // The input updates on every keystroke; the (heavier) filtering of every
  // section follows a beat behind, so typing never stutters.
  const deferredQuery = useDeferredValue(query);
  // title -> { matched, tier, score } reported by every Collapse while
  // searching; undefined once it unmounts.
  const [matches, setMatches] = useState({});
  const prevOpenRef = useRef(null);
  const listRef = useRef(null);
  // Set when Enter opens the best match: that section then scrolls to the
  // matching control once its body has rendered.
  const [revealFor, setRevealFor] = useState(null);

  const reportMatch = useCallback((title, report) => {
    setMatches((m) => {
      const old = m[title];
      if (
        old === report ||
        (old &&
          report &&
          old.matched === report.matched &&
          old.tier === report.tier &&
          old.score === report.score)
      )
        return m;
      return { ...m, [title]: report };
    });
  }, []);

  const termCount = searchTerms(deferredQuery).length;
  const searching = termCount > 0;
  // Best first; ties keep page order.
  const { titles: matchTitles, partial } = useMemo(
    () => (searching ? pickVisible(matches, termCount) : { titles: [], partial: false }),
    [searching, matches, termCount],
  );
  const visibleSet = useMemo(() => new Set(matchTitles), [matchTitles]);
  const bestTitle = matchTitles[0];
  const noResults = searching && matchTitles.length === 0;

  const openBest = () => {
    if (!bestTitle) return;
    setOpenId(bestTitle);
    setRevealFor(bestTitle);
  };
  const clearReveal = useCallback(() => setRevealFor(null), []);
  const focusFirstResult = () => {
    listRef.current?.querySelector(".svp-collapse__header")?.focus();
  };

  // Remember what was open before searching, restore it when cleared; while
  // searching, open the first match if the open one dropped out of results.
  useEffect(() => {
    if (!searching) {
      if (prevOpenRef.current !== null) {
        setOpenId(prevOpenRef.current);
        prevOpenRef.current = null;
      }
      return;
    }
    if (prevOpenRef.current === null) prevOpenRef.current = openId ?? "";
    if (!openId || !visibleSet.has(openId)) {
      setOpenId(matchTitles.length === 1 ? matchTitles[0] : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, deferredQuery, matchTitles.join("|")]);

  // "/" focuses the search box, like most settings UIs.
  useEffect(() => {
    if (!searchable) return;
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      const tag = el?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el?.isContentEditable
      )
        return;
      const input = document.getElementById(SEARCH_INPUT_ID);
      if (input) {
        e.preventDefault();
        input.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchable]);

  return (
    <AccordionContext.Provider
      value={{
        openId,
        setOpenId,
        query: deferredQuery,
        reportMatch,
        visible: searching ? visibleSet : null,
        revealFor,
        clearReveal,
        compact,
        onCompactPick,
      }}
    >
      <div className={`svp-accordion${compactLook ? " is-compact" : ""}`}>
        {searchable && (
          <div className="svp-accordion__search" role="search">
            <div
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("");
                // Enter: open the best match and jump to the setting.
                else if (e.key === "Enter" && searching) {
                  e.preventDefault();
                  openBest();
                }
                // Down arrow: move into the results.
                else if (e.key === "ArrowDown" && searching) {
                  e.preventDefault();
                  focusFirstResult();
                }
              }}
            >
              <TextField
                id={SEARCH_INPUT_ID}
                label={t("search.label")}
                labelHidden
                value={query}
                onChange={setQuery}
                placeholder={t("search.placeholder")}
                prefix={<Icon source={SearchIcon} tone="subdued" />}
                suffix={
                  !searching ? (
                    <kbd className="svp-accordion__kbd" aria-hidden="true">
                      /
                    </kbd>
                  ) : undefined
                }
                clearButton
                onClearButtonClick={() => setQuery("")}
                autoComplete="off"
              />
            </div>
            {searching && (
              <div className="svp-accordion__count" aria-live="polite">
                {noResults ? null : (
                  <>
                    {partial
                      ? t("search.partialCount", { count: matchTitles.length })
                      : t("search.resultCount", { count: matchTitles.length })}
                    <span className="svp-accordion__hintkeys" aria-hidden="true">
                      {" · "}
                      {t("search.enterHint")}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div className="svp-accordion__list" ref={listRef}>
          {children}
        </div>

        {noResults && (
          <div className="svp-accordion__empty" aria-live="polite">
            <span className="svp-accordion__empty-icon">
              <Icon source={SearchIcon} tone="subdued" />
            </span>
            <Text as="p" variant="bodyMd" fontWeight="semibold">
              {t("search.noResults", { query: deferredQuery.trim() })}
            </Text>
            <Text as="p" variant="bodySm" tone="subdued">
              {t("search.noResultsHint")}
            </Text>
            <button
              type="button"
              className="svp-accordion__clear"
              onClick={() => setQuery("")}
            >
              {t("search.clear")}
            </button>
          </div>
        )}
      </div>
    </AccordionContext.Provider>
  );
};

/* ---------------------------------------------------------------- collapse */

/**
 * Collapse — an expandable settings section for the customizer sidebar.
 */
const Collapse = ({
  title,
  children,
  pro = false,
  toggleable = false,
  toggleLabel = "",
  toggleValue = false,
  toggleOnChange = () => {},
  defaultOpen = false,
  leftIcon,
  activeOption = "",
  keywords = "",
}) => {
  const accordion = useContext(AccordionContext);
  const [localIsOpen, setLocalIsOpen] = useState(defaultOpen);
  const rootRef = useRef(null);
  const userOpenedRef = useRef(false);
  const navigate = useNavigate();
  const t = useT("controls");
  const tc = useT("common");

  const query = accordion?.query?.trim() || "";
  const searching = searchTerms(query).length > 0;

  // Only walk the children while a search is running.
  const result = useMemo(() => {
    if (!searching)
      return { match: true, matched: 0, tier: 0, score: 0, hints: [] };
    const out = { all: [], labels: [] };
    collectText(children, out);
    return scoreSection(query, {
      title,
      labels: out.labels,
      text: [keywords, ...out.all],
    });
  }, [searching, query, children, title, keywords]);

  const reportMatch = accordion?.reportMatch;
  useEffect(() => {
    reportMatch?.(
      title,
      searching
        ? { matched: result.matched, tier: result.tier, score: result.score }
        : undefined,
    );
  }, [reportMatch, title, searching, result.matched, result.tier, result.score]);
  useEffect(() => {
    return () =>
      reportMatch?.(title, undefined); // unmounted: drop from results
  }, [reportMatch, title]);

  // If inside an Accordion, we sync with it
  const isOpen = accordion ? accordion.openId === title : localIsOpen;

  // Initial sync for defaultOpen if inside Accordion
  useEffect(() => {
    if (accordion && defaultOpen && accordion.openId === null) {
      accordion.setOpenId(title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening one section closes the one above it, which shifts the page; keep
  // the header the user just clicked in view.
  useEffect(() => {
    if (isOpen && userOpenedRef.current && rootRef.current) {
      userOpenedRef.current = false;
      requestAnimationFrame(() =>
        scrollWithin(rootRef.current),
      );
    }
  }, [isOpen]);

  // Opened by Enter in the search box: scroll to the matching control.
  const revealFor = accordion?.revealFor;
  const clearReveal = accordion?.clearReveal;
  useEffect(() => {
    if (!isOpen || revealFor !== title || !searching) return;
    clearReveal?.();
    // After the body has painted. Not cancelled on re-render: clearing
    // revealFor re-renders straight away, and that must not stop the scroll.
    requestAnimationFrame(() => {
      const body = rootRef.current?.querySelector(".svp-collapse__body");
      if (!revealHit(body, query))
        scrollWithin(rootRef.current);
    });
  }, [isOpen, revealFor, title, searching, query, clearReveal]);

  const handleToggle = () => {
    userOpenedRef.current = !isOpen;
    if (accordion?.compact) {
      // In the icon rail a tap always opens the section, never closes it.
      userOpenedRef.current = true;
      accordion.setOpenId(title);
      accordion.onCompactPick?.(title);
      return;
    }
    if (accordion) {
      accordion.setOpenId(accordion.openId === title ? null : title);
    } else {
      setLocalIsOpen((open) => !open);
    }
  };

  // Inside an Accordion the sections are compared with each other (closest
  // matches when nothing has every word); standalone, all words must match.
  const shown = !searching
    ? true
    : accordion?.visible
      ? accordion.visible.has(title)
      : result.match;
  if (!shown) return null;

  const visibleHints = result.hints.slice(0, 3);
  const moreHints = result.hints.length - visibleHints.length;

  return (
    <section
      ref={rootRef}
      className={`svp-collapse${isOpen ? " is-open" : ""}`}
    >
      <div
        role="button"
        className="svp-collapse__header"
        onClick={handleToggle}
        aria-expanded={isOpen}
        title={accordion?.compact ? title : undefined}
        aria-label={
          isOpen
            ? t("collapse.collapse", { title })
            : t("collapse.expand", { title })
        }
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleToggle();
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            // Move between section headers; up from the first goes back to
            // the search box.
            const headers = Array.from(
              e.currentTarget
                .closest(".svp-accordion__list")
                ?.querySelectorAll(".svp-collapse__header") || [],
            );
            const i = headers.indexOf(e.currentTarget);
            const next = headers[i + (e.key === "ArrowDown" ? 1 : -1)];
            if (next) {
              e.preventDefault();
              next.focus();
            } else if (e.key === "ArrowUp") {
              const input = document.getElementById(SEARCH_INPUT_ID);
              if (input) {
                e.preventDefault();
                input.focus();
              }
            }
          }
        }}
      >
        {toggleable && (
          <div
            className="svp-collapse__toggle"
            onClick={(e) => e.stopPropagation()}
          >
            <s-switch
              label={toggleLabel || title}
              labelAccessibilityVisibility="exclusive"
              checked={toggleValue}
              disabled={pro}
              onChange={(event) => toggleOnChange(event.target.checked)}
            />
          </div>
        )}

        {leftIcon && (
          <span className="svp-collapse__icon" aria-hidden="true">
            {leftIcon}
          </span>
        )}

        <span className="svp-collapse__titles">
          <span className="svp-collapse__title">
            <Highlight text={title} query={query} />
          </span>
          {searching && !isOpen && visibleHints.length > 0 && (
            <span className="svp-collapse__hints">
              {visibleHints.map((h, i) => (
                <span key={h + i} className="svp-collapse__hint">
                  <Highlight text={h} query={query} />
                </span>
              ))}
              {moreHints > 0 && (
                <span className="svp-collapse__hint is-more">
                  +{moreHints}
                </span>
              )}
            </span>
          )}
        </span>

        <span className="svp-collapse__meta">
          {pro && (
            <Tooltip content={t("collapse.requiresPro")}>
              <Badge tone="magic" icon={LockIcon}>
                {tc("pro")}
              </Badge>
            </Tooltip>
          )}
          {activeOption !== "" && (
            <span
              className={`svp-collapse__status${activeOption ? " is-on" : ""}`}
            >
              <span className="svp-collapse__dot" aria-hidden="true" />
              {activeOption ? t("collapse.active") : t("collapse.inactive")}
            </span>
          )}
          <span className="svp-collapse__chevron" aria-hidden="true">
            <Icon source={ChevronDownIcon} tone="subdued" />
          </span>
        </span>
      </div>

      {isOpen && (
        <div className="svp-collapse__body">
          {pro ? (
            <div className="pro-wrapper">
              <BlockStack gap="400">{children}</BlockStack>
              {/* A real <button>, not a div with role="button": the div had
                  no keydown handler, so it took focus but could not be
                  activated from the keyboard. */}
              <button
                type="button"
                className="pro-overlay"
                onClick={() => navigate("/app/pricing")}
                aria-label={t("collapse.upgradeToUnlock", { title })}
              >
                <span className="pro-label">{t("collapse.upgradeToPro")}</span>
              </button>
            </div>
          ) : (
            <BlockStack gap="400">{children}</BlockStack>
          )}
        </div>
      )}
    </section>
  );
};

export default Collapse;
