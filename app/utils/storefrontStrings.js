/**
 * Shopper-facing player strings that browser code can use: the English
 * defaults, the helpers, and the list of bundled storefront languages.
 *
 * The English is a copy of the svp_player.ui group in
 * extensions/star-video-player/locales/en.default.json, which stays the source
 * of truth; npm run check-locales fails if the two drift. It is copied, not
 * imported, because client code cannot load anything from extensions/: in
 * `shopify app dev` the CLI proxy claims every /extensions/* URL for its own
 * extension previews, so the browser gets a 404 and the page importing it
 * fails to load. Other languages are only needed on the server
 * (storefrontI18n.server.js), which reads the locale files directly.
 */

export const DEFAULT_STOREFRONT_STRINGS = {
  loading_video: "Loading video",
  video: "Video",
  playback_failed_title: "This video couldn’t be played",
  playback_failed_detail: "Please try again later, or use a different browser.",
  unavailable_title: "Video unavailable",
  settings_failed_detail: "The player settings could not be loaded.",
  embed_bad_id_title: "That video ID doesn’t look right.",
  embed_bad_id_detail: "Copy it from the app: Videos → Embed.",
  embed_not_found_title: "This video isn’t available.",
  embed_not_found_detail: "It may have been deleted.",
  password_title: "This video is password protected",
  password_subtitle: "This video is private. Please enter the password to view it.",
  password_placeholder: "Enter your password",
  password_toggle: "Toggle password visibility",
  password_button: "Unlock video",
  password_wrong: "Incorrect password. Please try again.",
  password_too_many: "Too many attempts. Please try again in {minutes} minute(s).",
  processing: "Processing...",
  captions_fallback: "Captions",
  previous: "Previous",
  next: "Next",
  close: "Close",
  play_video: "Play video",
  gallery_count: "{n} of {total}",
  unmute: "Tap to unmute",
  watch_video: "Watch video",
  no_video_assigned: "No video is assigned to this product yet.",
  assign_video_hint: "Open Video Player by bPlugins → Product Video and assign a video.",
  pro_notice: "🚀 Unlock Pro Features! Upgrade now to access these features.",
  pro_upgrade: "Upgrade Now",
  plyr_restart: "Restart",
  plyr_rewind: "Rewind {seektime}s",
  plyr_play: "Play",
  plyr_pause: "Pause",
  plyr_fast_forward: "Forward {seektime}s",
  plyr_seek: "Seek",
  plyr_seek_label: "{currentTime} of {duration}",
  plyr_played: "Played",
  plyr_buffered: "Buffered",
  plyr_current_time: "Current time",
  plyr_duration: "Duration",
  plyr_volume: "Volume",
  plyr_mute: "Mute",
  plyr_unmute: "Unmute",
  plyr_enable_captions: "Enable captions",
  plyr_disable_captions: "Disable captions",
  plyr_download: "Download",
  plyr_enter_fullscreen: "Enter fullscreen",
  plyr_exit_fullscreen: "Exit fullscreen",
  plyr_frame_title: "Player for {title}",
  plyr_captions: "Captions",
  plyr_settings: "Settings",
  plyr_pip: "PIP",
  plyr_menu_back: "Go back to previous menu",
  plyr_speed: "Speed",
  plyr_normal: "Normal",
  plyr_quality: "Quality",
  plyr_loop: "Loop",
  plyr_start: "Start",
  plyr_end: "End",
  plyr_all: "All",
  plyr_reset: "Reset",
  plyr_disabled: "Disabled",
  plyr_enabled: "Enabled",
  plyr_advertisement: "Ad",
  shop_bag: "Shop",
  shop_title: "Shop this video",
  shop_view: "View {title}",
  shop_add: "Add",
  shop_add_to_cart: "Add to cart",
  shop_adding: "Adding…",
  shop_added: "Added to cart",
  shop_sold_out: "Sold out",
  shop_from: "From {price}",
  shop_options: "Choose options",
  shop_quantity: "Quantity",
  shop_decrease: "Decrease quantity",
  shop_increase: "Increase quantity",
  shop_view_cart: "View cart",
  shop_checkout: "Checkout",
  shop_details: "View full details",
  shop_back: "Back",
  story_swipe_up: "Swipe up for more",
  story_swipe: "Swipe for more",
  shop_error: "Couldn’t add this to your cart. Please try again.",
  shop_unavailable: "This product is no longer available.",
  shop_description: "Description",
  share: "Share",
  share_on: "Share on {network}",
  share_copy_link: "Copy link",
  share_link_copied: "Link copied",
  share_more: "More options",
  share_email: "Email",
  share_page_cta: "Shop now",
  share_page_watch: "Watch on {shop}",
};

/**
 * The languages the storefront player ships translations for, for pickers
 * (e.g. the editor's per-language player text). Bangla is storefront-only;
 * the dashboard list lives in app/i18n/config.js.
 */
export const STOREFRONT_LOCALES = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "pt-BR", name: "Português (Brasil)", flag: "🇧🇷" },
  { code: "nl", name: "Nederlands", flag: "🇳🇱" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "zh-CN", name: "简体中文", flag: "🇨🇳" },
  { code: "ko", name: "한국어", flag: "🇰🇷" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "bn", name: "বাংলা", flag: "🇧🇩" },
];

/** A locale code as Shopify and browsers write it: "fr", "pt-BR", "zh-CN". */
export const LOCALE_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,4})?$/i;

/** Languages written right to left: a page's `dir` follows. */
const RTL = new Set(["ar", "he", "fa", "ur"]);
export function storefrontDir(locale) {
  return RTL.has(String(locale || "").split("-")[0].toLowerCase())
    ? "rtl"
    : "ltr";
}

/**
 * Fills {name} placeholders: fmt(s.password_too_many, { minutes: 2 }).
 * Placeholders without a value are left as they are.
 */
export function fmt(s, vars) {
  return String(s).replace(/\{(\w+)\}/g, (m, name) =>
    vars && Object.prototype.hasOwnProperty.call(vars, name)
      ? String(vars[name])
      : m,
  );
}
