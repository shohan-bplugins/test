import { carouselIsCentered } from "./popupSettings";

/**
 * DOM helpers for the admin preview's carousel track. The storefront has its
 * own copy in svp-player.js (svpCarouselMark and the carousel block).
 */

/** The scroll distance of one arrow press: a page, or one tile when centred. */
export function carouselStep(track, style, cols) {
  if (!track) return 0;
  const first = track.firstElementChild;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  const tile = first ? first.offsetWidth + gap : track.offsetWidth;
  if (carouselIsCentered(style)) return tile;
  if (style === "peek" || track.__svpLoop) return tile * Math.max(1, cols || 1);
  return track.offsetWidth;
}

/**
 * The active video: the centre tile for centred styles, otherwise the first
 * tile mostly in view — by position on screen, since the loop reorders tiles.
 */
export function carouselActiveItem(track, style) {
  if (!track || !track.children.length) return 0;
  if (carouselIsCentered(style)) return carouselCenterIndex(track);
  const left = track.getBoundingClientRect().left;
  let best = 0;
  let bestLeft = Infinity;
  Array.from(track.children).forEach((el, i) => {
    const r = el.getBoundingClientRect();
    if (r.right - left > r.width / 2 && r.left < bestLeft) {
      bestLeft = r.left;
      best = i;
    }
  });
  return best;
}

/** Whether a carousel has enough videos to loop at `cols` per row. */
export function carouselCanLoop(count, inView) {
  return count >= Math.ceil(inView) + 2;
}

/**
 * Infinite loop for a carousel track; mirrors svpCarouselLoop in
 * svp-player.js. Flex `order` rotates the tiles so there are always tiles on
 * both sides of the one in view — nothing moves in the DOM, so players keep
 * playing. Visual position p shows item (p + k) % n; after a scroll settles,
 * `recenter` rotates around the active tile and shifts scrollLeft to match.
 * Stored on the track as `track.__svpLoop` for the arrows and dots.
 */
export function createCarouselLoop(track, style) {
  const n = track.children.length;
  const centred = carouselIsCentered(style);
  let k = 0;
  const mod = (v) => ((v % n) + n) % n;
  const apply = () =>
    Array.from(track.children).forEach((el, i) => {
      el.style.order = String(1 + mod(i - k));
    });
  const step = () => {
    const first = track.children[0];
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return first ? first.offsetWidth + gap : track.offsetWidth;
  };
  const pos = (item) => mod(item - k);
  const middle = (cols) =>
    Math.max(0, Math.floor((n - (centred ? 1 : cols)) / 2));
  // Saved once: two jumps in one frame must not restore each other's "none".
  const snap0 = track.style.scrollSnapType;
  const behavior0 = track.style.scrollBehavior;
  const jump = (left) => {
    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";
    track.scrollLeft = left;
    requestAnimationFrame(() => {
      track.style.scrollSnapType = snap0;
      track.style.scrollBehavior = behavior0;
    });
  };
  const rotate = (d) => {
    if (!d) return;
    const left = track.scrollLeft;
    k = mod(k + d);
    apply();
    jump(left - d * step());
  };
  return {
    init(cols) {
      k = mod(-middle(cols));
      apply();
      jump(pos(0) * step());
    },
    recenter(item, cols) {
      rotate(pos(item) - middle(cols));
    },
    // One arrow press from `item`: make room for a whole step, then scroll.
    move(item, dir, cols) {
      const vis = centred ? 1 : cols;
      const count = Math.max(1, Math.min(centred ? 1 : cols, n - vis));
      rotate(pos(item) - (dir > 0 ? n - vis - count : count));
      // After the jump has put snapping back (its own next frame runs
      // first), or Chrome / Safari snap the row back mid-scroll.
      const by = dir * count * step();
      requestAnimationFrame(() => track.scrollBy({ left: by, behavior: "smooth" }));
    },
    snapTo(item) {
      jump(pos(item) * step());
    },
    leftOf(item) {
      return pos(item) * step();
    },
    reapply: apply,
    destroy() {
      Array.from(track.children).forEach((el) => {
        el.style.order = "";
      });
      jump(0);
    },
  };
}

