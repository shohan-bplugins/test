/**
 * Popup & Lightbox display mode — shared settings model.
 *
 * Stored on a player as `data.popup` (Pro only). Isomorphic: the customize
 * page uses it for defaults, presets and the shape hint; the server runs
 * `normalizePopup` on save so only whitelisted values are ever stored.
 * extensions/star-video-player/assets/svp-player.js carries its own reader
 * (svpPopupConfig / svpPopupShape) — keep the two in step.
 */
import { safeUrl, stripTags, cssValue } from "./sanitize.js";

export const POPUP_MODES = ["inline", "popup", "lightbox"];
export const TRIGGER_TYPES = ["thumbnail", "button", "selector"];
export const BUTTON_STYLES = ["filled", "outline", "link"];
export const ALIGNS = ["left", "center", "right"];
// How a grid player's videos sit on the page: a thumbnail grid, or a row of
// round "story" bubbles that open a full-screen story viewer.
export const GALLERY_VIEWS = ["grid", "stories"];
// A grid player opening from thumbnails: every video's tile ("all"), or one
// thumbnail ("one", the first video's) that opens the popup, where shoppers
// move on to the rest.
export const GALLERY_DISPLAYS = ["all", "one"];
export const AUTO_ON = ["delay", "scroll", "exit"];
export const FREQUENCIES = ["always", "session", "days"];
// "custom": style.width px; "original": the video's own width (an uploaded
// file's real size; other videos use Large).
export const SIZES = ["sm", "md", "lg", "full", "custom", "original"];
export const POSITIONS = ["center", "bottom-right", "bottom-left"];
export const ANIMATIONS = ["fade", "zoom", "slide"];
// A grid player in lightbox mode opens in the story viewer: shoppers swipe
// between its videos left/right or up/down.
export const SWIPES = ["horizontal", "vertical"];
// How a grid player's lightbox looks. "classic" (counter, side arrows,
// thumbnail strip) is the default, so players saved before the story viewer
// existed keep the look they had; "story" opts into the story viewer, and
// "reels" into the same viewer laid out like YouTube Shorts / Instagram Reels
// (svp-pp-reels in svp-player.js).
export const LIGHTBOX_VIEWERS = ["classic", "story", "reels"];
/** Whether a lightbox viewer style is the full-screen story viewer. */
export const viewerIsStory = (viewer) =>
  viewer === "story" || viewer === "reels";
// The buttons the story / Shorts & Reels viewer shows (style.controls).
// "playPause" is tap-to-pause and its icon; rewind / forward skip 10s.
export const VIEWER_CONTROLS = [
  "playPause",
  "sound",
  "fullscreen",
  "rewind",
  "forward",
];
// The Classic lightbox's own buttons in its top bar, beside close, for
// players with several videos (style.gallery, not the story viewer's
// style.controls): the slideshow play / pause (move on to the next video
// when one ends, or stay), sound and fullscreen (svpLbTools* in
// svp-player.js).
export const LIGHTBOX_BUTTONS = ["slideshow", "sound", "fullscreen"];
// The Classic lightbox's gallery parts, for players with several videos
// (style.gallery): side arrows, the thumbnail strip, the "2 / 5" counter,
// and moving on to the next video when one ends.
export const GALLERY_PARTS = ["arrows", "strip", "counter", "autoNext"];
// "auto" is the video's own shape: portrait for YouTube Shorts, TikTok and
// Instagram Reels, the file's real size once it loads, and the player's own
// aspect ratio until then. "custom" uses customRatio (w:h).
export const SHAPES = ["auto", "landscape", "portrait", "square", "custom"];
export const CUSTOM_RATIO = Object.freeze({ w: 4, h: 3 });
export const CUSTOM_WIDTH = 800;

export const DEFAULT_POPUP = Object.freeze({
  mode: "inline",
  shape: "auto",
  customRatio: { w: 4, h: 3 },
  trigger: {
    type: "thumbnail",
    buttonText: "Watch video",
    buttonStyle: "filled",
    buttonBg: "#111111",
    buttonColor: "#ffffff",
    buttonRadius: 8,
    align: "center",
    playIconColor: "#ffffff",
    playIconBg: "#111111",
    thumbnailMaxWidth: 720,
    thumbnailRadius: 12,
    // A custom image for the thumbnail (single players, and grid players
    // showing one thumbnail). Empty: the video's own poster.
    thumbnailImage: "",
    showTitle: false,
    pulse: true,
    selector: "",
    view: "grid",
    display: "all",
    bubbleSize: 80,
    ringFrom: "#f58529",
    ringTo: "#dd2a7b",
    bubbleLabels: true,
  },
  autoOpen: {
    enabled: false,
    on: "delay",
    delaySeconds: 5,
    scrollPercent: 50,
    frequency: "session",
    days: 7,
  },
  style: {
    size: "lg",
    width: 800,
    position: "center",
    overlayColor: "#000000",
    overlayOpacity: 50,
    animation: "zoom",
    closeOnBackdrop: true,
    showCloseButton: true,
    closeOnEnd: false,
    viewer: "classic",
    swipe: "horizontal",
    controls: {
      playPause: true,
      sound: true,
      fullscreen: true,
      rewind: true,
      forward: true,
    },
    // The Classic lightbox's own settings, kept apart from the story
    // viewer's `controls` so switching Viewer Style never changes them.
    gallery: {
      slideshow: true,
      sound: true,
      fullscreen: true,
      arrows: true,
      strip: true,
      counter: true,
      autoNext: true,
    },
  },
  cta: {
    enabled: false,
    text: "Shop now",
    url: "",
    newTab: false,
    bg: "#111111",
    color: "#ffffff",
  },
});

