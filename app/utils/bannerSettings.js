/**
 * Video banner — shared settings model.
 *
 * Stored on a single player as `data.banner` (Pro only). When it is on, the
 * storefront draws the player as a banner: the video plays muted and looping
 * behind the merchant's text (a small label, a heading, a line of text and an
 * optional button), the player's shoppable product cards sit under the text,
 * and a button in the corner turns the sound on.
 *
 * Off by default and missing on every player saved before it existed, so
 * those players keep exactly the look they had.
 *
 * Isomorphic: the customize page uses it for defaults and its preview; the
 * server runs `normalizeBanner` on save so only whitelisted values are ever
 * stored. extensions/star-video-player/assets/svp-player.js carries its own
 * reader (svpBannerConfig) — keep the two in step.
 */
import { safeUrl, stripTags, cssValue } from "./sanitize.js";

// Where the text sits over the video.
export const BANNER_ALIGNS = ["left", "center", "right"];
// The banner's shape: the player's own video ratio per device (Advanced →
// Video ratio), or a fixed height.
export const BANNER_SIZES = ["ratio", "height"];
// Where the banner's own buttons (sound, play / pause, fullscreen) sit, and
// how they look.
export const BANNER_CONTROL_POSITIONS = ["top-right", "top-left", "bottom-right", "bottom-left"];
export const BANNER_CONTROL_THEMES = ["light", "dark"];

export const DEFAULT_BANNER = Object.freeze({
  enabled: false,
  eyebrow: "",
  title: "",
  body: "",
  align: "left",
  size: "ratio",
  // Banner height in px with size "height": desktop/tablet, and phones.
  height: 560,
  mobileHeight: 440,
  radius: 16,
  // How dark the shade behind the text is, 0–80 (%).
  overlay: 35,
  textColor: "#ffffff",
  // The player's shoppable product cards, under the text.
  showProducts: true,
  // The banner's own controls. The video always starts muted and looping;
  // these let shoppers turn the sound on, pause it, watch it full screen
  // (with the player's usual controls) and see how far it has played.
  controls: {
    sound: true,
    play: false,
    fullscreen: false,
    progress: false,
    position: "top-right",
    theme: "light",
  },
  button: {
    text: "",
    url: "",
    newTab: false,
    bg: "#ffffff",
    color: "#111111",
  },
});

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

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
const text = (v, max) => (typeof v === "string" ? stripTags(v).trim().slice(0, max) : "");

/**
 * Whitelist every field, clamp every number and fill gaps from the defaults.
 * Accepts anything and always returns a complete, safe banner object.
 */
export function normalizeBanner(raw) {
  const d = DEFAULT_BANNER;
  const r = raw && typeof raw === "object" ? raw : {};
  const b = r.button && typeof r.button === "object" ? r.button : {};
  const c = r.controls && typeof r.controls === "object" ? r.controls : {};
  const dc = d.controls;
  return {
    enabled: bool(r.enabled, d.enabled),
    eyebrow: text(r.eyebrow, 60),
    title: text(r.title, 120),
    body: text(r.body, 300),
    align: pick(r.align, BANNER_ALIGNS, d.align),
    size: pick(r.size, BANNER_SIZES, d.size),
    height: num(r.height, 240, 1000, d.height),
    mobileHeight: num(r.mobileHeight, 200, 900, d.mobileHeight),
    radius: num(r.radius, 0, 40, d.radius),
    overlay: num(r.overlay, 0, 80, d.overlay),
    textColor: color(r.textColor, d.textColor),
    showProducts: bool(r.showProducts, d.showProducts),
    controls: {
      // Banners saved before controls existed had a single "showMute".
      sound: bool(c.sound, bool(r.showMute, dc.sound)),
      play: bool(c.play, dc.play),
      fullscreen: bool(c.fullscreen, dc.fullscreen),
      progress: bool(c.progress, dc.progress),
      position: pick(c.position, BANNER_CONTROL_POSITIONS, dc.position),
      theme: pick(c.theme, BANNER_CONTROL_THEMES, dc.theme),
    },
    button: {
      text: text(b.text, 40),
      url: safeUrl(typeof b.url === "string" ? b.url.trim() : ""),
      newTab: bool(b.newTab, d.button.newTab),
      bg: color(b.bg, d.button.bg),
      color: color(b.color, d.button.color),
    },
  };
}
