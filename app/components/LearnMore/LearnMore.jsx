/**
 * "Learn more" notes for the customize page: a tinted callout with a
 * one-sentence summary, and a side panel (slides in from the right, like the
 * storefront's Shoppable product panel) with a short GIF at the top, real
 * storefront screenshots and the full explanation. Used by Popup, Lightbox
 * and Shoppable.
 *
 * GIFs and screenshots live in public/learn-more/, the screenshots taken from
 * the real storefront of the dev store (see tutorial/tools/.lm-shot.mjs).
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import "./LearnMore.css";

/** A real storefront screenshot from public/learn-more/. */
export function Shot({ name, alt = "" }) {
  return (
    <img
      className="pp-shot"
      src={`/learn-more/${name}.jpg`}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}

/**
 * The looping GIF at the top of a side panel, from public/learn-more/.
 * `still` is the screenshot shown instead to people who prefer less motion.
 */
export function Clip({ name, still }) {
  return (
    <picture className="pp-drawer-clip">
      <source
        media="(prefers-reduced-motion: reduce)"
        srcSet={`/learn-more/${still}.jpg`}
      />
      <img
        // A new name is a new image, so the old GIF never lingers.
        key={name}
        className="pp-shot"
        src={`/learn-more/${name}.gif`}
        alt=""
        width="760"
        height="475"
        decoding="async"
      />
    </picture>
  );
}

const TONE_ICON = {
  "is-info": "M10 9v5.5M10 5.8v.3",
  "is-kept": "M5 10.5l3 3 7-7",
  "is-hidden": "M10 5.5v5.5M10 14.2v.3",
};

export function CalloutIcon({ tone }) {
  return (
    <span className="pp-callout-icon" aria-hidden="true">
      <svg viewBox="0 0 20 20">
        <path d={TONE_ICON[tone]} />
      </svg>
    </span>
  );
}

/**
 * The full text of a note, in a panel that slides in from the right (a
 * sheet from the bottom on a narrow screen), like the storefront's
 * Shoppable product panel. Closes on its X, a click outside or Escape, and
 * hands focus back to the Learn more link.
 */
export function DetailsDrawer({ tone, title, onClose, children }) {
  const tc = useT("common");
  const titleId = useId();
  const [shown, setShown] = useState(false);
  const closeRef = useRef(null);
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setTimeout(() => onCloseRef.current(), reduced ? 0 : 280);
  }, []);

  useEffect(() => {
    // Two frames, so the panel is laid out off screen before it slides in.
    let r2;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setShown(true));
    });
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [close]);

  return createPortal(
    <div className={`pp-drawer${shown ? " is-open" : ""}`}>
      <div className="pp-drawer-backdrop" onClick={close} aria-hidden="true" />
      <div
        className={`pp-drawer-panel ${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="pp-drawer-head">
          <CalloutIcon tone={tone} />
          <h2 id={titleId} className="pp-drawer-title">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="pp-drawer-close"
            aria-label={tc("close")}
            onClick={close}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5.5 5.5l9 9m0-9l-9 9" />
            </svg>
          </button>
        </div>
        <div className="pp-drawer-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A titled block of a side panel. */
export function DrawerSection({ title, children }) {
  return (
    <section className="pp-drawer-section">
      <h3 className="pp-drawer-h">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Drawings side by side (stacked when narrow), each with a caption and an
 * optional line under it. `current` highlights the one in use, with a
 * Selected badge unless `badge` is false.
 */
export function DrawerFigures({ items }) {
  const t = useT("customize");
  return (
    <div className="pp-drawer-figs">
      {items.map((f) => (
        <figure
          key={f.caption}
          className={`pp-drawer-fig${f.current ? " is-current" : ""}`}
        >
          <div className="pp-drawer-art">{f.art}</div>
          <figcaption>
            <span className="pp-drawer-fig-cap">
              {f.caption}
              {f.current && f.badge !== false && (
                <span className="pp-drawer-badge">
                  {t("popup.details.selected")}
                </span>
              )}
            </span>
            {f.text && <span className="pp-drawer-fig-text">{f.text}</span>}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Parts of a screenshot, each with whether the merchant has it on. */
export function DrawerLegend({ items }) {
  const tc = useT("common");
  return (
    <ol className="pp-drawer-legend">
      {items.map((it) => (
        <li key={it.label} className={it.on ? "" : "is-off"}>
          <span className="pp-drawer-legend-label">{it.label}</span>
          <span className="pp-drawer-legend-state">
            {tc(it.on ? "on" : "off")}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * One option inside a side panel: a drawing of the store page, its name,
 * what it does to the layout, its note and when to pick it.
 */
export function DetailOption({ tone, name, title, current, art, best, children }) {
  const t = useT("customize");
  return (
    <div
      className={`pp-drawer-option ${tone}${current ? " is-current" : ""}`}
      aria-current={current ? "true" : undefined}
    >
      {art && <div className="pp-drawer-art">{art}</div>}
      <p className="pp-drawer-option-name">
        {name}
        {current && (
          <span className="pp-drawer-badge">{t("popup.details.selected")}</span>
        )}
      </p>
      {title && (
        <p className="pp-drawer-option-title">
          <CalloutIcon tone={tone} />
          {title}
        </p>
      )}
      {children && <p className="pp-drawer-text">{children}</p>}
      {best && <p className="pp-drawer-best">{best}</p>}
    </div>
  );
}

/**
 * A tinted note with an icon. `kept`: what the chosen trigger does to the
 * layout (green kept / amber hidden); `info` makes it a blue tip instead.
 * It shows the title and a one-sentence summary (children) with a Learn more
 * link; `details` is the side panel's content: drawings of the store page
 * and the full explanation.
 */
export function LayoutCallout({ kept, info = false, title, children, details }) {
  const tc = useT("common");
  const tone = info ? "is-info" : kept ? "is-kept" : "is-hidden";
  const [open, setOpen] = useState(false);
  const moreRef = useRef(null);
  return (
    <div className={`pp-callout ${tone}`} role="status">
      <CalloutIcon tone={tone} />
      <div className="pp-callout-body">
        <p className="pp-callout-title">{title}</p>
        <p className="pp-callout-text">
          {children}{" "}
          {details && (
            <button
              ref={moreRef}
              type="button"
              className="pp-callout-more"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              {tc("learnMore")}
            </button>
          )}
        </p>
      </div>
      {open && (
        <DetailsDrawer
          tone={tone}
          title={title}
          onClose={() => {
            setOpen(false);
            moreRef.current?.focus({ preventScroll: true });
          }}
        >
          {details}
        </DetailsDrawer>
      )}
    </div>
  );
}