/**
 * One-click starting points. Each is a partial popup object merged over the
 * current settings, so a merchant's colours and texts survive a preset switch.
 */
export const POPUP_PRESETS = {
  lightbox: {
    mode: "lightbox",
    shape: "auto",
    trigger: { type: "thumbnail" },
    autoOpen: { enabled: false },
    style: { size: "lg", animation: "zoom", viewer: "classic" },
  },
  // The lightbox opens from a thumbnail only: a button opens the popup.
  button: {
    mode: "popup",
    trigger: { type: "button", buttonStyle: "filled" },
    autoOpen: { enabled: false },
    style: { size: "lg", position: "center", animation: "zoom" },
  },
  corner: {
    mode: "popup",
    trigger: { type: "thumbnail" },
    autoOpen: {
      enabled: true,
      on: "delay",
      delaySeconds: 5,
      frequency: "session",
    },
    style: { size: "sm", position: "bottom-right", animation: "slide" },
  },
  story: {
    mode: "lightbox",
    shape: "portrait",
    trigger: { type: "thumbnail", thumbnailMaxWidth: 320, thumbnailRadius: 16 },
    autoOpen: { enabled: false },
    // A grid player opens in the Shorts & Reels viewer, swiped top to bottom.
    style: {
      size: "md",
      animation: "zoom",
      viewer: "reels",
      swipe: "vertical",
    },
  },
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// A CSS selector a merchant types for "open from my own element". Quotes,
// braces, semicolons and angle brackets can't be part of one we accept.
const SELECTOR_BAD = /[<>{}"'`;\\]/;

const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v, fallback) => (typeof v === "boolean" ? v : fallback);
const num = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};
const color = (v, fallback) => {
  const s = typeof v === "string" ? cssValue(v).trim() : "";
  return HEX.test(s) ? s : fallback;
};
const text = (v, max, fallback) => {
  if (typeof v !== "string") return fallback;
  return stripTags(v).trim().slice(0, max);
};

export function cleanSelector(v) {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 200);
  return SELECTOR_BAD.test(s) ? "" : s;
}

/**
 * Whitelist every field, clamp every number and fill gaps from the defaults.
 * Accepts anything (null, a partial object, a hostile payload) and always
 * returns a complete, safe popup object.
 */
