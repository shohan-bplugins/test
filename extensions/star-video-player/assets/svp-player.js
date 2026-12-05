// ── Shopper-facing strings, in the storefront's language ──
// The app embed and the app blocks render the theme's translation of every
// svp_player.ui.* key (locales/*.json, plus anything the merchant overrides in
// Edit theme content) into data-svp-i18n, and the storefront locale into
// data-svp-locale (snippets/svp_i18n.liquid). Every element on a page carries
// the same strings, so one catalog serves the whole page: read once, from the
// first element that has it. The iframe embed page and the headless loader
// (app/routes/embed.$id.jsx, svp.$file.jsx) render the same attributes.
//
// The English below is the fallback for a key the page didn't send — a block
// cached from before this existed, a headless page without a catalog, or a key
// added here ahead of a locale file. Keep it identical to
// locales/en.default.json; npm run check-locales enforces that.
//
// The translator is named svpT (not t) because this file already uses `t` as
// a local for caption tracks and timestamps.
var __svpI18n = (function () {
  var DEFAULT_STRINGS = {
    loading_video: "Loading video",
    video: "Video",
    playback_failed_title: "This video couldn’t be played",
    playback_failed_detail:
      "Please try again later, or use a different browser.",
    unavailable_title: "Video unavailable",
    settings_failed_detail: "The player settings could not be loaded.",
    embed_bad_id_title: "That video ID doesn’t look right.",
    embed_bad_id_detail: "Copy it from the app: Videos → Embed.",
    embed_not_found_title: "This video isn’t available.",
    embed_not_found_detail: "It may have been deleted.",
    password_title: "This video is password protected",
    password_subtitle:
      "This video is private. Please enter the password to view it.",
    password_placeholder: "Enter your password",
    password_toggle: "Toggle password visibility",
    password_button: "Unlock video",
    password_wrong: "Incorrect password. Please try again.",
    password_too_many:
      "Too many attempts. Please try again in {minutes} minute(s).",
    processing: "Processing...",
    captions_fallback: "Captions",
    previous: "Previous",
    next: "Next",
    no_video_assigned: "No video is assigned to this product yet.",
    assign_video_hint:
      "Open Video Player by bPlugins → Product Video and assign a video.",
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
  };

  var pageStrings = null;
  var pageLocaleCode = null;

  function read() {
    if (pageStrings) return;
    pageStrings = {};
    var host = null;
    try {
      host = document.querySelector("[data-svp-i18n]");
    } catch (e) {}
    if (host) {
      try {
        var parsed = JSON.parse(host.getAttribute("data-svp-i18n"));
        if (parsed && typeof parsed === "object") {
          Object.keys(parsed).forEach(function (k) {
            // A key the theme has no translation for renders as Shopify's
            // "translation missing: …" text; fall back to English instead.
            var v = parsed[k];
            if (
              typeof v === "string" &&
              v &&
              v.indexOf("translation missing") === -1
            ) {
              pageStrings[k] = v;
            }
          });
        }
      } catch (e) {
        try {
          console.warn(
            "[Video Player by bPlugins] invalid data-svp-i18n JSON:",
            e,
          );
        } catch (e2) {}
      }
    }
    var withLocale = null;
    try {
      withLocale = document.querySelector("[data-svp-locale]");
    } catch (e) {}
    pageLocaleCode =
      (withLocale && withLocale.getAttribute("data-svp-locale")) ||
      (window.Shopify && window.Shopify.locale) ||
      document.documentElement.lang ||
      "";
  }

  // t("password_too_many", { minutes: 2 }) -> "… in 2 minute(s).", in the
  // shopper's language. Placeholders without a value are left as they are,
  // which is what Plyr's own {seektime} / {title} placeholders need.
  function t(key, vars) {
    read();
    var s = pageStrings[key] || DEFAULT_STRINGS[key] || key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name)
          ? String(vars[name])
          : m;
      });
    }
    return s;
  }

  function locale() {
    read();
    return pageLocaleCode;
  }

  return { t: t, locale: locale };
})();

function svpT(key, vars) {
  return __svpI18n.t(key, vars);
}

// The storefront locale ("fr", "pt-BR"): data-svp-locale, then
// window.Shopify.locale, then <html lang>.
function svpLocale() {
  return __svpI18n.locale();
}

// Plyr's own control labels (aria-labels, tooltips, settings menu), in the
// shopper's language. Passed as `i18n` to every new Plyr(...). Plyr fills
// {seektime}, {title}, {currentTime} and {duration} itself, so svpT is called
// without vars and leaves them in place.
function svpPlyrI18n() {
  return {
    restart: svpT("plyr_restart"),
    rewind: svpT("plyr_rewind"),
    play: svpT("plyr_play"),
    pause: svpT("plyr_pause"),
    fastForward: svpT("plyr_fast_forward"),
    seek: svpT("plyr_seek"),
    seekLabel: svpT("plyr_seek_label"),
    played: svpT("plyr_played"),
    buffered: svpT("plyr_buffered"),
    currentTime: svpT("plyr_current_time"),
    duration: svpT("plyr_duration"),
    volume: svpT("plyr_volume"),
    mute: svpT("plyr_mute"),
    unmute: svpT("plyr_unmute"),
    enableCaptions: svpT("plyr_enable_captions"),
    disableCaptions: svpT("plyr_disable_captions"),
    download: svpT("plyr_download"),
    enterFullscreen: svpT("plyr_enter_fullscreen"),
    exitFullscreen: svpT("plyr_exit_fullscreen"),
    frameTitle: svpT("plyr_frame_title"),
    captions: svpT("plyr_captions"),
    settings: svpT("plyr_settings"),
    pip: svpT("plyr_pip"),
    menuBack: svpT("plyr_menu_back"),
    speed: svpT("plyr_speed"),
    normal: svpT("plyr_normal"),
    quality: svpT("plyr_quality"),
    loop: svpT("plyr_loop"),
    start: svpT("plyr_start"),
    end: svpT("plyr_end"),
    all: svpT("plyr_all"),
    reset: svpT("plyr_reset"),
    disabled: svpT("plyr_disabled"),
    enabled: svpT("plyr_enabled"),
    advertisement: svpT("plyr_advertisement"),
  };
}
// The legacy "Product Video Old" block builds its own Plyr inline.
window.svpPlyrI18n = svpPlyrI18n;
window.svpT = svpT;

// ── Product Video auto-placement ──
// The app embed sets window.__svpProductVideoIds on product pages with the
// player ids assigned on the Product Video page. If the merchant hasn't
// placed them anywhere themselves (app block, Custom Liquid snippet, or a
// pasted embed div), render them automatically right after the Add to cart
// form — so assignments work on every theme, including vintage ones,
// with zero setup. Runs BEFORE the element scan below so the injected
// divs are picked up like any hand-placed ones.
(function () {
  try {
    var ids = window.__svpProductVideoIds;
    if (!ids || !ids.length) return;
    // Skip ids that already exist on the page so nothing renders twice.
    var missing = ids.filter(function (id) {
      return !document.querySelector(
        '.video-plyr-by-bplugins[data-id="' + id + '"]',
      );
    });
    if (!missing.length) return;
    // The main product form (first match is the theme's primary form; the
    // Add to cart button lives inside it). Insert directly after the form,
    // which puts the player(s) right below the Add to cart / Buy buttons.
    var form = document.querySelector('form[action*="/cart/add"]');
    if (!form || !form.parentNode) return;
    var wrap = document.createElement("div");
    // Same wrapper class as the Product Video app block, plus an --auto
    // modifier so merchants can restyle or hide it with CSS if they want.
    wrap.className = "bp-product-video bp-product-video--auto";
    wrap.style.display = "grid";
    wrap.style.gap = "16px";
    wrap.style.margin = "16px 0";
    missing.forEach(function (id) {
      var d = document.createElement("div");
      d.className = "video-plyr-by-bplugins";
      d.setAttribute("data-id", id);
      wrap.appendChild(d);
    });
    form.parentNode.insertBefore(wrap, form.nextSibling);
  } catch (e) {}
})();

// ── Analytics: persistent visitor id (for unique-play counting) ──
// Stored in BOTH a first-party cookie and localStorage so the id survives
// page reloads, VPN/network changes, and browsers that clear or partition
// localStorage. A VPN never changes this id, so it can't inflate unique
// viewers. We read whichever store has it and keep the two in sync.
window.__svpVisitorId = (function () {
  var KEY = "svp_visitor_id";

  function readCookie() {
    try {
      var m = document.cookie.match(/(?:^|;\s*)svp_visitor_id=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    } catch (e) {
      return null;
    }
  }
  function writeCookie(v) {
    try {
      // ~2 years; first-party, Lax so it rides along on the storefront.
      document.cookie =
        KEY +
        "=" +
        encodeURIComponent(v) +
        ";path=/;max-age=63072000;SameSite=Lax";
    } catch (e) {}
  }
  function readLS() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }
  function writeLS(v) {
    try {
      localStorage.setItem(KEY, v);
    } catch (e) {}
  }

  try {
    var v = readLS() || readCookie();
    if (!v) {
      v =
        "v_" +
        Date.now().toString(36) +
        Math.random().toString(36).slice(2, 10);
    }
    // Re-write to both stores so a missing/expired one is healed.
    writeLS(v);
    writeCookie(v);
    return v;
  } catch (e) {
    return null;
  }
})();

// ── Analytics: track endpoint + per-play watch-time accounting ──
// Primary: a FIRST-PARTY url through the Shopify app proxy (the store's own
// domain), because ad blockers (Brave Shields, uBlock) block the direct
// endpoint by URL pattern — "/track" on a third-party domain matches
// EasyPrivacy rules and the request dies with ERR_BLOCKED_BY_CLIENT before
// it leaves the browser. A same-origin /apps/... path doesn't match those
// filters (and needs no CORS). The direct endpoint stays as a fallback for
// stores that don't have the app proxy yet.
window.__svpTrackUrls = [
  "/apps/svp-player/play",
  "https://shopify-video-app.bplugins.com/app/api/track",
];
// The /apps/... path is a Shopify app proxy, which only exists on a
// storefront domain. In the iframe embed the player runs on the app's own
// host, so that relative URL would 404 on every play before falling back.
// The embed page sets this flag to skip it and go straight to the endpoint.
if (window.__svpNoProxyTrack) {
  window.__svpTrackUrls = window.__svpTrackUrls.filter(function (u) {
    return u.indexOf("/apps/") !== 0;
  });
}
window.__svpTracked = window.__svpTracked || {};
// Per-play watch state, keyed by videoId: { playId, watched, lastT, sent, bound }
window.__svpWatch = window.__svpWatch || {};

// Never record analytics inside the Shopify THEME EDITOR preview — plays
// there are the merchant customizing their theme, not real visitors, and
// they would inflate the play counts. Shopify sets Shopify.designMode = true
// in the editor's preview frame (and only there).
window.__svpNoTrack = !!(window.Shopify && window.Shopify.designMode);

// Browsers the server can't identify from the user-agent alone. Brave
// deliberately ships Chrome's exact UA string, but exposes navigator.brave
// in the page — detect it here and send the name along with each beacon.
window.__svpBrowserHint = (function () {
  try {
    if (navigator.brave && typeof navigator.brave.isBrave === "function") {
      return "Brave";
    }
  } catch (e) {}
  return null;
})();

function __svpSend(payload, beacon) {
  try {
    if (window.__svpNoTrack) return;
    if (window.__svpBrowserHint && !payload.browser) {
      payload.browser = window.__svpBrowserHint;
    }
    var body = JSON.stringify(payload);
    // Prefer a url that already worked this page load; otherwise start with
    // the first-party proxy path.
    var urls = window.__svpGoodTrackUrl
      ? [window.__svpGoodTrackUrl]
      : window.__svpTrackUrls.slice();
    if (beacon && navigator.sendBeacon) {
      // Use text/plain so the beacon stays a CORS "simple request" and skips
      // the preflight (OPTIONS) that sendBeacon can't perform on a
      // cross-origin endpoint — otherwise the browser silently drops it and
      // the watch-time flush (on ended/reload/tab-close) never reaches the DB.
      // The server reads the body with request.json(), so the type is fine.
      var ok = navigator.sendBeacon(
        urls[0],
        new Blob([body], { type: "text/plain" }),
      );
      if (ok) return;
      // If the browser refused to queue the beacon, fall through to fetch.
    }
    var i = 0;
    (function attempt() {
      if (i >= urls.length) return;
      var u = urls[i++];
      fetch(u, {
        method: "POST",
        // text/plain keeps this a CORS simple request (no preflight), which
        // matters when this runs during page unload as a beacon fallback.
        headers: { "Content-Type": "text/plain" },
        body: body,
        keepalive: true,
      })
        .then(function (res) {
          if (res && res.ok) {
            // Remember the working url so later beacons (incl. sendBeacon,
            // which can't observe failures) go straight to it.
            window.__svpGoodTrackUrl = u;
          } else {
            // e.g. 404 when this store doesn't have the app proxy yet —
            // retry on the next url.
            attempt();
          }
        })
        .catch(attempt);
    })();
  } catch (e) {}
}

// Push the current watch total for a play to the server (only if it grew).
// `key` is the per-play watch-state key (the DB videoId for a single player,
// or `videoId::itemIndex` for one item inside a multiple player). The server
// is always told the real DB videoId so it can attribute the play.
window.__svpFlushWatch = function (key, beacon) {
  var st = window.__svpWatch[key];
  if (!st || !st.playId) return;
  var secs = Math.round(st.watched);
  if (secs <= st.sent) return;
  st.sent = secs;
  __svpSend(
    { videoId: st.videoId || key, playId: st.playId, watchedSeconds: secs },
    beacon,
  );
};

// Bind play-counting + watch-time accounting directly to a Plyr instance.
//
// One play session (one playId → one row on the server) spans from the first
// play until the video ENDS — pausing and resuming along the way is still the
// same play. Replaying after it ended opens a new session and counts again.
// In a multiple player every item has its own Plyr instance, so playing 10 of
// 100 videos records 10 plays and 50 records 50.
//
// `id` is the DB videoId (always sent to the server for attribution). `trackKey`
// keys the per-instance state — it defaults to `id`, and is `id::itemIndex` for
// one item of a multiple player so items are tracked independently.
window.__svpRegisterWatch = function (id, player, trackKey) {
  try {
    // Theme-editor preview: don't even bind the tracking handlers.
    if (window.__svpNoTrack) return;
    var key = trackKey || id;
    if (!id || !player) return;
    var st = (window.__svpWatch[key] = window.__svpWatch[key] || {
      watched: 0,
      lastT: null,
      sent: 0,
      bound: false,
    });
    st.videoId = id;
    // Binding is per Plyr INSTANCE, not just per key. A password-protected
    // video is built TWICE under the same key: a locked placeholder first,
    // then a real player once the password is accepted. With a plain `bound`
    // flag the second one — the only one that ever actually plays — stayed
    // permanently unbound, so no play and no watch time was ever recorded.
    if (st.bound && st.player === player) return;
    var isRebind = st.bound && st.player !== player;
    st.bound = true;
    st.player = player;
    if (isRebind) {
      // Drop any session the previous instance opened, or the stale playId
      // makes the new player's first real play look like a resume
      // (`st.playId && !st.ended`) and it gets skipped instead of counted.
      st.playId = null;
      st.ended = false;
      st.watched = 0;
      st.lastT = null;
      st.sent = 0;
    }

    player.on("play", function () {
      // Pause→resume belongs to the SAME play: while a session is open,
      // "play" just resumes it and must not count again. A new session (a
      // new row on the server) only opens on the first play, or when the
      // previous play actually finished and the visitor replays.
      if (st.playId && !st.ended) return;
      // Flush whatever was watched on the previous play before opening a new one.
      window.__svpFlushWatch(key, true);
      st.ended = false;
      st.playId =
        "p_" +
        Date.now().toString(36) +
        Math.random().toString(36).slice(2, 10);
      st.watched = 0;
      st.lastT = null;
      st.sent = 0;
      __svpSend(
        {
          videoId: id,
          visitorId: window.__svpVisitorId,
          referrer: document.referrer || window.location.href,
          // The page the play happened on (used to attribute plays to the
          // product page vs. a single video player on other pages). In the
          // iframe embed the player runs on a helper URL, so prefer the page
          // that framed it — otherwise every embedded play would be filed
          // against /embed/<id> instead of the real product or landing page.
          pageUrl: window.__svpEmbedParent || window.location.href,
          playId: st.playId,
          watchedSeconds: 0,
        },
        false,
      );
    });

    player.on("timeupdate", function () {
      var t = player.currentTime;
      if (st.lastT != null) {
        var d = t - st.lastT;
        // Ignore seeks and large gaps; a normal tick is well under 2s.
        if (d > 0 && d < 2) st.watched += d;
      }
      st.lastT = t;
    });
    player.on("seeking", function () {
      st.lastT = null;
    });
    player.on("pause", function () {
      st.lastT = null;
      window.__svpFlushWatch(key, true);
    });
    player.on("ended", function () {
      st.lastT = null;
      // Mark the session finished so the NEXT play (a replay) counts as a
      // new play; until then pause/resume stays within this session.
      st.ended = true;
      window.__svpFlushWatch(key, true);
    });
  } catch (e) {}
};

