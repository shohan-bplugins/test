/**
 * PopupPreview — the "On your store" preview for a player in popup /
 * lightbox mode, drawn INSIDE the customizer's device frame (desktop, tablet
 * or phone).
 *
 * It shows a neutral mock store page with the trigger where the block sits,
 * opens the same dialog the storefront uses (same classes, storefront CSS
 * copied into popupCss.js) inside the device screen, and plays the real
 * video through each provider's own embed: an HTML5 file, YouTube (incl.
 * Shorts), Vimeo, TikTok or an Instagram Reel. Auto-open is simulated live:
 * a countdown for "after a delay", the mock page scrolls for "after
 * scrolling", and moving the cursor out of the top triggers "exit intent".
 */
import InstagramVideo from "../InstagramVideo/InstagramVideo";
import { instagramShortcode } from "../../utils/instagram";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import { attachSharePreview } from "../ShareSettings/sharePreview";
import {
  fallbackPoster,
  isStoriesView,
  lightboxClasses,
  popupShape,
  videoSource,
  viewerIsStory,
  vimeoId,
  youTubeId,
} from "../../utils/popupSettings";
import { POPUP_CSS } from "./popupCss";
import { loadPlyr } from "../../utils/loadPlyr";
import { tiktokVideoId } from "../../utils/tiktok";
import { svpTikTokPlyr } from "../../utils/tiktokPlyr";
import {
  fsGalleryCarry,
  fsGalleryDrop,
  fsGalleryResume,
  fsNavGallery,
} from "../../utils/fsNav";

const SIZES = ["sm", "md", "lg", "full"];

// Mirrors svpPopupCardMax() in svp-player.js: the largest gallery card.
function cardMax(popup, shape) {
  const cap = shape[0] < shape[1] ? 300 : shape[0] === shape[1] ? 400 : 560;
  const tw = popup.trigger.thumbnailMaxWidth;
  return tw && tw < cap ? tw : cap;
}

// Mirrors svpPopupWidth() in svp-player.js. `px`: an uploaded file's real
// width, for the "Original" size.
function frameWidth(popup, shape, px) {
  if (popup.style.size === "custom") return popup.style.width || 800;
  if (popup.style.size === "original" && px > 0) return px;
  const portrait = shape[0] < shape[1];
  const square = shape[0] === shape[1];
  const found = SIZES.indexOf(popup.style.size);
  const i = found < 0 ? 2 : found;
  const corner = popup.mode === "popup" && popup.style.position !== "center";
  // The lightbox is a full-screen viewer: much larger caps (the screen's
  // height still limits it), "Full" fills the screen.
  const table =
    popup.mode === "lightbox"
      ? portrait
        ? [420, 540, 680, 4000]
        : square
          ? [600, 800, 1000, 4000]
          : [860, 1180, 1520, 4000]
      : corner
        ? portrait
          ? [200, 240, 280, 320]
          : square
            ? [260, 300, 340, 400]
            : [320, 400, 480, 560]
        : portrait
          ? [300, 360, 420, 520]
          : square
            ? [380, 520, 680, 900]
            : [520, 760, 1000, 4000];
  return table[i];
}

function hexToRgba(hex, alpha) {
  let h = String(hex || "#000").replace("#", "");
  if (h.length <= 4)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function embedSrc(item, muted) {
  const src = videoSource(item.url, item.videoType);
  if (src === "youtube" || src === "shorts") {
    const id = youTubeId(item.url);
    return id
      ? `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&mute=${muted ? 1 : 0}`
      : "";
  }
  if (src === "vimeo") {
    const id = vimeoId(item.url);
    return id
      ? `https://player.vimeo.com/video/${id}?autoplay=1&muted=${muted ? 1 : 0}`
      : "";
  }
  if (src === "instagram") {
    const m = String(item.url).match(
      /instagram\.com\/(?:p|reel|reels|tv)\/([\w-]+)/i,
    );
    return m ? `https://www.instagram.com/reel/${m[1]}/embed` : "";
  }
  return "";
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4v16l13-8z" />
  </svg>
);
const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);
// m:ss (h:mm:ss past an hour), as svpStoryFmt on the storefront.
const fmtTime = (sec) => {
  const t = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};
const StoryIcon = {
  // Same as SVP_PP_ICON.back10 / fwd10 in svp-player.js.
  back10: (
    <>
      <path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" />
      <text
        x="12"
        y="16.2"
        textAnchor="middle"
        fontSize="6.6"
        fontWeight="700"
        fontFamily="Arial,Helvetica,sans-serif"
      >
        10
      </text>
    </>
  ),
  fwd10: (
    <>
      <path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z" />
      <text
        x="12"
        y="16.2"
        textAnchor="middle"
        fontSize="6.6"
        fontWeight="700"
        fontFamily="Arial,Helvetica,sans-serif"
      >
        10
      </text>
    </>
  ),
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />,
  play: <path d="M8 5v14l11-7z" />,
  // Same as SVP_PP_ICON in svp-player.js (solid rounded icons).
  fs: (
    <path d="M6 14c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-2c0-.55-.45-1-1-1zm0-4c.55 0 1-.45 1-1V7h2c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1zm11 7h-2c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1s-1 .45-1 1v2zM14 6c0 .55.45 1 1 1h2v2c0 .55.45 1 1 1s1-.45 1-1V6c0-.55-.45-1-1-1h-3c-.55 0-1 .45-1 1z" />
  ),
  fsExit: (
    <path d="M6 16h2v2c0 .55.45 1 1 1s1-.45 1-1v-3c0-.55-.45-1-1-1H6c-.55 0-1 .45-1 1s.45 1 1 1zm2-8H6c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1V6c0-.55-.45-1-1-1s-1 .45-1 1v2zm7 11c.55 0 1-.45 1-1v-2h2c.55 0 1-.45 1-1s-.45-1-1-1h-3c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1zm1-11V6c0-.55-.45-1-1-1s-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1h-2z" />
  ),
  sound: (
    <path d="M3 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L7 9H4c-.55 0-1 .45-1 1zm13.5 2A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 4.45v.2c0 .38.25.71.6.85C17.18 6.53 19 9.06 19 12s-1.82 5.47-4.4 6.5c-.36.14-.6.47-.6.85v.2c0 .63.63 1.07 1.21.85C18.6 19.11 21 15.84 21 12s-2.4-7.11-5.79-8.4c-.58-.23-1.21.22-1.21.85z" />
  ),
  muted: (
    <path d="M3.63 3.63a.996.996 0 0 0 0 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34a.996.996 0 1 0 1.41-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0zM19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-3.83-2.4-7.11-5.78-8.4-.59-.23-1.22.23-1.22.86v.19c0 .38.25.71.61.85C17.18 6.54 19 9.06 19 12zm-8.71-6.29-.17.17L12 7.76V6.41c0-.89-1.08-1.33-1.71-.7zM16.5 12A4.5 4.5 0 0 0 14 7.97v1.79l2.48 2.48c.01-.08.02-.16.02-.24z" />
  ),
};
// Grey placeholder lines that stand in for the merchant's own page content.
const Lines = ({ widths }) => (
  <div className="ppv-lines" aria-hidden="true">
    {widths.map((w, i) => (
      <span key={i} style={{ width: `${w}%` }} />
    ))}
  </div>
);

/**
 * YouTube / Vimeo inside the dialog, played the way the storefront plays them
 * in popup/lightbox mode: through Plyr with "Hide YouTube/Vimeo UI" forced on,
 * so the provider's title bar, logo, hover overlays, end-screen suggestions
 * and own controls never show; only Plyr's controls do.
 * Plyr's destroy() swaps the element it was built on, so it is built on a
 * child this component creates itself, never on a React-owned node.
 */
const html5Tracks = (provider, tracks) =>
  provider === "html5" && Array.isArray(tracks)
    ? tracks.filter((t) => t && t.src)
    : [];