export function normalizePopup(raw) {
  const d = DEFAULT_POPUP;
  const r = raw && typeof raw === "object" ? raw : {};
  const t = r.trigger && typeof r.trigger === "object" ? r.trigger : {};
  const a = r.autoOpen && typeof r.autoOpen === "object" ? r.autoOpen : {};
  const s = r.style && typeof r.style === "object" ? r.style : {};
  const c = r.cta && typeof r.cta === "object" ? r.cta : {};
  // Older drafts of this feature used "button" for the filled style.
  const buttonStyle = t.buttonStyle === "button" ? "filled" : t.buttonStyle;

  return {
    mode: pick(r.mode, POPUP_MODES, d.mode),
    shape: pick(r.shape, SHAPES, d.shape),
    customRatio: {
      w: num(r.customRatio && r.customRatio.w, 1, 100, CUSTOM_RATIO.w),
      h: num(r.customRatio && r.customRatio.h, 1, 100, CUSTOM_RATIO.h),
    },
    trigger: {
      type: pick(t.type, TRIGGER_TYPES, d.trigger.type),
      buttonText: text(t.buttonText, 60, d.trigger.buttonText),
      buttonStyle: pick(buttonStyle, BUTTON_STYLES, d.trigger.buttonStyle),
      buttonBg: color(t.buttonBg, d.trigger.buttonBg),
      buttonColor: color(t.buttonColor, d.trigger.buttonColor),
      buttonRadius: num(t.buttonRadius, 0, 40, d.trigger.buttonRadius),
      align: pick(t.align, ALIGNS, d.trigger.align),
      playIconColor: color(t.playIconColor, d.trigger.playIconColor),
      playIconBg: color(t.playIconBg, d.trigger.playIconBg),
      thumbnailMaxWidth: num(
        t.thumbnailMaxWidth,
        160,
        1600,
        d.trigger.thumbnailMaxWidth,
      ),
      thumbnailRadius: num(t.thumbnailRadius, 0, 40, d.trigger.thumbnailRadius),
      thumbnailImage: safeUrl(
        typeof t.thumbnailImage === "string" ? t.thumbnailImage.trim() : "",
      ),
      showTitle: bool(t.showTitle, d.trigger.showTitle),
      pulse: bool(t.pulse, d.trigger.pulse),
      selector: cleanSelector(t.selector),
      view: pick(t.view, GALLERY_VIEWS, d.trigger.view),
      display: pick(t.display, GALLERY_DISPLAYS, d.trigger.display),
      bubbleSize: num(t.bubbleSize, 56, 140, d.trigger.bubbleSize),
      ringFrom: color(t.ringFrom, d.trigger.ringFrom),
      ringTo: color(t.ringTo, d.trigger.ringTo),
      bubbleLabels: bool(t.bubbleLabels, d.trigger.bubbleLabels),
    },
    autoOpen: {
      enabled: bool(a.enabled, d.autoOpen.enabled),
      on: pick(a.on, AUTO_ON, d.autoOpen.on),
      delaySeconds: num(a.delaySeconds, 0, 300, d.autoOpen.delaySeconds),
      scrollPercent: num(a.scrollPercent, 5, 100, d.autoOpen.scrollPercent),
      frequency: pick(a.frequency, FREQUENCIES, d.autoOpen.frequency),
      days: num(a.days, 1, 365, d.autoOpen.days),
    },
    style: {
      size: pick(s.size, SIZES, d.style.size),
      width: num(s.width, 200, 3000, CUSTOM_WIDTH),
      position: pick(s.position, POSITIONS, d.style.position),
      overlayColor: color(s.overlayColor, d.style.overlayColor),
      overlayOpacity: num(s.overlayOpacity, 0, 100, d.style.overlayOpacity),
      animation: pick(s.animation, ANIMATIONS, d.style.animation),
      closeOnBackdrop: bool(s.closeOnBackdrop, d.style.closeOnBackdrop),
      showCloseButton: bool(s.showCloseButton, d.style.showCloseButton),
      closeOnEnd: bool(s.closeOnEnd, d.style.closeOnEnd),
      viewer: pick(s.viewer, LIGHTBOX_VIEWERS, d.style.viewer),
      swipe: pick(s.swipe, SWIPES, d.style.swipe),
      controls: Object.fromEntries(
        VIEWER_CONTROLS.map((k) => [
          k,
          bool(s.controls && s.controls[k], d.style.controls[k]),
        ]),
      ),
      gallery: Object.fromEntries(
        [...LIGHTBOX_BUTTONS, ...GALLERY_PARTS].map((k) => [
          k,
          bool(s.gallery && s.gallery[k], d.style.gallery[k]),
        ]),
      ),
    },
    cta: {
      enabled: bool(c.enabled, d.cta.enabled),
      text: text(c.text, 40, d.cta.text),
      url: safeUrl(typeof c.url === "string" ? c.url.trim() : ""),
      newTab: bool(c.newTab, d.cta.newTab),
      bg: color(c.bg, d.cta.bg),
      color: color(c.color, d.cta.color),
    },
  };
}

/**
 * The player stays on the page as it is (a single video, or the grid /
 * carousel of a multiple-video player) and a click on a video opens it:
 *   - the Lightbox always (it has no trigger of its own: no Button, no
 *     Thumbnail), single and multiple players alike;
 *   - the Popup for a grid player opening from its thumbnails, unless it
 *     shows "One thumbnail".
 * Mirrors gridOpener in svp-player.js.
 */
export function isGridOpener(popup, isMultiple) {
  if (popup?.mode === "lightbox") return true;
  return (
    !!isMultiple &&
    popup?.trigger?.type === "thumbnail" &&
    popup?.trigger?.display !== "one"
  );
}

/** A grid player shown as story bubbles (and opened in the story viewer). */
export function isStoriesView(popup, isMultiple) {
  return (
    !!isMultiple &&
    popup?.trigger?.type === "thumbnail" &&
    popup?.trigger?.view === "stories"
  );
}

// ── Stories view (multiple-video players) ────────────────────────────────
// "Stories (circle bubbles)" is a View mode of a grid player, next to Grid,
// Carousel and Slider: `data.gridSettings.viewMode === "stories"`, with the
// bubbles' look in `data.gridSettings.stories`. Pro only. On the storefront
// (svpStoriesConfig in svp-player.js) and in the admin preview it becomes the
// popup config below, so it uses the same bubbles and story viewer.

export const VIEW_MODES = ["grid", "carousel", "slider", "stories"];

export const DEFAULT_STORIES = Object.freeze({
  bubbleSize: 80,
  ringFrom: "#f58529",
  ringTo: "#dd2a7b",
  labels: true,
  align: "center",
  // When the bubbles don't fit the width: a row that swipes sideways, or
  // more rows (4 per row on a phone) so every video shows at once.
  layout: "scroll",
  // Uploaded videos play (muted, looping) inside their bubbles.
  bubblePlay: false,
  // Swipe between stories left/right (Instagram) or up/down (Reels).
  direction: "horizontal",
  // Where the viewer opens: full screen, or a small card in a corner.
  open: "lightbox",
});
export const STORY_LAYOUTS = ["scroll", "wrap"];
export const STORY_DIRECTIONS = ["horizontal", "vertical"];
export const STORY_OPENS = [
  "lightbox",
  "bottom-right",
  "bottom-left",
  "top-right",
  "top-left",
];