// Back-compat shim: play tracking now lives inside __svpRegisterWatch (on the
// player's "play" event). Existing call sites may still call this; it's a no-op
// so they neither throw nor double-count.
window.__svpTrackPlay = function () {};

// Fullscreen and Picture-in-Picture are meant to be mutually exclusive, but
// Plyr's fullscreen button doesn't check PiP before requesting fullscreen —
// so going fullscreen while already in PiP leaves the OS-level floating PiP
// window on top of the fullscreen video. Exit PiP the moment fullscreen
// opens, so only the fullscreen view is visible.
// Let the VIEWER's caption choice stick.
//
// Plyr's settings menu applies a language with `player.currentTrack = i`, and
// that setter is `set(i, false)` followed by a full captions `setup()`.
// setup() re-derives the active language from
//     storage.get("language") || config.captions.language || "auto"
// and this app runs Plyr with `storage: { enabled: false }`, so there is
// nothing in storage — meaning the merchant's configured default is re-read
// and re-applied on EVERY selection, snapping the viewer back to it and
// making "Disabled" impossible (config.captions.active is re-read the same
// way). Keeping config in step with the live state makes that re-read agree
// with whatever the viewer just picked.
window.__svpKeepCaptionChoice = function (player) {
  try {
    if (!player) return;
    var sync = function () {
      try {
        if (!player.config || !player.config.captions) return;
        if (player.captions && player.captions.language) {
          player.config.captions.language = player.captions.language;
        }
        player.config.captions.active = !!(
          player.captions && player.captions.toggled
        );
      } catch (e) {}
    };
    // languagechange fires inside set() — before the setter calls setup() —
    // so the sync lands before setup() re-reads the config.
    player.on("languagechange", sync);
    player.on("captionsenabled", sync);
    player.on("captionsdisabled", sync);
  } catch (e) {}
};

// Fullscreen on iOS.
//
// iPhone Safari has no element Fullscreen API, so with Plyr's default
// (iosNative: false) the button falls back to a CSS "pseudo-fullscreen":
// the player becomes position:fixed. Themes routinely put transform, filter,
// contain or will-change on the sections/sliders around the player, and any
// of those turns that ancestor into the containing block for fixed elements —
// the "fullscreen" video stays trapped inside the slider (or under the sticky
// header). So:
//  - HTML5 videos use iOS's native video fullscreen (webkitEnterFullscreen).
//  - YouTube/Vimeo are iframes and can't use that, so they keep the fallback,
//    and __svpFixFallbackFullscreen neutralises the trapping ancestors while
//    it's active.
// The merchant's video ratio for a device ("desktop" | "tablet" | "mobile").
//
// The old inline expression `values[0] + "/" + values[1] || "16/9"` never hit
// its fallback: with no ratio saved it produced the string
// "undefined/undefined", which is invalid CSS, so the aspect-ratio rule was
// dropped and YouTube/Vimeo tiles fell back to whatever size Plyr guessed.
// Missing tablet/mobile values fall back to desktop, then to 16:9.
// sep "/" gives CSS (16/9); sep ":" gives Plyr's `ratio` option (16:9), which
// needs whole numbers — Plyr reduces it with a gcd that never terminates
// cleanly on decimals — so 2.35:1 becomes 235:100.
function svpRatio(data, device, sep) {
  var devices =
    data && data.styles && data.styles.videoRatio
      ? data.styles.videoRatio.devices
      : null;
  var vals = devices && devices[device] ? devices[device].values : null;
  var w = vals ? parseFloat(vals[0]) : NaN;
  var h = vals ? parseFloat(vals[1]) : NaN;
  if (!(w > 0 && h > 0)) {
    if (device !== "desktop") return svpRatio(data, "desktop", sep);
    w = 16;
    h = 9;
  }
  if (sep === ":" && (w % 1 || h % 1)) {
    w = Math.round(w * 100);
    h = Math.round(h * 100);
  }
  return w + (sep || "/") + h;
}

window.svpFullscreenConfig = function (isEmbed) {
  return { enabled: true, fallback: true, iosNative: !isEmbed };
};

window.__svpFixFallbackFullscreen = function (player) {
  try {
    if (!player || player.__svpFsFix) return;
    player.__svpFsFix = true;
    if (!document.getElementById("svp-fs-fallback-style")) {
      var style = document.createElement("style");
      style.id = "svp-fs-fallback-style";
      style.textContent =
        ".svp-fs-ancestor{transform:none!important;filter:none!important;" +
        "perspective:none!important;contain:none!important;" +
        "will-change:auto!important;backdrop-filter:none!important;container-type:normal!important;" +
        "-webkit-backdrop-filter:none!important;z-index:2147483647!important;" +
        // iOS Safari clips a position:fixed element to any scrolling (or
        // overflow-clipped) ancestor — the carousel/slider track is one, and so
        // are many theme sliders — so the "fullscreen" player stayed trapped
        // in its slide. Unclip every ancestor while it's open; their scroll
        // positions are saved and put back on exit (see `marked`).
        "overflow:visible!important;-webkit-overflow-scrolling:auto!important;" +
        "scroll-snap-type:none!important;isolation:auto!important;opacity:1!important;" +
        "clip-path:none!important;mask:none!important;-webkit-mask:none!important}" +
        "html.svp-fs-lock,html.svp-fs-lock body{overflow:hidden!important}" +
        ".plyr.plyr--fullscreen-fallback{position:fixed!important;inset:0!important;" +
        "z-index:2147483647!important;width:100vw!important;max-width:none!important;" +
        "height:100vh!important;height:100dvh!important;margin:0!important;" +
        "transform:none!important;border-radius:0!important}" +
        // YouTube/Vimeo: Plyr sizes the video box at the SOURCE ratio and crops
        // the provider's bars with a 240%-tall inner frame that assumes a 16:9
        // box. Stretched to a portrait phone screen that pushed the video to the
        // top and cut it off. In fake fullscreen, let the iframe fill the screen
        // instead — YouTube and Vimeo then centre and letterbox the video
        // themselves, at any ratio and in either orientation.
        ".plyr.plyr--fullscreen-fallback .plyr__video-wrapper{position:absolute!important;" +
        "inset:0!important;width:100%!important;height:100%!important;max-width:none!important;" +
        "aspect-ratio:auto!important;padding:0!important;margin:0!important;transform:none!important}" +
        ".plyr.plyr--fullscreen-fallback .plyr__video-embed__container{position:absolute!important;" +
        "inset:0!important;width:100%!important;height:100%!important;padding:0!important;" +
        "transform:none!important}" +
        ".plyr.plyr--fullscreen-fallback .plyr__video-wrapper.plyr__video-embed iframe," +
        ".plyr.plyr--fullscreen-fallback .plyr__video-embed__container iframe{position:absolute!important;" +
        "top:0!important;left:0!important;width:100%!important;height:100%!important;" +
        "transform:none!important}" +
        ".plyr.plyr--fullscreen-fallback .plyr__poster{background-size:contain!important}";
      (document.head || document.documentElement).appendChild(style);
    }
    // [element, scrollLeft, scrollTop] for every ancestor we unclipped.
    var marked = [];
    var release = function () {
      var saved = marked;
      marked = [];
      saved.forEach(function (m) {
        m[0].classList.remove("svp-fs-ancestor");
      });
      document.documentElement.classList.remove("svp-fs-lock");
      // overflow:visible reset every slider/scroller to 0 — put them back
      // (twice: once now, once after iOS finishes its post-exit relayout).
      var restore = function () {
        saved.forEach(function (m) {
          var el = m[0];
          if (el.scrollLeft === m[1] && el.scrollTop === m[2]) return;
          var prev = el.style.scrollBehavior;
          el.style.scrollBehavior = "auto";
          el.scrollLeft = m[1];
          el.scrollTop = m[2];
          el.style.scrollBehavior = prev;
        });
      };
      restore();
      setTimeout(restore, 250);
    };
    player.on("enterfullscreen", function () {
      var container = player.elements && player.elements.container;
      if (
        !container ||
        !container.classList.contains("plyr--fullscreen-fallback")
      )
        return; // native fullscreen — nothing to fix
      release();
      for (
        var el = container.parentElement;
        el && el !== document.body && el !== document.documentElement;
        el = el.parentElement
      ) {
        marked.push([el, el.scrollLeft, el.scrollTop]);
        el.classList.add("svp-fs-ancestor");
      }
      document.documentElement.classList.add("svp-fs-lock");
    });
    player.on("exitfullscreen", release);

    // iPhone + uploaded (HTML5) video: drive the fullscreen button ourselves.
    // Plyr's iosNative path calls video.webkitEnterFullscreen() directly, but
    // iOS throws InvalidStateError until the video's metadata has loaded —
    // and iOS loads nothing before the first play. So a tap on fullscreen
    // before pressing play did nothing at all. Here: try native fullscreen;
    // if iOS refuses, start playback (allowed, we're inside the tap) and
    // enter once metadata arrives; if that is refused too, use Plyr's CSS
    // fullscreen (made reliable above).
    var noElementFs = !(
      document.fullscreenEnabled || document.webkitFullscreenEnabled
    );
    var bindIosButton = function () {
      var container = player.elements && player.elements.container;
      var media = player.media;
      if (
        !noElementFs ||
        !container ||
        container.__svpIosFs ||
        !media ||
        media.tagName !== "VIDEO" ||
        typeof media.webkitEnterFullscreen !== "function"
      )
        return;
      container.__svpIosFs = true;
      var cssFallback = function () {
        try {
          player.fullscreen.toggleFallback(true);
        } catch (e) {}
      };
      container.addEventListener(
        "click",
        function (e) {
          var btn =
            e.target && e.target.closest
              ? e.target.closest('[data-plyr="fullscreen"]')
              : null;
          if (!btn || !container.contains(btn)) return;
          e.preventDefault();
          e.stopPropagation(); // keep Plyr's own handler from running
          // Already in CSS fullscreen → this tap means "exit".
          if (container.classList.contains("plyr--fullscreen-fallback")) {
            try {
              player.fullscreen.toggleFallback(false);
            } catch (err) {}
            return;
          }
          try {
            media.webkitEnterFullscreen();
            return;
          } catch (err) {}
          var enter = function () {
            try {
              media.webkitEnterFullscreen();
            } catch (err) {
              cssFallback();
            }
          };
          try {
            var p = media.play();
            if (p && typeof p.catch === "function") p.catch(function () {});
          } catch (err) {}
          if (media.readyState >= 1) enter();
          else {
            media.addEventListener("loadedmetadata", enter, { once: true });
            // Network slow or play() refused: don't leave the tap dead.
            setTimeout(function () {
              if (media.readyState < 1) {
                media.removeEventListener("loadedmetadata", enter);
                cssFallback();
              }
            }, 1500);
          }
        },
        true, // capture: runs before Plyr's listener on the button
      );
    };
    bindIosButton();
    player.on("ready", bindIosButton);
  } catch (e) {}
};

// A click or tap on a PLAYING video never pauses it — on every device.
//
// Plyr's click-to-play pauses on any click/tap on the video, so visitors kept
// pausing videos just by touching them (scrolling past on a phone, tapping to
// bring up the controls, clicking to focus the page). Now a click/tap on the
// video area of a playing video only brings up the controls and the large
// pause button (below); pausing is done with a pause button. A click on a
// paused/stopped video still starts it (Plyr's own behaviour, untouched), and
// double-click to fullscreen is unaffected (a separate event).
// The check mirrors Plyr's own: the container itself or anything inside the
// video wrapper — never the control bar, the large button or anything layered
// on top (password form, overlays).
//
// Large pause button: Plyr's large centre button ("play-large") only ever
// shows the play icon and is hidden for as long as the video plays. When the
// merchant has it on, it now also shows while playing — with a pause icon —
// only while the control bar is showing, fading in and out with it.
var SVP_LARGE_PAUSE_CSS =
  ".plyr__control--overlaid .svp-icon-pause{display:none}" +
  ".plyr--playing .plyr__control--overlaid.svp-has-pause .svp-icon-play{display:none}" +
  ".plyr--playing .plyr__control--overlaid.svp-has-pause .svp-icon-pause{display:block;left:0}" +
  // Shown exactly while Plyr shows the control bar (no .plyr--hide-controls),
  // with the bar's own fade. No :hover rule: iOS keeps a tapped button in
  // :hover, which pinned the button on screen for the whole video.
  ".plyr.plyr--playing .plyr__control--overlaid.svp-has-pause{" +
  "opacity:1;visibility:visible;" +
  // Styled like the control-bar buttons: white icon on the bar's dark tint,
  // brand colour on hover/focus — not the solid play-button disc.
  "background:rgba(0,0,0,.45);" +
  "transition:opacity .4s ease-in-out,visibility .4s ease-in-out,background .3s!important}" +
  // Hover colour only on devices that really hover (a tap would stick it).
  "@media (hover:hover){.plyr.plyr--playing .plyr__control--overlaid.svp-has-pause:hover{" +
  "background:var(--plyr-video-control-background-hover,var(--plyr-color-main,#00b2ff))}}" +
  ".plyr.plyr--playing .plyr__control--overlaid.svp-has-pause:focus-visible{" +
  "background:var(--plyr-video-control-background-hover,var(--plyr-color-main,#00b2ff))}" +
  ".plyr.plyr--playing.plyr--hide-controls .plyr__control--overlaid.svp-has-pause{" +
  "opacity:0;visibility:hidden;pointer-events:none}" +
  // YouTube/Vimeo under our own controls: the iframe never gets the pointer.
  // A tap or hover inside it made YouTube show its OWN centre pause/play
  // button (and title bar) on top of ours — two pause icons. With the iframe
  // out of the way, taps land on Plyr (play, controls, our large pause
  // button), exactly as with the "hide YouTube/Vimeo controls" option.
  // Only when Plyr runs its full custom UI (.plyr--full-ui), so a player that
  // falls back to the provider's own controls still gets its clicks.
  ".plyr--full-ui.plyr--youtube .plyr__video-embed iframe," +
  ".plyr--full-ui.plyr--vimeo .plyr__video-embed iframe{pointer-events:none!important}" +
  // YouTube flashes its own play/pause icon (its "bezel") in the centre of
  // the video for about a second every time playback starts or pauses. It's
  // drawn inside YouTube's cross-origin iframe, so no page CSS or JS can
  // remove it, and no embed parameter turns it off. Our large button sits on
  // the same spot, so for YouTube it is held on screen through that second
  // (.svp-cover-bezel, set in __svpTapToPause on every play/pause) — same
  // size and style as on every other video.
  ".plyr--youtube.svp-cover-bezel .plyr__control--overlaid.svp-has-pause{" +
  "opacity:1!important;visibility:visible!important;transition:none!important}";