function PlyrEmbed({
  provider,
  embedId,
  // provider "html5": an uploaded file, played from `src` (as the storefront
  // does, through Plyr rather than the browser's own controls).
  src,
  poster,
  muted,
  bare = false,
  // Caption tracks ({ label, srclang, default, src }), uploads only: the
  // storefront's lightbox / popup player has them too.
  tracks = null,
  onReady,
  onEnded,
  onRatio,
  onPlayer,
  // Social share (normalised options.share) and its labels: the storefront
  // adds its Share button to the popup / lightbox player too (svpShareAttach).
  share = null,
  shareLabel = null,
  // A gallery's previous / next arrows in full screen (fsNavGallery):
  // { go(dir), has(dir), player: ref, carry: ref, labels }. `carry.current`
  // is set when the player before was itself in full screen, so this one
  // goes straight into it too.
  fsNav = null,
  // The player's controls for the previewed device (Controls by device), as
  // Plyr names them. The storefront builds the popup / lightbox player with
  // these; a corner popup then trims them with CSS (.svp-pp-corner). Null:
  // the old fixed set.
  controls = null,
}) {
  const hostRef = useRef(null);
  const controlsKey = Array.isArray(controls) ? controls.join(",") : "";
  const [plyr, setPlyr] = useState(null);
  const capTracks = html5Tracks(provider, tracks);
  const tracksKey = capTracks
    .map((t) => t.src + (t.default ? "*" : ""))
    .join("|");
  const cb = useRef({ onReady, onEnded, onRatio, onPlayer, fsNav });
  cb.current = { onReady, onEnded, onRatio, onPlayer, fsNav };
  const html5 = provider === "html5";

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let player = null;
    let dead = false;
    let dropFsNav = null;
    let el;
    if (html5) {
      el = document.createElement("video");
      el.setAttribute("playsinline", "");
      el.preload = "auto";
      if (poster) el.setAttribute("data-poster", poster);
      if (muted) el.muted = true;
      el.src = src;
      capTracks.forEach((t) => {
        const tr = document.createElement("track");
        tr.kind = "captions";
        tr.label = t.label;
        tr.srclang = t.srclang;
        tr.src = t.src;
        if (t.default) tr.default = true;
        el.appendChild(tr);
      });
      // The file's real size, so the dialog fits it (learnSize).
      el.addEventListener("loadedmetadata", () =>
        cb.current.onRatio?.(el.videoWidth, el.videoHeight),
      );
      el.addEventListener("loadeddata", () => cb.current.onReady?.());
      el.addEventListener("error", () => cb.current.onReady?.());
    } else if (provider === "tiktok") {
      el = document.createElement("video");
      el.setAttribute("playsinline", "");
    } else {
      el = document.createElement("div");
      el.setAttribute("data-plyr-provider", provider);
      el.setAttribute("data-plyr-embed-id", embedId);
    }
    host.appendChild(el);
    loadPlyr()
      .then((Plyr) => {
        if (dead || !Plyr) return;
        const plyrOptions = {
          autoplay: true,
          muted,
          clickToPlay: true,
          hideControls: true,
          resetOnEnd: false,
          // The story viewer draws its own controls.
          controls: bare
            ? []
            : Array.isArray(controls)
              ? // Plyr needs a captions button to show them (as the store
                // adds one when the video has captions).
                capTracks.length && !controls.includes("captions")
                ? [...controls, "captions"]
                : controls
              : [
                  "play-large",
                  "play",
                  "progress",
                  "current-time",
                  "mute",
                  "volume",
                  ...(capTracks.length ? ["captions"] : []),
                  "settings",
                  "fullscreen",
                ],
          settings: capTracks.length
            ? ["captions", "quality", "speed"]
            : ["quality", "speed"],
          captions: {
            active: capTracks.some((t) => t.default),
            update: true,
          },
          fullscreen: { enabled: true, fallback: true, iosNative: false },
          storage: { enabled: false },
          youtube: {
            rel: 0,
            showinfo: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
          },
          vimeo: {
            byline: false,
            portrait: false,
            title: false,
            transparent: false,
            playsinline: true,
          },
        };
        player =
          provider === "tiktok"
            ? svpTikTokPlyr(Plyr, el, plyrOptions, embedId)
            : new Plyr(el, plyrOptions);
        if (muted) player.muted = true;
        setPlyr(player);
        cb.current.onPlayer?.(player);
        const fs = cb.current.fsNav;
        if (fs && !bare) {
          const frame = host.closest(".svp-pp-media");
          dropFsNav = fsNavGallery(
            player,
            frame,
            (d) => cb.current.fsNav?.go(d),
            (d) => !!cb.current.fsNav?.has(d),
            fs.labels,
          );
          fs.player.current = player;
          fsGalleryResume(player, frame, fs.carry.current);
          fs.carry.current = false;
        }
        const ready = () => cb.current.onReady?.();
        player.on("ready", ready);
        // Vimeo: Plyr learns the video's ratio ("16:9") once the embed is up.
        if (provider === "vimeo") {
          let tries = 0;
          const poll = () => {
            if (dead) return;
            const r = player.embed?.ratio;
            const parts =
              typeof r === "string"
                ? r.split(":")
                : Array.isArray(r)
                  ? r
                  : null;
            if (parts?.length === 2)
              cb.current.onRatio?.(parseFloat(parts[0]), parseFloat(parts[1]));
            else if (++tries < 25) setTimeout(poll, 200);
          };
          poll();
        }
        player.on("playing", ready);
        player.on("ended", () => {
          player.elements?.container?.classList.add("svp-embed-ended");
          cb.current.onEnded?.();
        });
        player.on("play", () =>
          player.elements?.container?.classList.remove("svp-embed-ended"),
        );
        // Some browsers block autoplay with sound; never leave the spinner up.
        setTimeout(ready, 4000);
      })
      .catch(() => cb.current.onReady?.());
    return () => {
      dead = true;
      dropFsNav?.();
      setPlyr(null);
      cb.current.onPlayer?.(null);
      try {
        player?.destroy();
      } catch (e) {
        /* already gone */
      }
      host.innerHTML = "";
    };
    // tracksKey stands for capTracks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    provider,
    embedId,
    src,
    poster,
    muted,
    bare,
    html5,
    tracksKey,
    controlsKey,
  ]);

  // The Share button and menu, as on the storefront. The story viewer has no
  // Plyr controls of its own: it gets a header button instead (storyShare).
  useEffect(() => {
    if (!plyr || bare || !share || typeof shareLabel !== "function")
      return undefined;
    return attachSharePreview(plyr, share, shareLabel);
    // shareLabel is a new function each render but only reads translations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plyr, bare, share]);

  return (
    <div
      ref={hostRef}
      className={`ppv-plyr${html5 ? " ppv-plyr-file" : " svp-hide-embed-ui"}`}
    />
  );
}

// The storefront loader (spinner over the poster), until the media is ready.
const Loader = () => (
  <div className="wrapper">
    <div className="video-loader">
      <div className="vl-media">
        <div className="vl-play">
          <div className="vl-play-btn" />
        </div>
      </div>
    </div>
  </div>
);

/**
 * @param {object}  props.popup       full popup settings
 * @param {Array}   props.videos      [{ url, videoType, poster, title }]
 * @param {Array}   props.ratio       the player's desktop ratio [w, h]
 * @param {boolean} props.isMultiple  grid player
 * @param {object}  props.gridColumns { desktop, tablet, mobile }
 * @param {string}  props.gridViewMode "grid" | "carousel" | "slider": how the
 *   thumbnails sit on the page (svpPopupRenderTrigger)
 * @param {string}  props.device      "desktop" | "tablet" | "mobile"
 * @param {boolean} props.dialogOnly  a grid player with a thumbnail trigger:
 *   the customizer shows its real grid (as the grid / layout settings draw
 *   it) and this draws only the dialog over it, opened by `requestOpen`
 * @param {object}  props.requestOpen { index, el }: index into `videos`; a
 *   new object each time opens it again
 * @param {Array}   props.playerControls the player's Plyr controls for
 *   `device` (Controls by device), as the storefront builds the popup /
 *   lightbox player; a corner popup trims them (.svp-pp-corner)
 * @param {Array}   props.captionTracks a single upload's caption tracks
 *   ({ label, srclang, default, src }), shown in the popup / lightbox player
 */
export default function PopupPreview({
  popup,
  videos = [],
  ratio,
  isMultiple = false,
  gridColumns,
  gridGap = 16,
  gridViewMode = "grid",
  storiesWrap = false,
  device = "desktop",
  dialogOnly = false,
  requestOpen = null,
  captionTracks = null,
  share = null,
  shareLabel = null,
  playerControls = null,
}) {
  const t = useT("customize");
  const [open, setOpen] = useState(null); // { index, auto }
  // "svp-pp-in" goes on two frames after the popup is drawn (as on the store,
  // svpPopupOpen), so the open animation (fade / zoom / slide) has a start
  // state to transition from. Rendering with it already set showed no
  // animation at all. Replays when the merchant changes the animation.
  const [entered, setEntered] = useState(false);
  const shown = !!open;
  const openAnim = popup.style?.animation;
  useEffect(() => {
    setEntered(false);
    if (!shown) return undefined;
    let f2 = 0;
    const f1 = requestAnimationFrame(() => {
      f2 = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(f1);
      cancelAnimationFrame(f2);
    };
  }, [shown, openAnim]);
  const carRef = useRef(null);
  const [carEnds, setCarEnds] = useState({ start: true, end: true });
  const [loading, setLoading] = useState(false);
  const [autoState, setAutoState] = useState({ run: 0, left: 0, done: false });
  // Gallery arrows: shown while the merchant interacts, hidden after a quiet
  // spell (mirrors svpPopupWake in svp-player.js).
  const [awake, setAwake] = useState(false);
  const awakeTimer = useRef(0);
  const navHover = useRef(false);
  const wake = useCallback(() => {
    setAwake(true);
    clearTimeout(awakeTimer.current);
    if (navHover.current) return;
    awakeTimer.current = setTimeout(() => {
      if (!navHover.current) setAwake(false);
    }, 2500);
  }, []);
  useEffect(() => () => clearTimeout(awakeTimer.current), []);
  const closeRef = useRef(null);
  const openerRef = useRef(null);
  const stageRef = useRef(null);
  const pageRef = useRef(null);
  const autoDoneRef = useRef(false);

  const items = videos
    .filter((v) => v && v.url)
    .map((v) => ({
      ...v,
      poster: v.poster || fallbackPoster(v.url, v.videoType),
    }));
  const shapeOf = (item) =>
    popupShape(
      popup.shape,
      item?.url,
      item?.videoType,
      ratio,
      popup.customRatio,
    );
  // The thumbnails on the page keep the video's own shape: "Video shape"
  // only shapes the popup window. Mirrors ctx.thumbShapeOf in svp-player.js.
  const thumbShapeOf = (item) =>
    popupShape("auto", item?.url, item?.videoType, ratio);
  // The dialog frame on "Auto" follows the video itself (mirrors
  // ctx.frameOf in svp-player.js): real size once known, 16:9 for YouTube and
  // Vimeo, the player's ratio for a file until its size loads.
  const [natural, setNatural] = useState({});
  // Popup and Lightbox alike: "Auto" fits the video, any other shape is kept.
  const frameOf = (item) => {
    if (story) return [9, 16];
    if (popup.shape !== "auto") return shapeOf(item);
    if (natural[item.url]) return natural[item.url];
    const s = videoSource(item.url, item.videoType);
    if (s === "shorts" || s === "tiktok" || s === "instagram") return [9, 16];
    if (s === "youtube" || s === "vimeo") return [16, 9];
    return popupShape("auto", item.url, item.videoType, ratio);
  };
  const learnSize = (url, w, h) => {
    if (!(w > 0 && h > 0)) return;
    setNatural((n) =>
      n[url] && n[url][0] === w && n[url][1] === h
        ? n
        : { ...n, [url]: [w, h] },
    );
  };
  const tr = popup.trigger;
  // Over the real grid there is no fake store page to scroll or leave, so
  // auto-open isn't previewed there.
  const ao = dialogOnly
    ? { ...popup.autoOpen, enabled: false }
    : popup.autoOpen;
  // Stories view: bubbles on the page (mirrors ctx.storyTrigger in svp-player.js).
  const storyTrigger = isStoriesView(popup, isMultiple);
  // The viewer's buttons (style.controls; mirrors svpStoryCtl): all on
  // unless switched off.
  const ctl = {
    playPause: true,
    sound: true,
    fullscreen: true,
    rewind: true,
    forward: true,
    ...(popup.style?.controls || {}),
  };
  // The story viewer (mirrors ctx.story): story bubbles, and a grid player
  // in lightbox mode, open in it.
  const story =
    storyTrigger ||
    (isMultiple &&
      popup.mode === "lightbox" &&
      viewerIsStory(popup.style?.viewer));
  // Shorts & Reels layout of the same viewer (mirrors ctx.reels).
  const reels = story && !storyTrigger && popup.style?.viewer === "reels";
  // Story-only options (storiesPopup): swipe direction, where it opens,
  // bubbles that play. A lightbox gallery has only its swipe setting.
  const sOpts = popup.story || {
    bubblePlay: false,
    direction: popup.style?.swipe === "vertical" ? "vertical" : "horizontal",
    open: "lightbox",
  };
  const vertical = sOpts.direction === "vertical";
  const storyCorner = story && sOpts.open !== "lightbox";
  const goDirRef = useRef(0);
  const [seen, setSeen] = useState(() => new Set());
  const [paused, setPaused] = useState(false);
  const [storyMuted, setStoryMuted] = useState(false);
  // The story viewer's volume (0–1). Only mute / unmute now: full volume.
  const storyVolume = 1;
  // "Full screen" for the corner card (mirrors svpStorySetExpanded): the
  // card grows to the middle over a dark overlay.
  const [inFullscreen, setInFullscreen] = useState(false);
  // The Classic lightbox's top-bar buttons (players with several videos):
  // the slideshow (play / pause: move on to the next video when one ends),
  // sound and fullscreen. Its Plyr, re-rendered on its volume events, and
  // whether the lightbox is in the browser's fullscreen. Mirrors svpLbTools*
  // in svp-player.js.
  const [lbAuto, setLbAuto] = useState(true);
  const [lbPlayer, setLbPlayer] = useState(null);
  const [, setLbTick] = useState(0);
  const lbRootRef = useRef(null);
  const [lbFs, setLbFs] = useState(false);
  // Where the admin frame blocks the browser's fullscreen: the lightbox is
  // drawn over the whole app area instead (a portal to <body>, out of the
  // preview's device frame).
  const [lbMax, setLbMax] = useState(false);
  useEffect(() => {
    if (!lbPlayer?.on) return undefined;
    const bump = () => setLbTick((n) => n + 1);
    const evs = ["play", "playing", "pause", "ended", "volumechange"];
    evs.forEach((ev) => lbPlayer.on(ev, bump));
    bump();
    return () => {
      evs.forEach((ev) => {
        try {
          lbPlayer.off(ev, bump);
        } catch {
          // destroyed already
        }
      });
    };
  }, [lbPlayer]);
  useEffect(() => {
    const onFs = () =>
      setLbFs(
        !!lbRootRef.current && document.fullscreenElement === lbRootRef.current,
      );
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFullscreen = () => setInFullscreen((v) => !v);
  // Which ends of the bubble row have more to scroll to (mirrors
  // svpStoryScroller in svp-player.js).
  const storyWrapRef = useRef(null);
  const [storyEdges, setStoryEdges] = useState({ l: false, r: false });
  // Full screen carries on to the gallery's next player (galleryFsNav): the
  // popup's frame, the player in it, and whether that player was full screen.
  const mediaRef = useRef(null);
  const galleryPlayerRef = useRef(null);
  const fsCarryRef = useRef(false);
  const playerRef = useRef(null); // <video> or Plyr: currentTime, duration, play(), pause(), muted
  const fillRef = useRef(null);
  // Scrubber parts (mirrors svpStoryScrubBind): hover fill, knob, time.
  const ghostRef = useRef(null);
  const knobRef = useRef(null);
  const tipRef = useRef(null);
  // A drag on the progress bar is on (mirrors ctx.scrubbing).
  const scrubRef = useRef(false);
  const [scrubbing, setScrubbing] = useState(false);
  const hold = useRef({ timer: 0, held: false, down: false, x: 0, y: 0 });
  const pausedRef = useRef(false);

  const start = useCallback(
    (index, auto, el) => {
      openerRef.current = el || null;
      goDirRef.current = 0;
      setLoading(true);
      // Stories open muted, as on the store (svpPopupOpen).
      if (story) setStoryMuted(true);
      // The slideshow starts on or off as set (ctx.autoNext on the store).
      setLbAuto(popup.style?.gallery?.autoNext !== false);
      setOpen({ index, auto });
    },
    [story, popup.style?.gallery?.autoNext],
  );
  const close = useCallback(() => {
    fsCarryRef.current = false;
    fsGalleryDrop(mediaRef.current);
    setInFullscreen(false);
    setLbMax(false);
    if (lbRootRef.current && document.fullscreenElement === lbRootRef.current) {
      document.exitFullscreen?.().catch(() => {});
    }
    setOpen(null);
    setTimeout(() => openerRef.current?.focus?.(), 0);
  }, []);
  // dialogOnly: a tile of the real grid was clicked. `videos` keeps every
  // grid item; `items` drops those without a URL, so count past them.
  useEffect(() => {
    if (!dialogOnly || !requestOpen) return;
    const i = Number(requestOpen.index);
    if (!videos[i] || !videos[i].url) return;
    const at = videos.slice(0, i).filter((v) => v && v.url).length;
    start(at, false, requestOpen.el);
    // Only a new request opens it; `videos` / `start` changing must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogOnly, requestOpen]);
  // dialogOnly: the preview area scrolls, so while the dialog is open the
  // stage is pinned over the part in view and the area holds still.
  const dialogOpen = dialogOnly && !!open;
  useEffect(() => {
    const stage = stageRef.current;
    const host = stage?.parentElement;
    if (!dialogOpen || !host) return undefined;
    const prev = {
      overflow: host.style.overflow,
      position: host.style.position,
    };
    if (getComputedStyle(host).position === "static")
      host.style.position = "relative";
    stage.style.top = `${host.scrollTop}px`;
    stage.style.left = `${host.scrollLeft}px`;
    stage.style.width = `${host.clientWidth}px`;
    stage.style.height = `${host.clientHeight}px`;
    host.style.overflow = "hidden";
    return () => {
      host.style.overflow = prev.overflow;
      host.style.position = prev.position;
    };
  }, [dialogOpen]);
  const go = useCallback(
    (d) => {
      if (!d) return;
      goDirRef.current = d > 0 ? 1 : -1;
      if (fsGalleryCarry(galleryPlayerRef.current, mediaRef.current)) {
        fsCarryRef.current = true;
      }
      galleryPlayerRef.current = null;
      wake();
      setLoading(true);
      setOpen((o) =>
        o && items.length > 1
          ? { index: (o.index + d + items.length) % items.length, auto: false }
          : o,
      );
    },
    [items.length, wake],
  );
  // A video with no player of ours has no button to leave full screen with.
  const openItem = open ? items[open.index] : null;
  const openIsInstagram =
    !!openItem &&
    videoSource(openItem.url, openItem.videoType) === "instagram";
  useEffect(() => {
    if (!openIsInstagram) return;
    fsCarryRef.current = false;
    fsGalleryDrop(mediaRef.current);
  }, [openIsInstagram]);
  // Show the arrows briefly whenever the dialog opens.
  const isOpen = !!open;
  useEffect(() => {
    if (!isOpen) {
      navHover.current = false;
      clearTimeout(awakeTimer.current);
      setAwake(false);
      return;
    }
    wake();
  }, [isOpen, wake]);

  // Stories: each opened video counts as watched (grey ring), starts
  // playing, and its progress bar follows playback.
  const openIndex = open ? open.index : -1;
  const openUrl = open && items[open.index] ? items[open.index].url : "";
  useEffect(() => {
    if (!story || !openUrl) return undefined;
    setSeen((prev) => (prev.has(openUrl) ? prev : new Set(prev).add(openUrl)));
    setPaused(false);
    pausedRef.current = false;
    let raf = 0;
    const tick = () => {
      const p = playerRef.current;
      const fill = fillRef.current;
      const d = Number(p?.duration) || 0;
      if (fill && d > 0 && !scrubRef.current) {
        const pc = Math.min(100, ((Number(p.currentTime) || 0) / d) * 100);
        fill.style.width = `${pc}%`;
        if (knobRef.current) knobRef.current.style.left = `${pc}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [story, openIndex, openUrl]);
  const setPlayer = useCallback(
    (p) => {
      playerRef.current = p;
      if (p && story) {
        try {
          if (storyMuted) p.muted = true;
          p.volume = storyVolume;
        } catch (e) {
          /* not ready */
        }
      }
    },
    [story, storyMuted, storyVolume],
  );
  const togglePause = useCallback(() => {
    const was = pausedRef.current;
    const p = playerRef.current;
    try {
      if (was) p?.play?.();
      else p?.pause?.();
    } catch (e) {
      /* not ready */
    }
    pausedRef.current = !was;
    setPaused(!was);
  }, []);
  // The story viewer's Share button (mirrors svpStoryShare): its menu opens
  // below it, in the stage (header over the video) or the whole dialog when
  // the button is in the Lightbox top bar, and the story pauses while it is
  // open.
  const [storyShareBtn, setStoryShareBtn] = useState(null);
  useEffect(() => {
    if (!storyShareBtn || !share || typeof shareLabel !== "function")
      return undefined;
    let wasPaused = false;
    return attachSharePreview(null, share, shareLabel, {
      container:
        storyShareBtn.closest(".svp-pp-stage") ||
        storyShareBtn.closest(".svp-pp-dialog"),
      button: storyShareBtn,
      onOpen: () => {
        wasPaused = pausedRef.current;
        if (!wasPaused) togglePause();
      },
      onClose: () => {
        if (!wasPaused && pausedRef.current) togglePause();
      },
    });
    // shareLabel is a new function each render but only reads translations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyShareBtn, share, togglePause]);
  // Rewind / forward 10s (mirrors svpStorySeek), kept inside the video.
  const seekBy = (by) => {
    const p = playerRef.current;
    if (!p) return;
    try {
      const d = Number(p.duration) || 0;
      let to = (Number(p.currentTime) || 0) + by;
      if (to < 0) to = 0;
      if (d > 0 && to > d - 0.25) to = Math.max(0, d - 0.25);
      p.currentTime = to;
    } catch (e) {
      /* not ready */
    }
  };
  // The progress bar as a scrubber (mirrors svpStoryScrubBind): tap or
  // drag along it to seek.
  const scrubFrac = (e, bar) => {
    const r = bar?.querySelector(".svp-pp-seg")?.getBoundingClientRect();
    if (!r?.width) return -1;
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const scrubTip = (f) => {
    const tip = tipRef.current;
    const d = Number(playerRef.current?.duration) || 0;
    if (!tip) return;
    tip.textContent = d > 0 ? fmtTime(f * d) : "";
    tip.style.left = `${f * 100}%`;
  };
  const scrubAt = (e, bar) => {
    const p = playerRef.current;
    const f = scrubFrac(e, bar);
    if (!p || f < 0) return;
    if (fillRef.current) fillRef.current.style.width = `${f * 100}%`;
    if (knobRef.current) knobRef.current.style.left = `${f * 100}%`;
    scrubTip(f);
    const d = Number(p.duration) || 0;
    if (d > 0) {
      try {
        p.currentTime = Math.min(f * d, Math.max(0, d - 0.25));
      } catch (err) {
        /* not ready */
      }
    }
  };
  const scrubProps = {
    onPointerDown: (e) => {
      if (e.button) return;
      e.stopPropagation();
      e.preventDefault();
      scrubRef.current = true;
      setScrubbing(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not capturable */
      }
      scrubAt(e, e.currentTarget);
    },
    onPointerMove: (e) => {
      if (scrubRef.current) return scrubAt(e, e.currentTarget);
      // Mouse hover: the lighter fill and the time follow the cursor.
      if (e.pointerType !== "mouse") return undefined;
      const f = scrubFrac(e, e.currentTarget);
      if (f < 0) return undefined;
      if (ghostRef.current) ghostRef.current.style.width = `${f * 100}%`;
      scrubTip(f);
      return undefined;
    },
    onPointerUp: (e) => {
      if (!scrubRef.current) return;
      scrubAt(e, e.currentTarget);
      scrubRef.current = false;
      setScrubbing(false);
    },
    onPointerCancel: () => {
      scrubRef.current = false;
      setScrubbing(false);
    },
    onClick: (e) => e.stopPropagation(),
    onKeyDown: (e) => {
      const by = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
      if (!by) return;
      e.preventDefault();
      seekBy(by);
    },
  };
  const toggleMute = () => {
    const next = !(storyMuted || open?.auto);
    setStoryMuted(next);
    if (open?.auto) setOpen((o) => (o ? { ...o, auto: false } : o));
    const p = playerRef.current;
    if (p) {
      try {
        p.muted = next;
        if (!next && !p.volume) p.volume = storyVolume;
      } catch (e) {
        /* not ready */
      }
    }
  };
  // The touch surface over the story (mirrors svpStoryBind): a tap pauses /
  // plays, a swipe along the chosen direction moves on (left / up = next).
  const surfaceProps = {
    onPointerDown: (e) => {
      if (e.button) return;
      const h = hold.current;
      h.down = true;
      h.x = e.clientX;
      h.y = e.clientY;
      h.t = Date.now();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not capturable */
      }
    },
    onPointerUp: (e) => {
      const h = hold.current;
      if (!h.down) return;
      h.down = false;
      const dx = e.clientX - h.x;
      const dy = e.clientY - h.y;
      const along = vertical ? dy : dx;
      const across = vertical ? dx : dy;
      if (
        items.length > 1 &&
        Math.abs(along) > 40 &&
        Math.abs(along) > Math.abs(across) * 1.2
      ) {
        go(along < 0 ? 1 : -1);
        return;
      }
      if (
        Math.abs(dx) < 12 &&
        Math.abs(dy) < 12 &&
        Date.now() - h.t < 600 &&
        ctl.playPause
      )
        togglePause();
    },
    onPointerCancel: () => {
      hold.current.down = false;
    },
    onContextMenu: (e) => e.preventDefault(),
  };
  // Top to bottom: the wheel / trackpad moves between stories too.
  const wheelAt = useRef(0);
  const onStoryWheel = (e) => {
    if (!vertical || items.length < 2) return;
    if (Math.abs(e.deltaY) < 20 || Date.now() - wheelAt.current < 700) return;
    wheelAt.current = Date.now();
    go(e.deltaY > 0 ? 1 : -1);
  };

  useEffect(() => {
    const row = storyWrapRef.current?.querySelector(".svp-pp-stories");
    if (!storyTrigger || !row) return undefined;
    const update = () => {
      const max = row.scrollWidth - row.clientWidth;
      const x = Math.abs(row.scrollLeft);
      const rtl = getComputedStyle(row).direction === "rtl";
      const start = x > 2;
      const end = x < max - 2;
      const l = rtl ? end : start;
      const r = rtl ? start : end;
      setStoryEdges((e) => (e.l === l && e.r === r ? e : { l, r }));
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [storyTrigger, items.length, device, tr.bubbleSize, gridGap, storiesWrap]);

  // Keyboard, while open.
  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus?.({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (inFullscreen) setInFullscreen(false);
        else if (lbMax) setLbMax(false);
        else close();
      } else if (
        story &&
        e.key === " " &&
        !e.target?.closest?.("button,a,input,textarea")
      ) {
        e.preventDefault();
        togglePause();
      } else if (
        (e.key === "ArrowRight" || e.key === "ArrowLeft") &&
        e.target?.closest?.(".svp-pp-sbar")
      ) {
        // The progress bar seeks with ←/→ itself (its own onKeyDown).
      } else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (story && vertical && e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if (story && vertical && e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, go, story, togglePause, vertical, inFullscreen, lbMax]);

  // ---- Auto-open simulation. Re-arms whenever its settings change or the
  // merchant presses "Replay". ----
  const autoSig = `${ao.enabled}.${ao.on}.${ao.delaySeconds}.${ao.scrollPercent}.${popup.mode}`;
  useEffect(() => {
    autoDoneRef.current = false;
    setAutoState((s) => ({
      run: s.run + 1,
      left: ao.delaySeconds,
      done: false,
    }));
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [autoSig, ao.delaySeconds]);

  const fireAuto = useCallback(() => {
    if (autoDoneRef.current) return;
    autoDoneRef.current = true;
    setAutoState((s) => ({ ...s, done: true, left: 0 }));
    if (items.length) start(0, true, null);
  }, [items.length, start]);

  useEffect(() => {
    if (!ao.enabled || !items.length) return undefined;
    if (ao.on === "delay") {
      if (autoState.done) return undefined;
      if (autoState.left <= 0) {
        fireAuto();
        return undefined;
      }
      const id = setTimeout(
        () => setAutoState((s) => (s.done ? s : { ...s, left: s.left - 1 })),
        1000,
      );
      return () => clearTimeout(id);
    }
    return undefined;
  }, [ao.enabled, ao.on, autoState, items.length, fireAuto]);

  const onPageScroll = (e) => {
    if (!ao.enabled || ao.on !== "scroll" || autoState.done) return;
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0 && (el.scrollTop / max) * 100 >= ao.scrollPercent) fireAuto();
  };
  const onStageLeave = (e) => {
    if (!ao.enabled || ao.on !== "exit" || autoState.done) return;
    const r = stageRef.current?.getBoundingClientRect();
    if (r && e.clientY <= r.top + 12) fireAuto();
  };
  const replay = () => {
    autoDoneRef.current = false;
    setOpen(null);
    if (pageRef.current) pageRef.current.scrollTop = 0;
    setAutoState((s) => ({
      run: s.run + 1,
      left: ao.delaySeconds,
      done: false,
    }));
  };

  const thumb = (item, index, small) => {
    const shape = thumbShapeOf(item);
    // The single thumbnail can use the merchant's own image (svpPopupThumbHtml).
    const img = (!small && tr.thumbnailImage) || item.poster;
    return (
      <button
        key={index}
        type="button"
        className={`svp-pp-thumb${small ? " svp-pp-sm" : ""}`}
        aria-haspopup="dialog"
        aria-label={item.title || t("popup.preview.tryIt")}
        onClick={(e) => start(index, false, e.currentTarget)}
        style={{
          "--svp-pp-ar": `${shape[0]}/${shape[1]}`,
          "--svp-pp-r": `${tr.thumbnailRadius}px`,
          "--svp-pp-mw": `${tr.thumbnailMaxWidth}px`,
          "--svp-pp-pbg": tr.playIconBg,
          "--svp-pp-pc": tr.playIconColor,
        }}
      >
        {img ? <img src={img} alt="" /> : null}
        <span className={`svp-pp-play${tr.pulse ? " svp-pp-pulse" : ""}`}>
          <PlayIcon />
        </span>
        {tr.showTitle && item.title ? (
          <span className="svp-pp-cap">{item.title}</span>
        ) : null}
      </button>
    );
  };

  // ---- The block on the mock page ----
  let block;
  if (!items.length) {
    block = <div className="ppv-empty">{t("popup.preview.noVideo")}</div>;
  } else if (tr.type === "selector") {
    block = (
      <div className="ppv-empty">
        {tr.selector
          ? t("popup.preview.opensFrom", { selector: tr.selector })
          : t("popup.preview.noSelector")}
      </div>
    );
  } else if (tr.type === "button") {
    block = (
      <div className={`svp-pp-row svp-pp-al-${tr.align}`}>
        <button
          type="button"
          className={`svp-pp-btn svp-pp-btn--${tr.buttonStyle}`}
          aria-haspopup="dialog"
          onClick={(e) => start(0, false, e.currentTarget)}
          style={{
            "--svp-pp-bg": tr.buttonBg,
            "--svp-pp-fg": tr.buttonColor,
            "--svp-pp-br": `${tr.buttonRadius}px`,
          }}
        >
          <PlayIcon />
          <span>{tr.buttonText || t("popup.button.defaultText")}</span>
        </button>
      </div>
    );
  } else if (storyTrigger) {
    // Mirrors svpStoryBubblesHtml: the grid's gap (4–40px) and the
    // merchant's bubble size, the same on every device.
    const sgap = Math.min(
      40,
      Math.max(4, Number.isFinite(Number(gridGap)) ? Number(gridGap) : 16),
    );
    const phone = device === "mobile";
    block = (
      <div
        ref={storyWrapRef}
        className={`svp-pp-swrap${storiesWrap ? " svp-pp-wrap" : ""}${storyEdges.l ? " svp-pp-ovl" : ""}${storyEdges.r ? " svp-pp-ovr" : ""}`}
        style={{
          "--svp-pp-bs": `${tr.bubbleSize}px`,
          "--svp-pp-sgap": `${sgap}px`,
        }}
      >
        <div
          className={`svp-pp-stories svp-pp-st-${tr.align}`}
          role="list"
          style={{
            "--svp-pp-r1": tr.ringFrom,
            "--svp-pp-r2": tr.ringTo,
          }}
        >
          {items.map((it, i) => (
            <button
              key={`${i}:${it.url}`}
              type="button"
              role="listitem"
              className={`svp-pp-bubble${seen.has(it.url) ? " svp-pp-seen" : ""}`}
              aria-haspopup="dialog"
              aria-label={
                it.title ||
                t("popup.preview.count", { n: i + 1, total: items.length })
              }
              onClick={(e) => start(i, false, e.currentTarget)}
            >
              <span className="svp-pp-ring">
                <span className="svp-pp-bimg">
                  {sOpts.bubblePlay &&
                  videoSource(it.url, it.videoType) === "file" ? (
                    <video
                      src={it.url}
                      poster={it.poster || undefined}
                      autoPlay
                      muted
                      loop
                      playsInline
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                  ) : it.poster ? (
                    <img src={it.poster} alt="" />
                  ) : videoSource(it.url, it.videoType) === "file" ? (
                    <video
                      src={`${it.url}#t=0.5`}
                      muted
                      playsInline
                      preload="metadata"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                  ) : (
                    <PlayIcon />
                  )}
                </span>
              </span>
              {tr.bubbleLabels && it.title ? (
                <span className="svp-pp-blabel">{it.title}</span>
              ) : null}
            </button>
          ))}
        </div>
        {/* Mouse helpers, as on the storefront; a phone just swipes. */}
        {!phone &&
          [-1, 1].map((dir) => (
            <button
              key={dir}
              type="button"
              className={`svp-pp-sarrow svp-pp-sarrow-${dir < 0 ? "prev" : "next"}`}
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                const row =
                  storyWrapRef.current?.querySelector(".svp-pp-stories");
                row?.scrollBy({
                  left: dir * row.clientWidth * 0.8,
                  behavior: "smooth",
                });
              }}
            >
              <Chevron dir={dir < 0 ? "prev" : "next"} />
            </button>
          ))}
      </div>
    );
  } else if (isMultiple && tr.display !== "one") {
    // The merchant's columns for this device, as on the storefront; a
    // slider shows one at a time.
    const slider = gridViewMode === "slider";
    const carousel = slider || gridViewMode === "carousel";
    const max = cardMax(popup, thumbShapeOf(items[0]));
    const gap = device === "mobile" ? 12 : 16;
    const fallback = device === "mobile" ? 1 : device === "tablet" ? 2 : 3;
    const c = slider
      ? 1
      : Math.max(
          1,
          Math.min(items.length, Number(gridColumns?.[device]) || fallback),
        );
    const vars = {
      "--svp-pp-cd": c,
      "--svp-pp-ct": c,
      "--svp-pp-cm": c,
      "--svp-pp-gd": `${c * max + (c - 1) * gap}px`,
      "--svp-pp-gt": `${c * max + (c - 1) * gap}px`,
      "--svp-pp-gm": `${c * max + (c - 1) * gap}px`,
      "--svp-pp-gap": `${gap}px`,
    };
    block = carousel ? (
      // Carousel / slider (svpPopupCarousel): a snapping row with arrows.
      <div
        className={`svp-pp-car svp-pp-gal-${tr.align}${carEnds.start && carEnds.end ? " svp-pp-cfit" : ""}`}
        style={vars}
      >
        <div
          className="svp-pp-ctrack"
          ref={(el) => {
            carRef.current = el;
            if (el && !el.__svpSync) {
              el.__svpSync = () => {
                const m = el.scrollWidth - el.clientWidth;
                const x = Math.abs(el.scrollLeft);
                setCarEnds((p) => {
                  const n = { start: x <= 2, end: x >= m - 2 };
                  return p.start === n.start && p.end === n.end ? p : n;
                });
              };
              el.addEventListener("scroll", el.__svpSync, { passive: true });
              requestAnimationFrame(el.__svpSync);
            }
          }}
        >
          {items.map((it, i) => thumb(it, i, true))}
        </div>
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            type="button"
            className={`svp-pp-cnav ${dir < 0 ? "svp-pp-cprev" : "svp-pp-cnext"}`}
            disabled={dir < 0 ? carEnds.start : carEnds.end}
            aria-label={t(
              dir < 0 ? "popup.preview.prev" : "popup.preview.next",
            )}
            onClick={() => {
              const el = carRef.current;
              el?.scrollBy({
                left: dir * (el.clientWidth + gap),
                behavior: "smooth",
              });
            }}
          >
            <Chevron dir={dir < 0 ? "prev" : "next"} />
          </button>
        ))}
      </div>
    ) : (
      <div className={`svp-pp-grid svp-pp-gal-${tr.align}`} style={vars}>
        {items.map((it, i) => thumb(it, i, true))}
      </div>
    );
  } else {
    block = (
      <div className={`svp-pp-row svp-pp-al-${tr.align}`}>
        {thumb(items[0], 0, false)}
      </div>
    );
  }

  // ---- Auto-open status chip ----
  let autoChip = null;
  if (ao.enabled && items.length && !open) {
    const text = autoState.done
      ? t("popup.preview.autoDone")
      : ao.on === "delay"
        ? t("popup.preview.autoDelay", { s: Math.max(0, autoState.left) })
        : ao.on === "scroll"
          ? t("popup.preview.autoScroll", { p: ao.scrollPercent })
          : t("popup.preview.autoExit");
    autoChip = (
      <div className="ppv-chip" role="status">
        <span>{text}</span>
        <button type="button" onClick={replay}>
          {t("popup.preview.replay")}
        </button>
      </div>
    );
  }

  // ---- Dialog ----
  let dialog = null;
  if (open && items[open.index]) {
    const item = items[open.index];
    const shape = frameOf(item);
    const st = popup.style;
    const lightbox = story ? !storyCorner : popup.mode === "lightbox";
    const corner = !story && popup.mode === "popup" && st.position !== "center";
    const multi = items.length > 1;
    // A grid player in Lightbox mode shown in the Story / Shorts & Reels
    // viewer: the Lightbox buttons apply to it too (ctx.lbStory on the store).
    const lbStory = story && !storyTrigger && !storyCorner && multi;
    const gal = st.gallery || {};
    const slide = goDirRef.current
      ? vertical
        ? goDirRef.current > 0
          ? " svp-pp-in-u"
          : " svp-pp-in-d"
        : goDirRef.current > 0
          ? " svp-pp-in-l"
          : " svp-pp-in-r"
      : "";
    const phone = device === "mobile";
    const hasMeta = (tr.showTitle && item.title) || multi;
    // Mirrors svpPopupShow(): the height the frame must leave free.
    const chrome = story
      ? (phone ? 0 : 48) +
        (popup.cta.enabled ? 62 : 0) +
        (lbStory ? (phone ? 56 : 64) : 0) +
        (lbStory && gal.strip !== false ? (phone ? 72 : 88) : 0)
      : lightbox
        ? (phone ? 56 : 64) +
          (multi && st.gallery?.strip !== false
            ? phone
              ? 72
              : 88
            : phone
              ? 12
              : 20) +
          (popup.cta.enabled ? 62 : 0)
        : 24 + (popup.cta.enabled ? 58 : 0);
    const src = videoSource(item.url, item.videoType);
    const plyrProvider =
      src === "youtube" || src === "shorts"
        ? "youtube"
        : src === "vimeo" || src === "tiktok"
          ? src
          : "";
    const plyrId =
      plyrProvider === "youtube"
        ? youTubeId(item.url)
        : plyrProvider === "vimeo"
          ? vimeoId(item.url)
          : plyrProvider === "tiktok"
            ? tiktokVideoId(item.url) || ""
            : "";
    const iframe = src !== "file" && !plyrId ? embedSrc(item, open.auto) : "";
    // Mirrors the storefront: next video first, "close on end" only after the last.
    // The lightbox's slideshow (classic or story viewer) can be paused:
    // then it stays on the video that ended.
    const autoNext =
      lbStory || (!story && popup.mode === "lightbox") ? lbAuto : true;
    const onEnded = () => {
      const last = open.index >= items.length - 1;
      if (!last && autoNext) go(1);
      else if (last && (story || st.closeOnEnd)) close();
    };
    const countText = t("popup.preview.count", {
      n: open.index + 1,
      total: items.length,
    });
    const navHoverProps = {
      onPointerEnter: () => {
        navHover.current = true;
        wake();
      },
      onPointerLeave: () => {
        navHover.current = false;
        wake();
      },
    };

    // Kept (faded) even when the store hides it, so the preview can always be closed.
    const closeBtn = (
      <button
        ref={closeRef}
        type="button"
        className="svp-pp-close"
        aria-label={t("popup.preview.close")}
        onClick={close}
        style={st.showCloseButton ? undefined : { opacity: 0.45 }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    );
    // Previous / next in Plyr's own full screen (svpPopupFsNav): steps to
    // the next video with a player (Instagram's embed has none).
    const fsStep = (d) => {
      const n = items.length;
      for (let k = 1; k < n; k++) {
        const it = items[(open.index + d * k + n * k) % n];
        if (videoSource(it.url, it.videoType) !== "instagram") return d * k;
      }
      return 0;
    };
    const galleryFsNav =
      multi && !story
        ? {
            go: (d) => go(fsStep(d)),
            has: (d) => !!fsStep(d),
            player: galleryPlayerRef,
            carry: fsCarryRef,
            labels: {
              prev: t("popup.preview.prev"),
              next: t("popup.preview.next"),
            },
          }
        : null;
    const media = (
      <div
        // A gallery's frame stays while its videos change, so it can stay in
        // full screen; a story's is new each time, for its slide-in.
        key={story ? `m${open.index}` : "m"}
        ref={mediaRef}
        className={`svp-pp-media${story ? slide : ""}`}
        style={
          item.poster ? { backgroundImage: `url("${item.poster}")` } : undefined
        }
      >
        {src === "file" && !story ? (
          // Popup / classic lightbox: the storefront plays uploads in Plyr.
          <PlyrEmbed
            key={`${open.index}:html5:${item.url}`}
            provider="html5"
            src={item.url}
            poster={item.poster || ""}
            muted={!!open.auto}
            tracks={multi ? null : captionTracks}
            onPlayer={lightbox ? setLbPlayer : undefined}
            onReady={() => setLoading(false)}
            onRatio={(w, h) => learnSize(item.url, w, h)}
            onEnded={onEnded}
            share={share}
            shareLabel={shareLabel}
            fsNav={galleryFsNav}
            controls={playerControls}
          />
        ) : src === "file" ? (
          // The story viewer draws its own controls over a bare <video>.
          <video
            key={item.url}
            src={item.url}
            poster={item.poster || undefined}
            ref={story ? setPlayer : undefined}
            autoPlay
            muted={open.auto || (story && storyMuted)}
            playsInline
            onLoadedMetadata={(e) =>
              learnSize(
                item.url,
                e.currentTarget.videoWidth,
                e.currentTarget.videoHeight,
              )
            }
            onLoadedData={() => setLoading(false)}
            onError={() => setLoading(false)}
            onEnded={onEnded}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              objectFit: "contain",
              background: "#000",
            }}
          />
        ) : plyrId ? (
          <PlyrEmbed
            key={`${open.index}:${plyrProvider}:${plyrId}`}
            provider={plyrProvider}
            embedId={plyrId}
            muted={!!open.auto}
            bare={story}
            onPlayer={story ? setPlayer : lightbox ? setLbPlayer : undefined}
            onReady={() => setLoading(false)}
            onRatio={(w, h) => learnSize(item.url, w, h)}
            onEnded={onEnded}
            share={share}
            shareLabel={shareLabel}
            fsNav={galleryFsNav}
            controls={playerControls}
          />
        ) : src === "instagram" && iframe ? (
          <InstagramVideo
            key={`${open.index}:${iframe}`}
            code={instagramShortcode(iframe)}
            poster={item.poster}
            title={item.title || t("popup.preview.title")}
            onLoad={() => setLoading(false)}
          />
        ) : iframe ? (
          <iframe
            key={`${open.index}:${iframe}`}
            src={iframe}
            title={item.title || t("popup.preview.title")}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoading(false)}
            style={{
              width: "100%",
              height: "100%",
              border: 0,
              display: "block",
            }}
          />
        ) : null}
        {loading &&
        !(story && src === "file") &&
        (src === "file" || iframe || plyrId) ? (
          <Loader />
        ) : null}
        {/* Stories: the uploaded videos either side start loading now, so a
            swipe to them plays at once with no loader (like the storefront). */}
        {story && multi
          ? [1, -1].map((d) => {
              const n = items[(open.index + d + items.length) % items.length];
              return n &&
                n !== item &&
                videoSource(n.url, n.videoType) === "file" ? (
                <video
                  key={`pre${d}:${n.url}`}
                  src={n.url}
                  preload="auto"
                  muted
                  playsInline
                  tabIndex={-1}
                  aria-hidden="true"
                  style={{ display: "none" }}
                />
              ) : null;
            })
          : null}
      </div>
    );
    const nav = multi ? (
      <>
        <button
          type="button"
          className="svp-pp-nav svp-pp-prev"
          aria-label={t("popup.preview.prev")}
          onClick={() => go(-1)}
          {...navHoverProps}
        >
          <Chevron dir="prev" />
        </button>
        <button
          type="button"
          className="svp-pp-nav svp-pp-next"
          aria-label={t("popup.preview.next")}
          onClick={() => go(1)}
          {...navHoverProps}
        >
          <Chevron dir="next" />
        </button>
      </>
    ) : null;
    const cta = popup.cta.enabled ? (
      <a
        className="svp-pp-cta"
        href={popup.cta.url || "#"}
        onClick={(e) => e.preventDefault()}
        style={{
          "--svp-pp-cbg": popup.cta.bg,
          "--svp-pp-cfg": popup.cta.color,
        }}
      >
        {popup.cta.text || t("popup.button.defaultText")}
      </a>
    ) : null;
    const frameVars = {
      "--svp-pp-w": `${frameWidth(
        story ? { ...popup, mode: "lightbox" } : popup,
        shape,
        // "Original" size: an uploaded file's real width, once loaded.
        src === "file" ? natural[item.url]?.[0] : 0,
      )}px`,
      "--svp-pp-arn": String(shape[0] / shape[1]),
      "--svp-pp-ar": `${shape[0]}/${shape[1]}`,
      "--svp-pp-chrome": `${chrome}px`,
    };
    // Empty space of the full-screen lightbox counts as the backdrop.
    const onViewerClick = (e) => {
      const c = e.target?.classList;
      if (
        st.closeOnBackdrop &&
        c &&
        (c.contains("svp-pp-dialog") ||
          c.contains("svp-pp-main") ||
          c.contains("svp-pp-top") ||
          c.contains("svp-pp-strip"))
      )
        close();
    };

    // Classic lightbox top-bar buttons (style.controls).
    // style.gallery, not the story viewer's style.controls.
    const lbCtl = st.gallery || {};
    const lbP = lightbox && !story && lbPlayer?.elements ? lbPlayer : null;
    const lbMuted = lbP ? !!lbP.muted || !lbP.volume : !!open.auto;
    const lbBig = lbFs || lbMax;
    // The lightbox's fullscreen: the browser's where the admin frame allows
    // it; otherwise over the whole app area.
    const toggleLbFs = () => {
      const el = lbRootRef.current;
      if (lbMax) return setLbMax(false);
      if (el && document.fullscreenElement === el) {
        document.exitFullscreen?.().catch(() => {});
        return undefined;
      }
      if (el && document.fullscreenEnabled && el.requestFullscreen) {
        el.requestFullscreen().catch(() => setLbMax(true));
      } else setLbMax(true);
      return undefined;
    };
    // The gallery's thumbnail strip (classic lightbox, story viewer in
    // Lightbox mode).
    const stripEl = (
      <div className="svp-pp-strip">
        {items.map((it, k) => (
          <button
            key={`${k}:${it.url}`}
            type="button"
            className="svp-pp-sthumb"
            aria-label={
              it.title ||
              t("popup.preview.count", { n: k + 1, total: items.length })
            }
            aria-current={k === open.index ? "true" : undefined}
            onClick={() => k !== open.index && go(k - open.index)}
          >
            {it.poster ? (
              <img src={it.poster} alt="" loading="lazy" />
            ) : (
              <span>{k + 1}</span>
            )}
          </button>
        ))}
      </div>
    );
    // A single video has only sound and fullscreen; galleries also have
    // the slideshow play / pause.
    const lbTools = (
      <div className="svp-pp-tools">
        {multi && lbCtl.slideshow !== false && (
          <button
            type="button"
            className="svp-pp-tbtn svp-pp-tplay"
            aria-label={t(
              lbAuto ? "popup.preview.pause" : "popup.preview.play",
            )}
            aria-pressed={lbAuto}
            onClick={() => {
              const next = !lbAuto;
              setLbAuto(next);
              // Turned on after the current video already ended: go on now.
              if (next && lbP?.ended && open.index < items.length - 1) go(1);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {lbAuto ? StoryIcon.pause : StoryIcon.play}
            </svg>
          </button>
        )}
        {lbCtl.sound !== false && lbP && (
          <button
            type="button"
            className="svp-pp-tbtn svp-pp-tsound"
            aria-label={t(
              lbMuted ? "popup.preview.unmute" : "popup.preview.mute",
            )}
            onClick={() => {
              try {
                lbP.muted = !lbMuted;
                if (lbMuted && !lbP.volume) lbP.volume = 1;
              } catch {
                // not ready
              }
              setLbTick((n) => n + 1);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {lbMuted ? StoryIcon.muted : StoryIcon.sound}
            </svg>
          </button>
        )}
        {lbCtl.fullscreen !== false && (
          <button
            type="button"
            className="svp-pp-tbtn svp-pp-tfs"
            aria-label={t(
              lbBig
                ? "popup.preview.exitFullscreen"
                : "popup.preview.fullscreen",
            )}
            onClick={toggleLbFs}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {lbBig ? StoryIcon.fsExit : StoryIcon.fs}
            </svg>
          </button>
        )}
        {closeBtn}
      </div>
    );

    const storySound = (
      <button
        type="button"
        className="svp-pp-sbtn svp-pp-ssound"
        hidden={!lbStory && !ctl.sound}
        aria-label={t(
          storyMuted || open.auto
            ? "popup.preview.unmute"
            : "popup.preview.mute",
        )}
        onClick={toggleMute}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {storyMuted || open.auto ? StoryIcon.muted : StoryIcon.sound}
        </svg>
      </button>
    );
    // Social share (options.share), as svpStoryShare adds it on the store.
    const storyShare =
      share?.enabled &&
      share.networks?.length > 0 &&
      typeof shareLabel === "function" ? (
        <button
          type="button"
          className="svp-pp-sbtn svp-pp-sshare"
          ref={setStoryShareBtn}
        />
      ) : null;
    const lbStoryBtns =
      lbStory && gal.slideshow !== false ? (
        <button
          type="button"
          className="svp-pp-sbtn svp-pp-sslide"
          aria-label={t(lbAuto ? "popup.preview.pause" : "popup.preview.play")}
          aria-pressed={lbAuto}
          onClick={(e) => {
            e.stopPropagation();
            const next = !lbAuto;
            setLbAuto(next);
            if (
              next &&
              playerRef.current?.ended &&
              open.index < items.length - 1
            )
              go(1);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {lbAuto ? StoryIcon.pause : StoryIcon.play}
          </svg>
        </button>
      ) : null;
    const lbStoryFs = (
      <button
        type="button"
        className="svp-pp-sbtn svp-pp-sfs"
        aria-label={t(
          lbBig ? "popup.preview.exitFullscreen" : "popup.preview.fullscreen",
        )}
        onClick={(e) => {
          e.stopPropagation();
          toggleLbFs();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {lbBig ? StoryIcon.fsExit : StoryIcon.fs}
        </svg>
      </button>
    );

    dialog = (
      <div
        ref={(lightbox && !story) || lbStory ? lbRootRef : undefined}
        className={
          story
            ? `svp-pp-root${entered ? " svp-pp-in" : ""} svp-pp-story ${storyCorner ? `svp-pp-scorner svp-pp-spos-${sOpts.open}${inFullscreen ? " svp-pp-sexp" : ""}` : "svp-pp-lightbox"} svp-pp-sdir-${vertical ? "v" : "h"}${reels ? " svp-pp-reels" : ""} svp-pp-anim-${st.animation}${multi ? " svp-pp-multi" : ""}${lbStory ? lightboxClasses(popup, multi) : ""}${lbStory && lbBig ? " ppv-lb-big" : ""}${awake ? " svp-pp-awake" : ""}${paused ? " svp-pp-spaused" : ""}${ctl.playPause ? "" : " svp-pp-snopause"}${scrubbing ? " svp-pp-sscrub" : ""}`
            : `svp-pp-root${entered ? " svp-pp-in" : ""} svp-pp-${lightbox ? "lightbox" : popup.mode} svp-pp-anim-${st.animation}${corner ? ` svp-pp-corner svp-pp-pos-${st.position}` : ""}${multi ? " svp-pp-multi" : ""}${lightbox ? lightboxClasses(popup, multi) : ""}${lightbox && lbBig ? " ppv-lb-big" : ""}${awake ? " svp-pp-awake" : ""}`
        }
        style={{
          "--svp-pp-ov": hexToRgba(st.overlayColor, st.overlayOpacity / 100),
        }}
        onPointerMove={multi ? wake : undefined}
        onPointerDown={multi ? wake : undefined}
        onFocus={multi ? wake : undefined}
      >
        <div
          className="svp-pp-backdrop"
          onClick={() =>
            story && inFullscreen
              ? setInFullscreen(false)
              : st.closeOnBackdrop && close()
          }
        />
        {story ? (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
          <div
            className="svp-pp-dialog"
            role="dialog"
            aria-modal={storyCorner ? undefined : "true"}
            aria-label={item.title || t("popup.preview.title")}
            tabIndex={-1}
            style={frameVars}
            onClick={storyCorner ? undefined : onViewerClick}
          >
            {/* Lightbox mode: the Lightbox buttons sit in a top bar above
                the video, as in the Classic viewer, never over it. */}
            {lbStory && (
              <div className="svp-pp-top">
                <div className="svp-pp-info">
                  {gal.counter !== false && (
                    <span className="svp-pp-scount">{countText}</span>
                  )}
                </div>
                <div className="svp-pp-tools">
                  {lbStoryBtns}
                  {gal.sound !== false && storySound}
                  {gal.fullscreen !== false && lbStoryFs}
                  {storyShare}
                  {closeBtn}
                </div>
              </div>
            )}
            <div className="svp-pp-main">
              <div className="svp-pp-frame">
                <div className="svp-pp-stage" onWheel={onStoryWheel}>
                  {media}
                  {/* One progress bar: the current video's. */}
                  <div
                    className="svp-pp-sbar"
                    role="slider"
                    tabIndex={0}
                    aria-label={t("popup.preview.seek")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={0}
                    {...scrubProps}
                  >
                    <span className="svp-pp-seg">
                      <i
                        key={open.index}
                        ref={fillRef}
                        style={{ width: "0%" }}
                      />
                      <b ref={ghostRef} />
                      <span
                        key={`k${open.index}`}
                        ref={knobRef}
                        className="svp-pp-sknob"
                        style={{ left: "0%" }}
                      />
                      <span ref={tipRef} className="svp-pp-stip" />
                    </span>
                  </div>
                  <button
                    type="button"
                    className="svp-pp-tap"
                    tabIndex={-1}
                    aria-hidden="true"
                    {...surfaceProps}
                  />
                  <span className="svp-pp-sstate" aria-hidden="true">
                    <svg viewBox="0 0 24 24">{StoryIcon.play}</svg>
                  </span>
                  {/* Rewind / forward 10s (Viewer controls). */}
                  <div className="svp-pp-sseek">
                    <button
                      type="button"
                      className="svp-pp-sskip svp-pp-sback"
                      hidden={!ctl.rewind}
                      aria-label={t("popup.controls.rewind")}
                      onClick={(e) => {
                        e.stopPropagation();
                        seekBy(-10);
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        {StoryIcon.back10}
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="svp-pp-sskip svp-pp-sfwd"
                      hidden={!ctl.forward}
                      aria-label={t("popup.controls.forward")}
                      onClick={(e) => {
                        e.stopPropagation();
                        seekBy(10);
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        {StoryIcon.fwd10}
                      </svg>
                    </button>
                  </div>
                  <div className="svp-pp-shead">
                    {item.poster ? (
                      <img
                        className="svp-pp-savatar"
                        src={item.poster}
                        alt=""
                      />
                    ) : null}
                    <span className="svp-pp-stitle">{item.title || ""}</span>
                    {storyCorner && (ctl.fullscreen || inFullscreen) && (
                      <button
                        type="button"
                        className="svp-pp-sbtn svp-pp-sfs"
                        aria-label={t(
                          inFullscreen
                            ? "popup.preview.exitFullscreen"
                            : "popup.preview.fullscreen",
                        )}
                        onClick={toggleFullscreen}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          {inFullscreen ? StoryIcon.fsExit : StoryIcon.fs}
                        </svg>
                      </button>
                    )}
                    {/* Sound: mute / unmute. */}
                    {!lbStory && storySound}
                    {!lbStory && storyShare}
                    {!lbStory && closeBtn}
                  </div>
                </div>
                {cta}
                {nav}
              </div>
            </div>
            {lbStory && stripEl}
          </div>
        ) : lightbox ? (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
          <div
            className="svp-pp-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={item.title || t("popup.preview.title")}
            tabIndex={-1}
            style={frameVars}
            onClick={onViewerClick}
          >
            <div className="svp-pp-top">
              <div className="svp-pp-info">
                {multi && <span className="svp-pp-count">{countText}</span>}
                {tr.showTitle && item.title ? (
                  <span className="svp-pp-title">{item.title}</span>
                ) : null}
              </div>
              {lbTools}
            </div>
            <div className="svp-pp-main">
              <div className="svp-pp-frame">
                <div className="svp-pp-stage">{media}</div>
                {cta}
              </div>
            </div>
            {nav}
            {multi && stripEl}
          </div>
        ) : (
          <div
            className="svp-pp-dialog"
            role="dialog"
            aria-modal={corner ? undefined : "true"}
            aria-label={item.title || t("popup.preview.title")}
            tabIndex={-1}
            style={frameVars}
          >
            {closeBtn}
            <div className="svp-pp-stage">
              {media}
              {nav}
            </div>
            {hasMeta && (
              <div className="svp-pp-meta">
                <span>{tr.showTitle ? item.title : ""}</span>
                {multi && <span className="svp-pp-count">{countText}</span>}
              </div>
            )}
            {cta}
          </div>
        )}
      </div>
    );
  }

  // The lightbox's fullscreen without the browser's: over the whole app
  // area, sized like the store's (its own CSS, against the window).
  const lbPortal =
    lbMax && dialog && typeof document !== "undefined"
      ? createPortal(
          <div className="ppv-lb-portal">
            <style>{POPUP_CSS}</style>
            {dialog}
          </div>,
          document.body,
        )
      : null;

  if (dialogOnly) {
    return (
      <div
        ref={stageRef}
        className={`ppv-stage ppv-dialog-only ppv-dev-${device}${open ? " is-open" : ""}`}
      >
        <style>{POPUP_CSS}</style>
        {lbPortal || dialog}
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className={`ppv-stage ppv-dev-${device}`}
      onMouseLeave={onStageLeave}
    >
      <style>{POPUP_CSS}</style>
      <div
        ref={pageRef}
        className={`ppv-page${open && !(story ? storyCorner && !inFullscreen : popup.mode === "popup" && popup.style.position !== "center") ? " is-locked" : ""}`}
        onScroll={onPageScroll}
      >
        <div className="ppv-header" aria-hidden="true">
          <span className="ppv-logo" />
          <span className="ppv-nav">
            <i />
            <i />
            <i />
          </span>
        </div>

        <div className="ppv-hero">
          <Lines widths={[62, 44]} />
          {tr.type === "selector" && items.length ? (
            <div className="ppv-theme-btn-wrap">
              <button
                type="button"
                className="ppv-theme-btn"
                onClick={(e) => tr.selector && start(0, false, e.currentTarget)}
                disabled={!tr.selector}
              >
                {tr.buttonText || t("popup.button.defaultText")}
              </button>
              {tr.selector ? <code>{tr.selector}</code> : null}
            </div>
          ) : (
            <Lines widths={[30]} />
          )}
        </div>

        <section className="ppv-block">
          <span className="ppv-block-label">
            {t("popup.preview.blockLabel")}
          </span>
          {block}
          {items.length && tr.type !== "selector" ? (
            <p className="ppv-try">{t("popup.preview.tryIt")}</p>
          ) : null}
        </section>

        <div className="ppv-body" aria-hidden="true">
          <Lines widths={[92, 88, 95, 60]} />
          <div className="ppv-cards">
            <span />
            <span />
            <span />
          </div>
          <Lines widths={[90, 84, 70]} />
          <Lines widths={[94, 80, 88, 52]} />
          <div className="ppv-cards">
            <span />
            <span />
            <span />
          </div>
          <Lines widths={[86, 90, 40]} />
        </div>
        <div className="ppv-footer" aria-hidden="true" />
      </div>
      {autoChip}
      {lbPortal || dialog}
    </div>
  );
}