// How the Grid view arranges its tiles. Mirrors svpGridLayoutCss in
// svp-player.js, which draws the same shapes on the storefront.
//   standard — even rows, every tile the player's ratio
//   masonry  — columns of tiles in mixed heights, Pinterest style
//   featured — the first video twice the size, the rest around it
//   mosaic   — a big tile every 3 videos, alternating left and right
export const GRID_LAYOUTS = ["standard", "masonry", "featured", "mosaic"];
// Carousel view styles (gridSettings.carouselStyle). Mirrored in svp-player.js
// (svpCarouselCss / svpCarouselMark) for the storefront.
export const CAROUSEL_STYLES = ["standard", "peek", "center", "coverflow"];

// How carousel videos start (gridSettings.carouselPlay):
//   click  — the visitor presses play (default)
//   active — the centre / active video plays by itself, muted
//   hover  — a video plays, muted, while the pointer is over it (touch
//            screens, which have no hover, fall back to click)
//   all    — every video in view plays, muted (and pauses out of view)
// Applies to the Grid, Carousel and Slider views (the key keeps its old
// name so saved players read the same).
export const CAROUSEL_PLAY = ["click", "active", "hover", "all"];
// How a carousel / slider moves (gridSettings.slideEffect):
//   slide   — scrolls to the next page (the default)
//   marquee — auto scroll: moves on its own, continuously; no arrows / dots
//   fade    — the row fades out, steps, and fades back in
// and how fast (gridSettings.slideSpeed). Mirrored in svp-player.js
// (svpTrackMotion / svpMarquee) and app/utils/trackMotion.js.
export const SLIDE_EFFECTS = ["slide", "marquee", "fade"];
export const SLIDE_SPEEDS = ["slow", "normal", "fast"];
// When the shoppable products of a carousel video show
// (gridSettings.carouselProducts), for the active and hover modes:
//   playing — only on the video that is playing (active or hovered)
//   always  — on every video, all the time
export const CAROUSEL_PRODUCTS = ["playing", "always"];

/** Whether a carousel style moves one tile at a time around a centred tile. */
export const carouselIsCentered = (style) =>
  style === "center" || style === "coverflow";

/**
 * How many tiles a carousel row is sized to show: the column count, plus a
 * sliver of the next tile for Peek. Centred styles with one column shrink the
 * tile so its neighbours show either side.
 */
export function carouselTilesInView(style, cols) {
  const c = Math.max(1, cols || 1);
  if (style === "peek") return c + 0.3;
  if (carouselIsCentered(style)) return c === 1 ? 1.5 : c;
  return c;
}
// Tile shapes masonry cycles through, so neighbours never match.
export const MASONRY_RATIOS = ["4/5", "16/9", "1/1", "3/4", "16/10", "4/3"];

/**
 * The shape of tile `idx` in a grid of `cols` columns: how many columns and
 * rows it spans, the ratio it is drawn at (null = the player's own), and
 * whether it is a big tile that fills its spanned area. One column never
 * spans: a 2-wide tile there would add a column.
 */
export function gridTile(layout, idx, cols) {
  if (layout === "masonry") {
    return {
      col: null,
      row: null,
      ratio: MASONRY_RATIOS[idx % MASONRY_RATIOS.length],
      big: false,
    };
  }
  if (cols >= 2) {
    if (layout === "featured" && idx === 0) {
      return { col: "span 2", row: "span 2", ratio: null, big: true };
    }
    if (layout === "mosaic" && idx % 3 === 0) {
      // Every other big tile sits on the right edge.
      const right = (idx / 3) % 2 === 1;
      return {
        col: right ? "span 2 / -1" : "span 2",
        row: "span 2",
        ratio: null,
        big: true,
      };
    }
  }
  return { col: null, row: null, ratio: null, big: false };
}

// ── Carousel / slider arrows and dots (gridSettings.nav) ──────────────────
// Mirrored in svp-player.js (svpNavConfig / svpNavCss / svpNavIcon): keep
// the two in step. The defaults are the look players had before these
// settings existed, so nothing changes until a merchant changes them.
//   arrowPosition  sides   — half over the track's edges (the old look)
//                  inside  — inside the first / last tile
//                  outside — beside the track, which narrows to make room
//                  below   — under the track, at either end of the dots
//                  below-center — under the track, side by side in the middle
//   arrowShape     circle | rounded | square | none (just the icon)
//   dotsPosition   below | inside (over the bottom of the videos)
//   dotStyle       dots | lines | numbers ("2 / 5") | progress (a bar)
export const NAV_ARROW_POSITIONS = [
  "sides",
  "inside",
  "outside",
  "below",
  "below-center",
];
export const NAV_ARROW_ICONS = ["chevron", "arrow", "thin"];
export const NAV_ARROW_SHAPES = ["circle", "rounded", "square", "none"];
export const NAV_DOT_POSITIONS = ["below", "inside"];
export const NAV_DOT_STYLES = ["dots", "lines", "numbers", "progress"];
export const DEFAULT_NAV = Object.freeze({
  arrows: true,
  arrowPosition: "sides",
  arrowIcon: "chevron",
  arrowShape: "circle",
  arrowSize: 32,
  arrowBg: "#ffffff",
  arrowColor: "#202223",
  dots: true,
  dotsPosition: "below",
  dotStyle: "dots",
  dotSize: 10,
  dotColor: "#dfe3e8",
  // Empty: the player's brand colour.
  dotActiveColor: "",
});

