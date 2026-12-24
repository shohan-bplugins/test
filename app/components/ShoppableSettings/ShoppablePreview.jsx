/**
 * ShoppablePreview — the product cards / hotspots over the customize page's
 * preview player, exactly as shoppers will see them (same markup and the
 * storefront's own stylesheet, shopCss.js), following the video's time.
 *
 * It renders into Plyr's container through a portal, so it sits where the
 * storefront puts it and stays visible in the preview's fullscreen. Product
 * details come from the tag's cache (title, image, price from Shopify);
 * the store shows the live values. The hotspot being edited can be dragged
 * straight on the video.
 *
 * In fullscreen the product panel shows on the right beside the video, like
 * the store: always the product the video is showing now, and no panel while
 * it shows none (svpShopFollow in svp-player.js). The preview has only the cached title, image and price;
 * the store adds options, stock and description.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import { tagActiveAt, tagsForItem } from "../../utils/shoppable";
import { SHOP_CSS } from "./shopCss";

const BAG = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 7h12l1 13H5L6 7z" />
    <path d="M9 7a3 3 0 0 1 6 0" />
  </svg>
);
const CLOSE = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
const MINUS = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M5 12h14" />
  </svg>
);
// Same as the store: the side panel needs room for the video beside it.
const SIDE_MIN_WIDTH = 600;

function isFullscreen(container) {
  if (!container || typeof document === "undefined") return false;
  const f = document.fullscreenElement || document.webkitFullscreenElement;
  // A lightbox / popup in fullscreen (the whole dialog) still works as the
  // lightbox, as on the store (svpShopIsFs).
  if (
    f &&
    f !== container &&
    f.classList?.contains("svp-pp-root") &&
    f.contains(container)
  ) {
    return container.classList.contains("plyr--fullscreen-fallback");
  }
  if (f && (f === container || f.contains?.(container))) return true;
  return container.classList.contains("plyr--fullscreen-fallback");
}

// The product the video shows at `time`: the active tag that started last.
function currentTag(tags, time) {
  let best = null;
  tags.forEach((tag) => {
    if (!tagActiveAt(tag, time)) return;
    const s = tag.timing === "range" ? tag.start : 0;
    const b = best && best.timing === "range" ? best.start : 0;
    if (!best || s > b) best = tag;
  });
  return best;
}

const PLUS = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/**
 * @param {object}   props
 * @param {object}   props.shoppable  full shoppable settings
 * @param {object}   props.player     the preview's Plyr instance
 * @param {string}   props.activeTag  tag being edited
 * @param {Function} props.onMoveTag  (id, x, y) when a hotspot is dragged
 * @param {string}   props.itemId     a multiple player's item (_id); "" for
 *                                    a single player
 */
