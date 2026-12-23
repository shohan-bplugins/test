/**
 * Social share — shared settings model.
 *
 * Stored on a player as `options.share`. Shoppers get a Share button, in the
 * player's control bar or floating over the video's corner (the merchant
 * picks), that opens a menu of share targets. What gets shared is the store
 * page the shopper is on, tagged with UTM parameters so the merchant can see
 * social traffic in their analytics.
 *
 * Isomorphic: the customize page uses it for defaults and the server runs
 * `normalizeShare` on save so only whitelisted values are ever stored.
 * extensions/star-video-player/assets/svp-player.js carries its own reader
 * (svpShareConfig / svpShareLink): keep the two in step.
 */

/** Share targets, in the order the menu shows them. */
export const SHARE_NETWORKS = [
  "copy",
  "facebook",
  "x",
  "whatsapp",
  "pinterest",
  "linkedin",
  "telegram",
  "email",
  "reddit",
  "threads",
  "bluesky",
  "tumblr",
  "line",
  "sms", // the phone's text messages app
];

/**
 * Ticked on a new player: the original eight. The ones added later start
 * off, so a new player's menu stays short; saved players keep their own.
 */
export const DEFAULT_SHARE_NETWORKS = [
  "copy",
  "facebook",
  "x",
  "whatsapp",
  "pinterest",
  "linkedin",
  "telegram",
  "email",
];

/**
 * Where the Share button sits: in Plyr's control bar, or floating over the
 * video. "overlay" is the top right corner (its name from before the other
 * corners, kept so saved players don't change).
 */
export const SHARE_PLACEMENTS = [
  "controls",
  "overlay", // top right
  "top-left",
  "middle-right",
  "middle-left",
];

export const DEFAULT_SHARE = Object.freeze({
  enabled: false,
  placement: "controls",
  networks: [...DEFAULT_SHARE_NETWORKS],
  utm: true,
});

/** Only known values survive; anything missing or unknown gets the default. */
export function normalizeShare(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const picked = Array.isArray(r.networks)
    ? SHARE_NETWORKS.filter((n) => r.networks.includes(n))
    : [...DEFAULT_SHARE.networks];
  return {
    enabled: r.enabled === true,
    placement: SHARE_PLACEMENTS.includes(r.placement)
      ? r.placement
      : DEFAULT_SHARE.placement,
    networks: picked,
    utm: r.utm !== false,
  };
}

/**
 * Share settings for a multiple-player tile that hides Plyr's control bar:
 * one that plays by itself (hover / active / all playback swaps the bar for
 * sound and pause circles in the top-right corner) or one that opens the
 * popup. A button in the bar would never be seen there, so it floats at the
 * top left instead, clear of those circles; a floating spot on the left or
 * middle right is kept. Mirrors svpShareFloat in svp-player.js.
 */
export function floatShareForTile(share) {
  if (!share || typeof share !== "object") return share;
  const keep = ["top-left", "middle-left", "middle-right"];
  return keep.includes(share.placement)
    ? share
    : { ...share, placement: "top-left" };
}

// utm_source for each target; copy is reported as "copy_link".
const UTM_SOURCE = {
  copy: "copy_link",
  facebook: "facebook",
  x: "x",
  whatsapp: "whatsapp",
  pinterest: "pinterest",
  linkedin: "linkedin",
  telegram: "telegram",
  email: "email",
  reddit: "reddit",
  threads: "threads",
  bluesky: "bluesky",
  tumblr: "tumblr",
  line: "line",
  sms: "sms",
};

/**
 * The page URL to share: hash removed, any utm_* the shopper arrived with
 * replaced by this share's own (when `utm` is on). Returns "" for a URL that
 * isn't http(s).
 */
export function sharePageUrl(pageUrl, network, { utm = true } = {}) {
  let u;
  try {
    u = new URL(String(pageUrl || ""));
  } catch {
    return "";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "";
  u.hash = "";
  for (const key of [...u.searchParams.keys()]) {
    if (key.toLowerCase().startsWith("utm_")) u.searchParams.delete(key);
  }
  if (utm) {
    u.searchParams.set("utm_source", UTM_SOURCE[network] || "share");
    u.searchParams.set(
      "utm_medium",
      network === "email" ? "email" : network === "sms" ? "sms" : "social",
    );
    u.searchParams.set("utm_campaign", "video_share");
  }
  return u.toString();
}

/**
 * The link a share target opens, or "" for targets that aren't links
 * (copy) or a page URL that can't be shared.
 */
export function shareTargetUrl(network, { url, title = "", image = "" } = {}) {
  if (!url) return "";
  const e = encodeURIComponent;
  const text = String(title || "").trim();
  switch (network) {
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`;
    case "x":
      return `https://twitter.com/intent/tweet?url=${e(url)}${text ? `&text=${e(text)}` : ""}`;
    case "whatsapp":
      return `https://wa.me/?text=${e(text ? `${text} ${url}` : url)}`;
    case "pinterest":
      return `https://pinterest.com/pin/create/button/?url=${e(url)}${image ? `&media=${e(image)}` : ""}${text ? `&description=${e(text)}` : ""}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`;
    case "telegram":
      return `https://t.me/share/url?url=${e(url)}${text ? `&text=${e(text)}` : ""}`;
    case "email":
      return `mailto:?subject=${e(text)}&body=${e(text ? `${text}\n\n${url}` : url)}`;
    case "reddit":
      return `https://www.reddit.com/submit?url=${e(url)}${text ? `&title=${e(text)}` : ""}`;
    case "threads":
      return `https://www.threads.net/intent/post?text=${e(text ? `${text} ${url}` : url)}`;
    case "bluesky":
      return `https://bsky.app/intent/compose?text=${e(text ? `${text} ${url}` : url)}`;
    case "tumblr":
      return `https://www.tumblr.com/widgets/share/tool?canonicalUrl=${e(url)}${text ? `&title=${e(text)}` : ""}`;
    case "line":
      return `https://social-plugins.line.me/lineit/share?url=${e(url)}`;
    case "sms":
      // "?&body=" works on both iOS and Android.
      return `sms:?&body=${e(text ? `${text} ${url}` : url)}`;
    default:
      return "";
  }
}