/** Whitelist the arrow / dot settings and fill gaps from the defaults. */
export function normalizeNav(raw) {
  const d = DEFAULT_NAV;
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    arrows: bool(r.arrows, d.arrows),
    arrowPosition: pick(r.arrowPosition, NAV_ARROW_POSITIONS, d.arrowPosition),
    arrowIcon: pick(r.arrowIcon, NAV_ARROW_ICONS, d.arrowIcon),
    arrowShape: pick(r.arrowShape, NAV_ARROW_SHAPES, d.arrowShape),
    arrowSize: num(r.arrowSize, 24, 64, d.arrowSize),
    arrowBg: color(r.arrowBg, d.arrowBg),
    arrowColor: color(r.arrowColor, d.arrowColor),
    dots: bool(r.dots, d.dots),
    dotsPosition: pick(r.dotsPosition, NAV_DOT_POSITIONS, d.dotsPosition),
    dotStyle: pick(r.dotStyle, NAV_DOT_STYLES, d.dotStyle),
    dotSize: num(r.dotSize, 4, 20, d.dotSize),
    dotColor: color(r.dotColor, d.dotColor),
    dotActiveColor:
      r.dotActiveColor === "" ? "" : color(r.dotActiveColor, d.dotActiveColor),
  };
}

/** SVG paths for an arrow icon, [prev, next]. Mirrors svpNavIcon. */
export function navIconPaths(icon) {
  if (icon === "arrow")
    return ["M19 12H5M11 18l-6-6 6-6", "M5 12h14M13 6l6 6-6 6"];
  return ["M15 18l-6-6 6-6", "M9 6l6 6-6 6"];
}

/**
 * The arrows' and dots' stylesheet for one carousel / slider. `root` scopes
 * it; inside it the track is .svp-nav-track, the arrows .svp-nav-arrow
 * (.svp-nav-prev / .svp-nav-next), the dots row .svp-nav-dots holding
 * .svp-nav-dot buttons (.active, and .is-done before it) and a
 * .svp-nav-count. Mirrors svpNavCss in svp-player.js — same output.
 */
export function navCss(root, rawNav, brand) {
  const n = normalizeNav(rawNav);
  const R = root;
  const S = n.arrowSize;
  const ds = n.dotSize;
  const active = n.dotActiveColor || cssValue(brand || "") || "#202223";
  const radius =
    n.arrowShape === "circle"
      ? "50%"
      : n.arrowShape === "rounded"
        ? `${Math.round(S * 0.28)}px`
        : "0";
  const below = n.arrowPosition === "below" && n.arrows;
  const belowC = n.arrowPosition === "below-center" && n.arrows;
  // The dots row: its height, and the space it takes under the track.
  const rowH = Math.max(n.dotStyle === "numbers" ? 26 : ds, below ? S : 0, 12);
  const rowTaken =
    n.dotsPosition === "below" && (n.dots || below) ? 12 + rowH : 0;
  const bar = Math.max(3, Math.round(ds / 3));
  let c = "";
  c += `${R}{position:relative}`;
  // Arrows.
  c += `${R} .svp-nav-arrow{position:absolute;z-index:5;top:calc((100% - ${rowTaken}px) / 2);transform:translateY(-50%);display:flex;align-items:center;justify-content:center;width:${S}px;height:${S}px;min-width:0;min-height:0;margin:0;padding:0;border:1px solid rgba(0,0,0,.08);border-radius:${radius};background:${n.arrowBg};color:${n.arrowColor};cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15);box-sizing:border-box;transition:filter .15s ease,opacity .2s ease}`;
  c += `${R} .svp-nav-arrow:hover{filter:brightness(.94)}`;
  c += `${R} .svp-nav-arrow:focus-visible{outline:2px solid ${active};outline-offset:2px}`;
  c += `${R} .svp-nav-arrow svg{width:${Math.round(S * 0.5)}px;height:${Math.round(S * 0.5)}px;fill:none;stroke:currentColor;stroke-width:${n.arrowIcon === "thin" ? 1.4 : 2.4};stroke-linecap:round;stroke-linejoin:round;display:block}`;
  if (!n.arrows) c += `${R} .svp-nav-arrow{display:none!important}`;
  else if (n.arrowPosition === "inside")
    c += `${R} .svp-nav-prev{left:10px}${R} .svp-nav-next{right:10px}`;
  else if (n.arrowPosition === "outside") {
    c += `${R} .svp-nav-prev{left:0}${R} .svp-nav-next{right:0}`;
    c += `${R} .svp-nav-track{width:calc(100% - ${2 * (S + 10)}px)!important;margin-left:auto!important;margin-right:auto!important}`;
  } else if (below) {
    c += `${R} .svp-nav-arrow{top:auto;bottom:0;transform:none}`;
    c += `${R} .svp-nav-prev{left:0}${R} .svp-nav-next{right:0}`;
  } else if (belowC) {
    c += `${R} .svp-nav-arrow{top:auto;bottom:0;transform:none}`;
    c += `${R} .svp-nav-prev{left:calc(50% - ${S + 6}px)}${R} .svp-nav-next{left:calc(50% + 6px);right:auto}`;
  } else
    c += `${R} .svp-nav-prev{left:${-Math.round(S / 2)}px}${R} .svp-nav-next{right:${-Math.round(S / 2)}px}`;
  if (n.arrowShape === "none") {
    c += `${R} .svp-nav-arrow{background:transparent;border:0;box-shadow:none}`;
    c += `${R} .svp-nav-arrow:hover{filter:none;opacity:.6}`;
  }
  // Dots row.
  c += `${R} .svp-nav-dots{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:8px;width:100%;min-height:${belowC && !n.dots ? 0 : rowH}px;margin:12px auto 0;padding:${belowC ? `0 0 ${S + 10}px` : `0 ${below ? S + 12 : 0}px`};box-sizing:border-box}`;
  if (n.dotsPosition === "inside") {
    c += `${R} .svp-nav-dots{position:absolute;left:0;right:0;bottom:14px;margin:0;z-index:5;pointer-events:none}`;
    c += `${R} .svp-nav-dots>*{pointer-events:auto}`;
  }
  if (!n.dots)
    c +=
      below || belowC
        ? `${R} .svp-nav-dots>*{visibility:hidden}`
        : `${R} .svp-nav-dots{display:none!important}`;
  c += `${R} .svp-nav-dot{all:unset;box-sizing:border-box;display:block;flex:0 0 auto;cursor:pointer;background:${n.dotColor};transition:background .3s ease,transform .3s ease,width .3s ease}`;
  c += `${R} .svp-nav-dot:focus-visible{outline:2px solid ${active};outline-offset:2px}`;
  c += `${R} .svp-nav-dot.active{background:${active}}`;
  c += `${R} .svp-nav-count{display:none}`;
  if (n.dotStyle === "lines") {
    c += `${R} .svp-nav-dot{width:${ds * 2}px;height:${bar}px;border-radius:99px}`;
    c += `${R} .svp-nav-dot.active{width:${ds * 4}px}`;
  } else if (n.dotStyle === "progress") {
    c += `${R} .svp-nav-dots{flex-wrap:nowrap;gap:4px}`;
    c += `${R} .svp-nav-dot{flex:1 1 0;max-width:${Math.max(24, ds * 6)}px;min-width:6px;height:${bar}px;border-radius:99px}`;
    c += `${R} .svp-nav-dot.is-done{background:${active}}`;
  } else if (n.dotStyle === "numbers") {
    c += `${R} .svp-nav-dot{display:none!important}`;
    c += `${R} .svp-nav-count{display:inline-flex;align-items:center;height:26px;padding:0 12px;border-radius:99px;font:600 13px/1 inherit;letter-spacing:.02em;color:${n.dotsPosition === "inside" ? "#fff" : active};background:${n.dotsPosition === "inside" ? "rgba(0,0,0,.55)" : n.dotColor}}`;
  } else {
    c += `${R} .svp-nav-dot{width:${ds}px;height:${ds}px;border-radius:50%}`;
    c += `${R} .svp-nav-dot.active{transform:scale(1.25)}`;
  }
  return c;
}