export default function ShoppablePreview({
  shoppable,
  player,
  activeTag = "",
  onMoveTag,
  itemId = "",
}) {
  const t = useT("customize");
  const [time, setTime] = useState(0);
  // Whether the preview is playing: while it plays, every product follows
  // its "When to show" times, exactly as on the store.
  const [playing, setPlaying] = useState(false);
  const [small, setSmall] = useState(false);
  const [maxCards, setMaxCards] = useState(2);
  const layerRef = useRef(null);
  const drag = useRef(null);
  const container = player?.elements?.container || null;
  const [fs, setFs] = useState(false);
  // The product the merchant closed the panel on: it's back with the next.
  const [sideClosed, setSideClosed] = useState("");
  const [qty, setQty] = useState(1);

  // "Below" (cards only): under the player, as svpShopAttach does on the
  // store — after a grid tile's box, or after the single player's box (its
  // flex row wraps so the list starts a new line, as wide as the player).
  // Inside the video in fullscreen, and on a big tile that fills its area.
  const wantBelow =
    !!shoppable?.enabled && shoppable.layout === "card" && shoppable.position === "below";
  const gridBox = container?.closest?.(".plyr-grid-container") || null;
  const singleBox = !gridBox ? container?.closest?.(".starVideoPlayer") || null : null;
  const belowHost =
    !wantBelow || fs
      ? null
      : gridBox
        ? gridBox.classList.contains("pgi-fill")
          ? null
          : gridBox.parentElement
        : singleBox?.parentElement || null;
  const [playerWidth, setPlayerWidth] = useState(0);
  useEffect(() => {
    if (!belowHost || !singleBox) return undefined;
    const prev = { wrap: belowHost.style.flexWrap, align: belowHost.style.alignContent };
    belowHost.style.flexWrap = "wrap";
    belowHost.style.alignContent = "center";
    const measure = () => setPlayerWidth(singleBox.offsetWidth || 0);
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(singleBox);
    return () => {
      ro?.disconnect();
      belowHost.style.flexWrap = prev.wrap;
      belowHost.style.alignContent = prev.align;
    };
  }, [belowHost, singleBox]);

  // Fullscreen (real or Plyr's CSS fallback) opens the side panel.
  useEffect(() => {
    if (!container) return undefined;
    const sync = () => {
      const on = isFullscreen(container);
      setFs((was) => {
        if (was !== on) setSideClosed("");
        return on;
      });
    };
    const later = () => setTimeout(sync, 30);
    const evs = ["enterfullscreen", "exitfullscreen"];
    evs.forEach((ev) => {
      try {
        player?.on?.(ev, later);
      } catch {
        // rebuilding
      }
    });
    document.addEventListener("fullscreenchange", later);
    document.addEventListener("webkitfullscreenchange", later);
    sync();
    return () => {
      evs.forEach((ev) => {
        try {
          player?.off?.(ev, later);
        } catch {
          // already destroyed
        }
      });
      document.removeEventListener("fullscreenchange", later);
      document.removeEventListener("webkitfullscreenchange", later);
    };
  }, [player, container]);

  // Follow the preview's playback.
  useEffect(() => {
    if (!player?.on) return undefined;
    const tick = () => {
      try {
        setTime(Number(player.currentTime) || 0);
      } catch {
        // rebuilding
      }
    };
    const state = () => {
      try {
        setPlaying(!player.paused);
      } catch {
        // rebuilding
      }
    };
    const events = ["timeupdate", "seeked", "loadedmetadata"];
    const states = ["play", "playing", "pause", "ended"];
    events.forEach((ev) => player.on(ev, tick));
    states.forEach((ev) => player.on(ev, state));
    tick();
    state();
    return () => {
      events.forEach((ev) => {
        try {
          player.off(ev, tick);
        } catch {
          // already destroyed
        }
      });
      states.forEach((ev) => {
        try {
          player.off(ev, state);
        } catch {
          // already destroyed
        }
      });
    };
  }, [player]);

  // Compact cards on a narrow preview (the phone frame), like the store.
  useEffect(() => {
    if (!container || typeof ResizeObserver !== "function") return undefined;
    // Same rule as the storefront (svpShopAttach).
    const measure = () => {
      const w = container.clientWidth || 0;
      const h = container.clientHeight || 0;
      const sm = w > 0 && w < 520;
      setSmall(sm);
      setMaxCards(sm || (h > 0 && h < 340) ? 1 : 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [container]);

  const allTags = shoppable?.enabled ? tagsForItem(shoppable, itemId) : [];
  const wide = (container?.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 0)) >= SIDE_MIN_WIDTH;
  const nowTag = container && fs && wide ? currentTag(allTags, time) : null;
  const sideProduct = nowTag && nowTag.id !== sideClosed ? nowTag : null;

  // The video makes room for the panel (the store's svp-shop-side-on rules).
  useEffect(() => {
    if (!container) return undefined;
    container.classList.toggle("svp-shop-side-on", !!sideProduct);
    return () => container.classList.remove("svp-shop-side-on");
  }, [container, sideProduct]);

  // A new product starts at quantity 1.
  const sideId = sideProduct?.id || "";
  useEffect(() => setQty(1), [sideId]);

  if (!container || !shoppable?.enabled) return null;
  const tags = allTags;
  if (!tags.length) return null;

  const layout = shoppable.layout;
  // The tag being edited shows while the video is paused, so the merchant
  // sees (and can drag) what they change. While it plays, it follows its
  // "When to show" times like every other tag, as on the store.
  const below = !!belowHost;
  const pinned = (tag) => tag.id === activeTag && !playing;
  // Below lists every product; a full-width bar swipes through every one on.
  let active = below ? tags : tags.filter((tag) => pinned(tag) || tagActiveAt(tag, time));
  if (layout === "card" && !below && shoppable.position !== "bottom-full") {
    active = [...active]
      .sort((a, b) => {
        if (a.id === activeTag) return -1;
        if (b.id === activeTag) return 1;
        return (b.timing === "range" ? b.start : 0) - (a.timing === "range" ? a.start : 0);
      })
      .slice(0, maxCards);
  }

  const stop = (e) => e.stopPropagation();
  const dragTo = (e) => {
    const d = drag.current;
    const box = layerRef.current?.getBoundingClientRect();
    if (!d || !box?.width) return;
    const x = Math.min(97, Math.max(3, ((e.clientX - box.left) / box.width) * 100));
    const y = Math.min(97, Math.max(3, ((e.clientY - box.top) / box.height) * 100));
    onMoveTag?.(d, Math.round(x * 10) / 10, Math.round(y * 10) / 10);
  };

  const layer = (
    <div
      ref={layerRef}
      className={`svp-shop svp-shop-l-${layout} svp-shop-pos-${
        // "Below" with nowhere below to go: the full-width bar inside.
        wantBelow && !below ? "bottom-full" : shoppable.position
      }${layout === "card" ? ` svp-shop-st-${shoppable.cardStyle || "card"}` : ""}${small ? " svp-shop-sm" : ""}${below ? " svp-shop-below" : ""}${active.length > 1 ? " svp-shop-many" : ""}`}
      style={{
        "--svp-shop-accent": shoppable.accent,
        "--svp-shop-accent-text": shoppable.accentText,
        ...(below && singleBox
          ? { flex: "0 0 100%", maxWidth: playerWidth ? `${playerWidth}px` : "100%" }
          : {}),
      }}
      onClick={stop}
      onPointerDown={stop}
      onMouseDown={stop}
    >
      <style>{SHOP_CSS}</style>
      <div className="svp-shop-cards">
        {layout === "card" &&
          active.map((tag) => (
            <div key={tag.id} className={`svp-shop-card svp-shop-in${tag.id === activeTag ? " sp-focus" : ""}`}>
              <span className="svp-shop-card-main">
                {tag.image ? <img src={tag.image} alt="" /> : <span className="svp-shop-card-noimg">{BAG}</span>}
                <span className="svp-shop-card-text">
                  <span className="svp-shop-card-title">{tag.title || tag.handle}</span>
                  <span className="svp-shop-card-price">{tag.price}</span>
                </span>
              </span>
              <span className="svp-shop-card-add">
                {PLUS}
                <span className="svp-shop-card-add-t">{t("shoppable.preview.add")}</span>
              </span>
            </div>
          ))}
      </div>
      {layout === "hotspot" &&
        tags
          .filter((tag) => active.includes(tag))
          .map((tag) => {
            const editing = tag.id === activeTag;
            return (
              <span
                key={tag.id}
                className={`svp-shop-dot svp-shop-in${editing ? " sp-focus sp-draggable" : ""}${drag.current === tag.id ? " sp-drag" : ""}`}
                style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
                onPointerDown={
                  editing
                    ? (e) => {
                        e.stopPropagation();
                        drag.current = tag.id;
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                      }
                    : undefined
                }
                onPointerMove={editing ? (e) => drag.current && dragTo(e) : undefined}
                onPointerUp={editing ? () => (drag.current = null) : undefined}
                onPointerCancel={editing ? () => (drag.current = null) : undefined}
              >
                <span
                  className={`svp-shop-dot-label${tag.x > 70 ? " svp-shop-dot-l" : tag.x < 30 ? " svp-shop-dot-r" : ""}${tag.y < 25 ? " svp-shop-dot-b" : ""}`}
                  style={editing ? { opacity: 1 } : undefined}
                >
                  {[tag.title || tag.handle, tag.price].filter(Boolean).join(" · ")}
                </span>
              </span>
            );
          })}
      {shoppable.showBag && (
        <span className="svp-shop-bag">
          {BAG}
          <span className="svp-shop-bag-t">{t("shoppable.preview.bag")}</span>
          <span className="svp-shop-bag-n">{new Set(tags.map((tag) => tag.productId)).size}</span>
        </span>
      )}
    </div>
  );

  const side = sideProduct && (
    <div
      className="svp-shop-sheet svp-shop-side svp-shop-open svp-shop-v-product"
      role="dialog"
      aria-modal="false"
      aria-label={sideProduct.title || sideProduct.handle}
      style={{
        "--svp-shop-accent": shoppable.accent,
        "--svp-shop-accent-text": shoppable.accentText,
      }}
      onClick={stop}
      onPointerDown={stop}
      onMouseDown={stop}
      onKeyDown={stop}
    >
      <div className="svp-shop-backdrop" />
      <div className="svp-shop-panel">
        <div className="svp-shop-head">
          <p className="svp-shop-htitle" />
          <button
            type="button"
            className="svp-shop-ib svp-shop-x"
            aria-label={t("shoppable.preview.close")}
            onClick={() => setSideClosed(sideProduct.id)}
          >
            {CLOSE}
          </button>
        </div>
        <div className="svp-shop-body">
          {sideProduct.image ? (
            <div className="svp-shop-gallery">
              <img src={sideProduct.image} alt={sideProduct.title || ""} />
            </div>
          ) : null}
          <h2 className="svp-shop-title">{sideProduct.title || sideProduct.handle}</h2>
          <p className="svp-shop-price">
            <span className="svp-shop-now">{sideProduct.price}</span>
          </p>
          <div className="svp-shop-qrow">
            <p className="svp-shop-opt-name">{t("shoppable.preview.quantity")}</p>
            <div className="svp-shop-qty">
              <button
                type="button"
                className="svp-shop-qbtn"
                aria-label={t("shoppable.preview.decrease")}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                {MINUS}
              </button>
              <input type="number" min="1" max="99" value={qty} readOnly aria-label={t("shoppable.preview.quantity")} />
              <button
                type="button"
                className="svp-shop-qbtn"
                aria-label={t("shoppable.preview.increase")}
                onClick={() => setQty((q) => Math.min(99, q + 1))}
              >
                {PLUS}
              </button>
            </div>
          </div>
        </div>
        <div className="svp-shop-foot">
          {/* A preview: nothing is added to a cart here. */}
          <button type="button" className="svp-shop-add">
            {t("shoppable.preview.addToCart")}
          </button>
          <span className="svp-shop-link">{t("shoppable.preview.details")}</span>
        </div>
      </div>
    </div>
  );

  if (below) {
    return (
      <>
        {createPortal(layer, belowHost)}
        {side ? createPortal(side, container) : null}
      </>
    );
  }

  return createPortal(
    <>
      {layer}
      {side}
    </>,
    container,
  );
}