window.__svpTapToPause = function (player) {
  try {
    if (!player || player.__svpTapToPause) return;
    player.__svpTapToPause = true;
    if (!document.getElementById("svp-large-pause-css")) {
      var st = document.createElement("style");
      st.id = "svp-large-pause-css";
      st.textContent = SVP_LARGE_PAUSE_CSS;
      (document.head || document.documentElement).appendChild(st);
    }

    // Add a pause icon to Plyr's large button (same sprite as its play icon).
    // Idempotent: YouTube/Vimeo controls are only built once the player is
    // ready, so this runs again then.
    var addPauseIcon = function () {
      var container = player.elements && player.elements.container;
      if (!container) return;
      var big = container.querySelector(".plyr__control--overlaid");
      if (big && !big.classList.contains("svp-has-pause")) {
        var playSvg = big.querySelector("svg");
        if (playSvg) {
          var pauseSvg = playSvg.cloneNode(true);
          var use = pauseSvg.querySelector("use");
          if (use) {
            ["href", "xlink:href"].forEach(function (attr) {
              var v =
                attr === "href"
                  ? use.getAttribute("href")
                  : use.getAttributeNS("http://www.w3.org/1999/xlink", "href");
              if (!v) return;
              v = v.replace(/-play$/, "-pause");
              if (attr === "href") use.setAttribute("href", v);
              else
                use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", v);
            });
            playSvg.classList.add("svp-icon-play");
            pauseSvg.classList.add("svp-icon-pause");
            playSvg.parentNode.insertBefore(pauseSvg, playSvg.nextSibling);
            big.classList.add("svp-has-pause");
            var i18n = (player.config && player.config.i18n) || {};
            var label = big.querySelector(".plyr__sr-only");
            var syncLabel = function () {
              var txt = player.playing ? i18n.pause || "Pause" : i18n.play || "Play";
              big.setAttribute("aria-label", txt);
              if (label) label.textContent = txt;
            };
            player.on("play", syncLabel);
            player.on("playing", syncLabel);
            player.on("pause", syncLabel);
            player.on("ended", syncLabel);
            // YouTube: hold the (solid) large button over YouTube's own
            // play/pause flash for the second it shows after each change.
            if (player.isYouTube) {
              var coverTimer = null;
              var cover = function () {
                container.classList.add("svp-cover-bezel");
                clearTimeout(coverTimer);
                coverTimer = setTimeout(function () {
                  container.classList.remove("svp-cover-bezel");
                }, 1400);
              };
              player.on("play", cover);
              player.on("playing", cover);
              player.on("pause", cover);
            }
            syncLabel();
          }
        }
      }
    };

    var bind = function () {
      addPauseIcon();
      var container = player.elements && player.elements.container;
      var wrapper = player.elements && player.elements.wrapper;
      if (!container || !wrapper || container.__svpTapBound) return;
      container.__svpTapBound = true;

      container.addEventListener(
        "click",
        function (e) {
          if (!player.playing) return;
          var t = e.target;
          if (!(t === container || t === wrapper || wrapper.contains(t))) return;
          if (
            t.closest &&
            t.closest("button, a, input, textarea, select, label, .plyr__controls")
          )
            return;
          // Capture phase: stops Plyr's click handler (bubble phase, same
          // container) from running togglePlay().
          e.stopImmediatePropagation();
          e.preventDefault();
          try {
            player.toggleControls(true);
          } catch (err) {}
        },
        true,
      );
    };
    bind();
    player.on("ready", bind);
  } catch (e) {}
};

window.__svpSyncFullscreenPip = function (player) {
  try {
    if (!player) return;
    if (window.__svpTapToPause) window.__svpTapToPause(player);
    if (window.__svpFixFallbackFullscreen)
      window.__svpFixFallbackFullscreen(player);
    player.on("enterfullscreen", function () {
      // `player.pip = false` (Plyr's own setter) exits PiP the correct way
      // for both the standard Picture-in-Picture API and Safari's
      // webkitSetPresentationMode fallback — plain
      // document.exitPictureInPicture() would miss the Safari case.
      if (player.pip) player.pip = false;
    });
  } catch (e) {}
};

// Flush every active play when the page is hidden or unloaded.
if (!window.__svpUnloadBound) {
  window.__svpUnloadBound = true;
  var flushAll = function () {
    try {
      Object.keys(window.__svpWatch || {}).forEach(function (id) {
        window.__svpFlushWatch(id, true);
      });
    } catch (e) {}
  };
  window.addEventListener("pagehide", flushAll);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushAll();
  });
}

// Normalise any Vimeo link to the canonical embed form
// "https://player.vimeo.com/video/<id>".
//
// Merchants paste Vimeo URLs in many shapes — vimeo.com/123,
// www.vimeo.com/123, vimeo.com/channels/staffpicks/123, or an unlisted link
// vimeo.com/123/abcdef (and ?h=abcdef). Only the player.vimeo.com form is
// recognised by every branch downstream; anything else falls through to the
// HTML5 <video> path, which silently fails because a Vimeo page URL is not a
// media file. Converting once, up front, means every later check — and Plyr
// itself — sees a form it understands. The unlisted-video hash is preserved,
// otherwise private videos would 404.
function svpNormalizeVimeoUrl(url) {
  if (typeof url !== "string" || !/vimeo\.com/i.test(url)) return url;
  // Already canonical — leave it alone (keeps any existing query string).
  if (/player\.vimeo\.com\/video\/\d+/i.test(url)) return url;
  var match = url.match(/vimeo\.com\/(?:[\w-]+\/)*?(\d+)(?:\/([\da-f]+))?/i);
  if (!match) return url;
  var query = url.match(/[?&]h=([\da-f]+)/i);
  var hash = (query && query[1]) || match[2] || null;
  return (
    "https://player.vimeo.com/video/" + match[1] + (hash ? "?h=" + hash : "")
  );
}

// Normalise any YouTube link to the short canonical form
// "https://youtu.be/<id>".
//
// Provider detection downstream tests `startsWith("https://www.youtu")` /
// `startsWith("https://youtu")`, so mobile links (m.youtube.com), plain
// http://, and protocol-less pastes (www.youtube.com/..., youtube.com/...)
// all miss and fall through to the HTML5 <video> branch — where a YouTube
// page URL is not a media file, so nothing plays. Rewriting to one canonical
// form up front makes every later check, and Plyr, agree.
//
// Playlist/radio params (&list=, &start_radio=, &t=) are dropped on purpose:
// keeping them would make the embed load a whole mix instead of the single
// video the merchant picked.
function svpNormalizeYouTubeUrl(url) {
  if (typeof url !== "string") return url;
  if (!/(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i.test(url))
    return url;
  var match =
    url.match(/youtu\.be\/([\w-]{11})/i) ||
    url.match(
      /youtube(?:-nocookie)?\.com\/(?:embed|v|shorts|live)\/([\w-]{11})/i,
    ) ||
    url.match(/[?&]v=([\w-]{11})/i);
  if (!match) return url;
  return "https://youtu.be/" + match[1];
}

// ── Input sanitising ─────────────────────────────────────────────────────
// Player settings typed by merchants are spliced into HTML, attribute and
// <style> strings below. None of them ever needs markup, so every record is
// cleaned once as it arrives (svpCleanVideo) and text is escaped where it is
// rendered (svpEsc): anything that looks like code shows as plain text and
// never runs. Mirrors app/utils/sanitize.js — keep the two in step.
var SVP_URL_KEYS = {
  url: 1,
  poster: 1,
  logo: 1,
  video: 1,
  src: 1,
  href: 1,
  link: 1,
  image: 1,
  thumbnail: 1,
};
var SVP_TEXT_KEYS = {
  text: 1,
  title: 1,
  buttonText: 1,
  message: 1,
  label: 1,
  name: 1,
  description: 1,
  placeholder: 1,
  alt: 1,
  // The merchant's per-language copy in data.translations[locale] (see
  // svpPlayerTranslation). Text, not CSS: a CSS clean would strip quotes and
  // apostrophes ("l'accès") and cut it at 200 characters.
  passwordTitle: 1,
  passwordMessage: 1,
  passwordButton: 1,
  overlayText: 1,
  watermarkText: 1,
};
// Caption VTT (only ever used through a Blob URL) and the password are kept.
var SVP_RAW_KEYS = { content: 1, password: 1 };

function svpEsc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

// http(s), protocol-relative and relative links only; quote/bracket characters
// are percent-encoded so the URL can't close an attribute or a CSS url().
function svpSafeUrl(value) {
  if (typeof value !== "string") return "";
  var url = value.replace(/[\u0000- \u007f]/g, "");
  if (!url) return "";
  var scheme = url.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme && !/^(https?|blob)$/i.test(scheme[1])) return "";
  return url.slice(0, 2048).replace(/["'<>`\\(){}]/g, function (c) {
    return "%" + ("0" + c.charCodeAt(0).toString(16).toUpperCase()).slice(-2);
  });
}

// Colours, sizes, units, class names, enum values.
function svpCssValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return isFinite(value) ? value : 0;
  return String(value)
    .replace(/\/\*|\*\//g, "")
    .replace(/url\s*\(|expression\s*\(|@import|javascript:/gi, "")
    .replace(/[<>"'`{};\\]/g, "")
    .slice(0, 200);
}

function svpCleanSettings(value, key, depth) {
  depth = depth || 0;
  if (depth > 10) return null;
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (SVP_RAW_KEYS[key]) return value;
    if (SVP_URL_KEYS[key]) return svpSafeUrl(value);
    if (SVP_TEXT_KEYS[key]) return value.slice(0, 500); // escaped at render
    return svpCssValue(value);
  }
  if (typeof value === "number") return isFinite(value) ? value : 0;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 200).map(function (v) {
      return svpCleanSettings(v, key, depth + 1);
    });
  }
  if (typeof value === "object") {
    var out = {};
    Object.keys(value).forEach(function (k) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") return;
      out[k] = svpCleanSettings(value[k], k, depth + 1);
    });
    return out;
  }
  return null;
}

function svpCleanJsonColumn(value) {
  if (typeof value === "string") {
    try {
      var parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object")
        return svpCleanSettings(parsed, "");
    } catch (e) {}
    return {};
  }
  return svpCleanSettings(value, "");
}

// Clean a player record from the settings API (top-level columns included).
function svpCleanVideo(video) {
  if (!video || typeof video !== "object") return video;
  var out = {};
  Object.keys(video).forEach(function (k) {
    out[k] = video[k];
  });
  out.id = svpSafeId(video.id);
  if (typeof video.title === "string") out.title = video.title.slice(0, 500);
  if (typeof video.url === "string") out.url = svpSafeUrl(video.url);
  if (typeof video.poster === "string") out.poster = svpSafeUrl(video.poster);
  if (typeof video.videoType === "string")
    out.videoType = svpCssValue(video.videoType);
  if (typeof video.shop === "string") out.shop = svpCssValue(video.shop);
  ["controls", "styles", "options", "data"].forEach(function (k) {
    if (video[k] !== undefined) out[k] = svpCleanJsonColumn(video[k]);
  });
  return out;
}

// ── The merchant's own text, in the shopper's language ──
// A player's data may carry a sparse `translations` map, keyed by storefront
// locale ("fr", "pt-BR"), with the merchant's translation of the text a
// shopper reads: the password screen, the text overlay and the text
// watermark. A field left out shows the base text, which is the shop's
// primary language. Mirrors pickPlayerTranslation / localizePlayerData in
// app/utils/playerTranslations.js — keep the two in step.
var SVP_PLAYER_TEXT_FIELDS = [
  "passwordTitle",
  "passwordMessage",
  "passwordButton",
  "overlayText",
  "watermarkText",
];

// The translation for the exact locale (pt-BR), else its language (pt), else {}.
function svpPlayerTranslation(data, locale) {
  var all = data && data.translations;
  if (!all || typeof all !== "object" || Array.isArray(all)) return {};
  var want = String(locale || "").toLowerCase();
  if (!want) return {};
  var lang = want.split("-")[0];
  var exact = null;
  var byLang = null;
  Object.keys(all).forEach(function (k) {
    var key = k.toLowerCase();
    if (key === want) exact = all[k];
    else if (key === lang) byLang = all[k];
  });
  var picked = exact || byLang;
  if (!picked || typeof picked !== "object") return {};
  var out = {};
  SVP_PLAYER_TEXT_FIELDS.forEach(function (f) {
    if (typeof picked[f] === "string" && picked[f].trim()) out[f] = picked[f];
  });
  return out;
}

// `data` (a player's data column) as a shopper in `locale` reads it. Returns a
// copy; anything not translated keeps the base text. Strings stay raw text —
// they are escaped where rendered, like the base copy.
function svpLocalizePlayerData(data, locale) {
  if (!data || typeof data !== "object") return data;
  var tr = svpPlayerTranslation(data, locale);
  if (!Object.keys(tr).length) return data;
  var out = {};
  Object.keys(data).forEach(function (k) {
    out[k] = data[k];
  });
  var pp = data.passwordProtected;
  if (pp && typeof pp === "object") {
    out.passwordProtected = {};
    Object.keys(pp).forEach(function (k) {
      out.passwordProtected[k] = pp[k];
    });
    if (tr.passwordTitle) out.passwordProtected.title = tr.passwordTitle;
    if (tr.passwordMessage) out.passwordProtected.message = tr.passwordMessage;
    if (tr.passwordButton) out.passwordProtected.buttonText = tr.passwordButton;
  }
  if (data.overlay && typeof data.overlay === "object" && tr.overlayText) {
    out.overlay = {};
    Object.keys(data.overlay).forEach(function (k) {
      out.overlay[k] = data.overlay[k];
    });
    out.overlay.text = tr.overlayText;
  }
  if (
    data.watermark &&
    typeof data.watermark === "object" &&
    tr.watermarkText
  ) {
    out.watermark = {};
    Object.keys(data.watermark).forEach(function (k) {
      out.watermark[k] = data.watermark[k];
    });
    out.watermark.text = tr.watermarkText;
  }
  return out;
}

// A cleaned player record with its data localised for this page's locale.
function svpLocalizeVideo(video) {
  if (!video || typeof video !== "object" || !video.data) return video;
  var localized = svpLocalizePlayerData(video.data, svpLocale());
  if (localized === video.data) return video;
  var out = {};
  Object.keys(video).forEach(function (k) {
    out[k] = video[k];
  });
  out.data = localized;
  return out;
}

// The password screen's copy. The editor pre-fills English ("Enter Password",
// "Wrong Password !!!", "Access"), and most merchants never change it — so a
// stock value, or an empty one, is shown as the bundled translation on a
// non-English storefront instead of in English. Text the merchant wrote, or
// translated through data.translations, is shown as written.
var SVP_STOCK_PASSWORD_TEXT = {
  title: { stock: "Enter Password", key: "password_title" },
  message: { stock: "Wrong Password !!!", key: "password_wrong" },
  buttonText: { stock: "Access", key: "password_button" },
};
function svpPasswordText(passwordProtected, field) {
  var spec = SVP_STOCK_PASSWORD_TEXT[field];
  var value = passwordProtected && passwordProtected[field];
  value = typeof value === "string" ? value.trim() : "";
  if (!value) return svpT(spec.key);
  var english = /^en(-|$)/i.test(svpLocale() || "en");
  if (value === spec.stock && !english) return svpT(spec.key);
  return value;
}

// Player ids land in element ids, selectors and inline <style>; real ones are
// 24-char hex ObjectIds.
function svpSafeId(id) {
  return String(id === null || id === undefined ? "" : id).replace(
    /[^A-Za-z0-9_-]/g,
    "",
  );
}

function htmlToElement(html) {
  // Create a temporary template element
  let temp = document.createElement("template");

  // Set the inner HTML of the template
  temp.innerHTML = html;

  // Return the first child of the template's content (the resulting element)
  return temp.content.firstChild;
}

function OverlayInit(index, rawOverlay, playerWrapper, isSmallOverlay = false) {
  // Every value escaped for the context it lands in (CSS / attribute / text).
  const overlay = {
    type: rawOverlay?.type,
    color: svpCssValue(rawOverlay?.color),
    fontSize: svpCssValue(rawOverlay?.fontSize),
    backgroundColor: svpCssValue(rawOverlay?.backgroundColor),
    opacity: svpCssValue(rawOverlay?.opacity),
    position: svpCssValue(rawOverlay?.position),
    url: svpEsc(svpSafeUrl(rawOverlay?.url)),
    logo: svpEsc(svpSafeUrl(rawOverlay?.logo)),
    text: svpEsc(rawOverlay?.text),
  };
  const overlayElement = `<div>
     <style>
              
              .overlay_item_${index} p{
                padding: 5px 12px;
                cursor: pointer;
              }
              .overlay_item_${index} p,
              .overlay_item_${index} img {
              color: ${overlay?.color || "#ffffff"};
              font-size: ${overlay?.fontSize || "16px"};
              background-color: ${overlay?.backgroundColor || "rgba(0, 0, 0, 0.5)"};
              border-radius: 3px;
              opacity: ${overlay?.opacity || "0.7"};
              overflow: hidden;
              display: block;
            }
            .overlay_item_${index} a {
              color: ${overlay?.color || "#ffffff"};
              font-size: ${overlay?.fontSize || "16px"};
            }
            .overlay_item_${index} p:hover,
            .overlay_item_${index} p:hover a,
            .overlay_item_${index} a:hover {
              background-color: ${overlay?.color || "rgba(255, 255, 255, 0.7)"};
              color: ${overlay?.backgroundColor || "#000000"};
            }
            
        .h5vp_overlay {
        position: absolute;
        z-index: 99;
      }
   .h5vp_overlay.overlay_item_${index} img {        
        max-width: ${isSmallOverlay ? "40px" : "70px"} !important;
        max-height: ${isSmallOverlay ? "40px" : "70px"} !important;
        width: 100%;
        height: 100%;
        object-fit: cover;
        overflow: hidden;
    }
   .h5vp_overlay a {
        text-decoration: none !important;
        cursor: pointer;
    }
   .h5vp_overlay p {
        margin: 0;
        cursor: pointer;
    }
    .h5vp_overlay.bottom_right {
        bottom: 10px;
        right: 10px;
    }
    .h5vp_overlay.top_right {
        top: 10px;
        right: 10px;
    }
    .h5vp_overlay.bottom_left {
        bottom: 10px;
        left: 10px;
    }
    .h5vp_overlay.top_left {
        top: 10px;
        left: 10px;
    }

            </style>
            <div class="h5vp_overlay ${overlay.position || "top_right"} overlay_item_${index}">
              ${
                overlay?.type == "text"
                  ? `
                <p>
                  ${
                    overlay?.url
                      ? `
                    <a href="${overlay?.url}" rel="noreferrer" target="_blank">
                     ${overlay.text}
                    </a>
                  `
                      : `
                    ${overlay?.text}
                  `
                  }
                </p>
              `
                  : overlay?.url
                    ? `
                <a class="background-transparent" href="${overlay?.url}" rel="noreferrer" target="_blank">
                  <img src="${overlay?.logo}" />
                </a>
              `
                    : `
                <img src="${overlay?.logo}" />
              `
              }
            </div>
    </div>`;

  const plyrEl = playerWrapper.querySelector(".plyr");

  if (plyrEl && htmlToElement(overlayElement) instanceof Node) {
    plyrEl.appendChild(htmlToElement(overlayElement));
  } else {
    console.error(
      "overlayElement is not a DOM node!",
      htmlToElement(overlayElement),
    );
  }
}