export const DEFAULT_GRID_SETTINGS = Object.freeze({
  viewMode: "grid",
  gridLayout: "standard",
  carouselStyle: "standard",
  carouselPlay: "click",
  carouselProducts: "playing",
  // Infinite loop: the carousel keeps going past the last video.
  carouselLoop: false,
  slideEffect: "slide",
  slideSpeed: "normal",
  // Edge to edge: the block spans the whole page width, out of the theme's
  // content column (svpFullBleed in svp-player.js).
  fullWidth: false,
  columns: { desktop: 3, tablet: 2, mobile: 1 },
  gap: 16,
  autoplay: false,
  autoplaySpeed: 3,
  nav: DEFAULT_NAV,
});

/** Whitelist the bubble settings and fill gaps from the defaults. */
export function normalizeStories(raw) {
  const d = DEFAULT_STORIES;
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    bubbleSize: num(r.bubbleSize, 56, 140, d.bubbleSize),
    ringFrom: color(r.ringFrom, d.ringFrom),
    ringTo: color(r.ringTo, d.ringTo),
    labels: bool(r.labels, d.labels),
    align: pick(r.align, ALIGNS, d.align),
    layout: pick(r.layout, STORY_LAYOUTS, d.layout),
    bubblePlay: bool(r.bubblePlay, d.bubblePlay),
    direction: pick(r.direction, STORY_DIRECTIONS, d.direction),
    open: pick(r.open, STORY_OPENS, d.open),
  };
}

/**
 * A grid player's layout settings, every field whitelisted. Stories is a Pro
 * view: without `allowStories` it falls back to Grid.
 */
