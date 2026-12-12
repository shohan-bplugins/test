// Overlay collision guard for the admin Live Preview.
//
// Port of the storefront guard in
// extensions/star-video-player/assets/svp-player.js ("Overlay collision
// guard"): keep both in step. The overlay badge is pinned to a corner, and so
// is the shop button, product cards and bag, and the popup/story UI. With two
// on the same corner one covers the other. After any of that UI changes,
// measure it and, if it covers the badge, slide the badge inward along the
// corner the merchant chose (down from a top corner, up from a bottom one)
// until it clears. It never switches corners and only the badge moves.

export const OVERLAY_OBSTACLES = [
  ".svp-shop-cards > *",
  ".svp-shop-bag",
  ".svp-shop-dot",
  ".svp-pp-close",
  ".svp-pp-unmute",
  ".svp-pp-nav",
  ".svp-pp-top",
  ".svp-pp-shead",
  ".svp-pp-sbar",
  ".svp-pp-stitle",
  "[data-svp-avoid]",
].join(",");

export const OVERLAY_GAP = 10; // the 10px corner offset of .h5vp_overlay
const CORNERS = ["top_right", "top_left", "bottom_right", "bottom_left"];

export function rectsHit(a, b) {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

/**
 * Where the badge should sit: null to leave it at its corner (nothing in the
 * way, or no clear spot at all), else the inset in px from the top (top
 * corners) or bottom (bottom corners) of the player.
 * Pure, so it can be unit tested.
 */
export function overlayInset(area, w, h, corner, obstacles, gap = OVERLAY_GAP) {
  if (!obstacles.length) return null;
  const c = CORNERS.includes(corner) ? corner : "top_right";
  const top = c.startsWith("top");
  const left = c.endsWith("left");
  const rectAt = (inset) => {
    const y = top ? area.top + inset : area.bottom - inset - h;
    const x = left ? area.left + gap : area.right - gap - w;
    return { left: x, right: x + w, top: y, bottom: y + h };
  };
  let inset = gap;
  const maxInset = area.height - h - gap;
  for (let i = 0; i < obstacles.length + 1 && inset <= maxInset; i++) {
    const r = rectAt(inset);
    const hit = obstacles.find((o) => rectsHit(r, o));
    if (!hit) return inset === gap ? null : inset;
    inset = top ? hit.bottom - area.top + gap : area.bottom - hit.top + gap;
  }
  return null;
}

// Laid out, not visibility:hidden, and no faded-out ancestor (the shop layer
// hides its cards by fading the whole layer).
function seen(el, stop) {
  if (window.getComputedStyle(el).visibility === "hidden") return false;
  for (let n = el; n && n !== stop && n !== document.body; n = n.parentElement)
    if (Number(window.getComputedStyle(n).opacity) === 0) return false;
  return true;
}

function obstacleRects(badge, area) {
  const out = [];
  const pop = badge.closest(".svp-pp-root");
  const nodes = (pop || document).querySelectorAll(OVERLAY_OBSTACLES);
  for (const el of nodes) {
    if (el === badge || badge.contains(el) || el.contains(badge)) continue;
    if (!pop && el.closest(".svp-pp-root")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || !rectsHit(r, area)) continue;
    if (!seen(el, pop)) continue;
    out.push(r);
  }
  return out;
}

function cornerOf(badge) {
  return CORNERS.find((c) => badge.classList.contains(c)) || "top_right";
}

// The overlay badge comes first: when it sits at the top right, a
// self-playing tile's sound / pause circles (and the top-right products
// under them) move down below it, instead of the badge moving for them.
// Set as --svp-tc-off on the player; written only when it changes, so the
// guard's own mutation watcher doesn't loop.
function tileCtrlsBelowBadge(container, badge) {
  if (!container.querySelector(".svp-tc")) return;
  let off = 0;
  const area = container.getBoundingClientRect();
  const b = badge?.isConnected ? badge.getBoundingClientRect() : null;
  // The circles' column: the right-hand 56px, top 100px of the player.
  if (b && b.width >= 1 && b.height >= 1 && area.width >= 1) {
    const col = {
      left: area.right - 56,
      right: area.right,
      top: area.top,
      bottom: area.top + 100,
    };
    if (rectsHit(b, col))
      off = Math.max(0, Math.min(b.bottom - area.top - 4, area.height - 100));
  }
  const v = off ? Math.round(off) + "px" : "";
  if (container.style.getPropertyValue("--svp-tc-off") !== v) {
    if (v) container.style.setProperty("--svp-tc-off", v);
    else container.style.removeProperty("--svp-tc-off");
  }
}

function place(container) {
  const badge = container.querySelector(".h5vp_overlay");
  placeBadge(container, badge);
  tileCtrlsBelowBadge(container, badge);
}

function placeBadge(container, badge) {
  if (!badge) return;
  // Back to the merchant's corner before measuring, so a badge moved earlier
  // returns once its corner is free again.
  badge.style.top = badge.style.bottom = badge.style.left = badge.style.right =
    "";
  const area = container.getBoundingClientRect();
  if (area.width < 1 || area.height < 1) return;
  const w = badge.offsetWidth;
  const h = badge.offsetHeight;
  if (!w || !h) return;
  const corner = cornerOf(badge);
  const inset = overlayInset(area, w, h, corner, obstacleRects(badge, area));
  if (inset == null) return;
  const top = corner.startsWith("top");
  const left = corner.endsWith("left");
  badge.style[top ? "top" : "bottom"] = inset + "px";
  badge.style[top ? "bottom" : "top"] = "auto";
  badge.style[left ? "left" : "right"] = OVERLAY_GAP + "px";
  badge.style[left ? "right" : "left"] = "auto";
}

const guarded = new Set();
let queued = false;
let watching = false;

function run() {
  queued = false;
  for (const c of guarded) {
    if (!c.isConnected) guarded.delete(c);
    else place(c);
  }
}

function queue() {
  if (queued || !guarded.size) return;
  queued = true;
  setTimeout(run, 50);
}

/**
 * Keep the .h5vp_overlay badge inside a Plyr container clear of the shop and
 * popup UI. Safe to call repeatedly for the same container (the badge may be
 * re-rendered; it is looked up afresh on every check).
 */
export function guardOverlay(container) {
  if (typeof window === "undefined" || !container) return;
  if (!guarded.has(container)) {
    guarded.add(container);
    if (typeof MutationObserver === "function") {
      // Shop cards come and go on a timeline: re-check whenever the player's
      // DOM changes. Plyr's control bar updates constantly and our own badge
      // moves are style changes on it: skip both.
      new MutationObserver((list) => {
        for (const m of list) {
          const t = m.target;
          const el = t.nodeType === 1 ? t : t.parentElement;
          if (el?.closest?.(".plyr__controls, .h5vp_overlay")) continue;
          return queue();
        }
      }).observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden"],
      });
    }
  }
  if (!watching) {
    watching = true;
    window.addEventListener("resize", queue);
    document.addEventListener("transitionend", queue, true);
  }
  queue();
}
