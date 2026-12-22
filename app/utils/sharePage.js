/**
 * The public video share page (/share/:id), as pure functions: what its link
 * looks like, which store link its "Shop now" button may point to, and the
 * Open Graph details (title, picture, video) social sites read from it.
 *
 * The share page is what the storefront's Share button sends to Facebook,
 * WhatsApp, X…: their preview card shows the VIDEO (its poster and title)
 * rather than the store page's own picture, and a click opens a page that
 * plays it, with a button back to the store page it was shared from.
 */

const ID_RE = /^[a-f\d]{24}$/i;

/**
 * The share page's link: `origin`/share/`id`, the grid item (if any) and the
 * store page to send viewers back to. svp-player.js builds the same link
 * (svpShareVideoUrl): keep the two in step.
 */
export function shareVideoUrl(origin, id, storeUrl, item) {
  if (!origin || !ID_RE.test(String(id || ""))) return "";
  const qs = [];
  if (item !== undefined && item !== null && /^\d{1,3}$/.test(String(item))) {
    qs.push(`item=${item}`);
  }
  if (storeUrl) qs.push(`to=${encodeURIComponent(storeUrl)}`);
  return `${origin}/share/${id}${qs.length ? `?${qs.join("&")}` : ""}`;
}

/**
 * The store link for "Shop now". Anyone can craft a share link, so `to` is
 * only kept as it is when it is on one of the shop's own hosts; any other
 * http(s) link keeps its path and query but moves to the shop's
 * myshopify.com host, which Shopify redirects to the store's own domain.
 * Never a link off the shop.
 */
export function safeStoreLink(to, { shop, hosts = [] } = {}) {
  const shopHost = String(shop || "").toLowerCase();
  if (!shopHost) return "";
  const home = `https://${shopHost}/`;
  let u;
  try {
    u = new URL(String(to || ""));
  } catch {
    return home;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return home;
  const allowed = [shopHost, ...hosts.map((h) => String(h || "").toLowerCase())];
  if (allowed.includes(u.hostname.toLowerCase())) {
    u.protocol = "https:";
    u.hash = "";
    return u.toString();
  }
  return `https://${shopHost}${u.pathname}${u.search}`;
}

const VIDEO_TYPES = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/mp4",
  webm: "video/webm",
};

function youtubeId(url) {
  const m = String(url || "").match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/,
  );
  return m ? m[1] : "";
}

function vimeoId(url) {
  const m = String(url || "").match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : "";
}

const httpsUrl = (v) => {
  try {
    const u = new URL(String(v || ""));
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
};

/**
 * The video social sites should show, as { url, type }, or null: a direct
 * https video file, or a YouTube / Vimeo player. Nothing for anything else
 * (a Drive link, which needs the app to stream it).
 */
export function ogVideo({ url, videoType, youtube, vimeo }) {
  const yt = youtubeId(youtube) || (videoType === "youtube" ? youtubeId(url) : "");
  if (yt) return { url: `https://www.youtube.com/embed/${yt}`, type: "text/html" };
  const vm = vimeoId(vimeo) || (videoType === "vimeo" ? vimeoId(url) : "");
  if (vm) return { url: `https://player.vimeo.com/video/${vm}`, type: "text/html" };
  const file = httpsUrl(url);
  if (!file) return null;
  const ext = new URL(file).pathname.split(".").pop().toLowerCase();
  if (VIDEO_TYPES[ext]) return { url: file, type: VIDEO_TYPES[ext] };
  return null;
}

/**
 * What the share page tells social sites about a player: its title, picture
 * and video. A grid player's `item` (its index) picks that video; a password
 * protected video never gives its video away, only its picture.
 */
export function shareMeta(video, item) {
  const v = video || {};
  const d = v.data && typeof v.data === "object" ? v.data : {};
  const items = d.items || d.multiItems || [];
  const isGrid = d.playerType === "multiple" && Array.isArray(items) && items.length > 0;
  const locked = !!d.passwordProtected?.enabled;
  const title = String(v.title || "").trim();

  if (isGrid) {
    const i = Number.isInteger(Number(item)) ? Number(item) : 0;
    const it = items[i] || items[0] || {};
    return {
      title: String(it.title || "").trim() || title,
      image: httpsUrl(it.poster) || httpsUrl(items.find((x) => x?.poster)?.poster),
      video: ogVideo({ url: it.video }),
    };
  }
  // No poster of its own: a YouTube video's thumbnail.
  const yt = youtubeId(v.youtube) || (v.videoType === "youtube" ? youtubeId(v.url) : "");
  return {
    title,
    image:
      httpsUrl(v.poster) ||
      (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : ""),
    video: locked
      ? null
      : ogVideo({
          url: v.url,
          videoType: v.videoType,
          youtube: v.youtube,
          vimeo: v.vimeo,
        }),
  };
}

// Hosts the share image endpoint may download a poster from. Anything else is
// never fetched by the server (no requests to arbitrary addresses).
const IMAGE_HOSTS = [/^cdn\.shopify\.com$/i, /\.shopifycdn\.com$/i, /^i\.ytimg\.com$/i, /^i\.vimeocdn\.com$/i];

/** Whether the server may download this picture to draw the play button on. */
export function imageFetchable(url) {
  try {
    const u = new URL(String(url || ""));
    return u.protocol === "https:" && IMAGE_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}