export function normalizeGridSettings(raw, { allowStories = true } = {}) {
  const d = DEFAULT_GRID_SETTINGS;
  const r = raw && typeof raw === "object" ? raw : {};
  const c = r.columns && typeof r.columns === "object" ? r.columns : {};
  let viewMode = pick(r.viewMode, VIEW_MODES, d.viewMode);
  if (viewMode === "stories" && !allowStories) viewMode = "grid";
  return {
    viewMode,
    gridLayout: pick(r.gridLayout, GRID_LAYOUTS, d.gridLayout),
    carouselStyle: pick(r.carouselStyle, CAROUSEL_STYLES, d.carouselStyle),
    carouselPlay: pick(r.carouselPlay, CAROUSEL_PLAY, d.carouselPlay),
    carouselProducts: pick(
      r.carouselProducts,
      CAROUSEL_PRODUCTS,
      d.carouselProducts,
    ),
    carouselLoop: bool(r.carouselLoop, d.carouselLoop),
    slideEffect: pick(r.slideEffect, SLIDE_EFFECTS, d.slideEffect),
    slideSpeed: pick(r.slideSpeed, SLIDE_SPEEDS, d.slideSpeed),
    fullWidth: bool(r.fullWidth, d.fullWidth),
    columns: {
      desktop: num(c.desktop, 1, 6, d.columns.desktop),
      tablet: num(c.tablet, 1, 4, d.columns.tablet),
      mobile: num(c.mobile, 1, 3, d.columns.mobile),
    },
    gap: num(r.gap, 0, 100, d.gap),
    autoplay: bool(r.autoplay, d.autoplay),
    autoplaySpeed: num(r.autoplaySpeed, 2, 10, d.autoplaySpeed),
    stories: normalizeStories(r.stories),
    nav: normalizeNav(r.nav),
  };
}

/**
 * The popup config the Stories view opens with. Mirrors svpStoriesConfig.
 * `story` carries the story-only options the popup model has no place for.
 */
export function storiesPopup(stories) {
  const s = normalizeStories(stories);
  const popup = normalizePopup({
    mode: "lightbox",
    trigger: {
      type: "thumbnail",
      view: "stories",
      align: s.align,
      bubbleSize: s.bubbleSize,
      ringFrom: s.ringFrom,
      ringTo: s.ringTo,
      bubbleLabels: s.labels,
    },
    style: {
      animation: "zoom",
      overlayColor: "#000000",
      overlayOpacity: 80,
      closeOnBackdrop: true,
      showCloseButton: true,
    },
  });
  return {
    ...popup,
    story: { bubblePlay: s.bubblePlay, direction: s.direction, open: s.open },
  };
}

/**
 * Stories used to be set in the Popup & Lightbox panel (lightbox, thumbnail
 * trigger, gallery view "stories"). Moves such a player over to the Stories
 * view mode and turns its popup off. Anything else is returned unchanged.
 */
export function migrateLegacyStories(popup, gridSettings, isMultiple) {
  if (!isStoriesView(popup, isMultiple)) return { popup, gridSettings };
  const t = popup.trigger;
  return {
    popup: { ...popup, mode: "inline", trigger: { ...t, view: "grid" } },
    gridSettings: {
      ...(gridSettings || DEFAULT_GRID_SETTINGS),
      viewMode: "stories",
      stories: normalizeStories({
        bubbleSize: t.bubbleSize,
        ringFrom: t.ringFrom,
        ringTo: t.ringTo,
        labels: t.bubbleLabels,
        align: t.align,
      }),
    },
  };
}

// ── Popup, Lightbox and Viewer Style ─────────────────────────────────────
// The customize page splits `data.popup` into three sections:
//   Popup         its own on / off (mode "popup"): the video opens in a
//                 window over the page, in the center or a bottom corner.
//   Lightbox      its own on / off (mode "lightbox"): the video opens in a
//                 full-screen viewer.
//   Viewer Style  how the video is presented in whichever is on: Classic /
//                 Story / Shorts & Reels (lightbox), shape, animation,
//                 button under the video.
// Popup and Lightbox work independently of each other: only one is on at a
// time (a player opens one way), so turning one on turns the other off.
// Both share how shoppers open it (trigger, auto open) and the look
// settings, so switching between them keeps those choices.

/** Where a popup window can sit in a corner. */
export const CORNERS = ["bottom-right", "bottom-left"];

/** Popup or Lightbox is on: the video opens from a trigger. */
export const isPopupOn = (popup) => !!popup && popup.mode !== "inline";

/** The Popup (window) is on, centered or in a corner. */
export const isPopupWindow = (popup) => !!popup && popup.mode === "popup";

/** The Lightbox (full-screen viewer) is on. */
export const isLightbox = (popup) => !!popup && popup.mode === "lightbox";

/** The Popup is on and sits in a screen corner (no background). */
export const isCornerVideo = (popup) =>
  isPopupWindow(popup) && CORNERS.includes(popup.style?.position);

/**
 * Settings as the sections show them. A lightbox keeps no corner, and a
 * popup in a corner always shows its close button: it has no background to
 * click, so that's the only way to dismiss it (svpPopupConfig applies the
 * same rule).
 */
export function popupLayout(popup) {
  const p = normalizePopup(popup);
  if (p.mode === "lightbox" && p.style.position !== "center") {
    // A lightbox keeps no corner.
    return { ...p, style: { ...p.style, position: "center" } };
  }
  if (isCornerVideo(p) && !p.style.showCloseButton) {
    return { ...p, style: { ...p.style, showCloseButton: true } };
  }
  return p;
}

/**
 * Turn the Popup on (turning the Lightbox off) or off. A popup remembers
 * its corner through `style.position`.
 */