// "Hide YouTube/Vimeo UI" (options.hideEmbedUi). Plyr already turns the
// providers' control bars off, but YouTube/Vimeo still paint their own chrome
// inside the iframe: the title/channel bar, the logo, hover overlays, "More
// videos" and the end-screen suggestions. Nothing outside a cross-origin
// iframe can remove those, so:
//  - the iframe is made twice as tall and centred. The provider fits the video
//    to the iframe's width, so the video stays exactly in view while the top
//    and bottom bars land outside the clipped frame;
//  - the iframe ignores the pointer, so hovering never wakes the provider's
//    overlays, and clicks fall through to Plyr's own click-to-play;
//  - once the video ends, Plyr's poster is shown over the end screen.
// The same CSS is used by the admin preview (app.customize.$id.jsx).
var SVP_HIDE_EMBED_UI_CSS =
  ".svp-hide-embed-ui .plyr--youtube .plyr__video-embed," +
  ".svp-hide-embed-ui .plyr--vimeo .plyr__video-embed{overflow:hidden;position:relative}" +
  ".svp-hide-embed-ui .plyr--youtube .plyr__video-embed iframe," +
  ".svp-hide-embed-ui .plyr--vimeo .plyr__video-embed iframe{top:-50%!important;height:200%!important;pointer-events:none!important}" +
  ".svp-hide-embed-ui .plyr.svp-embed-ended .plyr__poster{opacity:1!important;pointer-events:none}" +
  // iPhone "fullscreen" (Plyr's CSS fallback — iOS has no real fullscreen for
  // iframes). The general fallback rules make the iframe fill the screen, which
  // brought the provider's title bar and controls back. Here the iframe is
  // instead as wide as the video fits on screen and at least twice the video's
  // height — and always 200px taller than the screen — centred. YouTube/Vimeo
  // fit the video to the iframe's width, so the video lands exactly on screen
  // and their top/bottom bars sit beyond the edges, clipped. --svp-fs-r is the
  // player's ratio as a number (set in svpApplyHideEmbedUi), 16:9 by default.
  // Selectors out-rank the fallback's own iframe rules.
  ".svp-hide-embed-ui .plyr.plyr--fullscreen-fallback .plyr__video-wrapper.plyr__video-embed iframe," +
  ".svp-hide-embed-ui .plyr.plyr--fullscreen-fallback .plyr__video-embed__container iframe{" +
  "--svp-fs-w:min(100vw,calc(100dvh * var(--svp-fs-r,1.7778)));" +
  "--svp-fs-h:max(calc(2 * var(--svp-fs-w) / var(--svp-fs-r,1.7778)),calc(100dvh + 200px));" +
  "width:var(--svp-fs-w)!important;height:var(--svp-fs-h)!important;" +
  "left:calc((100vw - var(--svp-fs-w)) / 2)!important;" +
  "top:calc((100dvh - var(--svp-fs-h)) / 2)!important;" +
  "max-width:none!important;max-height:none!important;transform:none!important;" +
  "pointer-events:none!important}" +
  ".svp-hide-embed-ui .plyr.plyr--fullscreen-fallback .plyr__video-wrapper{overflow:hidden!important}";

function svpApplyHideEmbedUi(player, wrapperEl) {
  if (!wrapperEl) return;
  if (!document.getElementById("svp-hide-embed-ui-css")) {
    var styleEl = document.createElement("style");
    styleEl.id = "svp-hide-embed-ui-css";
    styleEl.textContent = SVP_HIDE_EMBED_UI_CSS;
    document.head.appendChild(styleEl);
  }
  wrapperEl.classList.add("svp-hide-embed-ui");
  if (!player || typeof player.on !== "function") return;
  // The ratio the fullscreen crop above sizes the iframe by.
  var setFsRatio = function () {
    try {
      var r = String(player.ratio || "").split(":");
      var n = parseFloat(r[0]) / parseFloat(r[1]);
      if (n > 0 && isFinite(n)) wrapperEl.style.setProperty("--svp-fs-r", n);
    } catch (e) {}
  };
  player.on("ready", setFsRatio);
  player.on("enterfullscreen", setFsRatio);
  var setEnded = function (ended) {
    var c = player.elements && player.elements.container;
    if (c) c.classList.toggle("svp-embed-ended", ended);
  };
  player.on("ended", function () {
    setEnded(true);
  });
  player.on("play", function () {
    setEnded(false);
  });
}

function watermarkInit(player, content, plyrWrapper, color) {
  let tag = "watermark";
  player.on("play", () => {
    const watermarkInterval = setInterval(() => {
      const watermarkElement = document.querySelector(tag);
      if (watermarkElement) {
        plyrWrapper.querySelector(".plyr").removeChild(watermarkElement);
      }
      tag = "watermark" + Math.round(Math.random() * 1000);
      const span = document.createElement(tag);
      span.setAttribute("style", "display: block !important");
      span.innerText = content;
      plyrWrapper.querySelector(".plyr").appendChild(span);
      span.innerText = content;
      span.setAttribute(
        "style",
        `position:absolute; display:block !important; opacity:1 !important;top: ${Math.round(Math.random() * 90)}% !important; left: ${Math.round(Math.random() * 70)}% !important; transform: none !important; z-index: 2147483647 !important; pointer-events: none !important`,
      );
      span.style.color = color;

      plyrWrapper.querySelector(".plyr").appendChild(span);
    }, 2000);

    player.on("pause", () => {
      setTimeout(() => {
        clearInterval(watermarkInterval);
        const watermarkElement = document.querySelector(tag);
        if (watermarkElement) {
          plyrWrapper.querySelector(".plyr").removeChild(watermarkElement);
        }
      }, 0);
    });
  });
}

function passwordProtectedOptionInit(id, index, passwordOption, plyrWrapper) {
  const plyrEl = plyrWrapper.querySelector(
    `#starVideoPlayer-${id}-${index} .plyr`,
  );

  const overlayEl = htmlToElement(passwordOption);
  if (plyrEl && overlayEl instanceof Node) {
    // Plyr toggles fullscreen on any dblclick inside its container, and this
    // overlay lives inside that container — so double-clicking the password
    // field (e.g. to select the text) sent the locked video fullscreen. Keep
    // dblclicks on the overlay from reaching Plyr's handler.
    overlayEl.addEventListener("dblclick", (e) => e.stopPropagation());
    plyrEl.appendChild(overlayEl);
  } else {
    console.error(
      "overlayElement is not a DOM node!",
      htmlToElement(passwordOption),
    );
  }
}

// ── Reporting a player that can't come up ────────────────────────────────
// Replaces the skeleton (or an already-built player) with a short message.
// Without this the two failure modes below are indistinguishable from a slow
// connection: the block just sits there, empty, forever.
//
// The shopper only sees a plain, translated message (title and detail are
// svpT strings, escaped here). Anything technical — HTTP codes, codecs, the
// source URL — goes to the console in English for the merchant.
function svpPlayerMessage(mount, title, detail) {
  if (!mount) return;
  try {
    var box = document.createElement("div");
    box.className = "svp-player-message";
    box.setAttribute(
      "style",
      "position:absolute;inset:0;z-index:5;display:flex;align-items:center;" +
        "justify-content:center;text-align:center;padding:16px;box-sizing:border-box;" +
        "background:#f6f6f7;color:#616161;font:13px/1.55 -apple-system," +
        "BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;",
    );
    box.innerHTML =
      '<div><div style="color:#202223;font-weight:600;margin-bottom:4px">' +
      svpEsc(title) +
      "</div>" +
      (detail ? '<div style="opacity:.85">' + svpEsc(detail) + "</div>" : "") +
      "</div>";
    // The skeleton loader, if it is still there, is what we are replacing.
    var wrapper = mount.querySelector(".wrapper");
    if (wrapper) wrapper.remove();
    if (getComputedStyle(mount).position === "static") {
      mount.style.position = "relative";
    }
    mount.style.display = "block";
    mount.appendChild(box);
  } catch (e) {}
}

// ── Silent decode failures ───────────────────────────────────────────────
// A <video> whose <source> the browser cannot decode fails with NO signal
// that ordinary error handling can see: the <source> element fires "error",
// media.networkState becomes NETWORK_NO_SOURCE (3) — and because the failure
// happened on a <source> child rather than on a direct src attribute, the
// media element itself never fires "error" and media.error stays null. Plyr
// has nothing to report either, so the block renders as an empty player with
// nothing in the console to explain it.
//
// That silence is why this reads as a browser bug. The usual cause is codec
// support, not a broken file or a broken URL: H.265/HEVC — what an iPhone
// records by default, and what Shopify serves back untranscoded when a clip
// is uploaded under Content > Files instead of as a Video — decodes in
// Safari but NOT in Chrome or Firefox. Same page, same URL, same settings:
// it plays on the merchant's Mac and is blank for every Chrome visitor.
function svpWatchMedia(media, mount, videoId) {
  if (!media || media.__svpWatched) return;
  media.__svpWatched = true;
  var done = false;

  function check() {
    if (done) return;
    // NETWORK_NO_SOURCE, or MEDIA_ERR_SRC_NOT_SUPPORTED on a direct src.
    var rejected =
      media.networkState === 3 || (media.error && media.error.code === 4);
    if (!rejected) return;
    done = true;

    var src = media.currentSrc || "";
    if (!src) {
      var s = media.querySelector("source");
      src = (s && s.getAttribute("src")) || "";
    }
    svpPlayerMessage(
      mount,
      svpT("playback_failed_title"),
      svpT("playback_failed_detail"),
    );

    // "Every source was rejected" covers two opposite problems \u2014 a file
    // this browser cannot decode, and a URL that is no longer there \u2014 and
    // they have opposite fixes. The media element cannot tell them apart, so
    // ask the network: if the file downloads fine, the format is the problem.
    var prefix =
      "[Video Player by bPlugins] Could not play video" +
      (videoId ? " (id " + videoId + ")" : "") +
      ": " +
      (src || "no source") +
      ". ";
    // If H.264 plays here the browser is healthy, so the file is the suspect.
    var playsH264 = false;
    try {
      playsH264 = !!media.canPlayType('video/mp4; codecs="avc1.42E01E"');
    } catch (e) {}
    var codecAdvice = playsH264
      ? "H.264/MP4 plays in this browser, so the file is in a format it does " +
        "not support \u2014 most often H.265/HEVC, which plays in Safari but " +
        "not in Chrome or Firefox. Re-encode it as H.264 MP4, or add it to " +
        "Shopify as a Video (Shopify transcodes those) instead of as a file " +
        "under Content > Files."
      : "No supported video format was found.";

    function report(reachability) {
      try {
        console.error(prefix + reachability + codecAdvice);
      } catch (e) {}
    }
    if (!src) {
      report("No source URL was set. ");
    } else {
      try {
        fetch(src, { method: "HEAD" })
          .then(function (r) {
            report(
              r.ok
                ? "The file downloads fine (HTTP " +
                    r.status +
                    "), so this is a format problem, not a broken link. "
                : "The file itself returned HTTP " +
                    r.status +
                    " \u2014 fix the video URL first. ",
            );
          })
          .catch(function () {
            // A blocked or opaque probe tells us nothing either way.
            report("");
          });
      } catch (e) {
        report("");
      }
    }
  }

  // A rejected <source> fires "error" on the <source>, not on the <video>.
  try {
    Array.prototype.forEach.call(
      media.querySelectorAll("source"),
      function (s) {
        s.addEventListener("error", function () {
          setTimeout(check, 0);
        });
      },
    );
  } catch (e) {}
  media.addEventListener("error", check);
  // Backstop: covers a source that was already rejected before these
  // listeners were attached, which leaves no event to wait for.
  setTimeout(check, 8000);
}