/** One arrow press (dir 1 / -1): loops, or wraps at either end. */
export function carouselMove(track, style, cols, dir) {
  if (!track) return;
  const step = carouselStep(track, style, cols);
  if (track.__svpLoop) {
    track.__svpLoop.move(
      carouselActiveItem(track, style),
      dir,
      Math.max(1, cols || 1),
    );
    return;
  }
  const atEnd =
    Math.ceil(track.scrollLeft + track.clientWidth) >= track.scrollWidth - 10;
  if (dir > 0 && atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
  else if (dir < 0 && track.scrollLeft <= 0)
    track.scrollTo({
      left: track.scrollWidth - track.clientWidth,
      behavior: "smooth",
    });
  else track.scrollBy({ left: dir * step, behavior: "smooth" });
}

/** Index of the tile nearest the middle of the track. */
export function carouselCenterIndex(track) {
  if (!track || !track.children.length) return 0;
  const box = track.getBoundingClientRect();
  const mid = box.left + box.width / 2;
  let best = 0;
  let bestDist = Infinity;
  Array.from(track.children).forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const d = Math.abs(r.left + r.width / 2 - mid);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

/** Which dot is lit for the track's current scroll position. */
export function carouselActiveDot(track, style, cols, dotsCount) {
  if (!track) return 0;
  if (carouselIsCentered(style)) return carouselCenterIndex(track);
  if (track.__svpLoop)
    return Math.floor(carouselActiveItem(track, style) / Math.max(1, cols || 1));
  if (Math.ceil(track.scrollLeft + track.clientWidth) >= track.scrollWidth - 10)
    return Math.max(0, dotsCount - 1);
  const step = carouselStep(track, style, cols);
  return step > 0 ? Math.round(track.scrollLeft / step) : 0;
}

/**
 * Centred styles: tag the middle tile active and the others as before/after
 * it, which the style's CSS scales, fades or turns.
 */
export function carouselMark(track, style) {
  if (!track) return;
  const centred = carouselIsCentered(style);
  const active = centred ? carouselCenterIndex(track) : -1;
  // Before / after by position on screen: the loop reorders tiles.
  const mid = track.children[active]?.getBoundingClientRect().left ?? 0;
  Array.from(track.children).forEach((el, i) => {
    const l = el.getBoundingClientRect().left;
    el.classList.toggle("svp-cs-active", centred && i === active);
    el.classList.toggle("svp-cs-before", centred && i !== active && l < mid);
    el.classList.toggle("svp-cs-after", centred && i !== active && l > mid);
  });
}

/** Scroll so dot `i` is in view. */
export function carouselGoTo(track, style, cols, i) {
  if (!track) return;
  if (track.__svpLoop) {
    const item = carouselIsCentered(style) ? i : i * Math.max(1, cols || 1);
    track.scrollTo({ left: track.__svpLoop.leftOf(item), behavior: "smooth" });
    return;
  }
  if (carouselIsCentered(style)) {
    const el = track.children[i];
    if (!el) return;
    const box = track.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    track.scrollBy({
      left: r.left + r.width / 2 - (box.left + box.width / 2),
      behavior: "smooth",
    });
    return;
  }
  track.scrollTo({ left: carouselStep(track, style, cols) * i, behavior: "smooth" });
}

/**
 * Style-specific CSS for a track with class `svp-cs-<style>`. The tile width
 * comes from inline flex-basis; this adds the centring spacers and the
 * scale / fade / 3D turn of the side tiles.
 */
export const CAROUSEL_PREVIEW_CSS = `
  .svp-cs-center, .svp-cs-coverflow { padding-top: 10px; padding-bottom: 14px !important; }
  .svp-cs-center::before, .svp-cs-center::after,
  .svp-cs-coverflow::before, .svp-cs-coverflow::after {
    content: ""; flex: 0 0 max(0px, calc((100% - var(--svp-cs-tile)) / 2 - var(--svp-cs-gap)));
    /* A 0px-tall spacer is left out of the scroll width in Firefox. */
    align-self: stretch; min-height: 1px;
  }
  /* The loop gives tiles an order; the end spacer must stay last. */
  .svp-cs-center::after, .svp-cs-coverflow::after { order: 2147483647; }
  .svp-cs-center > *, .svp-cs-coverflow > * {
    scroll-snap-align: center !important;
    transition: transform .45s ease, opacity .45s ease, filter .45s ease;
  }
  .svp-cs-center > * { transform: scale(.84); opacity: .55; }
  .svp-cs-coverflow { perspective: 1200px; }
  .svp-cs-coverflow > * { opacity: .7; transform: scale(.86); }
  .svp-cs-coverflow > .svp-cs-before { transform: rotateY(38deg) scale(.86); transform-origin: right center; }
  .svp-cs-coverflow > .svp-cs-after { transform: rotateY(-38deg) scale(.86); transform-origin: left center; }
  .svp-cs-center > .svp-cs-active, .svp-cs-coverflow > .svp-cs-active {
    transform: none; opacity: 1; z-index: 1;
  }
  /* "Products on the playing video only": the other tiles' products fade. */
  #multi-carousel-track .svp-shop { transition: opacity .25s ease, visibility .25s ease; }
  #multi-carousel-track > .svp-cp-off .svp-shop {
    opacity: 0 !important; visibility: hidden !important; pointer-events: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .svp-cs-center > *, .svp-cs-coverflow > * { transition: none; }
  }
`;