export function setPopupOn(popup, on) {
  if (!on) return isPopupWindow(popup) ? { ...popup, mode: "inline" } : popup;
  const style = popup.style || {};
  const corner = CORNERS.includes(style.position);
  return {
    ...popup,
    mode: "popup",
    style: corner ? { ...style, showCloseButton: true } : style,
  };
}

/**
 * The Classic lightbox's gallery switches as classes on its root: arrows /
 * strip / counter (svp-pp-g-*). Mirrors svpLightboxClasses in svp-player.js.
 */
export function lightboxClasses(popup, multi) {
  const g = popup?.style?.gallery || {};
  let out = "";
  if (multi) {
    if (g.arrows === false) out += " svp-pp-g-noarrows";
    if (g.strip === false) out += " svp-pp-g-nostrip";
    if (g.counter === false) out += " svp-pp-g-nocount";
  }
  return out;
}

/** Turn the Lightbox on (turning the Popup off) or off. */
export function setLightboxOn(popup, on) {
  if (!on) return isLightbox(popup) ? { ...popup, mode: "inline" } : popup;
  return {
    ...popup,
    mode: "lightbox",
    style: { ...(popup.style || {}), position: "center" },
  };
}

/** Where the Popup opens: center, or a corner (always with a close button). */
export function setPopupPosition(popup, position) {
  const style = { ...(popup.style || {}), position };
  if (CORNERS.includes(position)) style.showCloseButton = true;
  return { ...popup, style };
}

/** Deep-merge a preset (or any partial) over a full popup object. */
export function applyPopupPreset(current, presetKey) {
  const preset = POPUP_PRESETS[presetKey];
  if (!preset) return normalizePopup(current);
  const base = normalizePopup(current);
  return normalizePopup({
    ...base,
    ...preset,
    trigger: { ...base.trigger, ...(preset.trigger || {}) },
    autoOpen: { ...base.autoOpen, ...(preset.autoOpen || {}) },
    style: { ...base.style, ...(preset.style || {}) },
    cta: { ...base.cta, ...(preset.cta || {}) },
  });
}

/** Which preset (if any) the settings currently match, for highlighting. */
export function matchPopupPreset(popup) {
  const p = normalizePopup(popup);
  for (const [key, preset] of Object.entries(POPUP_PRESETS)) {
    const ok =
      p.mode === preset.mode &&
      (!preset.shape || p.shape === preset.shape) &&
      Object.entries(preset.trigger || {}).every(
        ([k, v]) => p.trigger[k] === v,
      ) &&
      Object.entries(preset.autoOpen || {}).every(
        ([k, v]) => p.autoOpen[k] === v,
      ) &&
      Object.entries(preset.style || {}).every(([k, v]) => p.style[k] === v);
    if (ok) return key;
  }
  return null;
}

/**
 * The video source behind a URL, for the shape hint and the admin preview.
 * Returns "shorts" | "youtube" | "vimeo" | "tiktok" | "instagram" | "file".
 */
export function videoSource(url, videoType) {
  const u = String(url || "");
  const vt = String(videoType || "").toLowerCase();
  if (vt === "tiktok" || /(^|\.)tiktok\.com\//i.test(u)) return "tiktok";
  if (vt === "instagram" || /(^|\.)instagram\.com\//i.test(u))
    return "instagram";
  if (/youtube(?:-nocookie)?\.com\/shorts\//i.test(u)) return "shorts";
  if (vt === "youtube" || /youtu\.?be/i.test(u)) return "youtube";
  if (vt === "vimeo" || /vimeo\.com/i.test(u)) return "vimeo";
  return "file";
}

const PORTRAIT_SOURCES = new Set(["shorts", "tiktok", "instagram"]);

/**
 * The aspect ratio the popup frame should take, as [w, h].
 * `ratio` is the player's own desktop ratio ([w, h]) used for "auto" when the
 * source doesn't decide it; `customRatio` ({ w, h }) is the "custom" shape.
 */
export function popupShape(shape, url, videoType, ratio, customRatio) {
  if (shape === "custom") {
    const cw = Number(customRatio?.w);
    const ch = Number(customRatio?.h);
    return cw > 0 && ch > 0 ? [cw, ch] : [CUSTOM_RATIO.w, CUSTOM_RATIO.h];
  }
  if (shape === "portrait") return [9, 16];
  if (shape === "square") return [1, 1];
  if (shape === "landscape") return [16, 9];
  if (PORTRAIT_SOURCES.has(videoSource(url, videoType))) return [9, 16];
  const w = Number(ratio?.[0]);
  const h = Number(ratio?.[1]);
  return w > 0 && h > 0 ? [w, h] : [16, 9];
}

/** YouTube video id from any watch / share / shorts / embed URL. */
export function youTubeId(url) {
  const m = String(url || "").match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?(?:.*&)?v=))([\w-]{11})/i,
  );
  return m ? m[1] : "";
}

/** Vimeo numeric id from a vimeo.com or player.vimeo.com URL. */
export function vimeoId(url) {
  const m = String(url || "").match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m ? m[1] : "";
}

/** A thumbnail for a trigger when the merchant didn't set a poster. */
export function fallbackPoster(url, videoType) {
  const src = videoSource(url, videoType);
  if (src === "youtube" || src === "shorts") {
    const id = youTubeId(url);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
  }
  return "";
}