// ── Render players (re-runnable) ─────────────────────────────────────────
// Exposed as window.svpRefresh() for headless / SPA storefronts, where video
// elements can appear AFTER this script first runs (client-side route
// changes, lazy-loaded sections, modals). On a normal page load nothing
// changes: it is invoked exactly once, immediately, at the bottom of this
// file — same work, same order, same result as before.
//
// Elements that have already been rendered are marked with data-svp-init and
// skipped, so calling it again can never duplicate a player.
window.svpRefresh = function () {
  const svpFresh = Array.from(
    document.querySelectorAll(".video-plyr-by-bplugins"),
  ).filter((el) => !el.hasAttribute("data-svp-init"));
  // Nothing new on the page — don't fire a pointless request.
  if (!svpFresh.length) return;
  svpFresh.forEach((el) => el.setAttribute("data-svp-init", "1"));

  // Per-player DOM ids below are built from `${id}-${index}`. If the index
  // restarted at 0 on every pass, rendering the same video a second time
  // would generate an id that already exists, and querySelector would return
  // the FIRST player — leaving the newly added element empty. A running
  // total keeps every generated id unique for the life of the page.
  window.__svpRenderedCount = window.__svpRenderedCount || 0;
  const svpOffset = window.__svpRenderedCount;
  window.__svpRenderedCount += svpFresh.length;

  const videoPlyrElement = svpFresh;

  if (videoPlyrElement?.length >= 1) {
    /* cssInt(); */
    const ids = [];

    videoPlyrElement?.forEach((el) => {
      el.parentElement.style.width = "100%";
      const parent = el.parentElement?.parentElement;
      el.innerHTML = `
        <div class="wrapper">
    <div class="video-loader" aria-busy="true" aria-label="${svpEsc(svpT("loading_video"))}">
      <div class="vl-media">

        <div class="vl-play">
          <div class="vl-play-btn skel" aria-hidden="true"></div>
        </div>

        <div class="vl-controls" aria-hidden="true">
          <div class="vl-row">
            <div class="vl-left">
              <span class="ico skel"></span>
              <div class="vl-progress skel"></div>
            </div>

            <div class="vl-right">
              <div class="vl-time skel"></div>
              <span class="ico skel"></span>
              <span class="ico skel"></span>
              <span class="ico skel"></span>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
      `;
      if (parent) {
        parent.style.width = "100%";
      }
    });

    Array.from(videoPlyrElement).map((item) => {
      const id = svpSafeId(item.getAttribute("data-id"));
      ids.push(id);
    });

    fetch(
      `https://shopify-video-app.bplugins.com/app/api/video?ids=${JSON.stringify(ids)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      },
    )
      .then((res) => {
        if (!res.ok)
          throw new Error("settings request failed: HTTP " + res.status);
        return res.json();
      })
      .then((datas) => {
        if (datas?.data?.length > 0) {
          Array.from(videoPlyrElement).map((item, __svpLocal) => {
            // Unique across refreshes — see svpOffset above.
            const index = __svpLocal + svpOffset;

            const id = svpSafeId(item.getAttribute("data-id"));
            ids.push(id);

            // Cleaned once here; everything below reads the cleaned copy.
            // Then the merchant's text is swapped for the shopper's language.
            const data = svpLocalizeVideo(
              svpCleanVideo(datas?.data?.find((item) => item.id == id)),
            );

            // Do this BEFORE any provider detection below — those checks look for
            // "https://player.vimeo.com/video", so a plain vimeo.com link would
            // otherwise be treated as an HTML5 file and never play.
            if (data?.url) {
              data.url = svpNormalizeYouTubeUrl(svpNormalizeVimeoUrl(data.url));
            }

            let parsedOptions = data?.options || {};
            if (typeof parsedOptions === "string") {
              try {
                parsedOptions = JSON.parse(parsedOptions);
              } catch (e) {}
            }
            let parsedStyles = data?.styles || {};
            if (typeof parsedStyles === "string") {
              try {
                parsedStyles = JSON.parse(parsedStyles);
              } catch (e) {}
            }
            let parsedControls = data?.controls || {};
            if (typeof parsedControls === "string") {
              try {
                parsedControls = JSON.parse(parsedControls);
              } catch (e) {}
            }
            const style = parsedStyles;

            let controls = {
              controls: [
                "play",
                "progress",
                "current-time",
                "mute",
                "volume",
                "settings",
              ],
            };

            const controlsData = parsedControls;

            if (controlsData) {
              controls = {
                controls: [
                  controlsData?.playLarge && "play-large", // The large play button in the center
                  controlsData?.restart && "restart", // Restart playback
                  controlsData?.rewind && "rewind", // Rewind by the seek time (default 10 seconds)
                  controlsData?.play && "play", // Play/pause playback
                  controlsData?.fastForward && "fast-forward", // Fast forward by the seek time (default 10 seconds)
                  controlsData?.progress && "progress", // The progress bar and scrubber for playback and buffering
                  controlsData?.currentTime && "current-time", // The current time of playback
                  controlsData?.duration && "duration", // The full duration of the media
                  controlsData?.muted && "mute", // Toggle mute
                  controlsData?.volume && "volume", // Volume control
                  controlsData?.pip && "pip", // Picture-in-picture (currently Safari only)
                  controlsData?.airplay && "airplay", // Airplay (currently Safari only)
                  controlsData?.settings && "settings", // Settings menu
                  controlsData?.download && "download", // Show a download button with a link to either the current source or a custom URL you specify in your options
                  controlsData?.fullscreen && "fullscreen", // Toggle fullscreen
                ],
              };

              const getEmbedId = (url) => {
                if (!url) return "";
                const ytMatch = url.match(
                  /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/,
                );
                if (ytMatch) return ytMatch[1];
                const vimMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
                if (vimMatch) return vimMatch[1];
                return url.split("/")[4] || url.split("/")[3] || "";
              };

              function formatSpacingSize(SpacingSizeValue, device) {
                const values = SpacingSizeValue?.devices?.[device]?.values;
                const unit = SpacingSizeValue?.devices?.[device]?.unit;
                return `${values?.[0] + unit} ${values?.[1] + unit} ${values?.[2] + unit} ${values?.[3] + unit}`;
              }

              const borderRadius = `${formatSpacingSize(style?.borderRadius, "desktop")}`;

              let resolvedAutoHide = true;
              if (
                parsedOptions &&
                typeof parsedOptions.autoHideControls !== "undefined"
              ) {
                resolvedAutoHide = parsedOptions.autoHideControls;
              }

              const optionsBase = {
                autoplay: data?.autoPlay,
                controls: controls?.controls?.filter((item) => item !== false),
                debug: false,
                loop: { active: data?.repeat },
                muted: parsedOptions?.muted,
                // Plyr's option is all-lowercase; "playsInline" was ignored.
                playsinline: true,
                // Native iOS fullscreen for HTML5 video; YouTube/Vimeo
                // players override this below (see svpFullscreenConfig).
                fullscreen: window.svpFullscreenConfig(false),
                resetOnEnd: data?.resetOnEnd,
                hideControls: resolvedAutoHide,
                storage: { enabled: false },
                // Plyr's control labels in the shopper's language. Every
                // new Plyr(...) below is built from a copy of optionsBase
                // (the grid items, the single player and the player rebuilt
                // after a password unlock), so they all carry it.
                i18n: svpPlyrI18n(),
              };

              const controlsByDevice = data?.data?.controlsByDevice;
              const activeDevice =
                window.innerWidth >= 1024
                  ? "desktop"
                  : window.innerWidth >= 768
                    ? "tablet"
                    : "mobile";

              if (controlsByDevice?.[activeDevice]) {
                const activeControls = [
                  controlsByDevice?.[activeDevice]?.playLarge && "play-large",
                  controlsByDevice?.[activeDevice]?.restart && "restart",
                  controlsByDevice?.[activeDevice]?.rewind && "rewind",
                  controlsByDevice?.[activeDevice]?.play && "play",
                  controlsByDevice?.[activeDevice]?.fastForward &&
                    "fast-forward",
                  controlsByDevice?.[activeDevice]?.progress && "progress",
                  controlsByDevice?.[activeDevice]?.currentTime &&
                    "current-time",
                  controlsByDevice?.[activeDevice]?.duration && "duration",
                  controlsByDevice?.[activeDevice]?.muted && "mute",
                  controlsByDevice?.[activeDevice]?.volume && "volume",
                  controlsByDevice?.[activeDevice]?.pip && "pip",
                  controlsByDevice?.[activeDevice]?.airplay && "airplay",
                  controlsByDevice?.[activeDevice]?.settings && "settings",
                  controlsByDevice?.[activeDevice]?.download && "download",
                  controlsByDevice?.[activeDevice]?.fullscreen && "fullscreen",
                ];
                optionsBase.controls = activeControls?.filter(
                  (item) => item !== false,
                );
              }

              // ── Captions / subtitles (Pro) ──
              // Tracks are stored as WebVTT TEXT (SRT is converted to VTT in the
              // admin, since no browser understands SRT). We turn each one into a
              // blob: URL — same-origin by definition, so <track> never hits the
              // cross-origin restriction that kills captions loaded from a CDN
              // without CORS headers.
              // Captions come from <track> elements inside an HTML5 <video>.
              // YouTube and Vimeo play through their own iframe embeds, which have
              // no <video> to attach tracks to (those platforms serve their own
              // captions), so skip captions entirely for them — otherwise a CC
              // button would appear that opens an empty language list.
              const svpIsEmbedProvider =
                data?.videoType === "youtube" ||
                data?.videoType === "vimeo" ||
                /youtube\.com|youtu\.be|vimeo\.com/i.test(data?.url || "");

              const captionsConfig = svpIsEmbedProvider
                ? null
                : data?.data?.captions;
              const captionTracks =
                captionsConfig?.enabled && Array.isArray(captionsConfig?.tracks)
                  ? captionsConfig.tracks.filter((t) => t && t.content)
                  : [];

              const captionTrackHtml = captionTracks
                .map((t, tIdx) => {
                  try {
                    const url = URL.createObjectURL(
                      new Blob([t.content], { type: "text/vtt" }),
                    );
                    const label = svpEsc(
                      t.label || t.srclang || svpT("captions_fallback"),
                    );
                    const lang = svpEsc(t.srclang || "en");
                    // Only the first track flagged default gets `default`, so the
                    // browser can't be handed two competing default tracks.
                    const isDefault =
                      t.default &&
                      captionTracks.findIndex((x) => x.default) === tIdx;
                    return `<track kind="captions" label="${label}" srclang="${lang}" src="${url}"${isDefault ? " default" : ""}>`;
                  } catch (e) {
                    return "";
                  }
                })
                .join("");

              if (captionTracks.length) {
                // Plyr needs a "captions" button in the controls list to expose the
                // CC toggle; append it only if the merchant's control set lacks it.
                if (
                  Array.isArray(optionsBase.controls) &&
                  !optionsBase.controls.includes("captions")
                ) {
                  optionsBase.controls.push("captions");
                }
                // The LANGUAGE picker lives in Plyr's settings menu, and that menu
                // only renders when "settings" is in the controls list. With more
                // than one language a viewer would otherwise be stuck with the
                // default track and no way to switch, so force the control on.
                if (
                  captionTracks.length > 1 &&
                  Array.isArray(optionsBase.controls) &&
                  !optionsBase.controls.includes("settings")
                ) {
                  optionsBase.controls.push("settings");
                }
                // Guarantee Captions is one of the settings-menu sections (this is
                // Plyr's default, but set it explicitly so the language list can't
                // be dropped by any other config).
                optionsBase.settings = Array.from(
                  new Set([
                    ...(optionsBase.settings || [
                      "captions",
                      "quality",
                      "speed",
                    ]),
                    "captions",
                  ]),
                );
                // Which language starts selected. This MUST be the merchant's
                // chosen default track, not Plyr's "auto" — "auto" resolves to the
                // VIEWER's browser language, and Plyr only enables captions when a
                // track matches it (`toggle(active && languageMatches)`). So with
                // "auto" a Hindi default track would be ignored on an English
                // browser, and skipped entirely on a browser whose language has no
                // track at all. Viewers can still switch language from the settings
                // menu, which lists every track.
                const defaultTrack =
                  captionTracks.find((t) => t.default) || captionTracks[0];
                optionsBase.captions = {
                  active: captionTracks.some((t) => t.default),
                  language: (defaultTrack?.srclang || "en").toLowerCase(),
                  // Keep true: Plyr rebuilds the settings-menu language list inside
                  // captions.update(), which only re-runs on "addtrack" when this is
                  // enabled. Without it a track that registers late (a large VTT
                  // file) would be missing from the language menu. The re-assertion
                  // update() also performs is neutralised by
                  // __svpKeepCaptionChoice() keeping config in sync with the viewer.
                  update: true,
                };
              }

              const isMultiplePlayer =
                data?.isMultiplePlayer ||
                data?.data?.isMultiplePlayer ||
                data?.data?.playerType === "multiple";

              if (isMultiplePlayer) {
                const multiItems =
                  data?.data?.items ||
                  data?.data?.multiItems ||
                  data?.multiItems ||
                  [];
                const gridSettings =
                  data?.data?.gridSettings || data?.gridSettings || {};
                const viewMode = gridSettings?.viewMode || "grid";
                const columnsDesktop = gridSettings?.columns?.desktop || 3;
                const columnsTablet = gridSettings?.columns?.tablet || 2;
                const columnsMobile = gridSettings?.columns?.mobile || 1;
                const gap = gridSettings?.gap || 16;
                const autoplay = gridSettings?.autoplay || false;
                const autopSpeed = (gridSettings?.autoplaySpeed || 3) * 1000;

                let containerStyles = `
            #audioPlayerContainer-${id} { width: 100%; display: flex; justify-content: center; }
            .multi-player-wrapper-${id} {
              width: ${data?.styles?.dimension?.devices?.desktop ? data?.styles?.dimension?.devices?.desktop?.values?.[1] + data?.styles?.dimension?.devices?.desktop?.unit : data?.styles?.width || "100%"};
              margin: ${data?.styles?.margin?.devices?.desktop ? formatSpacingSize(style?.margin, "desktop") : "0px auto"};
              padding: ${data?.styles?.padding?.devices?.desktop ? formatSpacingSize(style?.padding, "desktop") : "0px"};
              display: flex; 
              flex-direction: column; 
              gap: 0; 
              box-sizing: border-box;
              display: none;
            }

            .multi-player-wrapper-${id} .plyr__controls {
              padding: 0 !important;
            }

            @media (min-width: 768px) and (max-width: 1023px) {
              .multi-player-wrapper-${id} {
                 width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
                 margin: ${data?.styles?.margin?.devices?.tablet ? formatSpacingSize(style?.margin, "tablet") : "0px auto"};
                 padding: ${data?.styles?.padding?.devices?.tablet ? formatSpacingSize(style?.padding, "tablet") : "0px"};
              }
            }
            @media (max-width: 767px) {
              .multi-player-wrapper-${id} {
                 width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.mobile?.values?.[1] + data?.styles?.dimension?.devices?.mobile?.unit : data?.styles?.width || "100%"};
                 margin: ${data?.styles?.margin?.devices?.mobile ? formatSpacingSize(style?.margin, "mobile") : "0px auto"};
                 padding: ${data?.styles?.padding?.devices?.mobile ? formatSpacingSize(style?.padding, "mobile") : "0px"};
              }
            }
            
            .multi-player-track-${id} { display: flex; gap: ${gap}px; box-sizing: border-box; width: 100%; }
            .multi-player-track-${id}.grid-view { display: grid; grid-template-columns: repeat(${columnsDesktop}, 1fr); }
            @media (min-width: 768px) and (max-width: 1023px) {
              .multi-player-track-${id}.grid-view { grid-template-columns: repeat(${columnsTablet}, 1fr); }
            }
            @media (max-width: 767px) {
              .multi-player-track-${id}.grid-view { grid-template-columns: repeat(${columnsMobile}, 1fr); }
            }
            
            .multi-player-track-${id}.carousel-view, .multi-player-track-${id}.slider-view {
               overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth;
               -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; padding-bottom: 4px;
            }
            .multi-player-track-${id}.carousel-view::-webkit-scrollbar, .multi-player-track-${id}.slider-view::-webkit-scrollbar { display: none; }
            .multi-player-item-${id} { scroll-snap-align: start; min-width: 0; box-sizing: border-box; }
            .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsDesktop}% - ${((columnsDesktop - 1) * gap) / columnsDesktop}px); }
            @media (min-width: 768px) and (max-width: 1023px) {
               .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsTablet}% - ${((columnsTablet - 1) * gap) / columnsTablet}px); }
            }
            @media (max-width: 767px) {
               .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsMobile}% - ${((columnsMobile - 1) * gap) / columnsMobile}px); }
            }
            .multi-player-track-${id}.slider-view > .multi-player-item-${id} { flex: 0 0 100%; }
            
            .nav-arrow-${id} {
               position: absolute; top: 44.5%; transform: translateY(-50%); width: 32px; height: 32px;
               border-radius: 50%; border: 1px solid #dfe3e8; background: #fff; cursor: pointer;
               display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 4px rgba(0,0,0,0.12); z-index: 5;
            }
            .nav-arrow-${id}.prev { left: -16px; }
            .nav-arrow-${id}.next { right: -16px; }
            .multi-dots-${id} { 
              display: flex; 
              justify-content: center; 
              flex-wrap: wrap; 
              gap: 8px; 
              margin: 6px auto 14px auto; 
              width: 100%; 
              align-items: center; 
            }
            .multi-dot-${id} { display: flex !important; flex: 0 0 10px; width: 10px; height: 10px; min-width: 10px; min-height: 10px; border-radius: 50%; background: #dfe3e8; cursor: pointer; transition: transform 0.3s ease, background 0.3s ease; display: inline-block; padding: 0; box-sizing: border-box; }
            .multi-dot-${id}.active { background: ${style?.brandColor || "#202223"}; transform: scale(1.2); }
            
            /* Flex/grid items stretch to the tallest sibling by default, and the
               tile's old height:100% then resolved against that stretched
               height — which overrides aspect-ratio, so tiles came out in mixed
               sizes with the YouTube/Vimeo frame cropped or letterboxed. Let
               each tile size itself from its ratio instead. */
            .multi-player-track-${id} { align-items: flex-start; }
            .multi-player-track-${id}.grid-view { align-items: start; }

            .multi-item-plyr-wrap-${id} {
               --plyr-color-main: ${style?.brandColor} !important;
               --svp-ratio: ${svpRatio(data, "desktop")};
               border-radius: ${data?.styles?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "desktop") : style?.borderRadius || "0px"};
               overflow: hidden; width: 100%;
               aspect-ratio: var(--svp-ratio);
               box-sizing: border-box;
               /* Lets the controls below react to the TILE's width — a 3-column
                  carousel tile is ~300px even on a wide screen, where Plyr's
                  viewport-based rules show every control and the row overflows,
                  clipping the fullscreen button off the right edge. */
               container-type: inline-size;
            }
            @media (min-width: 768px) and (max-width: 1023px) {
              .multi-item-plyr-wrap-${id} { --svp-ratio: ${svpRatio(data, "tablet")}; }
            }
            @media (max-width: 767px) {
              .multi-item-plyr-wrap-${id} { --svp-ratio: ${svpRatio(data, "mobile")}; }
            }
            .multi-item-plyr-wrap-${id} > .plyr { height: 100%; border-radius: inherit; }
            /* Plyr writes the SOURCE's ratio inline on the video wrapper (Vimeo
               reports its real size, e.g. 9:16), which then overflowed or
               underfilled the tile. Pin it to the tile's ratio — except in
               fullscreen, where Plyr must size the video to the screen. */
            .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__video-wrapper {
               aspect-ratio: var(--svp-ratio) !important;
               padding-bottom: 0 !important;
               height: auto !important;
               width: 100% !important;
            }
            .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__video-embed iframe {
               position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            }
            .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__video-wrapper > video {
               width: 100%; height: 100%; object-fit: contain;
            }
            @container (max-width: 480px) {
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__volume input[type="range"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__time--duration,
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="restart"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="rewind"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="fast-forward"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="airplay"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="download"] { display: none !important; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__volume { min-width: 0; width: auto; }
            }
            @container (max-width: 340px) {
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__time,
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="pip"] { display: none !important; }
            }
            @container (max-width: 240px) {
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) [data-plyr="settings"],
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__volume { display: none !important; }
            }
            .multi-item-plyr-wrap-${id} .plyr__controls .plyr__control { flex-shrink: 0; }
            `;

                let itemsHtml = "";
                let dotsHtml = "";
                multiItems.forEach((mItem, mIdx) => {
                  // Grid items carry their own URLs, so normalise these too.
                  let vSource = svpNormalizeYouTubeUrl(
                    svpNormalizeVimeoUrl(mItem?.video || ""),
                  );
                  let pType = vSource.includes("youtu")
                    ? "youtube"
                    : vSource.includes("vimeo")
                      ? "vimeo"
                      : "html5";
                  let emId = getEmbedId(vSource);

                  itemsHtml += `<div class="multi-player-item-${id}">
                  <div class="multi-item-plyr-wrap-${id}" id="multi-wrap-${id}-${index}-${mIdx}">`;

                  if (pType === "html5") {
                    let isFirstAutoPlay =
                      mIdx === 0 && data?.autoPlay ? "autoplay muted" : "";
                    // An item with no url would render src="" — which the browser
                    // resolves to the page itself and rejects, tripping the decode
                    // reporter. No source at all is the honest representation.
                    itemsHtml += `<video id="player-${id}-${index}-${mIdx}" playsinline ${isFirstAutoPlay} data-poster="${mItem?.poster || ""}">
                     ${vSource ? `<source src="${vSource}" type="video/mp4" />` : ``}
                  </video>`;
                  } else {
                    itemsHtml += `<div id="player-${id}-${index}-${mIdx}" data-plyr-provider="${pType}" data-plyr-embed-id="${emId}"></div>`;
                  }
                  itemsHtml += `</div></div>`;
                });

                let wrapperHtml = `<style>${containerStyles}</style>
              <div id="audioPlayerContainer-${id}">
                <div class="multi-player-wrapper-${id}" style="position: relative;">
                   <div id="multi-track-${id}-${index}" class="multi-player-track-${id} ${viewMode}-view">
                      ${itemsHtml}
                   </div>
                   ${
                     viewMode === "carousel" || viewMode === "slider"
                       ? `
                       <button id="multi-prev-${id}-${index}" class="nav-arrow-${id} prev" type="button" aria-label="${svpEsc(svpT("previous"))}">
                         <svg width="14" height="14" viewBox="0 0 20 20" fill="#202223"><path d="M12.707 15.707a1 1 0 01-1.414 0L6.586 11a1.5 1.5 0 010-2.121l4.707-4.586a1 1 0 011.414 1.414L8.414 10l4.293 4.293a1 1 0 010 1.414z" /></svg>
                       </button>
                       <button id="multi-next-${id}-${index}" class="nav-arrow-${id} next" type="button" aria-label="${svpEsc(svpT("next"))}">
                         <svg width="14" height="14" viewBox="0 0 20 20" fill="#202223"><path d="M7.293 4.293a1 1 0 011.414 0L13.414 9a1.5 1.5 0 010 2.121l-4.707 4.586a1 1 0 01-1.414-1.414L11.586 10 7.293 5.707a1 1 0 010-1.414z" /></svg>
                       </button>
                       <div id="multi-dots-container-${id}-${index}" class="multi-dots-${id}">
                          ${dotsHtml}
                       </div>
                   `
                       : ""
                   }
                </div>
              </div>`;

                let videoElement = htmlToElement(`<div>${wrapperHtml}</div>`);
                item.appendChild(videoElement);

                setTimeout(() => {
                  const wrapper = item.querySelector(".wrapper");
                  const multiPlayerWrapper = item.querySelector(
                    `.multi-player-wrapper-${id}`,
                  );
                  if (wrapper) wrapper.remove();
                  if (multiPlayerWrapper)
                    multiPlayerWrapper.style.display = "block";

                  // ── Centralized auto-pause registry for this carousel ──
                  const allPlyrInstances = [];

                  // Players currently playing in picture-in-picture. While this is
                  // non-empty the carousel must hold still: the PiP window keeps
                  // playing detached from the page, so scrolling the track (or
                  // pausing its player) under it is never what the visitor wants.
                  const pipPlayers = new Set();
                  // Same idea for fullscreen. Entering/leaving fullscreen resizes
                  // the page, the snap track re-snaps, and that scroll used to
                  // fire pauseAllPlayers() — so the video paused right after going
                  // fullscreen — while carousel autoplay kept advancing slides
                  // (and pausing) behind it. Hold everything while one is open.
                  const fsPlayers = new Set();
                  // Scroll events caused by the fullscreen layout change are
                  // ignored until this time.
                  let ignoreScrollUntil = 0;
                  // Set by the autoplay block below, if autoplay is enabled.
                  let onPipStateChange = () => {};

                  const pauseAllPlayers = (exceptInstance) => {
                    allPlyrInstances.forEach((p) => {
                      try {
                        if (
                          p !== exceptInstance &&
                          !pipPlayers.has(p) &&
                          !fsPlayers.has(p) &&
                          typeof p.pause === "function" &&
                          p.playing
                        ) {
                          p.pause();
                        }
                      } catch (e) {
                        /* ignore destroyed players */
                      }
                    });
                  };

                  if (viewMode === "carousel" || viewMode === "slider") {
                    const track = document.getElementById(
                      `multi-track-${id}-${index}`,
                    );
                    const prevBtn = document.getElementById(
                      `multi-prev-${id}-${index}`,
                    );
                    const nextBtn = document.getElementById(
                      `multi-next-${id}-${index}`,
                    );

                    const getCols = () => {
                      if (window.innerWidth >= 1024) return columnsDesktop;
                      if (window.innerWidth >= 768) return columnsTablet;
                      return columnsMobile;
                    };
                    const getShift = () => track.offsetWidth;

                    const dotsContainer = document.getElementById(
                      `multi-dots-container-${id}-${index}`,
                    );
                    let currentDotsCount = 0;
                    let dotsNodes = [];

                    const updateDots = () => {
                      if (!dotsNodes.length || !track) return;
                      const shift = getShift();
                      if (shift <= 0) return;
                      let activeIndex = Math.round(track.scrollLeft / shift);

                      if (
                        Math.ceil(track.scrollLeft + track.clientWidth) >=
                        track.scrollWidth - 10
                      ) {
                        activeIndex = dotsNodes.length - 1;
                      }
                      dotsNodes.forEach((dot, dIdx) => {
                        if (dIdx === activeIndex) dot.classList.add("active");
                        else dot.classList.remove("active");
                      });
                    };

                    const renderDots = () => {
                      if (!dotsContainer || !track) return;
                      const cols = viewMode === "carousel" ? getCols() : 1;
                      const newDotsCount = Math.ceil(multiItems.length / cols);

                      if (currentDotsCount !== newDotsCount) {
                        let newDotsHtml = "";
                        const activeIndex =
                          getShift() > 0
                            ? Math.round(track.scrollLeft / getShift())
                            : 0;
                        for (let i = 0; i < newDotsCount; i++) {
                          newDotsHtml += `<div class="multi-dot-${id} ${i === activeIndex ? "active" : ""}" data-idx="${i}"></div>`;
                        }
                        dotsContainer.innerHTML = newDotsHtml;
                        currentDotsCount = newDotsCount;
                        dotsNodes = dotsContainer.querySelectorAll(
                          `.multi-dot-${id}`,
                        );

                        dotsNodes.forEach((dot, dIdx) => {
                          dot.addEventListener("click", () => {
                            pauseAllPlayers(); // ← pause all on dot click
                            track.scrollTo({
                              left: getShift() * dIdx,
                              behavior: "smooth",
                            });
                          });
                        });
                      }
                    };

                    renderDots();
                    window.addEventListener("resize", () => {
                      clearTimeout(window._resTimer_multiPlay);
                      window._resTimer_multiPlay = setTimeout(renderDots, 150);
                    });

                    if (track && prevBtn && nextBtn) {
                      // ── Debounced scroll listener pauses all players ──
                      let _scrollPauseTimer = null;
                      track.addEventListener("scroll", () => {
                        updateDots();
                        if (fsPlayers.size > 0 || Date.now() < ignoreScrollUntil)
                          return;
                        clearTimeout(_scrollPauseTimer);
                        _scrollPauseTimer = setTimeout(() => {
                          pauseAllPlayers();
                        }, 150);
                      });

                      prevBtn.addEventListener("click", () => {
                        pauseAllPlayers(); // ← pause all on prev click
                        if (track.scrollLeft <= 0) {
                          track.scrollTo({
                            left: track.scrollWidth - track.clientWidth,
                            behavior: "smooth",
                          });
                        } else {
                          track.scrollBy({
                            left: -getShift(),
                            behavior: "smooth",
                          });
                        }
                      });
                      nextBtn.addEventListener("click", () => {
                        pauseAllPlayers(); // ← pause all on next click
                        if (
                          track.scrollLeft + track.clientWidth >=
                          track.scrollWidth - 10
                        ) {
                          track.scrollTo({ left: 0, behavior: "smooth" });
                        } else {
                          track.scrollBy({
                            left: getShift(),
                            behavior: "smooth",
                          });
                        }
                      });

                      if (autoplay) {
                        let autoInterval = null;
                        let isHovering = false;

                        const advance = () => {
                          pauseAllPlayers(); // ← pause all on auto-scroll
                          if (
                            track.scrollLeft + track.clientWidth >=
                            track.scrollWidth - 10
                          ) {
                            track.scrollTo({ left: 0, behavior: "smooth" });
                          } else {
                            track.scrollBy({
                              left: getShift(),
                              behavior: "smooth",
                            });
                          }
                        };
                        const stopAuto = () => {
                          if (autoInterval) {
                            clearInterval(autoInterval);
                            autoInterval = null;
                          }
                        };
                        // Only runs when nothing is holding the carousel: not
                        // hovered, and no item playing in picture-in-picture.
                        const startAuto = () => {
                          if (
                            autoInterval ||
                            isHovering ||
                            pipPlayers.size > 0 ||
                            fsPlayers.size > 0
                          )
                            return;
                          autoInterval = setInterval(advance, autopSpeed);
                        };

                        startAuto();
                        track.parentElement.addEventListener(
                          "mouseenter",
                          () => {
                            isHovering = true;
                            stopAuto();
                          },
                        );
                        track.parentElement.addEventListener(
                          "mouseleave",
                          () => {
                            isHovering = false;
                            startAuto();
                          },
                        );

                        onPipStateChange = () => {
                          if (pipPlayers.size > 0 || fsPlayers.size > 0)
                            stopAuto();
                          else startAuto();
                        };
                      }
                    }
                  }

                  multiItems.forEach((mItem, mIdx) => {
                    let options = {
                      ...optionsBase,
                      poster: mItem?.poster,
                      autoplay: mIdx === 0 ? data?.autoPlay : false,
                    };

                    // Autoplay only survives browser policy while the video is
                    // MUTED. The <video> tag already carries `muted`, but Plyr
                    // re-applies its own config.muted right after init — so when
                    // the merchant leaves "Muted" off, Plyr unmutes the video and
                    // the browser blocks the autoplay. Chrome often let it through
                    // anyway (its Media Engagement Index permits unmuted autoplay
                    // on sites the visitor has played media on), which is why this
                    // looked Chrome-only. Force muted for the autoplaying item,
                    // exactly as the single-video player does.
                    const isAutoplayItem =
                      mIdx === 0 && Boolean(data?.autoPlay);
                    if (isAutoplayItem) options.muted = true;

                    let isYouTubeOrVimeo =
                      mItem?.video?.includes("youtube") ||
                      mItem?.video?.includes("youtu.be") ||
                      mItem?.video?.includes("vimeo");
                    if (isYouTubeOrVimeo && options.controls) {
                      options.controls = options.controls.filter(
                        (c) => c !== "pip" && c !== "download",
                      );
                    }
                    if (isYouTubeOrVimeo)
                      options.fullscreen = window.svpFullscreenConfig(true);
                    // Size the player to the merchant's ratio, not the source's
                    // (Vimeo otherwise reports e.g. 9:16 and the tile breaks).
                    options.ratio = svpRatio(
                      data,
                      window.innerWidth >= 1024
                        ? "desktop"
                        : window.innerWidth >= 768
                          ? "tablet"
                          : "mobile",
                      ":",
                    );

                    let plyrItem = new Plyr(
                      `#player-${id}-${index}-${mIdx}`,
                      options,
                    );

                    // Belt and braces, mirroring the single-video player: re-assert
                    // the autoplay-safe state once Plyr is ready and kick off
                    // playback explicitly, since Plyr's own autoplay can be
                    // rejected silently by the browser's policy.
                    if (isAutoplayItem) {
                      plyrItem.on("ready", () => {
                        try {
                          plyrItem.muted = true;
                          plyrItem.volume = 0;
                          setTimeout(() => {
                            const played = plyrItem.play();
                            if (played && typeof played.catch === "function")
                              played.catch(() => {});
                          }, 500);
                        } catch (e) {}
                      });
                    }
                    let plyrWrapper = document.getElementById(
                      `multi-wrap-${id}-${index}-${mIdx}`,
                    );

                    if (isYouTubeOrVimeo && parsedOptions?.hideEmbedUi) {
                      svpApplyHideEmbedUi(plyrItem, plyrWrapper);
                    }

                    // Same silent decode failure as the single player — an item
                    // the browser can't play is otherwise just a black tile.
                    if (!isYouTubeOrVimeo) {
                      svpWatchMedia(
                        plyrItem?.media ||
                          document.getElementById(
                            `player-${id}-${index}-${mIdx}`,
                          ),
                        plyrWrapper,
                        id,
                      );
                    }

                    // ── Register this player in the auto-pause registry ──
                    allPlyrInstances.push(plyrItem);

                    // ── Freeze the carousel while this item is in picture-in-picture ──
                    // Both the Plyr event and the raw media events are wired up
                    // (Safari only reports PiP through webkitpresentationmodechanged);
                    // setPipState dedupes so a double report is harmless.
                    const setPipState = (active) => {
                      const wasActive = pipPlayers.has(plyrItem);
                      if (active === wasActive) return;
                      if (active) pipPlayers.add(plyrItem);
                      else pipPlayers.delete(plyrItem);
                      onPipStateChange();
                    };
                    // ── Hold the carousel while this item is fullscreen ──
                    {
                      const fsTrack = document.getElementById(
                        `multi-track-${id}-${index}`,
                      );
                      let savedScroll = null;
                      plyrItem.on("enterfullscreen", () => {
                        if (fsTrack && savedScroll === null)
                          savedScroll = fsTrack.scrollLeft;
                        if (plyrWrapper) plyrWrapper.classList.add("svp-is-fs");
                        fsPlayers.add(plyrItem);
                        onPipStateChange();
                      });
                      plyrItem.on("exitfullscreen", () => {
                        if (plyrWrapper)
                          plyrWrapper.classList.remove("svp-is-fs");
                        ignoreScrollUntil = Date.now() + 800;
                        // Put the visitor back on the slide they went
                        // fullscreen from — the re-snap may have moved it.
                        const restore = () => {
                          if (!fsTrack || savedScroll === null) return;
                          const prevBehavior = fsTrack.style.scrollBehavior;
                          fsTrack.style.scrollBehavior = "auto";
                          fsTrack.scrollLeft = savedScroll;
                          fsTrack.style.scrollBehavior = prevBehavior;
                        };
                        requestAnimationFrame(restore);
                        setTimeout(() => {
                          restore();
                          savedScroll = null;
                          fsPlayers.delete(plyrItem);
                          onPipStateChange();
                        }, 300);
                      });
                    }

                    try {
                      plyrItem.on("enterpictureinpicture", () =>
                        setPipState(true),
                      );
                      plyrItem.on("leavepictureinpicture", () =>
                        setPipState(false),
                      );
                    } catch (e) {}
                    const pipMediaEl =
                      plyrItem?.media ||
                      document.getElementById(`player-${id}-${index}-${mIdx}`);
                    if (pipMediaEl && pipMediaEl.tagName === "VIDEO") {
                      pipMediaEl.addEventListener("enterpictureinpicture", () =>
                        setPipState(true),
                      );
                      pipMediaEl.addEventListener("leavepictureinpicture", () =>
                        setPipState(false),
                      );
                      pipMediaEl.addEventListener(
                        "webkitpresentationmodechanged",
                        () => {
                          setPipState(
                            pipMediaEl.webkitPresentationMode ===
                              "picture-in-picture",
                          );
                        },
                      );
                    }

                    plyrItem.on("ready", () => {
                      if (data?.data?.overlay?.enabled && plyrWrapper) {
                        const getColsActive = () => {
                          if (window.innerWidth >= 1024) return columnsDesktop;
                          if (window.innerWidth >= 768) return columnsTablet;
                          return columnsMobile;
                        };
                        let isSmallOverlay =
                          getColsActive() > 1 &&
                          data?.data?.gridSettings?.viewMode === "carousel";
                        if (
                          (data?.data?.gridSettings?.viewMode === "grid" &&
                            getColsActive() > 1) ||
                          window.innerWidth < 768
                        ) {
                          isSmallOverlay = true;
                        }
                        OverlayInit(
                          `${index}-${mIdx}`,
                          data?.data?.overlay,
                          plyrWrapper,
                          isSmallOverlay,
                        );
                      }
                      if (data?.data?.watermark?.enabled && plyrWrapper) {
                        watermarkInit(
                          plyrItem,
                          data?.data?.watermark?.type == "domain"
                            ? window.__svpShopDomain
                            : data?.data?.watermark?.text,
                          plyrWrapper,
                          data?.data?.watermark?.color || "#ff0000ff",
                        );
                      }
                    });
                    // Poster styling, injected ONCE and synchronously.
                    //
                    // The hide-while-playing rule used to be added inside a 'play'
                    // handler, which is a race: a <video autoplay muted> can start
                    // playing before Plyr binds its listeners (Firefox does this
                    // reliably), so the event was missed, the rule was never added,
                    // and the poster — forced visible by the rule below — sat on
                    // top of the playing video. The video was running fine; it just
                    // looked frozen. Calling play() again doesn't help either,
                    // since 'play' doesn't re-fire on an already-playing video.
                    // The rule is scoped to .plyr--playing, so it only takes effect
                    // during playback and needs no event at all. Injecting once
                    // also stops the old code appending a new <style> node on every
                    // single play.
                    {
                      const wrapSel = `#multi-wrap-${id}-${index}-${mIdx}`;
                      const styleNode = document.createElement("style");
                      styleNode.innerHTML = `
                       ${mItem?.poster ? `${wrapSel} .plyr__poster { background-image: url('${mItem.poster}') !important; background-size: cover; display: block; opacity: 1 !important; transform: none !important; }` : ``}
                       ${wrapSel} .plyr--playing .plyr__poster { display: none !important; opacity: 0 !important; visibility: hidden !important; }
                    `;
                      document.head.appendChild(styleNode);
                    }

                    // ── Auto-pause: when THIS video plays, pause all OTHERS ──
                    plyrItem.on("play", () => {
                      pauseAllPlayers(plyrItem);
                    });

                    // ── Analytics: record the play ──
                    // Each item in a multiple player counts as its own play, so we
                    // dedupe/track per item (`id::mIdx`) while still attributing the
                    // play to the player's DB videoId (`id`) on the server.
                    var __svpItemKey = id + "::" + mIdx;
                    plyrItem.on("play", () => {
                      if (window.__svpTrackPlay)
                        window.__svpTrackPlay(id, __svpItemKey);
                    });
                    if (window.__svpRegisterWatch)
                      window.__svpRegisterWatch(id, plyrItem, __svpItemKey);
                    if (window.__svpSyncFullscreenPip)
                      window.__svpSyncFullscreenPip(plyrItem);
                  });
                }, 500);
                return;
              }
              const modalElementString = `<div>
        <style>
          :root {
          }
          #audioPlayerContainer-${id} {
            display: flex; 
            justify-content: center;
            align-items: center;
            width: 100%;
            margin: ${data?.styles?.margin?.devices?.desktop ? formatSpacingSize(style?.margin, "desktop") : "0px"};
            padding: ${data?.styles?.padding?.devices?.desktop ? formatSpacingSize(style?.padding, "desktop") : "0px"};
          }
           
           #audioPlayerContainer-${id} video {
             width: 100% !important;
             max-width: 100% !important;
            }
          
          #starVideoPlayer-${id}-${index} {
            --plyr-color-main: ${style?.brandColor} !important;
              display: none;
              overflow: hidden;
              width: ${data?.styles?.dimension?.devices?.desktop ? data?.styles?.dimension?.devices?.desktop?.values?.[1] + data?.styles?.dimension?.devices?.desktop?.unit : data?.styles?.width || "100%"};
              aspect-ratio: ${svpRatio(data, "desktop")};
              position: relative;
              border-radius: ${data?.styles?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "desktop") : data?.style?.borderRadius || "0px"};
              ${data?.data?.passwordProtected?.enabled ? "min-height: 260px;" : ""}
            }
            ${data?.data?.passwordProtected?.enabled ? ` #starVideoPlayer-${id}-${index} .plyr {height: 100%}` : ""}

            #starVideoPlayer-${id}-${index}  > .plyr {
              width: 100%;
              height: 100%;
            }

            @media (min-width: 768px) and (max-width: 1023px) {
              #audioPlayerContainer-${id} {
                margin: ${data?.styles?.margin?.devices?.tablet ? formatSpacingSize(style?.margin, "tablet") : "20px"};
                padding: ${data?.styles?.padding?.devices?.tablet ? formatSpacingSize(style?.padding, "tablet") : "20px"};
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
                aspect-ratio: ${svpRatio(data, "tablet")};
              }
              #starVideoPlayer-${id}-${index} {
                border-radius: ${style?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "tablet") : style?.borderRadius};
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
                aspect-ratio: ${svpRatio(data, "tablet")};
              }
            }
            @media (max-width: 767px) {
              #audioPlayerContainer-${id} {
                margin: ${data?.styles?.margin?.devices?.mobile ? formatSpacingSize(style?.margin, "mobile") : "0px"};
                padding: ${data?.styles?.padding?.devices?.mobile ? formatSpacingSize(style?.padding, "mobile") : "0px"};
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.mobile?.values?.[1] + data?.styles?.dimension?.devices?.mobile?.unit : data?.styles?.width || "100%"};
                aspect-ratio: ${svpRatio(data, "mobile")};
              }
              #starVideoPlayer-${id}-${index} {
                display: none;
                border-radius: ${style?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "mobile") : style?.borderRadius};
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.mobile?.values?.[1] + data?.styles?.dimension?.devices?.mobile?.unit : data?.styles?.width || "100%"};
                aspect-ratio: ${svpRatio(data, "mobile")};
              }
            }

          </style>
          <div id="audioPlayerContainer-${id}">
          <div
            id="starVideoPlayer-${id}-${index}"
          >
            <video ${data?.autoPlay ? "playsinline autoplay" : "playsinline"} ${data?.options?.muted ? "webkit-playsinline muted" : "webkit-playsinline"} id="player-${id}-${index}"
              data-poster="${data?.poster || ""}"
            >
              ${
                /* A password-protected video reaches the storefront with url
                    and poster stripped. An unquoted `src=${data?.url}` wrote
                    the literal string "null", which the browser resolved
                    against the shop domain and fetched as /null (404), so the
                    locked placeholder looked like a broken video. */ ""
              }
              ${data?.url ? `<source src="${data.url}" type="video/mp4" />` : ``}
              ${captionTrackHtml}
              </video>
             
              
          </div>
              
          </div>
          </div>`;

              const modalElementStringYouTube = `<div>
        <style>
          :root {
          }
           #audioPlayerContainer-${id} {
            display: flex; 
            justify-content: center;
            align-items: center;
            width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
            margin: 0;
          }
          #starVideoPlayer-${id}-${index} {
            display: none;
            --plyr-color-main: ${style?.brandColor} !important;
              border-radius: ${style?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "desktop") : style?.borderRadius};
              overflow: hidden;
              width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.desktop?.values?.[1] + data?.styles?.dimension?.devices?.desktop?.unit : data?.styles?.width || "100%"};
              margin: ${data?.styles?.margin?.devices?.desktop ? formatSpacingSize(style?.margin, "desktop") : "0px"};
              padding: ${data?.styles?.padding?.devices?.desktop ? formatSpacingSize(style?.padding, "desktop") : "0px"};
            }
            
            #starVideoPlayer-${id}-${index} > .plyr {
                border-radius: ${
                  style?.borderRadius?.devices
                    ? formatSpacingSize(style.borderRadius, "desktop")
                    : style?.borderRadius || "0px"
                };
              }


            #starVideoPlayer-${id}-${index} .plyr__video-embed {
              aspect-ratio: ${svpRatio(data, "desktop")} !important;
            }

            @media (min-width: 768px) and (max-width: 1024px) {
              #audioPlayerContainer-${id} {
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
              }
              #starVideoPlayer-${id}-${index} {
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.tablet?.values?.[1] + data?.styles?.dimension?.devices?.tablet?.unit : data?.styles?.width || "100%"};
              }
              #starVideoPlayer-${id}-${index} .plyr__video-embed {
              aspect-ratio: ${svpRatio(data, "tablet")} !important;
            }
            }
            @media (max-width: 767px) {
              #audioPlayerContainer-${id} {
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.mobile?.values?.[1] + data?.styles?.dimension?.devices?.mobile?.unit : data?.styles?.width || "100%"};
              }
              #starVideoPlayer-${id}-${index} {
                width: ${data?.styles?.dimension?.devices ? data?.styles?.dimension?.devices?.mobile?.values?.[1] + data?.styles?.dimension?.devices?.mobile?.unit : data?.styles?.width || "100%"};
              }
              #starVideoPlayer-${id}-${index} .plyr__video-embed {
              aspect-ratio: ${svpRatio(data, "mobile")} !important;
            }
            }
          </style>
          <div id="audioPlayerContainer-${id}"  style="position: relative;">
          <div
            id="starVideoPlayer-${id}-${index}"
          >
           <div id="player-${id}-${index}" data-plyr-provider="${
             data?.videoType == "youtube" ||
             data?.url?.startsWith("https://youtu") ||
             data?.url?.startsWith("https://www.youtube")
               ? "youtube"
               : "vimeo"
           }" data-plyr-embed-id="${getEmbedId(data?.url)}"></div>
          </div>
          </div>`;

              let videoElement = null;

              if (!data?.url) {
                videoElement = htmlToElement(modalElementString);
              } else if (
                data?.videoType == "youtube" ||
                data?.url?.startsWith("https://www.youtu") ||
                data?.url?.startsWith("https://youtu")
              ) {
                videoElement = htmlToElement(modalElementStringYouTube);
              } else if (
                data?.videoType == "vimeo" ||
                data?.url?.startsWith("https://vimeo") ||
                data?.url?.startsWith("https://player.vimeo.com/video")
              ) {
                videoElement = htmlToElement(modalElementStringYouTube);
              } else {
                videoElement = htmlToElement(modalElementString);
              }

              /* const stylesElement = htmlToElement(styles); */

              item.appendChild(videoElement);
              const options = {
                ...optionsBase,
                poster: data?.poster,
                // Let keyboard shortcuts (space, arrows, f, m, etc.) drive the player
                // even when focus isn't precisely inside it — single product player.
                keyboard: { focused: true, global: true },
              };

              const isYouTubeOrVimeo =
                data?.videoType === "youtube" ||
                data?.videoType === "vimeo" ||
                data?.url?.includes("youtube") ||
                data?.url?.includes("youtu.be") ||
                data?.url?.includes("vimeo");

              if (isYouTubeOrVimeo && options.controls) {
                options.controls = options.controls.filter(
                  (c) => c !== "pip" && c !== "download",
                );
              }
              if (isYouTubeOrVimeo)
                options.fullscreen = window.svpFullscreenConfig(true);

              const shouldResetOnEnd = Boolean(data?.resetOnEnd);

              const attachResetOnEnd = (playerInstance) => {
                if (!shouldResetOnEnd || !playerInstance) {
                  return;
                }

                playerInstance.on("ended", () => {
                  playerInstance.stop();
                  if (playerInstance.elements?.poster) {
                    playerInstance.elements.poster.style.display = "block";
                  }
                });
              };

              const player = new Plyr(`#player-${id}-${index}`, options);

              const plyrWrapper = document.getElementById(
                `starVideoPlayer-${id}-${index}`,
              );

              if (isYouTubeOrVimeo && parsedOptions?.hideEmbedUi) {
                svpApplyHideEmbedUi(player, plyrWrapper);
              }

              // A password-protected video is still LOCKED while the settings
              // API withholds the url (it strips url/poster/password until the
              // password is accepted), so this `player` is an empty <video>
              // placeholder rather than the real video.
              const svpIsLocked =
                !!data?.data?.passwordProtected?.enabled && !data?.url;

              // Report a file this browser cannot decode (see svpWatchMedia) rather
              // than leaving an empty player behind. A locked placeholder has no
              // source at all by design: watching it painted "This video couldn't
              // be played" over the password form (z-index 5 vs 2), leaving the
              // visitor no way to unlock it. It is watched after unlock instead.
              if (!isYouTubeOrVimeo && !svpIsLocked) {
                svpWatchMedia(
                  player?.media ||
                    document.getElementById(`player-${id}-${index}`),
                  plyrWrapper,
                  id,
                );
              }

              // The container is hidden by the stylesheet above and is un-hidden
              // only from Plyr's "ready" event. For a YouTube/Vimeo embed that
              // event waits on the provider's own API script, so anything that
              // stops that script — a blocker, a network policy — used to hide the
              // block permanently with no error. Reveal it regardless after a few
              // seconds; "ready" still does it first on a normal load.
              setTimeout(() => {
                if (plyrWrapper && plyrWrapper.style.display !== "block") {
                  plyrWrapper.style.display = "block";
                  const stuck = item.querySelector(".wrapper");
                  if (stuck) stuck.remove();
                }
              }, 8000);

              const passwordOverlayHtml = `<div id="videoPasswordWrapper-${id}-${index}" style="position: absolute; top:0; left:0; right:0; bottom:0; background: rgba(0,0,0,0.5); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; animation: vpFadeIn 0.4s ease-out forwards;">
              <style>
                #starVideoPlayer-${id}-${index} .plyr__control--overlaid {
                  display: none !important;
                }
                
                @keyframes vpFadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes vpSlideUp { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
                @keyframes vpLockPulse { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
                @keyframes vpSpin { 100% { transform: rotate(360deg); } }
                
                #videoPasswordWrapper-${id}-${index} .password-card {
                  background: rgba(255, 255, 255, 0.98); 
                  padding: 18px 20px; 
                  border-radius: 14px; 
                  box-shadow: 0 18px 38px -12px rgba(0,0,0,0.3); 
                  text-align: center; 
                  max-width: 300px; 
                  width: 90%;
                  animation: vpSlideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                  border: 1px solid rgba(255,255,255,0.4);
                }
                #videoPasswordWrapper-${id}-${index} .lock-icon {
                  width: 36px;
                  height: 36px;
                  background: #eef9f3;
                  border-radius: 50%;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  margin: 0 auto 10px auto;
                  color: #1a8d5a;
                  animation: vpLockPulse 2.5s infinite ease-in-out;
                }
                #videoPasswordWrapper-${id}-${index} .password-card h2 {
                  font-size: 17px; font-weight: 700; font-family: Roboto, sans-serif !important; color: #111827; margin: 0 0 4px 0; letter-spacing: -0.3px;
                }
                #videoPasswordWrapper-${id}-${index} .password-card p.subtitle {
                  font-size: 12px; font-family: Roboto, sans-serif !important; color: #6b7280; margin: 0 0 12px 0; line-height: 1.35;
                }
                #videoPasswordWrapper-${id}-${index} .password-form {
                  display: flex; flex-direction: column; gap: 6px; width: 100%;
                }
                #videoPasswordWrapper-${id}-${index} input {
                  width: 100%; padding: 8px 12px; font-size: 13px; border: 1.5px solid #e5e7eb; border-radius: 8px; outline: none; background: #f9fafb; color: #111827; transition: all 0.3s ease; box-sizing: border-box;
                }
                #videoPasswordWrapper-${id}-${index} input:focus {
                  border-color: #1a8d5a; background: #ffffff; box-shadow: 0 0 0 2.5px rgba(26, 141, 90, 0.15);
                }
                #videoPasswordWrapper-${id}-${index} button {
                  width: 100%; padding: 8px 16px; font-size: 13px; font-weight: 600; background: #1a8d5a; color: #ffffff; border: none; border-radius: 8px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); box-shadow: 0 4px 6px -1px rgba(26, 141, 90, 0.2);
                }
                #videoPasswordWrapper-${id}-${index} button:hover {
                  background: #15734a; transform: translateY(-1px); box-shadow: 0 6px 10px -3px rgba(26, 141, 90, 0.3);
                }
                #videoPasswordWrapper-${id}-${index} button:active {
                  transform: translateY(0); box-shadow: 0 2px 4px -1px rgba(26, 141, 90, 0.2);
                }
                @media (max-width: 480px) {
                  #videoPasswordWrapper-${id}-${index} .password-card {
                    padding: 16px 14px;
                    width: 92%;
                  }
                  #videoPasswordWrapper-${id}-${index} h2 {
                    font-size: 15px;
                  }
                  #videoPasswordWrapper-${id}-${index} .lock-icon {
                    width: 32px; height: 32px; margin-bottom: 8px;
                  }
                }
              </style>
              <div class="password-card">
                <div class="lock-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                </div>
                <h2>${svpEsc(svpPasswordText(data?.data?.passwordProtected, "title"))}</h2>
                <p class="subtitle">${svpEsc(svpT("password_subtitle"))}</p>
                <div class="password-form">
                  <div style="position: relative; width: 100%;">
                    <input type="password" id="videoPasswordInput-${id}-${index}" placeholder="${svpEsc(svpT("password_placeholder"))}" aria-label="${svpEsc(svpT("password_placeholder"))}" style="padding-right: 34px;" />
                    <span id="togglePasswordBtn-${id}-${index}" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #6b7280; cursor: pointer; display: flex; align-items: center; justify-content: center; z-index: 3;" role="button" title="${svpEsc(svpT("password_toggle"))}" aria-label="${svpEsc(svpT("password_toggle"))}">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-icon" id="eyeIcon-${id}-${index}">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="eye-off-icon" id="eyeOffIcon-${id}-${index}" style="display: none;">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                      </svg>
                    </span>
                  </div>
                  <button id="videoPasswordButton-${id}-${index}">${svpEsc(svpPasswordText(data?.data?.passwordProtected, "buttonText"))}</button>
                </div>
                <p id="error-${id}-${index}" style="font-size: 12px; color: #ef4444; margin: 8px 0 0 0; display: none; font-weight: 500;">${svpEsc(svpPasswordText(data?.data?.passwordProtected, "message"))}</p>
              </div>
            </div>`;

              // The unlock handler below names its fetch response `data`, which
              // shadows this record — so anything it still needs from the
              // original settings has to be captured out here under a new name.
              const svpOuterAutoPlay = !!data?.autoPlay;

              window.player = player;
              attachResetOnEnd(player);
              // ── Analytics: record the play ──
              player.on("play", () => {
                if (window.__svpTrackPlay) window.__svpTrackPlay(id);
              });
              // Never track the locked placeholder. HTMLMediaElement.play()
              // fires "play" even when the element has no source, so an
              // autoplaying placeholder logged a play on page load — before the
              // visitor had typed a single character of the password.
              if (window.__svpRegisterWatch && !svpIsLocked)
                window.__svpRegisterWatch(id, player);
              if (window.__svpSyncFullscreenPip)
                window.__svpSyncFullscreenPip(player);
              if (window.__svpKeepCaptionChoice)
                window.__svpKeepCaptionChoice(player);
              player.on("ready", () => {
                // Autoplaying a sourceless placeholder only produced a console
                // error and a phantom "play" event; the real autoplay happens
                // in the unlock handler once the video url arrives.
                if (data?.autoPlay && !svpIsLocked) {
                  // force autoplay-safe state
                  player.muted = true;
                  player.volume = 0;

                  setTimeout(() => {
                    player.play().catch(() => {});
                  }, 500);
                }

                setTimeout(() => {
                  const wrapper = item.querySelector(".wrapper");
                  if (wrapper) wrapper.remove();

                  if (player.elements?.poster && data?.poster) {
                    player.elements.poster.style.backgroundImage = `url(${data?.poster})`;
                    player.elements.poster.style.backgroundSize = "cover";
                    player.elements.poster.style.display = "block";
                  }

                  const container = document.querySelector(
                    `#starVideoPlayer-${id}-${index}`,
                  );
                  if (container) container.style.display = "block";
                }, 500);
              });

              data?.data?.overlay?.enabled
                ? OverlayInit(index, data?.data?.overlay, plyrWrapper)
                : ``;
              data?.data?.watermark?.enabled &&
                watermarkInit(
                  player,
                  data?.data?.watermark?.type == "domain"
                    ? window.__svpShopDomain
                    : data?.data?.watermark?.text,
                  plyrWrapper,
                  data?.data?.watermark?.color || "#ff0000ff",
                );
              data?.data?.passwordProtected?.enabled
                ? passwordProtectedOptionInit(
                    id,
                    index,
                    passwordOverlayHtml,
                    plyrWrapper,
                  )
                : ``;

              document.addEventListener("keydown", (e) => {
                if (
                  e.target.matches(`#videoPasswordInput-${id}-${index}`) &&
                  e.key === "Enter"
                ) {
                  e.preventDefault();
                  document
                    .getElementById(`videoPasswordButton-${id}-${index}`)
                    ?.click();
                }
              });

              document.addEventListener("click", (e) => {
                const toggleBtn = e.target.closest(
                  `#togglePasswordBtn-${id}-${index}`,
                );
                if (toggleBtn) {
                  const passwordInput = document.getElementById(
                    `videoPasswordInput-${id}-${index}`,
                  );
                  const eyeIcon = document.getElementById(
                    `eyeIcon-${id}-${index}`,
                  );
                  const eyeOffIcon = document.getElementById(
                    `eyeOffIcon-${id}-${index}`,
                  );
                  if (passwordInput && passwordInput.type === "password") {
                    passwordInput.type = "text";
                    if (eyeIcon) eyeIcon.style.display = "none";
                    if (eyeOffIcon) eyeOffIcon.style.display = "block";
                  } else if (passwordInput) {
                    passwordInput.type = "password";
                    if (eyeIcon) eyeIcon.style.display = "block";
                    if (eyeOffIcon) eyeOffIcon.style.display = "none";
                  }
                  return;
                }

                if (e.target.matches(`#videoPasswordButton-${id}-${index}`)) {
                  const passwordInput = document.getElementById(
                    `videoPasswordInput-${id}-${index}`,
                  );
                  const errorElement = document.getElementById(
                    `error-${id}-${index}`,
                  );
                  if (errorElement) {
                    errorElement.style.display = "none";
                  }

                  const candidatePasswords = [
                    passwordInput?.value?.trim(),
                  ].filter(Boolean);

                  if (!candidatePasswords.length) {
                    if (errorElement) {
                      errorElement.style.display = "block";
                    }
                    return;
                  }

                  const tryPassword = (passwordIndex = 0) => {
                    const enteredPassword = candidatePasswords[passwordIndex];
                    // No custom headers on purpose. A `Content-Type: application/json`
                    // on a cross-origin GET is not CORS-safelisted, so it forces an
                    // OPTIONS preflight — an extra round trip that fails outright if
                    // anything in front of the app (nginx, a CDN) answers OPTIONS
                    // without CORS headers, and then every password reads as wrong.
                    // A bare GET is a simple request: no preflight, nothing to break.
                    fetch(
                      `https://shopify-video-app.bplugins.com/app/api/video/${id}?password=${encodeURIComponent(enteredPassword)}`,
                      {
                        method: "GET",
                      },
                    )
                      .then((res) => res.json())
                      .then((data) => {
                        if (data?.data?.success) {
                          data.data = svpLocalizeVideo(
                            svpCleanVideo(data.data),
                          );
                          // This response is fetched separately from the main one,
                          // so it needs the same Vimeo normalisation.
                          if (data?.data?.url) {
                            data.data.url = svpNormalizeYouTubeUrl(
                              svpNormalizeVimeoUrl(data.data.url),
                            );
                          }
                          const passwordWrapper = document.getElementById(
                            `videoPasswordWrapper-${id}-${index}`,
                          );
                          if (passwordWrapper) passwordWrapper.remove();

                          const skeletonHtml = `
                        <div class="wrapper">
                          <div class="video-loader" aria-busy="true" aria-label="${svpEsc(svpT("loading_video"))}">
                            <div class="vl-media">
                              <div class="vl-play"><div class="vl-play-btn skel" aria-hidden="true"></div></div>
                              <div class="vl-controls" aria-hidden="true">
                                <div class="vl-row">
                                  <div class="vl-left"><span class="ico skel"></span><div class="vl-progress skel"></div></div>
                                  <div class="vl-right"><div class="vl-time skel"></div><span class="ico skel"></span><span class="ico skel"></span><span class="ico skel"></span></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>`;
                          item.insertAdjacentHTML("afterbegin", skeletonHtml);

                          const videoElement = document.getElementById(
                            `player-${id}-${index}`,
                          );
                          const videoParentElement = document.getElementById(
                            `starVideoPlayer-${id}-${index}`,
                          );
                          videoParentElement.style.height = "auto";
                          videoParentElement.style.display = "none";

                          if (data?.data?.videoType == "html5") {
                            videoElement.src = data?.data?.url;
                            videoElement.setAttribute(
                              "data-poster",
                              data?.data?.poster || "",
                            );
                            // The placeholder was rendered with no <source>, so the
                            // element never ran resource selection; assigning .src
                            // restarts it, and load() makes that explicit rather
                            // than relying on the attribute-change side effect.
                            try {
                              videoElement.load();
                            } catch (e) {}
                            // Now that there is a real file, a codec/404 failure is
                            // worth reporting again.
                            svpWatchMedia(
                              player?.media || videoElement,
                              videoParentElement,
                              id,
                            );
                            // This element was left untracked while it was a locked
                            // placeholder; it reuses the SAME Plyr instance, so bind
                            // it here, now that it finally has a real source.
                            if (window.__svpRegisterWatch)
                              window.__svpRegisterWatch(id, player);

                            setTimeout(() => {
                              const wrapper = item.querySelector(".wrapper");
                              if (wrapper) wrapper.remove();
                              videoParentElement.style.display = "block";
                              if (
                                player.elements?.poster &&
                                data?.data?.poster
                              ) {
                                player.elements.poster.style.backgroundImage = `url(${data?.data?.poster})`;
                                player.elements.poster.style.backgroundSize =
                                  "cover";
                                player.elements.poster.style.display = "block";
                              }
                              // Update download button href if it exists
                              const downloadBtn =
                                videoParentElement.querySelector(
                                  'a[data-plyr="download"]',
                                );
                              if (downloadBtn) {
                                downloadBtn.href = data?.data?.url;
                              }
                            }, 500);
                          } else if (videoParentElement) {
                            videoParentElement.innerHTML = ` <div style="display: none;" id="player-${id}-${index}" data-plyr-provider="${
                              data?.data?.videoType == "youtube" ||
                              data?.data?.url?.startsWith("https://youtu") ||
                              data?.data?.url?.startsWith("https://www.youtube")
                                ? "youtube"
                                : "vimeo"
                            }" data-plyr-embed-id="${getEmbedId(data?.data?.url)}"></div>`;

                            // Unlocked into a YouTube/Vimeo iframe — no native
                            // iOS video fullscreen for those.
                            options.fullscreen =
                              window.svpFullscreenConfig(true);
                            const newPlayer = new Plyr(
                              `#player-${id}-${index}`,
                              options,
                            );

                            if (parsedOptions?.hideEmbedUi) {
                              svpApplyHideEmbedUi(
                                newPlayer,
                                document.getElementById(
                                  `starVideoPlayer-${id}-${index}`,
                                ),
                              );
                            }

                            attachResetOnEnd(newPlayer);
                            // ── Analytics: record the play ──
                            newPlayer.on("play", () => {
                              if (window.__svpTrackPlay)
                                window.__svpTrackPlay(id);
                            });
                            if (window.__svpRegisterWatch)
                              window.__svpRegisterWatch(id, newPlayer);
                            if (window.__svpSyncFullscreenPip)
                              window.__svpSyncFullscreenPip(newPlayer);
                            if (window.__svpKeepCaptionChoice)
                              window.__svpKeepCaptionChoice(newPlayer);
                            newPlayer.on("ready", () => {
                              // `data` here is the unlock response, whose loader
                              // never selects autoPlay — so this was always
                              // undefined and autoplay-after-unlock never fired.
                              if (svpOuterAutoPlay) {
                                // force autoplay-safe state
                                newPlayer.muted = true;
                                newPlayer.volume = 0;

                                setTimeout(() => {
                                  newPlayer.play().catch(() => {});
                                }, 502);
                              }

                              setTimeout(() => {
                                const wrapper = item.querySelector(".wrapper");
                                if (wrapper) wrapper.remove();
                                videoParentElement.style.display = "block";

                                if (
                                  newPlayer.elements?.poster &&
                                  data?.data?.poster
                                ) {
                                  newPlayer.elements.poster.style.backgroundImage = `url(${data?.data?.poster})`;
                                  newPlayer.elements.poster.style.backgroundSize =
                                    "cover";
                                  newPlayer.elements.poster.style.display =
                                    "block";
                                }
                              }, 500);
                            });
                            data?.data?.data?.overlay?.enabled
                              ? OverlayInit(
                                  index,
                                  data?.data?.data?.overlay,
                                  plyrWrapper,
                                )
                              : ``;
                            data?.data?.data?.watermark?.enabled &&
                              watermarkInit(
                                newPlayer,
                                data?.data?.data?.watermark?.type == "domain"
                                  ? window.__svpShopDomain
                                  : data?.data?.data?.watermark?.text,
                                plyrWrapper,
                                data?.data?.data?.watermark?.color ||
                                  "#ff0000ff",
                              );
                          }
                        } else if (
                          passwordIndex + 1 <
                          candidatePasswords.length
                        ) {
                          tryPassword(passwordIndex + 1);
                        } else if (errorElement) {
                          // The server rate-limits guesses (HTTP 429). Say so,
                          // rather than showing "wrong password" for a right one.
                          if (errorElement.dataset.svpMsg === undefined) {
                            errorElement.dataset.svpMsg =
                              errorElement.textContent;
                          }
                          errorElement.textContent = data?.rateLimited
                            ? svpT("password_too_many", {
                                minutes: Math.max(
                                  1,
                                  Math.ceil((data.retryAfter || 60) / 60),
                                ),
                              })
                            : errorElement.dataset.svpMsg;
                          errorElement.style.display = "block";
                          const btn = document.getElementById(
                            `videoPasswordButton-${id}-${index}`,
                          );
                          if (btn) {
                            btn.disabled = false;
                            btn.innerHTML =
                              btn.dataset.originalText || btn.innerHTML;
                            btn.style.opacity = "";
                            btn.style.cursor = "";
                            btn.style.display = "";
                          }
                        }
                      })
                      .catch(() => {
                        if (errorElement) errorElement.style.display = "block";
                        const btn = document.getElementById(
                          `videoPasswordButton-${id}-${index}`,
                        );
                        if (btn) {
                          btn.disabled = false;
                          btn.innerHTML =
                            btn.dataset.originalText || btn.innerHTML;
                          btn.style.opacity = "";
                          btn.style.cursor = "";
                          btn.style.display = "";
                        }
                      });
                  };

                  const submitBtn = document.getElementById(
                    `videoPasswordButton-${id}-${index}`,
                  );
                  if (submitBtn) {
                    submitBtn.dataset.originalText = submitBtn.innerHTML;
                    submitBtn.disabled = true;
                    submitBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation: vpSpin 1s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg> ${svpEsc(svpT("processing"))}`;
                    submitBtn.style.opacity = "0.8";
                    submitBtn.style.cursor = "not-allowed";
                    submitBtn.style.display = "flex";
                    submitBtn.style.alignItems = "center";
                    submitBtn.style.justifyContent = "center";
                    submitBtn.style.gap = "8px";
                  }

                  tryPassword();
                }
              });
            }
          });
        }
      })
      // Nothing handled a failed settings request, so a blocked, offline or
      // erroring fetch left every player stuck on its skeleton loader for good —
      // visually identical to a video that is merely slow, and invisible in the
      // console. Say what happened instead.
      .catch((err) => {
        try {
          console.error(
            "[Video Player by bPlugins] Could not load video settings:",
            err,
          );
        } catch (e) {}
        videoPlyrElement.forEach((el) => {
          svpPlayerMessage(
            el,
            svpT("unavailable_title"),
            svpT("settings_failed_detail"),
          );
        });
      });
  }
};

// Initial run — identical to the previous top-level execution.
window.svpRefresh();

// Auto-detect players added AFTER this point, so no integration code is
// needed on any storefront — single-page apps (React, Next.js, Hydrogen,
// Vue) that swap pages without reloading, lazy-loaded sections, modals and
// tabs all just work. Calling window.svpRefresh() by hand remains available
// but is no longer required.
//
// Safe by construction:
//  • debounced, so a burst of DOM changes triggers at most one pass;
//  • it only calls refresh when an UNINITIALISED player element exists, and
//    svpRefresh() marks every element it handles — so the work refresh itself
//    does to the DOM cannot re-trigger it, and no player is ever duplicated.
if (!window.__svpObserverBound && typeof MutationObserver !== "undefined") {
  window.__svpObserverBound = true;
  try {
    var svpScanPending = null;
    var svpObserver = new MutationObserver(function () {
      if (svpScanPending) return;
      svpScanPending = setTimeout(function () {
        svpScanPending = null;
        try {
          if (
            document.querySelector(
              ".video-plyr-by-bplugins:not([data-svp-init])",
            )
          ) {
            window.svpRefresh();
          }
        } catch (e) {}
      }, 150);
    });
    svpObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  } catch (e) {}
}
