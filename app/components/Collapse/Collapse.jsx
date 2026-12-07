import {
  useState,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useCallback,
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
import "./Collapse.css";

export const AccordionContext = createContext(null);

const SEARCH_INPUT_ID = "svp-settings-search";

/* ------------------------------------------------------------------ search */

const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");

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

function Highlight({ text, query }) {
  const q = query.trim();
  if (!q) return text;
  const idx = normalize(text).indexOf(normalize(q));
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="svp-collapse__mark">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

/* --------------------------------------------------------------- accordion */

export const Accordion = ({
  children,
  defaultOpenId = null,
  searchable = true,
}) => {
  const t = useT("controls");
  const [openId, setOpenId] = useState(defaultOpenId);
  const [query, setQuery] = useState("");
  // title -> { match, order } for every Collapse mounted inside.
  const [matches, setMatches] = useState({});
  const prevOpenRef = useRef(null);

  const reportMatch = useCallback((title, match) => {
    setMatches((m) => (m[title] === match ? m : { ...m, [title]: match }));
  }, []);

  const searching = query.trim() !== "";
  const matchTitles = Object.keys(matches).filter((k) => matches[k]);
  const noResults = searching && matchTitles.length === 0;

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
    if (!openId || !matches[openId]) {
      setOpenId(matchTitles.length === 1 ? matchTitles[0] : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, query, matchTitles.join("|")]);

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
      value={{ openId, setOpenId, query, reportMatch }}
    >
      <div className="svp-accordion">
        {searchable && (
          <div className="svp-accordion__search" role="search">
            <div
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("");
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
                {noResults
                  ? null
                  : t("search.resultCount", { count: matchTitles.length })}
              </div>
            )}
          </div>
        )}

        <div className="svp-accordion__list">{children}</div>

        {noResults && (
          <div className="svp-accordion__empty" aria-live="polite">
            <span className="svp-accordion__empty-icon">
              <Icon source={SearchIcon} tone="subdued" />
            </span>
            <Text as="p" variant="bodyMd" fontWeight="semibold">
              {t("search.noResults", { query: query.trim() })}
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
  const searching = query !== "";

  // Only walk the children while a search is running.
  const result = useMemo(() => {
    if (!searching) return { match: true, hints: [], titleMatch: false };
    const q = normalize(query);
    const terms = q.split(/\s+/).filter(Boolean);
    const out = { all: [], labels: [] };
    collectText(children, out);
    const haystack = normalize(
      [title, keywords, ...out.all].join(" \u0001 "),
    );
    const match = terms.every((term) => haystack.includes(term));
    const titleMatch = normalize(title).includes(q);
    const seen = new Set();
    const hints = out.labels.filter((l) => {
      const n = normalize(l);
      if (seen.has(n) || !terms.every((term) => n.includes(term))) return false;
      seen.add(n);
      return true;
    });
    return { match, hints, titleMatch };
  }, [searching, query, children, title, keywords]);

  const reportMatch = accordion?.reportMatch;
  useEffect(() => {
    reportMatch?.(title, result.match);
  }, [reportMatch, title, result.match]);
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
        rootRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      );
    }
  }, [isOpen]);

  const handleToggle = () => {
    userOpenedRef.current = !isOpen;
    if (accordion) {
      accordion.setOpenId(accordion.openId === title ? null : title);
    } else {
      setLocalIsOpen((open) => !open);
    }
  };

  if (!result.match) return null;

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
            <Highlight text={title} query={result.titleMatch ? query : ""} />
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
