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
    close: "Close",
    play_video: "Play video",
    gallery_count: "{n} of {total}",
    unmute: "Tap to unmute",
    watch_video: "Watch video",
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

// ── Analytics: the shopper's cookie choice ──
// Nothing is stored on the shopper's device or sent for analytics unless
// Shopify's Customer Privacy API says analytics is allowed. It knows the
// store's cookie banner and the rules of the shopper's region, and answers
// yes where no consent is needed. Where there is no such API (a player
// embedded outside a Shopify storefront), there is no answer, so no tracking.
//
// null = not known yet, true / false = the answer.
window.__svpConsent = null;
window.__svpVisitorId = null;

// The visitor id, for unique-play counting. Stored in BOTH a first-party
// cookie and localStorage so it survives page reloads and browsers that clear
// or partition localStorage. A VPN never changes it, so it can't inflate
// unique viewers. Call it only once analytics is allowed.
function svpReadVisitorId() {
  var KEY = "svp_visitor_id";
  var v = null;
  try {
    v = localStorage.getItem(KEY);
  } catch (e) {}
  try {
    if (!v) {
      var m = document.cookie.match(/(?:^|;\s*)svp_visitor_id=([^;]+)/);
      v = m ? decodeURIComponent(m[1]) : null;
    }
  } catch (e) {}
  if (!v) v = "v_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  // Written to both stores, so a missing or expired one is healed.
  try {
    localStorage.setItem(KEY, v);
  } catch (e) {}
  try {
    // ~2 years; first-party, Lax so it rides along on the storefront.
    document.cookie = KEY + "=" + encodeURIComponent(v) + ";path=/;max-age=63072000;SameSite=Lax";
  } catch (e) {}
  return v;
}

function svpForgetVisitorId() {
  try {
    localStorage.removeItem("svp_visitor_id");
  } catch (e) {}
  try {
    document.cookie = "svp_visitor_id=;path=/;max-age=0;SameSite=Lax";
  } catch (e) {}
}

function svpSetConsent(allowed) {
  if (window.__svpConsent === allowed) return;
  window.__svpConsent = allowed;
  var waiting = window.__svpWaiting || [];
  window.__svpWaiting = [];
  if (!allowed) {
    window.__svpVisitorId = null;
    svpForgetVisitorId(); // also one saved before the shopper said no
    return;
  }
  window.__svpVisitorId = svpReadVisitorId();
  waiting.forEach(function (payload) {
    __svpSend(payload, false);
  });
  // Videos already playing are counted from now on.
  Object.keys(window.__svpWatch || {}).forEach(function (key) {
    svpOpenPlay(window.__svpWatch[key]);
  });
}

function svpWatchConsent() {
  var S = window.Shopify;
  if (S && S.designMode) return; // the theme editor is never tracked
  var ask = function () {
    try {
      svpSetConsent(window.Shopify.customerPrivacy.analyticsProcessingAllowed() === true);
    } catch (e) {
      svpSetConsent(false);
    }
  };
  // The shopper answered, or changed, the cookie banner.
  document.addEventListener("visitorConsentCollected", ask);
  if (S && S.customerPrivacy && S.customerPrivacy.analyticsProcessingAllowed) return ask();
  if (!S || typeof S.loadFeatures !== "function") return svpSetConsent(false);
  try {
    S.loadFeatures([{ name: "consent-tracking-api", version: "1.0" }], function (error) {
      if (error) svpSetConsent(false);
      else ask();
    });
  } catch (e) {
    svpSetConsent(false);
  }
}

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
    if (window.__svpNoTrack || window.__svpConsent === false) return;
    if (window.__svpConsent === null) {
      // Kept in memory for the moment it takes to know the shopper's choice.
      window.__svpWaiting = window.__svpWaiting || [];
      if (window.__svpWaiting.length < 20) window.__svpWaiting.push(payload);
      return;
    }
    if ("visitorId" in payload) payload.visitorId = window.__svpVisitorId;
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

// Send the start of an open play, once, when analytics is allowed. A play that
// began before the shopper agreed is counted at that point.
function svpOpenPlay(st) {
  if (window.__svpConsent !== true || !st || !st.playId || st.opened || st.ended) return;
  st.opened = true;
  st.sent = Math.round(st.watched);
  __svpSend(
    {
      videoId: st.videoId,
      visitorId: null, // filled in by __svpSend
      referrer: document.referrer || window.location.href,
      // The page the play happened on (used to attribute plays to the
      // product page vs. a single video player on other pages). In the
      // iframe embed the player runs on a helper URL, so prefer the page
      // that framed it — otherwise every embedded play would be filed
      // against /embed/<id> instead of the real product or landing page.
      pageUrl: window.__svpEmbedParent || window.location.href,
      playId: st.playId,
      watchedSeconds: st.sent,
    },
    false,
  );
}

// Push the current watch total for a play to the server (only if it grew).
// `key` is the per-play watch-state key (the DB videoId for a single player,
// or `videoId::itemIndex` for one item inside a multiple player). The server
// is always told the real DB videoId so it can attribute the play.
window.__svpFlushWatch = function (key, beacon) {
  var st = window.__svpWatch[key];
  if (!st || !st.playId || !st.opened) return;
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
      st.opened = false;
      svpOpenPlay(st);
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

svpWatchConsent();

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
// Players created before this release have no `playerVersion`. They keep the
// storefront behaviour and look they had when they went live: the newer
// defaults (tap-to-pause, a 16:9 fallback ratio, ratio-pinned grid tiles,
// container-hidden controls, the restyled arrows/dots) only apply to players
// created with playerVersion >= 2 (app/routes/pages/index/action.jsx), or —
// for arrows/dots — once the merchant changes a nav option themselves.
var SVP_PLAYER_VERSION = 2;
function svpIsNewPlayer(rec) {
  return !!rec && Number(rec.playerVersion) >= SVP_PLAYER_VERSION;
}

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
    // Old player with no saved ratio: no ratio at all (the browser drops the
    // empty rule), so the video keeps its own shape, exactly as before.
    if (!svpIsNewPlayer(data)) return "";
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
  // Scoped to .svp-tap-pause (set in __svpTapToPause) so an old player on the
  // same page keeps a clickable YouTube/Vimeo frame.
  ".svp-tap-pause.plyr--full-ui.plyr--youtube .plyr__video-embed iframe," +
  ".svp-tap-pause.plyr--full-ui.plyr--vimeo .plyr__video-embed iframe{pointer-events:none!important}" +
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
                use.setAttributeNS(
                  "http://www.w3.org/1999/xlink",
                  "xlink:href",
                  v,
                );
            });
            playSvg.classList.add("svp-icon-play");
            pauseSvg.classList.add("svp-icon-pause");
            playSvg.parentNode.insertBefore(pauseSvg, playSvg.nextSibling);
            big.classList.add("svp-has-pause");
            var i18n = (player.config && player.config.i18n) || {};
            var label = big.querySelector(".plyr__sr-only");
            var syncLabel = function () {
              var txt = player.playing
                ? i18n.pause || "Pause"
                : i18n.play || "Play";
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
      if (container) container.classList.add("svp-tap-pause");
      if (!container || !wrapper || container.__svpTapBound) return;
      container.__svpTapBound = true;

      container.addEventListener(
        "click",
        function (e) {
          if (!player.playing) return;
          var t = e.target;
          if (!(t === container || t === wrapper || wrapper.contains(t)))
            return;
          if (
            t.closest &&
            t.closest(
              "button, a, input, textarea, select, label, .plyr__controls",
            )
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

window.__svpSyncFullscreenPip = function (player, tapToPause) {
  try {
    if (!player) return;
    // Tap-to-pause and the large pause button: new players only
    // (svpIsNewPlayer). Old players keep Plyr's own click-to-pause.
    if (tapToPause && window.__svpTapToPause) window.__svpTapToPause(player);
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

// ── TikTok ───────────────────────────────────────────────────────────────
// Videos imported from TikTok (the media modal's TikTok folder) are stored as
// TikTok's official embed player URL, https://www.tiktok.com/player/v1/<id>,
// and play in that player, not in Plyr: TikTok serves no media file to
// third-party sites. Mirrors tiktokVideoId in app/utils/tiktok.js.
function svpTikTokId(url) {
  if (typeof url !== "string") return null;
  if (!/^(?:https?:\/\/)?(?:[\w-]+\.)?tiktok\.com\//i.test(url.trim())) return null;
  var m =
    url.match(/tiktok\.com\/@[^/?#]+\/video\/(\d{8,25})/i) ||
    url.match(/tiktok\.com\/(?:embed\/v2|embed|player\/v1)\/(\d{8,25})/i) ||
    url.match(/tiktok\.com\/v\/(\d{8,25})/i);
  return m ? m[1] : null;
}

// Plyr has no TikTok provider. This gives Plyr a <video> element whose play,
// pause, seek, mute, time and events are wired to TikTok's official player
// (postMessage API, https://developers.tiktok.com/doc/embed-player), shown in
// an iframe over it. Plyr then runs it like any upload: the merchant's
// controls, colours, popup, stories, products and analytics all apply.
// Same function as app/utils/tiktokPlyr.js; keep the two identical.
function svpTikTokPlyr(PlyrClass, video, options, id) {
  var ORIGIN = "https://www.tiktok.com";
  var opts = Object.assign({}, options);
  // TikTok's player has no volume level, speed, quality, download or
  // picture-in-picture: leave out the buttons that could do nothing.
  var none = ["volume", "settings", "captions", "pip", "airplay", "download"];
  if (Array.isArray(opts.controls)) {
    opts.controls = opts.controls.filter(function (c) {
      return none.indexOf(c) === -1;
    });
  }
  opts.fullscreen = Object.assign({ enabled: true, fallback: true }, opts.fullscreen, {
    iosNative: false,
  });

  var box = null; // clips the iframe to the player's frame
  var frame = null; // the live player, once started
  var cover = null; // TikTok's still cover, until then
  var ready = false;
  var want = false; // playing, or about to
  var ended = false;
  var time = 0;
  var length = 0;
  var muted = !!(opts.muted || video.muted);
  var seekAt = 0;
  var pauseTimer = null;
  var soundTimer = null;

  var fire = function (type) {
    video.dispatchEvent(new Event(type));
  };
  var send = function (type, value) {
    if (!ready || !frame || !frame.contentWindow) return;
    frame.contentWindow.postMessage(
      { "x-tiktok-player": true, type: type, value: value },
      ORIGIN,
    );
  };
  var makeFrame = function (extra) {
    var el = document.createElement("iframe");
    el.setAttribute("allow", "autoplay; encrypted-media; fullscreen");
    el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    el.setAttribute("tabindex", "-1");
    el.title = "TikTok";
    if (!extra) el.loading = "lazy";
    // rel=0 opens a "More videos" panel over the video on every pause; with
    // rel=1 it only shows now and then, on a long one.
    el.src =
      ORIGIN + "/player/v1/" + id +
      "?controls=0&timestamp=0&description=0&music_info=0&rel=1" + (extra || "");
    box.appendChild(el);
    return el;
  };
  // Until it is started, TikTok's player is a still cover that ignores every
  // command, so the first play loads it again with autoplay on.
  var start = function () {
    if (!box || frame) return;
    frame = makeFrame("&autoplay=1" + (muted ? "&muted=1" : ""));
  };
  var setMuted = function (value) {
    muted = !!value;
    send(muted ? "mute" : "unMute");
    fire("volumechange");
  };
  var showCover = function () {
    if (box && !cover) cover = makeFrame("");
    if (cover) cover.style.visibility = "";
    if (frame) frame.style.visibility = "hidden";
  };
  var hideCover = function () {
    if (cover) cover.remove();
    cover = null;
    if (frame) frame.style.visibility = "";
  };
  // The browser refused to start with sound: play muted instead.
  var retryMuted = function () {
    clearTimeout(soundTimer);
    if (!want || muted) return;
    setMuted(true);
    send("play");
  };

  var setLength = function (value) {
    var total = Number(value) || 0;
    if (!total || total === length) return;
    length = total;
    try {
      localStorage.setItem("svp-tt-len-" + id, String(total));
    } catch (err) {}
    fire("durationchange");
    fire("loadedmetadata");
  };
  // TikTok only tells a video's length once its player runs. To show it before
  // the first play, a hidden, muted player runs until it reports the length
  // and is then removed. One at a time on the page, when the video comes into
  // view, and once per video: the length is remembered in the browser.
  var probeLength = function () {
    var queue = (window.__svpTtProbes = window.__svpTtProbes || { list: [], busy: false });
    var next = function () {
      var job = !queue.busy && queue.list.shift();
      if (job) job();
    };
    queue.list.push(function () {
      if (length || frame || !box.isConnected) return next();
      queue.busy = true;
      var probe = makeFrame("&autoplay=1&muted=1");
      probe.style.opacity = "0";
      var timer = null;
      var finish = function () {
        clearTimeout(timer);
        window.removeEventListener("message", listen);
        probe.remove();
        queue.busy = false;
        next();
      };
      var listen = function (e) {
        if (e.source !== probe.contentWindow || e.origin !== ORIGIN) return;
        var msg = e.data;
        if (!msg) return;
        if (msg.type === "onPlayerReady") {
          // Autoplay alone doesn't always start it.
          ["mute", "play"].forEach(function (type) {
            probe.contentWindow.postMessage(
              { "x-tiktok-player": true, type: type },
              ORIGIN,
            );
          });
        }
        if (msg.type !== "onCurrentTime" || !msg.value) return;
        if (!(Number(msg.value.duration) > 0)) return;
        setLength(msg.value.duration);
        finish();
      };
      window.addEventListener("message", listen);
      timer = setTimeout(finish, 10000);
    });
    next();
  };

  var onMessage = function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== ORIGIN) {
      // Removed from the page (popup closed, preview rebuilt).
      if (frame && ready && !frame.isConnected)
        window.removeEventListener("message", onMessage);
      return;
    }
    var msg = e.data;
    if (!msg || !msg["x-tiktok-player"]) return;
    if (msg.type === "onPlayerReady") {
      ready = true;
      if (!ended) hideCover();
      if (muted) send("mute");
      if (time > 0) send("seekTo", time);
      send(want ? "play" : "pause");
      if (want && !muted) soundTimer = setTimeout(retryMuted, 2500);
    } else if (msg.type === "onStateChange") {
      clearTimeout(pauseTimer);
      if (msg.value === 1) {
        clearTimeout(soundTimer);
        if (want) fire("playing");
        else send("pause");
      } else if (msg.value === 3) {
        if (want) fire("waiting");
      } else if (msg.value === 2) {
        // Also sent just before "ended", so wait a moment.
        pauseTimer = setTimeout(function () {
          if (!want) return;
          want = false;
          fire("pause");
        }, 400);
      } else if (msg.value === 0 && want) {
        if (video.loop) {
          time = 0;
          send("seekTo", 0);
          send("play");
          return;
        }
        want = false;
        ended = true;
        time = length;
        // The still again, rather than TikTok's "More videos" screen.
        showCover();
        fire("timeupdate");
        fire("pause");
        fire("ended");
      }
    } else if (msg.type === "onCurrentTime" && msg.value) {
      var now = Number(msg.value.currentTime) || 0;
      setLength(msg.value.duration);
      // A time from before the last seek would make the bar jump back.
      if (ended || (Date.now() - seekAt < 700 && Math.abs(now - time) > 1)) return;
      time = now;
      fire("timeupdate");
      // Load the still for the end ahead of time, out of sight.
      if (!cover && !video.loop && length - now < 5) {
        cover = makeFrame("");
        cover.loading = "eager";
        cover.style.visibility = "hidden";
      }
    } else if (msg.type === "onMute") {
      if (!!msg.value !== muted) {
        muted = !!msg.value;
        fire("volumechange");
      }
    } else if (msg.type === "onPlayerError") {
      if (msg.value && msg.value.errorCode === 3002) retryMuted();
      else if (want) {
        want = false;
        fire("pause");
      }
    }
  };

  var define = function (name, get, set) {
    Object.defineProperty(video, name, {
      configurable: true,
      get: get,
      set: set || function () {},
    });
  };
  define("paused", function () {
    return !want;
  });
  define("ended", function () {
    return ended;
  });
  define("duration", function () {
    return length || NaN;
  });
  define("readyState", function () {
    return length ? 4 : 0;
  });
  define("videoWidth", function () {
    return 1080;
  });
  define("videoHeight", function () {
    return 1920;
  });
  define(
    "currentTime",
    function () {
      return time;
    },
    function (value) {
      time = Math.max(0, Number(value) || 0);
      if (ended) hideCover();
      ended = false;
      seekAt = Date.now();
      send("seekTo", time);
      fire("seeking");
      fire("timeupdate");
      fire("seeked");
    },
  );
  define(
    "muted",
    function () {
      return muted;
    },
    function (value) {
      if (!!value !== muted) setMuted(value);
    },
  );
  define(
    "volume",
    function () {
      return 1;
    },
    function (value) {
      if (Number(value) === 0 && !muted) setMuted(true);
    },
  );
  video.load = function () {};
  video.play = function () {
    if (want) return Promise.resolve();
    if (ended) {
      time = 0;
      send("seekTo", 0);
    }
    want = true;
    ended = false;
    fire("play");
    if (frame) {
      hideCover();
      send("play");
    } else start();
    return Promise.resolve();
  };
  video.pause = function () {
    if (!want) return;
    want = false;
    clearTimeout(soundTimer);
    send("pause");
    fire("pause");
  };
  // There is no media file to report as broken (svpWatchMedia).
  video.__svpWatched = true;

  if (!document.getElementById("svp-tiktok-css")) {
    var style = document.createElement("style");
    style.id = "svp-tiktok-css";
    // The iframe is the largest 9:16 box that fits the frame. With "Hide UI"
    // it is twice as tall (440px taller at least, as TikTok's overlay doesn't
    // shrink with the player): the video stays centred at the same size, while
    // TikTok's name, logo and like buttons land outside the clipped box.
    // With no poster set, Plyr's empty poster must not cover TikTok's still.
    style.textContent =
      ".svp-tt .plyr__video-wrapper{height:100%!important;aspect-ratio:auto!important;padding-bottom:0!important}" +
      ".svp-tt .plyr__video-wrapper>video{display:block;visibility:hidden;width:100%!important;height:auto!important;aspect-ratio:9/16;max-height:100%}" +
      ".svp-tt-box{position:absolute;inset:0;overflow:hidden;background:#000;container-type:size}" +
      ".svp-tt-box iframe{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);border:0;pointer-events:none;" +
      "max-width:none;max-height:none;width:100%;height:100%;width:min(100cqw,56.25cqh);height:min(177.78cqw,100cqh)}" +
      ".svp-hide-embed-ui .svp-tt-box iframe{height:200%;" +
      "height:calc(min(177.78cqw,100cqh) + max(440px,min(177.78cqw,100cqh)))}" +
      ".svp-tt:not(.plyr__poster-enabled) .plyr__poster{display:none!important}";
    document.head.appendChild(style);
  }

  var player = new PlyrClass(video, opts);
  var container = player.elements && player.elements.container;
  var wrapper = video.parentNode;
  if (container) container.classList.add("svp-tt");
  if (wrapper) {
    box = document.createElement("div");
    box.className = "svp-tt-box";
    wrapper.insertBefore(box, video.nextSibling);
    window.addEventListener("message", onMessage);
    if (want) start();
    else {
      showCover();
      var known = 0;
      try {
        known = Number(localStorage.getItem("svp-tt-len-" + id)) || 0;
      } catch (err) {}
      var showsTime = (opts.controls || []).some(function (c) {
        return c === "duration" || c === "current-time" || c === "progress";
      });
      if (known) {
        // After Plyr has built its controls and the page its listeners.
        setTimeout(function () {
          setLength(known);
        }, 0);
      } else if (showsTime && "IntersectionObserver" in window) {
        var seen = new IntersectionObserver(function (entries) {
          if (!entries[entries.length - 1].isIntersecting) return;
          seen.disconnect();
          probeLength();
        });
        seen.observe(box);
      }
    }
  }
  return player;
}

// new Plyr(...) for any player element: TikTok videos go through the adapter.
function svpNewPlyr(selector, options) {
  var el = document.querySelector(selector);
  var id = el && el.getAttribute("data-svp-tiktok");
  if (id) return svpTikTokPlyr(Plyr, el, options, id);
  var player = new Plyr(selector, options);
  svpHls(el, player);
  return player;
}

// Stream a Shopify video in small pieces (HLS), in the quality that fits the
// player and the connection. Only for addresses the settings API ends in
// "#hls". An upgrade, never a requirement: the MP4 loads as usual, and stays
// if the browser has no support (iPhone), the script doesn't load, the
// shopper has already started it, or the stream fails.
function svpHlsUrl(src) {
  var m = /^(https:\/\/cdn\.shopify\.com\/videos\/c\/vp\/([0-9a-f]{32})\/)\2\.[^\/?#]+\.mp4(?:\?[^#]*)?#hls$/.exec(src || "");
  return m ? m[1] + m[2] + ".m3u8" : null;
}

var svpHlsReady = null;
function svpLoadHls() {
  if (!svpHlsReady) {
    svpHlsReady = new Promise(function (resolve) {
      if (window.Hls) return resolve(window.Hls);
      if (!window.__svpHlsSrc || !(window.ManagedMediaSource || window.MediaSource)) return resolve(null);
      var s = document.createElement("script");
      s.src = window.__svpHlsSrc;
      s.async = true;
      s.onload = function () {
        resolve(window.Hls || null);
      };
      s.onerror = function () {
        resolve(null);
      };
      document.head.appendChild(s);
    });
  }
  return svpHlsReady;
}

function svpHls(media, player) {
  if (!media || media.tagName !== "VIDEO" || media.__svpHls) return;
  var source = media.querySelector("source");
  var mp4 = media.getAttribute("src") || (source && source.getAttribute("src")) || "";
  var stream = svpHlsUrl(mp4);
  if (!stream || !("IntersectionObserver" in window)) return;
  media.__svpHls = true;

  var start = function (Hls) {
    if (!Hls || !Hls.isSupported() || !media.isConnected) return;
    if (!media.paused || media.currentTime > 0 || media.autoplay) return;
    var hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 6 });
    hls.on(Hls.Events.ERROR, function (evt, info) {
      if (!info || !info.fatal) return;
      var at = media.currentTime;
      var playing = !media.paused;
      hls.destroy();
      media.src = mp4;
      media.load();
      if (at) media.currentTime = at;
      if (playing) {
        var p = media.play();
        if (p && p.catch) p.catch(function () {});
      }
    });
    // Little is loaded ahead until someone watches.
    media.addEventListener(
      "play",
      function () {
        hls.config.maxBufferLength = 30;
      },
      { once: true },
    );
    // The download button would otherwise link to the stream's blob: address.
    player.download = mp4.replace(/#hls$/, "");
    hls.loadSource(stream);
    hls.attachMedia(media);
  };
  var near = new IntersectionObserver(
    function (entries) {
      if (!entries[entries.length - 1].isIntersecting) return;
      near.disconnect();
      svpLoadHls().then(start);
    },
    { rootMargin: "300px" },
  );
  // The player around it: the <video> itself can be hidden at first.
  near.observe(media.closest(".plyr") || media);
}

// Analytics for the Instagram embed: its player sends no
// play event a third-party page can rely on, so a play is counted when the
// shopper first taps/clicks into the embed (focus moves into the
// cross-origin iframe and the page gets "blur"). A tiny stand-in for Plyr's
// .on() lets __svpRegisterWatch record it like any other play; watch time
// isn't measurable for embeds.
function svpTrackEmbedPlays(item, id) {
  var handlers = {};
  var shim = {
    currentTime: 0,
    on: function (evt, fn) {
      (handlers[evt] = handlers[evt] || []).push(fn);
    },
  };
  if (window.__svpRegisterWatch) window.__svpRegisterWatch(id, shim);
  var onBlur = function () {
    var frame = item.querySelector("iframe");
    if (!frame || document.activeElement !== frame) return;
    window.removeEventListener("blur", onBlur);
    (handlers.play || []).forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  };
  window.addEventListener("blur", onBlur);
}

// ── Instagram ────────────────────────────────────────────────────────────
// Videos imported from Instagram are stored as Instagram's official embed,
// https://www.instagram.com/p/<shortcode>/embed/, and play in it. Mirrors
// instagramShortcode in app/utils/instagram.js.
function svpInstagramCode(url) {
  if (typeof url !== "string") return null;
  if (!/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\//i.test(url.trim())) return null;
  var m = url.match(/instagram\.com\/(?:[^/?#]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})(?:[/?#]|$)/i);
  return m ? m[1] : null;
}

/**
 * Showing only the video of Instagram's embed. The embed is a whole post: a
 * 54px bar, the video, then rows that vary (likes, "View more", …). It only
 * reports its total height, so it is measured at two widths: the bars don't
 * depend on the width, so the difference gives the video's exact shape.
 *
 * instagramProbe(update) → { heard(height), stop() }; `update(width, area)`
 * says how wide to lay the embed out and the video area's height ÷ width:
 * undefined = still measuring, null = not a video post.
 * Mirrors instagramProbe / instagramCrop in app/utils/instagram.js.
 */
function svpInstagramProbe(update) {
  var WIDE = 600;
  var NARROW = 400;
  var wide = 0; // height at WIDE, once it settled
  var tries = 0;
  var done = false;
  var timer = null;
  var finish = function (area) {
    done = true;
    clearTimeout(timer);
    update(NARROW, area);
  };
  var valid = function (area) {
    return area >= 0.4 && area <= 1.27;
  };
  var compare = function (narrow) {
    var area = (wide - narrow) / (WIDE - NARROW);
    var rest = narrow - 54 - NARROW * area;
    if (valid(area) && rest > 30 && rest < 260) {
      // Whole pixels: 1.245 is Instagram's 4:5 limit, 0.995 a square.
      if (Math.abs(area - 1.25) < 0.015) area = 1.25;
      if (Math.abs(area - 1) < 0.015) area = 1;
      return finish(area);
    }
    // Measured while it was still loading: once more, else not a video.
    if (++tries > 2) return finish(null);
    wide = 0;
    update(WIDE, undefined);
  };
  return {
    heard: function (height) {
      if (done) return;
      clearTimeout(timer);
      if (!wide) {
        timer = setTimeout(function () {
          wide = height;
          update(NARROW, undefined);
          // No answer at the other width: estimate from the usual rows.
          timer = setTimeout(function () {
            var area = (wide - 208) / WIDE;
            finish(valid(area) ? area : null);
          }, 3000);
        }, 250);
      } else {
        timer = setTimeout(function () {
          compare(height);
        }, 250);
      }
    },
    stop: function () {
      done = true;
      clearTimeout(timer);
    },
  };
}

/**
 * Where to put the embed, laid out `width` wide, in a player of boxW × boxH
 * so only the video shows. `area` is from instagramProbe (4:5 until known);
 * `real` is the video's own height ÷ width where its cover tells it.
 * Null: show the embed as it is.
 */
function svpInstagramCrop(boxW, boxH, width, area, real) {
  if (area === undefined) area = 1.25;
  if (!(boxW > 0 && boxH > 0) || !area) return null;
  // Taller videos sit in a 4:5 area with black sides: clip those too. Without
  // the real shape, only as far as the player is narrow enough.
  var shape = area;
  if (area > 1.24) {
    shape = real > 1.24 ? Math.min(real, 2.2) : Math.min(16 / 9, Math.max(area, boxH / boxW));
  }
  var w = Math.min(boxW, boxH / shape);
  var h = w * shape;
  // A hair larger, so no line of the bars shows at the edges.
  var scale = (h + 2) / (width * area);
  return {
    clip: { left: (boxW - w) / 2, top: (boxH - h) / 2, width: w, height: h },
    frame: {
      width: width,
      height: 54 + width * area,
      left: (w - width * scale) / 2,
      top: -54 * scale - 1,
      scale: scale,
    },
  };
}

var svpInstagramCount = 0;

/**
 * What lies over the poster until the video plays: our large play button and
 * control bar, with only the controls that work on an embed we can't drive.
 * `show` says which the merchant turned on. Taps go through to the embed,
 * except on the full-screen button. Mirrors instagramCoverHtml.
 */
function svpInstagramCoverHtml(show) {
  var svg = function (body) {
    return '<svg viewBox="0 0 18 18" focusable="false">' + body + "</svg>";
  };
  var play = svg(
    '<path d="M15.562 8.1L3.87.225c-.818-.562-1.87 0-1.87.9v15.75c0 .9 1.052 1.462 1.87.9L15.563 9.9c.584-.45.584-1.35 0-1.8z"/>',
  );
  var bar = "";
  if (show.play) {
    bar += '<span class="plyr__controls__item plyr__control" aria-hidden="true">' + play + "</span>";
  }
  if (show.progress) {
    bar +=
      '<div class="plyr__controls__item plyr__progress__container" aria-hidden="true"><div class="plyr__progress">' +
      '<input type="range" min="0" max="100" value="0" tabindex="-1" disabled style="--value:0%"></div></div>';
  }
  if (show.duration) {
    bar += '<div class="plyr__controls__item plyr__time plyr__time--duration" style="display:none"></div>';
  }
  if (show.fullscreen) {
    bar +=
      '<button type="button" class="plyr__controls__item plyr__control" data-plyr="fullscreen" style="pointer-events:auto">' +
      svg('<path d="M10 3h3.6l-4 4L11 8.4l4-4V8h2V1h-7zM7 9.6l-4 4V10H1v7h7v-2H4.4l4-4z"/>') +
      "</button>";
  }
  return (
    (show.button
      ? '<span class="plyr__control plyr__control--overlaid" style="display:block" aria-hidden="true">' + play + "</span>"
      : "") + (bar ? '<div class="plyr__controls">' + bar + "</div>" : "")
  );
}

/**
 * While the cover is up the embed lies invisible under the whole player, so
 * a tap anywhere (also beside a narrow video) lands on Instagram's video and
 * starts it. Mirrors instagramUnderCover.
 */
function svpInstagramUnderCover(boxW, boxH, width, area) {
  if (area === undefined) area = 1.25;
  if (!(boxW > 0 && boxH > 0) || !area) return null;
  var scale = Math.max(boxW / width, boxH / (width * area));
  return {
    clip: { left: 0, top: 0, width: boxW, height: boxH },
    frame: {
      width: width,
      height: 54 + width * area,
      left: (boxW - width * scale) / 2,
      top: (boxH - width * area * scale) / 2 - 54 * scale,
      scale: scale,
    },
  };
}

/**
 * The control bar while Instagram's video plays. The embed can't be driven,
 * but a tap on it pauses or resumes the video, so our pause button lets taps
 * through, and each tap is known by the embed taking the focus (the caller
 * reports it with tap() and gives the focus back). The progress is a clock
 * between those taps: close, not exact, when the network is slow.
 *
 * The bar is as wide as the player, as for the other videos. Taps only reach
 * Instagram where its video is, so beside a narrow video there is no pause
 * button in the bar: the large one, on the video, does it.
 *
 * opts: { show, replay(), labels: { replay, enter, exit } }.
 * Returns { tap, place(clip | null, boxWidth), length(seconds), reset,
 * fullscreen(), canFullscreen, destroy }.
 */
function svpInstagramPlayBar(box, opts) {
  var show = opts.show || {};
  var labels = opts.labels || {};
  var doc = box.ownerDocument;
  var win = doc.defaultView;
  var svg = function (d) {
    return '<svg viewBox="0 0 18 18" focusable="false"><path d="' + d + '"/></svg>';
  };
  var PLAY = "M15.562 8.1L3.87.225c-.818-.562-1.87 0-1.87.9v15.75c0 .9 1.052 1.462 1.87.9L15.563 9.9c.584-.45.584-1.35 0-1.8z";
  var PAUSE = "M6 1H3c-.6 0-1 .4-1 1v14c0 .6.4 1 1 1h3c.6 0 1-.4 1-1V2c0-.6-.4-1-1-1zm6 0c-.6 0-1 .4-1 1v14c0 .6.4 1 1 1h3c.6 0 1-.4 1-1V2c0-.6-.4-1-1-1h-3z";
  var ENTER = "M10 3h3.6l-4 4L11 8.4l4-4V8h2V1h-7zM7 9.6l-4 4V10H1v7h7v-2H4.4l4-4z";
  var EXIT = "M1 12h3.6l-4 4L2 17.4l4-4V17h2v-7H1zM16 .6l-4 4V1h-2v7h7V6h-3.6l4-4z";
  var clock = function (n) {
    var s = Math.floor(n);
    var two = function (v) {
      return (v < 10 ? "0" : "") + v;
    };
    var h = Math.floor(s / 3600);
    return (h ? h + ":" : "") + two(Math.floor((s % 3600) / 60)) + ":" + two(s % 60);
  };
  // Where the browser offers no full screen (iPhone, the Shopify admin), the
  // player fills the page instead, like Plyr's fallback. A transformed parent
  // (a carousel) would keep it inside, so not there.
  var request = box.requestFullscreen || box.webkitRequestFullscreen;
  var native = !!(request && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled));
  var filled = null;
  var fsOn = function () {
    return doc.fullscreenElement || doc.webkitFullscreenElement || (filled !== null ? box : null);
  };
  var canFill = function () {
    for (var p = box.parentElement; p; p = p.parentElement) {
      var c = win.getComputedStyle(p);
      if ((c.transform !== "none" && c.transform !== "matrix(1, 0, 0, 1, 0, 0)") || c.filter !== "none") return false;
    }
    return true;
  };
  var canFs = !!show.fullscreen && (native || canFill());

  var el = doc.createElement("div");
  // No box of its own over the embed: Chrome then loses taps.
  el.className = "svp-ig-bar plyr plyr--full-ui plyr--video plyr--fullscreen-enabled";
  el.style.cssText = "position:absolute;z-index:2;left:0;right:0;bottom:0;height:0;min-width:0;background:none;pointer-events:none;overflow:visible;display:none;";
  el.innerHTML =
    '<div class="plyr__controls" style="transition:opacity .3s,transform .3s">' +
    (show.play ? '<button type="button" class="plyr__controls__item plyr__control" data-ig="play" tabindex="-1"></button>' : "") +
    (show.progress
      ? '<div class="plyr__controls__item plyr__progress__container" data-ig="progress" aria-hidden="true"><div class="plyr__progress">' +
        '<input type="range" min="0" max="100" step="0.01" value="0" tabindex="-1" disabled></div></div>'
      : "") +
    (show.currentTime ? '<div class="plyr__controls__item plyr__time plyr__time--current" data-ig="now" aria-hidden="true"></div>' : "") +
    (show.duration ? '<div class="plyr__controls__item plyr__time plyr__time--duration" data-ig="time" aria-hidden="true"></div>' : "") +
    (canFs
      ? '<button type="button" class="plyr__controls__item plyr__control" data-plyr="fullscreen" style="pointer-events:auto;margin-left:auto"></button>'
      : "") +
    "</div>";
  box.appendChild(el);
  var mid = doc.createElement("div");
  mid.className = "svp-ig-mid plyr plyr--full-ui plyr--video";
  mid.style.cssText = "position:absolute;z-index:2;width:0;height:0;min-width:0;background:none;pointer-events:none;overflow:visible;display:none;";
  mid.innerHTML = '<button type="button" class="plyr__control plyr__control--overlaid" style="display:block;transition:opacity .3s"></button>';
  box.appendChild(mid);
  var midEl = mid.firstChild;
  var part = function (name) {
    return el.querySelector('[data-ig="' + name + '"]');
  };
  var controls = el.firstChild;
  var playEl = part("play");
  var progressEl = part("progress");
  var nowEl = part("now");
  var timeEl = part("time");
  var fsEl = el.querySelector('[data-plyr="fullscreen"]');
  var hovers = !!(win.matchMedia && win.matchMedia("(hover: hover)").matches);

  var started = false;
  var running = false;
  var ended = false;
  var total = 0;
  var played = 0;
  var since = 0;
  var clip = null;
  var wide = false;
  var hover = false;
  var tapped = 0;
  var timer = null;
  var icon = "";

  var draw = function () {
    var now = Date.now();
    var at = played + (running ? (now - since) / 1000 : 0);
    if (running && total && at >= total) {
      running = false;
      ended = true;
      played = at = total;
    }
    el.style.display = mid.style.display = started && clip ? "" : "none";
    if (!started) return;
    var visible = !running || hover || now - tapped < 3000;
    controls.style.opacity = visible ? "1" : "0";
    controls.style.transform = visible ? "" : "translateY(100%)";
    var next = ended ? "replay" : running ? "pause" : "play";
    if (icon !== next) {
      icon = next;
      [playEl, midEl].forEach(function (b) {
        if (!b) return;
        b.innerHTML = svg(running ? PAUSE : PLAY);
        // Once it has ended, a tap on the embed would open Instagram.
        b.style.pointerEvents = ended ? "auto" : "none";
        b.tabIndex = ended ? 0 : -1;
        if (ended) b.setAttribute("aria-label", labels.replay || "Restart");
        b[ended ? "removeAttribute" : "setAttribute"]("aria-hidden", "true");
      });
    }
    if (playEl) playEl.style.display = wide || ended ? "" : "none";
    midEl.style.opacity = (wide ? show.button && !running : (show.button || show.play) && visible) ? "1" : "0";
    // Without the length there is nothing to measure against.
    if (progressEl) {
      progressEl.style.visibility = total ? "" : "hidden";
      var input = progressEl.querySelector("input");
      input.value = total ? (at / total) * 100 : 0;
      input.style.setProperty("--value", (total ? (at / total) * 100 : 0) + "%");
    }
    if (nowEl) nowEl.textContent = clock(total ? Math.min(at, total) : at);
    if (timeEl) {
      timeEl.style.display = total ? "" : "none";
      timeEl.textContent = clock(Math.round(total));
    }
    if (!running && timer) {
      win.clearInterval(timer);
      timer = null;
    }
  };
  var run = function () {
    if (!timer) timer = win.setInterval(draw, 250);
    draw();
  };
  var onEnter = function () {
    hover = hovers;
    draw();
  };
  var onLeave = function () {
    hover = false;
    draw();
  };
  var onFs = function () {
    if (!fsEl) return;
    var on = fsOn() === box;
    fsEl.innerHTML = svg(on ? EXIT : ENTER);
    fsEl.setAttribute("aria-label", (on ? labels.exit : labels.enter) || "Fullscreen");
  };
  box.addEventListener("mouseenter", onEnter);
  box.addEventListener("mouseleave", onLeave);
  doc.addEventListener("fullscreenchange", onFs);
  doc.addEventListener("webkitfullscreenchange", onFs);
  onFs();
  [playEl, midEl].forEach(function (b) {
    if (!b) return;
    b.addEventListener("click", function () {
      if (ended) opts.replay();
    });
  });
  var fill = function (on) {
    if (on === (filled !== null)) return;
    if (on) {
      filled = box.style.cssText;
      box.style.cssText += ";position:fixed;inset:0;width:100%;height:100%;max-width:none;margin:0;border-radius:0;aspect-ratio:auto;z-index:2147483000;";
    } else {
      box.style.cssText = filled;
      filled = null;
    }
    onFs();
  };
  var fullscreen = function () {
    if (!native) return fill(filled === null);
    var p = fsOn() ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc) : request.call(box);
    if (p && p.catch) p.catch(function () {});
  };
  var onEsc = function (e) {
    if (e.key === "Escape") fill(false);
  };
  doc.addEventListener("keydown", onEsc);
  if (fsEl) fsEl.addEventListener("click", fullscreen);

  return {
    tap: function () {
      if (ended) return;
      var now = Date.now();
      if (running) played += (now - since) / 1000;
      running = !running;
      started = true;
      since = tapped = now;
      run();
    },
    place: function (c, boxWidth) {
      clip = c;
      if (c) {
        wide = c.width >= boxWidth - 16;
        mid.style.left = c.left + c.width / 2 + "px";
        mid.style.top = c.top + c.height / 2 + "px";
      }
      draw();
    },
    fullscreen: fullscreen,
    canFullscreen: canFs,
    length: function (s) {
      total = Number(s) || 0;
      draw();
    },
    reset: function () {
      started = running = ended = false;
      played = 0;
      icon = "";
      if (timer) win.clearInterval(timer);
      timer = null;
      draw();
    },
    destroy: function () {
      if (timer) win.clearInterval(timer);
      box.removeEventListener("mouseenter", onEnter);
      box.removeEventListener("mouseleave", onLeave);
      doc.removeEventListener("fullscreenchange", onFs);
      doc.removeEventListener("webkitfullscreenchange", onFs);
      doc.removeEventListener("keydown", onEsc);
      fill(false);
      mid.remove();
      el.remove();
    },
  };
}

/**
 * Tells taps on `frame` apart: call the result whenever the embed has the
 * focus. "tap": a new one; the focus is then given back, so that the next is
 * seen too. "miss": Chrome gave the tap to this page instead (it can, with
 * several embeds on it), so the video did nothing. "key": someone got there
 * with the Tab key, and keeps the focus.
 */
function svpInstagramTaps(frame) {
  var doc = frame.ownerDocument;
  var win = doc.defaultView;
  var tabbed = 0;
  var missed = 0;
  var kept = false;
  var busy = false;
  var onDown = function (e) {
    if (e.target === frame) missed = Date.now();
  };
  var onKey = function (e) {
    if (e.key === "Tab") tabbed = Date.now();
  };
  var onFocus = function () {
    kept = false;
  };
  doc.addEventListener("keydown", onKey, true);
  doc.addEventListener("pointerdown", onDown, true);
  win.addEventListener("focus", onFocus);
  return {
    seen: function () {
      if (kept || busy) return "";
      if (Date.now() - tabbed < 1000) {
        kept = true;
        return "key";
      }
      busy = true;
      win.setTimeout(function () {
        busy = false;
        if (doc.activeElement === frame) {
          frame.blur();
          win.focus();
        }
      }, 0);
      if (Date.now() - missed > 700) return "tap";
      missed = 0;
      return "miss";
    },
    destroy: function () {
      doc.removeEventListener("keydown", onKey, true);
      doc.removeEventListener("pointerdown", onDown, true);
      win.removeEventListener("focus", onFocus);
    },
  };
}

// Which controls the merchant turned on, from the saved map ({ playLarge: true,
// … }, per device when set) of a single player.
function svpInstagramControls(data) {
  var w = window.innerWidth;
  var dev = w >= 1024 ? "desktop" : w >= 768 ? "tablet" : "mobile";
  var by = data && data.data && data.data.controlsByDevice;
  var c = (by && by[dev]) || (data && data.controls);
  if (!c || typeof c !== "object") c = {};
  var on = function (key, name) {
    var list = Array.isArray(c) ? c : Array.isArray(c.controls) ? c.controls : null;
    return list ? list.indexOf(name) !== -1 : c[key] !== false;
  };
  return {
    button: on("playLarge", "play-large"),
    play: on("play", "play"),
    progress: on("progress", "progress"),
    currentTime: on("currentTime", "current-time"),
    duration: on("duration", "duration"),
    fullscreen: on("fullscreen", "fullscreen"),
  };
}

function svpRenderInstagram(item, data, id) {
  var code = svpInstagramCode(data && data.url);
  if (!code) return false;
  var styles = (data && data.styles) || {};
  var radius = typeof styles.borderRadius === "string" ? styles.borderRadius : "8px";
  var cls = "svp-instagram-" + ++svpInstagramCount;
  // The player's own width and ratio, per device (like every other video).
  var size = function (device) {
    var devices = (styles.dimension && styles.dimension.devices) || {};
    var d = devices[device] || devices.desktop;
    var width = d && d.values && parseFloat(d.values[1]) > 0 ? d.values[1] + (d.unit || "%") : "100%";
    var ratio = svpRatio(data, device, "/");
    return (
      "width:" + svpCssValue(width) + ";aspect-ratio:" + (ratio || "9/16") +
      ";max-width:" + (ratio ? "100%" : "min(100%,420px)")
    );
  };
  item.innerHTML =
    "<style>." + cls + "{" + size("desktop") + "}" +
    "@media (max-width:1023px){." + cls + "{" + size("tablet") + "}}" +
    "@media (max-width:767px){." + cls + "{" + size("mobile") + "}}</style>" +
    '<div class="svp-instagram ' + cls + '" style="position:relative;overflow:hidden;margin:0 auto;background:#000;border-radius:' +
    svpEsc(svpCssValue(radius)) + ';"></div>';
  var box = item.querySelector(".svp-instagram");
  if (styles.brandColor) box.style.setProperty("--plyr-color-main", svpCssValue(styles.brandColor));
  svpInstagramMount(box, code, {
    title: data.title,
    poster: data.poster,
    show: svpInstagramControls(data),
  });
  svpTrackEmbedPlays(item, id);
  return true;
}

// Calls `fn` when the shopper taps into an embed: the only sign of a play.
// Focus moving from one embed to another fires no event on this page, so it
// is looked up for as long as an embed has the focus.
var svpEmbedFocus = [];
function svpOnEmbedFocus(frame, fn) {
  if (!svpEmbedFocus.length) {
    var timer = null;
    var check = function () {
      var el = document.activeElement;
      if (!el || el.tagName !== "IFRAME") {
        clearInterval(timer);
        timer = null;
        return;
      }
      svpEmbedFocus.forEach(function (w) {
        if (w.frame === el) w.fn();
      });
    };
    window.addEventListener("blur", function () {
      setTimeout(check, 0);
      if (!timer) timer = setInterval(check, 300);
    });
  }
  svpEmbedFocus.push({ frame: frame, fn: fn });
}

// Fill `box` (positioned, with a size of its own) with the video of an
// Instagram post. With a poster, it looks like the other players until it
// plays: the poster and our own large play button lie over Instagram's, and
// taps go through them to the embed. opts: { title, poster, show }.
// Returns { frame, cover(show) }.
function svpInstagramMount(box, code, opts) {
  var title = opts.title;
  var poster = svpSafeUrl(opts.poster || "");
  var image = poster ? "background-image:url('" + poster + "');" : "";
  box.innerHTML =
    // The poster, blurred, fills the space beside the video.
    (poster
      ? '<div class="svp-ig-blur" style="position:absolute;inset:-24px;pointer-events:none;background-color:#000;' + svpEsc(image) +
        'background-size:cover;background-position:center;filter:blur(18px) brightness(.45);"></div>'
      : "") +
    '<div class="svp-ig-clip" style="position:absolute;overflow:hidden;">' +
    '<iframe src="https://www.instagram.com/p/' + svpEsc(code) + '/embed/" title="' + svpEsc(title || svpT("video")) +
    '" style="position:absolute;display:block;max-width:none;border:0;background:#000;transform-origin:0 0;" scrolling="no" ' +
    'allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" ' +
    "allowfullscreen></iframe></div>" +
    (poster
      ? '<div class="svp-ig-cover plyr plyr--full-ui plyr--video" style="position:absolute;inset:0;z-index:2;min-width:0;height:auto;background:none;pointer-events:none;">' +
        '<div style="position:absolute;' + svpEsc(image) + 'background-size:cover;background-position:center;"></div>' +
        svpInstagramCoverHtml(opts.show || {}) +
        "</div>"
      : "");
  var clip = box.querySelector(".svp-ig-clip");
  var frame = clip.firstElementChild;
  var coverEl = box.querySelector(".svp-ig-cover");
  var blur = box.querySelector(".svp-ig-blur");
  box.style.isolation = "isolate";
  var covered = !!coverEl;
  var cover = function (show) {
    covered = show && !!coverEl;
    if (show && bar) bar.reset();
    if (coverEl) coverEl.style.display = covered ? "" : "none";
    layout();
  };
  // The bar while it plays, unless every control is off.
  var show = opts.show || {};
  var bar = show.play || show.progress || show.duration || show.fullscreen
    ? svpInstagramPlayBar(box, {
        show: show,
        labels: {
          replay: svpT("plyr_restart"),
          enter: svpT("plyr_enter_fullscreen"),
          exit: svpT("plyr_exit_fullscreen"),
        },
        replay: function () {
          if (opts.onReplay) return opts.onReplay();
          frame.src = frame.src;
          cover(true);
        },
      })
    : null;
  var taps = svpInstagramTaps(frame);
  if (coverEl) svpInstagramBar(box, coverEl, poster, code, bar);
  var real = 0;
  var width = 600;
  var area;
  var layout = function () {
    var bw = box.clientWidth;
    var bh = box.clientHeight;
    if (!bw || !bh) return;
    var c = svpInstagramCrop(bw, bh, width, area, real);
    // Not a video post: the embed as it is, scrollable.
    frame.setAttribute("scrolling", c ? "no" : "yes");
    var a = c ? c.clip : { left: 0, top: 0, width: bw, height: bh };
    var f = c ? c.frame : { left: 0, top: 0, width: bw, height: bh, scale: 1 };
    // A removed post: no cover, so Instagram's message shows.
    if (!c && coverEl) coverEl.style.display = "none";
    var u = c && covered ? svpInstagramUnderCover(bw, bh, width, area) : null;
    // The blur covers the embed until it plays. The embed itself must stay
    // opaque: Chrome loses taps on a transparent iframe in a rounded box.
    if (blur) blur.style.zIndex = u ? 1 : 0;
    if (bar) bar.place(c && !covered ? a : null, bw);
    ["left", "top", "width", "height"].forEach(function (k) {
      clip.style[k] = (u ? u.clip : a)[k] + "px";
      frame.style[k] = (u ? u.frame : f)[k] + "px";
      if (coverEl) coverEl.firstElementChild.style[k] = a[k] + "px";
    });
    frame.style.transform = "scale(" + (u ? u.frame : f).scale + ")";
  };
  var probe = svpInstagramProbe(function (w, a) {
    width = w;
    area = a;
    layout();
  });
  layout();
  // After the click is through: moving the embed under a pressed button
  // would lose it (INSTAGRAM_START_MS).
  var starting = null;
  svpOnEmbedFocus(frame, function () {
    if (area === null) return cover(false); // not a video: leave it alone
    var seen = taps.seen();
    if (bar && seen === "tap") bar.tap();
    if (!covered || starting || !seen || seen === "miss") return;
    starting = setTimeout(function () {
      starting = null;
      cover(false);
    }, 400);
  });
  // Covers from our own route are the video's, in its real shape.
  if (/\/instagram\/thumb\/\d+$/.test(poster)) {
    var img = new Image();
    img.onload = function () {
      real = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0;
      layout();
    };
    img.src = poster;
  }
  if (typeof ResizeObserver === "function") new ResizeObserver(layout).observe(box);
  else window.addEventListener("resize", layout);
  window.addEventListener("message", function (e) {
    if (e.source !== frame.contentWindow) return;
    if (!/^https:\/\/www\.instagram\.com$/.test(e.origin)) return;
    var msg = e.data;
    if (typeof msg === "string") {
      try {
        msg = JSON.parse(msg);
      } catch (err) {
        return;
      }
    }
    var h = msg && msg.type === "MEASURE" && msg.details && Number(msg.details.height);
    if (!(h > 100 && h < 3000)) return;
    probe.heard(h);
  });
  return { frame: frame, cover: cover };
}

// An Instagram video as one tile of a multiple player. The embed can't be
// controlled, so this stands in for the tile's Plyr: a tap into the embed
// counts as "play", and "pause" (another tile started, the carousel moved on)
// reloads the embed, which is the only way to stop it.
// The two live parts of the cover's bar: full screen and the video's length.
function svpInstagramBar(box, coverEl, poster, code, playBar) {
  var fs = coverEl.querySelector('[data-plyr="fullscreen"]');
  if (fs && playBar && playBar.canFullscreen) {
    coverEl.classList.add("plyr--fullscreen-enabled");
    fs.setAttribute("aria-label", svpT("plyr_enter_fullscreen"));
    fs.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      playBar.fullscreen();
    });
  }
  var time = coverEl.querySelector(".plyr__time--duration");
  if (!(time || playBar) || !/\/instagram\/thumb\/\d+$/.test(poster)) return;
  fetch(poster.replace(/\/thumb\/\d+$/, "/length/" + code))
    .then(function (res) {
      return res.ok ? res.json() : null;
    })
    .then(function (body) {
      var s = Math.round(Number(body && body.seconds) || 0);
      if (!s) return;
      if (playBar) playBar.length(Number(body.seconds));
      if (!time) return;
      var two = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
      var h = Math.floor(s / 3600);
      time.textContent = (h ? h + ":" : "") + two(Math.floor((s % 3600) / 60)) + ":" + two(s % 60);
      time.style.display = "";
    })
    .catch(function () {});
}

function svpInstagramTile(wrap, code, opts) {
  var box = document.createElement("div");
  box.className = "svp-instagram";
  box.style.cssText = "position:relative;overflow:hidden;width:100%;height:100%;background:#000;";
  wrap.appendChild(box);
  opts.onReplay = function () {
    tile.pause();
  };
  var embed = svpInstagramMount(box, code, opts);
  var frame = embed.frame;
  var handlers = {};
  var tile = {
    playing: false,
    currentTime: 0,
    muted: true,
    elements: { container: box },
    on: function (evt, fn) {
      (handlers[evt] = handlers[evt] || []).push(fn);
    },
    play: function () {},
    pause: function () {
      if (!tile.playing) return;
      tile.playing = false;
      if (document.activeElement === frame) frame.blur();
      frame.src = frame.src;
      embed.cover(true);
    },
  };
  svpOnEmbedFocus(frame, function () {
    if (tile.playing) return;
    tile.playing = true;
    (handlers.play || []).forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  });
  return tile;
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

// The password screen's accent colours, taken from the player's brand colour
// on every player, old and new (the merchant asked for this explicitly). The
// stock green is only the fallback when no brand colour is set.
var SVP_PW_STOCK = {
  accent: "#1a8d5a",
  hover: "#15734a",
  tint: "#eef9f3",
  ring: "rgba(26, 141, 90, 0.15)",
  shadow: "rgba(26, 141, 90, 0.2)",
  shadowHover: "rgba(26, 141, 90, 0.3)",
  text: "#ffffff",
  icon: "#1a8d5a",
};
// [r, g, b] for #rgb / #rrggbb / rgb() / rgba(), else null.
function svpParseRgb(c) {
  var s = String(c || "")
    .trim()
    .toLowerCase();
  var m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    var h = m[1];
    if (h.length === 3 || h.length === 4)
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length < 6) return null;
    return [0, 2, 4].map(function (i) {
      return parseInt(h.slice(i, i + 2), 16);
    });
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (m)
    return [+m[1], +m[2], +m[3]].map(function (v) {
      return Math.min(255, v);
    });
  return null;
}
function svpPasswordColors(rec, brand) {
  var accent = svpCssValue(brand || "");
  if (!accent) return SVP_PW_STOCK;
  var rgb = svpParseRgb(accent);
  if (!rgb) {
    // A colour we can't parse (a named colour, hsl()…): use it as-is and let
    // color-mix derive the tints.
    return {
      accent: accent,
      hover: "color-mix(in srgb, " + accent + " 85%, #000)",
      tint: "color-mix(in srgb, " + accent + " 10%, #fff)",
      ring: "color-mix(in srgb, " + accent + " 15%, transparent)",
      shadow: "color-mix(in srgb, " + accent + " 20%, transparent)",
      shadowHover: "color-mix(in srgb, " + accent + " 30%, transparent)",
      text: "#ffffff",
      icon: accent,
    };
  }
  var r = rgb[0],
    g = rgb[1],
    b = rgb[2];
  var lin = function (v) {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  var lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  var mix = function (t, w) {
    return (
      "rgb(" +
      [r, g, b]
        .map(function (v) {
          return Math.round(v * (1 - w) + t * w);
        })
        .join(", ") +
      ")"
    );
  };
  var a = function (o) {
    return "rgba(" + r + ", " + g + ", " + b + ", " + o + ")";
  };
  return {
    accent: "rgb(" + r + ", " + g + ", " + b + ")",
    hover: mix(0, 0.15),
    tint: mix(255, 0.9),
    // A very light brand colour would vanish on the white card's lock disc.
    icon: lum > 0.6 ? mix(0, 0.45) : "rgb(" + r + ", " + g + ", " + b + ")",
    ring: a(0.15),
    shadow: a(0.2),
    shadowHover: a(0.3),
    // Pick whichever of white/near-black reads better on the button.
    text: lum > 0.179 ? "#111827" : "#ffffff",
  };
}

// The password button's own look (passwordProtected.button), set in
// Customize → Password Protect → "Customize button style". Off, or missing
// (every player saved before this option), returns "" so the button keeps
// the brand-colour look above exactly as it was.
function svpPasswordButtonCss(sel, pp) {
  var b = pp && pp.button;
  if (!b || typeof b !== "object" || b.custom !== true) return "";
  var pick = function (v, list, d) {
    return list.indexOf(v) > -1 ? v : d;
  };
  var hex = function (v, d) {
    var s = typeof v === "string" ? v.trim() : "";
    return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ? s : d;
  };
  var style = pick(b.style, ["filled", "outline", "gradient"], "filled");
  var size = pick(b.size, ["small", "medium", "large"], "medium");
  var shape = pick(b.shape, ["square", "rounded", "pill"], "rounded");
  var width = pick(b.width, ["full", "auto"], "full");
  var bg = hex(b.bg, "#1a8d5a");
  var to = hex(b.gradientTo, "#0f5c3a");
  var fg = hex(b.color, "#ffffff");
  var hbg = hex(b.hoverBg, bg);
  var hfg = hex(b.hoverColor, fg);
  var border = hex(b.borderColor, bg);
  var pad = { small: "6px 12px", medium: "8px 16px", large: "11px 22px" }[size];
  var font = { small: "12px", medium: "13px", large: "15px" }[size];
  var radius = { square: "0", rounded: "8px", pill: "999px" }[shape];
  var btn = sel + " .password-form button";
  var base =
    "padding:" +
    pad +
    ";font-size:" +
    font +
    ";border-radius:" +
    radius +
    ";color:" +
    fg +
    ";" +
    (width === "auto"
      ? "width:auto;min-width:96px;align-self:center;"
      : "width:100%;");
  var hover = "color:" + hfg + ";";
  if (style === "outline") {
    base +=
      "background:transparent;border:1.5px solid " +
      border +
      ";box-shadow:none;";
    hover += "background:" + hbg + ";border-color:" + hbg + ";box-shadow:none;";
  } else if (style === "gradient") {
    base +=
      "background:linear-gradient(135deg," + bg + "," + to + ");border:none;";
    hover += "background:linear-gradient(135deg," + hbg + "," + to + ");";
  } else {
    base += "background:" + bg + ";border:none;";
    hover += "background:" + hbg + ";";
  }
  return btn + "{" + base + "}" + btn + ":hover{" + hover + "}";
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

// Carousel view styles for a multiple-video player (gridSettings.carouselStyle).
// Mirrors CAROUSEL_STYLES / carouselTilesInView in app/utils/popupSettings.js
// and app/utils/carouselTrack.js, which draw the admin preview:
//   standard  — whole tiles, a page per arrow press
//   peek      — a sliver of the next tile shows at the edge
//   center    — the middle tile is full size, its neighbours shrink and fade
//   coverflow — like center, with the side tiles turned in 3D
// Centred styles move one tile at a time and have a dot per video.
var SVP_CAROUSEL_STYLES = ["standard", "peek", "center", "coverflow"];
function svpCarouselCentred(style) {
  return style === "center" || style === "coverflow";
}
function svpCarouselInView(style, cols) {
  var c = Math.max(1, cols || 1);
  if (style === "peek") return c + 0.3;
  if (svpCarouselCentred(style)) return c === 1 ? 1.5 : c;
  return c;
}
function svpCarouselCss(id, style, gap, cd, ct, cm) {
  var item =
    ".multi-player-track-" + id + ".carousel-view > .multi-player-item-" + id;
  var track = ".multi-player-track-" + id + ".carousel-view";
  var tile = function (cols) {
    var n = svpCarouselInView(style, cols);
    return "calc((100% - " + (n - 1) * gap + "px) / " + n + ")";
  };
  var sized = function (cols) {
    return (
      track +
      " { --svp-cs-tile: " +
      tile(cols) +
      "; } " +
      item +
      " { flex: 0 0 " +
      tile(cols) +
      "; }"
    );
  };
  var css =
    sized(cd) +
    " @media (min-width: 768px) and (max-width: 1023px) { " +
    sized(ct) +
    " }" +
    " @media (max-width: 767px) { " +
    sized(cm) +
    " }";
  if (!svpCarouselCentred(style)) return css;
  var t = track + ".svp-cs-" + style;
  var it = t + " > .multi-player-item-" + id;
  css +=
    t +
    " { padding-top: 10px; padding-bottom: 14px; }" +
    t +
    "::before, " +
    t +
    '::after { content: ""; flex: 0 0 max(0px, calc((100% - var(--svp-cs-tile)) / 2 - ' +
    gap +
    // Given a height: an empty spacer is 0px tall here, and Firefox leaves a
    // box with no area out of the scroll width. The row then ended at the
    // last video, so the arrows (above all the infinite loop) had nowhere to
    // go in Firefox.
    "px)); align-self: stretch; min-height: 1px; }" +
    it +
    " { scroll-snap-align: center; transition: transform .45s ease, opacity .45s ease; }" +
    t +
    "::after { order: 2147483647; }";
  if (style === "center") {
    css += it + " { transform: scale(.84); opacity: .55; }";
  } else {
    css +=
      t +
      " { perspective: 1200px; }" +
      it +
      " { transform: scale(.86); opacity: .7; }" +
      it +
      ".svp-cs-before { transform: rotateY(38deg) scale(.86); transform-origin: right center; }" +
      it +
      ".svp-cs-after { transform: rotateY(-38deg) scale(.86); transform-origin: left center; }";
  }
  css +=
    it +
    ".svp-cs-active { transform: none; opacity: 1; z-index: 1; }" +
    "@media (prefers-reduced-motion: reduce) { " +
    it +
    " { transition: none; } }";
  return css;
}
// Index of the carousel tile nearest the middle of its track.
function svpCarouselCenterIndex(track) {
  var items = track ? track.children : [];
  if (!items.length) return 0;
  var box = track.getBoundingClientRect();
  var mid = box.left + box.width / 2;
  var best = 0;
  var bestDist = Infinity;
  for (var i = 0; i < items.length; i++) {
    var r = items[i].getBoundingClientRect();
    var d = Math.abs(r.left + r.width / 2 - mid);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}
// The carousel's active tile: the centre one for centred styles, otherwise
// the first tile that is mostly in view.
function svpCarouselActiveIndex(track, style) {
  if (!track || !track.children.length) return 0;
  if (svpCarouselCentred(style)) return svpCarouselCenterIndex(track);
  // By position on screen, not DOM order: the infinite loop reorders tiles.
  var left = track.getBoundingClientRect().left;
  var best = 0;
  var bestLeft = Infinity;
  for (var i = 0; i < track.children.length; i++) {
    var r = track.children[i].getBoundingClientRect();
    if (r.right - left > r.width / 2 && r.left < bestLeft) {
      bestLeft = r.left;
      best = i;
    }
  }
  return best;
}

// Infinite loop for a carousel track. Flex `order` rotates the tiles so there
// are always tiles on both sides of the one in view; nothing moves in the DOM,
// so players keep playing and YouTube / Vimeo frames never reload. Visual
// position p shows item (p + k) % n. After each scroll settles the tiles are
// re-centred around the active one and scrollLeft is shifted to match, so the
// visitor sees no jump.
function svpCarouselLoop(track, style) {
  var n = track.children.length;
  var centred = svpCarouselCentred(style);
  var k = 0;
  var mod = function (v) {
    return ((v % n) + n) % n;
  };
  var apply = function () {
    for (var i = 0; i < n; i++)
      track.children[i].style.order = String(1 + mod(i - k));
  };
  var step = function () {
    var first = track.children[0];
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return first ? first.offsetWidth + gap : track.offsetWidth;
  };
  var pos = function (item) {
    return mod(item - k);
  };
  var middle = function (cols) {
    return Math.max(0, Math.floor((n - (centred ? 1 : cols)) / 2));
  };
  // Jump without animation or re-snapping. The inline values are saved once:
  // two jumps in one frame must not "restore" each other's "none".
  var snap0 = track.style.scrollSnapType;
  var behavior0 = track.style.scrollBehavior;
  var jump = function (left) {
    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";
    track.scrollLeft = left;
    requestAnimationFrame(function () {
      track.style.scrollSnapType = snap0;
      track.style.scrollBehavior = behavior0;
    });
  };
  var rotate = function (d) {
    if (!d) return;
    var left = track.scrollLeft;
    k = mod(k + d);
    apply();
    jump(left - d * step());
  };
  var api = {
    // Lay out with item 0 in view and room on both sides.
    init: function (cols) {
      k = mod(-middle(cols));
      apply();
      jump(pos(0) * step());
    },
    // Re-centre the tiles around `item`, keeping it where it is on screen.
    recenter: function (item, cols) {
      rotate(pos(item) - middle(cols));
    },
    // One arrow press (dir 1 / -1) from `item`: first make room for a whole
    // step that way, then scroll it. A page, or one tile for centred styles.
    move: function (item, dir, cols) {
      var vis = centred ? 1 : cols;
      var count = Math.max(1, Math.min(centred ? 1 : cols, n - vis));
      rotate(pos(item) - (dir > 0 ? n - vis - count : count));
      // After the jump has put snapping back (its own next frame, which runs
      // first): scrolling now would have snapping switched back on half way,
      // and Chrome / Safari snap the row back to where it started.
      var by = dir * count * step();
      requestAnimationFrame(function () {
        track.scrollBy({ left: by, behavior: "smooth" });
      });
    },
    // Snap straight to `item` (after a resize changed the tile width).
    snapTo: function (item) {
      jump(pos(item) * step());
    },
    // Where to scroll to bring `item` into view (centred for centred styles).
    leftOf: function (item) {
      return pos(item) * step();
    },
    // Tiles reflowed by someone else (a remount): put the order back.
    reapply: apply,
  };
  return api;
}
// Centred styles: tag the middle tile active, the rest before / after it.
function svpCarouselMark(track, style) {
  if (!track || !svpCarouselCentred(style)) return;
  var active = svpCarouselCenterIndex(track);
  var activeEl = track.children[active];
  var mid = activeEl ? activeEl.getBoundingClientRect().left : 0;
  for (var i = 0; i < track.children.length; i++) {
    var el = track.children[i];
    var l = el.getBoundingClientRect().left;
    el.classList.toggle("svp-cs-active", i === active);
    el.classList.toggle("svp-cs-before", i !== active && l < mid);
    el.classList.toggle("svp-cs-after", i !== active && l > mid);
  }
}

// ── Carousel / slider arrows and dots (gridSettings.nav) ──
// Mirrors normalizeNav / navCss / navIconPaths in app/utils/popupSettings.js
// (the admin preview): keep the three in step. Defaults are the old look.
var SVP_NAV_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function svpNavConfig(raw) {
  var r = raw && typeof raw === "object" ? raw : {};
  var pick = function (v, list, d) {
    return list.indexOf(v) > -1 ? v : d;
  };
  var bool = function (v, d) {
    return typeof v === "boolean" ? v : d;
  };
  var num = function (v, min, max, d) {
    var n = Number(v);
    return isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d;
  };
  var hex = function (v, d) {
    return typeof v === "string" && SVP_NAV_HEX.test(v.trim()) ? v.trim() : d;
  };
  return {
    arrows: bool(r.arrows, true),
    arrowPosition: pick(
      r.arrowPosition,
      ["sides", "inside", "outside", "below", "below-center"],
      "sides",
    ),
    arrowIcon: pick(r.arrowIcon, ["chevron", "arrow", "thin"], "chevron"),
    arrowShape: pick(
      r.arrowShape,
      ["circle", "rounded", "square", "none"],
      "circle",
    ),
    arrowSize: num(r.arrowSize, 24, 64, 32),
    arrowBg: hex(r.arrowBg, "#ffffff"),
    arrowColor: hex(r.arrowColor, "#202223"),
    dots: bool(r.dots, true),
    dotsPosition: pick(r.dotsPosition, ["below", "inside"], "below"),
    dotStyle: pick(
      r.dotStyle,
      ["dots", "lines", "numbers", "progress"],
      "dots",
    ),
    dotSize: num(r.dotSize, 4, 20, 10),
    dotColor: hex(r.dotColor, "#dfe3e8"),
    dotActiveColor: r.dotActiveColor === "" ? "" : hex(r.dotActiveColor, ""),
  };
}
function svpNavIcon(icon, dir) {
  var d =
    icon === "arrow"
      ? dir < 0
        ? "M19 12H5M11 18l-6-6 6-6"
        : "M5 12h14M13 6l6 6-6 6"
      : dir < 0
        ? "M15 18l-6-6 6-6"
        : "M9 6l6 6-6 6";
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'
  );
}
function svpNavCss(R, n, brand) {
  var S = n.arrowSize;
  var ds = n.dotSize;
  var active = n.dotActiveColor || svpCssValue(brand || "") || "#202223";
  var radius =
    n.arrowShape === "circle"
      ? "50%"
      : n.arrowShape === "rounded"
        ? Math.round(S * 0.28) + "px"
        : "0";
  var below = n.arrowPosition === "below" && n.arrows;
  var belowC = n.arrowPosition === "below-center" && n.arrows;
  var rowH = Math.max(n.dotStyle === "numbers" ? 26 : ds, below ? S : 0, 12);
  var rowTaken =
    n.dotsPosition === "below" && (n.dots || below) ? 12 + rowH : 0;
  var bar = Math.max(3, Math.round(ds / 3));
  var c = "";
  c += R + "{position:relative}";
  c +=
    R +
    " .svp-nav-arrow{position:absolute;z-index:5;top:calc((100% - " +
    rowTaken +
    "px) / 2);transform:translateY(-50%);display:flex;align-items:center;justify-content:center;width:" +
    S +
    "px;height:" +
    S +
    "px;min-width:0;min-height:0;margin:0;padding:0;border:1px solid rgba(0,0,0,.08);border-radius:" +
    radius +
    ";background:" +
    n.arrowBg +
    ";color:" +
    n.arrowColor +
    ";cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15);box-sizing:border-box;transition:filter .15s ease,opacity .2s ease}";
  c += R + " .svp-nav-arrow:hover{filter:brightness(.94)}";
  c +=
    R +
    " .svp-nav-arrow:focus-visible{outline:2px solid " +
    active +
    ";outline-offset:2px}";
  c +=
    R +
    " .svp-nav-arrow svg{width:" +
    Math.round(S * 0.5) +
    "px;height:" +
    Math.round(S * 0.5) +
    "px;fill:none;stroke:currentColor;stroke-width:" +
    (n.arrowIcon === "thin" ? 1.4 : 2.4) +
    ";stroke-linecap:round;stroke-linejoin:round;display:block}";
  if (!n.arrows) c += R + " .svp-nav-arrow{display:none!important}";
  else if (n.arrowPosition === "inside")
    c += R + " .svp-nav-prev{left:10px}" + R + " .svp-nav-next{right:10px}";
  else if (n.arrowPosition === "outside") {
    c += R + " .svp-nav-prev{left:0}" + R + " .svp-nav-next{right:0}";
    c +=
      R +
      " .svp-nav-track{width:calc(100% - " +
      2 * (S + 10) +
      "px)!important;margin-left:auto!important;margin-right:auto!important}";
  } else if (below) {
    c += R + " .svp-nav-arrow{top:auto;bottom:0;transform:none}";
    c += R + " .svp-nav-prev{left:0}" + R + " .svp-nav-next{right:0}";
  } else if (belowC) {
    c += R + " .svp-nav-arrow{top:auto;bottom:0;transform:none}";
    c +=
      R +
      " .svp-nav-prev{left:calc(50% - " +
      (S + 6) +
      "px)}" +
      R +
      " .svp-nav-next{left:calc(50% + 6px);right:auto}";
  } else
    c +=
      R +
      " .svp-nav-prev{left:" +
      -Math.round(S / 2) +
      "px}" +
      R +
      " .svp-nav-next{right:" +
      -Math.round(S / 2) +
      "px}";
  if (n.arrowShape === "none") {
    c += R + " .svp-nav-arrow{background:transparent;border:0;box-shadow:none}";
    c += R + " .svp-nav-arrow:hover{filter:none;opacity:.6}";
  }
  c +=
    R +
    " .svp-nav-dots{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:8px;width:100%;min-height:" +
    (belowC && !n.dots ? 0 : rowH) +
    "px;margin:12px auto 0;padding:" +
    (belowC ? "0 0 " + (S + 10) + "px" : "0 " + (below ? S + 12 : 0) + "px") +
    ";box-sizing:border-box}";
  if (n.dotsPosition === "inside") {
    c +=
      R +
      " .svp-nav-dots{position:absolute;left:0;right:0;bottom:14px;margin:0;z-index:5;pointer-events:none}";
    c += R + " .svp-nav-dots>*{pointer-events:auto}";
  }
  if (!n.dots)
    c +=
      below || belowC
        ? R + " .svp-nav-dots>*{visibility:hidden}"
        : R + " .svp-nav-dots{display:none!important}";
  c +=
    R +
    " .svp-nav-dot{all:unset;box-sizing:border-box;display:block;flex:0 0 auto;cursor:pointer;background:" +
    n.dotColor +
    ";transition:background .3s ease,transform .3s ease,width .3s ease}";
  c +=
    R +
    " .svp-nav-dot:focus-visible{outline:2px solid " +
    active +
    ";outline-offset:2px}";
  c += R + " .svp-nav-dot.active{background:" + active + "}";
  c += R + " .svp-nav-count{display:none}";
  if (n.dotStyle === "lines") {
    c +=
      R +
      " .svp-nav-dot{width:" +
      ds * 2 +
      "px;height:" +
      bar +
      "px;border-radius:99px}";
    c += R + " .svp-nav-dot.active{width:" + ds * 4 + "px}";
  } else if (n.dotStyle === "progress") {
    c += R + " .svp-nav-dots{flex-wrap:nowrap;gap:4px}";
    c +=
      R +
      " .svp-nav-dot{flex:1 1 0;max-width:" +
      Math.max(24, ds * 6) +
      "px;min-width:6px;height:" +
      bar +
      "px;border-radius:99px}";
    c += R + " .svp-nav-dot.is-done{background:" + active + "}";
  } else if (n.dotStyle === "numbers") {
    c += R + " .svp-nav-dot{display:none!important}";
    c +=
      R +
      " .svp-nav-count{display:inline-flex;align-items:center;height:26px;padding:0 12px;border-radius:99px;font:600 13px/1 inherit;letter-spacing:.02em;color:" +
      (n.dotsPosition === "inside" ? "#fff" : active) +
      ";background:" +
      (n.dotsPosition === "inside" ? "rgba(0,0,0,.55)" : n.dotColor) +
      "}";
  } else {
    c +=
      R +
      " .svp-nav-dot{width:" +
      ds +
      "px;height:" +
      ds +
      "px;border-radius:50%}";
    c += R + " .svp-nav-dot.active{transform:scale(1.25)}";
  }
  return c;
}
// The arrows and dots exactly as they looked before gridSettings.nav existed,
// for old players whose nav settings are all defaults (see legacyNav).
// Appended after svpNavCss, same selectors, so these win.
var SVP_NAV_LEGACY_PREV =
  '<svg width="14" height="14" viewBox="0 0 20 20" fill="#202223" aria-hidden="true"><path d="M12.707 15.707a1 1 0 01-1.414 0L6.586 11a1.5 1.5 0 010-2.121l4.707-4.586a1 1 0 011.414 1.414L8.414 10l4.293 4.293a1 1 0 010 1.414z"/></svg>';
var SVP_NAV_LEGACY_NEXT =
  '<svg width="14" height="14" viewBox="0 0 20 20" fill="#202223" aria-hidden="true"><path d="M7.293 4.293a1 1 0 011.414 0L13.414 9a1.5 1.5 0 010 2.121l-4.707 4.586a1 1 0 01-1.414-1.414L11.586 10 7.293 5.707a1 1 0 010-1.414z"/></svg>';
function svpNavLegacyCss(R, brand) {
  var active = svpCssValue(brand || "") || "#202223";
  var c = "";
  c +=
    R +
    " .svp-nav-arrow{top:44.5%;border:1px solid #dfe3e8;box-shadow:0 1px 4px rgba(0,0,0,0.12);transition:none}";
  c += R + " .svp-nav-arrow:hover{filter:none}";
  c +=
    R + " .svp-nav-arrow svg{width:14px;height:14px;fill:#202223;stroke:none}";
  c += R + " .svp-nav-dots{min-height:0;margin:6px auto 14px auto;padding:0}";
  c +=
    R +
    " .svp-nav-dot{width:10px;height:10px;min-width:10px;min-height:10px;border-radius:50%;background:#dfe3e8;transition:transform .3s ease,background .3s ease}";
  c +=
    R + " .svp-nav-dot.active{background:" + active + ";transform:scale(1.2)}";
  return c;
}

// Mark the active dot (and, for the progress bar, the ones before it) and
// write the "2 / 5" count.
function svpNavMark(dotsEl, active) {
  if (!dotsEl) return;
  var dots = dotsEl.querySelectorAll(".svp-nav-dot");
  Array.prototype.forEach.call(dots, function (d, i) {
    d.classList.toggle("active", i === active);
    d.classList.toggle("is-done", i < active);
    d.setAttribute("aria-current", i === active ? "true" : "false");
  });
  var count = dotsEl.querySelector(".svp-nav-count");
  if (count && dots.length)
    count.textContent = Math.min(dots.length, active + 1) + " / " + dots.length;
}

// ── Carousel / slider motion (gridSettings.slideEffect / slideSpeed) ──
// Mirrors app/utils/trackMotion.js (the admin preview): keep in step.
// How long one slide takes, the fade's whole out-and-in, and the auto
// scroll's pace in pixels per second. "Normal" is animated here too, not
// left to the browser's own smooth scroll: Chrome and Safari cancel that
// (snapping back to where it started) when anything in the row changes
// layout mid-scroll — a paused player, the overlay badge moving — so the
// arrows did nothing there. Ours turns scroll snapping off while it moves.
var SVP_SLIDE_MS = { slow: 900, normal: 450, fast: 260 };
var SVP_FADE_MS = { slow: 800, normal: 500, fast: 260 };
var SVP_MARQUEE_PX = { slow: 28, normal: 55, fast: 110 };

function svpTrackRtl(track) {
  return getComputedStyle(track).direction === "rtl";
}

// Slide speed and the fade effect for a carousel / slider track. Every
// smooth scrollTo / scrollBy on the track (arrows, dots, autoplay, the
// infinite loop) is taken over: an eased slide of the chosen length, or a
// fade out, jump and fade in. A shopper's own swipe stays native.
// Returns a function that puts the track back.
function svpTrackMotion(track, effect, speed) {
  var fade = effect === "fade";
  var ms = fade ? SVP_FADE_MS[speed] || 500 : SVP_SLIDE_MS[speed] || 0;
  if (!track || !ms || track.__svpMotion) return function () {};
  var raf = 0;
  var timer = 0;
  var saved = null;
  var hold = function () {
    if (saved) return;
    saved = {
      snap: track.style.scrollSnapType,
      behavior: track.style.scrollBehavior,
    };
    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";
  };
  var release = function () {
    if (!saved) return;
    var s = saved;
    saved = null;
    requestAnimationFrame(function () {
      track.style.scrollSnapType = s.snap;
      track.style.scrollBehavior = s.behavior;
    });
  };
  var clamp = function (left) {
    var max = Math.max(0, track.scrollWidth - track.clientWidth);
    return svpTrackRtl(track)
      ? Math.min(0, Math.max(-max, left))
      : Math.max(0, Math.min(max, left));
  };
  var go = function (target) {
    target = clamp(target);
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (fade) {
      track.style.transition = "opacity " + Math.round(ms / 2) + "ms ease";
      track.style.opacity = "0";
      timer = setTimeout(
        function () {
          hold();
          track.scrollLeft = target;
          release();
          track.style.opacity = "1";
        },
        Math.round(ms / 2),
      );
      return;
    }
    var from = track.scrollLeft;
    var t0 = 0;
    hold();
    var step = function (now) {
      if (!t0) t0 = now;
      var p = Math.min(1, (now - t0) / ms);
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      track.scrollLeft = from + (target - from) * e;
      if (p < 1) raf = requestAnimationFrame(step);
      else release();
    };
    raf = requestAnimationFrame(step);
  };
  var smooth = function (a) {
    return (
      a &&
      typeof a === "object" &&
      a.behavior === "smooth" &&
      typeof a.left === "number"
    );
  };
  var origTo = track.scrollTo;
  var origBy = track.scrollBy;
  track.scrollTo = function (a) {
    if (smooth(a)) return go(a.left);
    return origTo.apply(track, arguments);
  };
  track.scrollBy = function (a) {
    if (smooth(a)) return go(track.scrollLeft + a.left);
    return origBy.apply(track, arguments);
  };
  track.__svpMotion = true;
  return function () {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    delete track.scrollTo;
    delete track.scrollBy;
    delete track.__svpMotion;
    track.style.opacity = "";
    track.style.transition = "";
    if (saved) {
      track.style.scrollSnapType = saved.snap;
      track.style.scrollBehavior = saved.behavior;
      saved = null;
    }
  };
}

// Auto scroll: the row moves on its own, smoothly and forever. Flex `order`
// moves the tile that has left the view to the end, so nothing is cloned and
// players keep running. Pauses while hovered, touched or focused, off screen,
// in a background tab, and whenever isHeld() says so (a video playing,
// fullscreen, picture-in-picture). Returns { destroy }.
function svpMarquee(track, speed, isHeld) {
  var pxs = SVP_MARQUEE_PX[speed] || 55;
  var none = { destroy: function () {} };
  if (!track || track.children.length < 2) return none;
  var k = 0;
  var mod = function (v, n) {
    return ((v % n) + n) % n;
  };
  var apply = function () {
    var n = track.children.length;
    for (var i = 0; i < n; i++)
      track.children[i].style.order = String(1 + mod(i - k, n));
  };
  var saved = {
    snap: track.style.scrollSnapType,
    behavior: track.style.scrollBehavior,
  };
  track.style.scrollSnapType = "none";
  track.style.scrollBehavior = "auto";
  apply();
  var pos = 0;
  var last = 0;
  var raf = 0;
  var hover = false;
  var focus = false;
  var touchUntil = 0;
  var visible = true;
  var paused = function () {
    return (
      hover ||
      focus ||
      Date.now() < touchUntil ||
      !visible ||
      document.hidden ||
      (typeof isHeld === "function" && isHeld())
    );
  };
  var tick = function (now) {
    raf = requestAnimationFrame(tick);
    var dt = last ? Math.min(64, now - last) : 0;
    last = now;
    var dir = svpTrackRtl(track) ? -1 : 1;
    if (paused()) {
      pos = Math.abs(track.scrollLeft);
      return;
    }
    var n = track.children.length;
    var first = null;
    for (var i = 0; i < n; i++)
      if (track.children[i].style.order === "1") first = track.children[i];
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    var step = first ? first.offsetWidth + gap : 0;
    var max = track.scrollWidth - track.clientWidth;
    // Not wide enough to move one tile out of view: stand still.
    if (!step || max < step) return;
    pos += (pxs * dt) / 1000;
    if (pos >= step) {
      k = mod(k + 1, n);
      apply();
      pos -= step;
    }
    track.scrollLeft = dir * pos;
  };
  var on = function (el, ev, fn, opts) {
    el.addEventListener(ev, fn, opts);
    return function () {
      el.removeEventListener(ev, fn, opts);
    };
  };
  var host = track.parentElement || track;
  var offs = [
    on(host, "mouseenter", function () {
      hover = true;
    }),
    on(host, "mouseleave", function () {
      hover = false;
    }),
    on(host, "focusin", function () {
      focus = true;
    }),
    on(host, "focusout", function () {
      focus = false;
    }),
    on(
      track,
      "touchstart",
      function () {
        touchUntil = Date.now() + 1e9;
      },
      { passive: true },
    ),
    on(
      track,
      "touchend",
      function () {
        touchUntil = Date.now() + 2500;
      },
      { passive: true },
    ),
  ];
  var io = null;
  if (typeof IntersectionObserver === "function") {
    io = new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
    });
    io.observe(track);
  }
  // Tiles rebuilt by someone else (the admin preview remounts them).
  var mo =
    typeof MutationObserver === "function" ? new MutationObserver(apply) : null;
  if (mo) mo.observe(track, { childList: true });
  raf = requestAnimationFrame(tick);
  return {
    destroy: function () {
      cancelAnimationFrame(raf);
      offs.forEach(function (f) {
        f();
      });
      if (io) io.disconnect();
      if (mo) mo.disconnect();
      for (var i = 0; i < track.children.length; i++)
        track.children[i].style.order = "";
      track.style.scrollSnapType = saved.snap;
      track.style.scrollBehavior = saved.behavior;
    },
  };
}

// ── Full-screen class on the player ──
// Plyr only marks its fallback full screen (.plyr--fullscreen-fallback); in
// the browser's own full screen the player gets no class at all. Rules that
// trim the controls in a small player (a corner popup, tile corner controls)
// are written as .plyr:not(.plyr--fullscreen-active), so set that class from
// Plyr's enter / exit events (they bubble from the player's container), and
// the merchant's full control bar comes back in full screen.
(function () {
  if (typeof document === "undefined" || window.__svpFsClass) return;
  window.__svpFsClass = true;
  var mark = function (e) {
    var el = e.target;
    var plyr = el && el.closest ? el.closest(".plyr") : null;
    if (plyr) {
      plyr.classList.toggle(
        "plyr--fullscreen-active",
        e.type === "enterfullscreen",
      );
    }
  };
  document.addEventListener("enterfullscreen", mark, true);
  document.addEventListener("exitfullscreen", mark, true);
})();

// ── Corner controls for videos that play by themselves ──
// Hover / active / all playback (gridSettings.carouselPlay): while a tile's
// video plays, Plyr's centre button and control bar give way to two small
// circles stacked in its top-right corner — sound on / off, then pause /
// play. They
// stay after the shopper pauses, so the video can be resumed from there.
// Fullscreen keeps Plyr's full controls. The admin preview draws the same
// (PlyrGridItem's cornerControls). Product cards / the bag at the top right
// move down to make room.
var SVP_TC_ICON = {
  muted:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5 6.5 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.5L11 19V5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  sound:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5 6.5 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.5L11 19V5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.4 6.2a8.2 8.2 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 6.2v11.6a1 1 0 0 0 1.5.86l9.4-5.8a1 1 0 0 0 0-1.72L10 5.34a1 1 0 0 0-1.5.86z" fill="currentColor"/></svg>',
};
// Plyr (".plyr button { width: auto }") and many themes restyle buttons and
// SVGs, so every rule here is scoped under .plyr and the sizes are pinned.
function svpTileCtrlsCss() {
  if (document.getElementById("svp-tc-css")) return;
  var live =
    ".plyr.svp-tc-live:not(.plyr--fullscreen-active):not(.plyr--fullscreen-fallback)";
  var B = ".plyr .svp-tc .svp-tc-btn";
  var st = document.createElement("style");
  st.id = "svp-tc-css";
  st.textContent =
    // Two separate light circles stacked in the top-right corner: sound,
    // then pause / play under it.
    ".plyr .svp-tc{position:absolute!important;right:12px;left:auto;bottom:auto;z-index:6;display:none;margin:0;padding:0;border-radius:50%;line-height:0}" +
    ".plyr .svp-tc-top{top:calc(12px + var(--svp-tc-off,0px))}" +
    ".plyr .svp-tc-bottom{top:calc(56px + var(--svp-tc-off,0px))}" +
    live +
    " .svp-tc{display:flex}" +
    live +
    " .plyr__controls," +
    live +
    " .plyr__control--overlaid{display:none!important}" +
    B +
    "{all:unset;box-sizing:border-box!important;display:flex!important;align-items:center;justify-content:center;flex:0 0 auto;width:36px!important;height:36px!important;min-width:36px!important;min-height:0!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:rgba(255,255,255,.82)!important;color:#111!important;box-shadow:0 1px 6px rgba(0,0,0,.18)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s ease,transform .15s ease}" +
    B +
    ":hover{background:#fff!important}" +
    B +
    ":active{transform:scale(.92)}" +
    B +
    ":focus-visible{outline:2px solid #111;outline-offset:2px}" +
    B +
    " svg{display:block!important;width:18px!important;height:18px!important;min-width:0;max-width:none;margin:0!important;padding:0;pointer-events:none;overflow:visible}" +
    // Small tiles (the tile is a size container): smaller circles.
    "@container (max-width:260px){.plyr .svp-tc{right:8px}.plyr .svp-tc-top{top:calc(8px + var(--svp-tc-off,0px))}.plyr .svp-tc-bottom{top:calc(44px + var(--svp-tc-off,0px))}" +
    B +
    "{width:30px!important;height:30px!important;min-width:30px!important}" +
    B +
    " svg{width:15px!important;height:15px!important}}" +
    // Products at the top right move below the two circles.
    live +
    " .svp-shop-bag," +
    live +
    " .svp-shop-pos-top-right .svp-shop-cards{top:calc(var(--svp-shop-t,12px) + 88px + var(--svp-tc-off,0px))}";
  document.head.appendChild(st);
}
function svpTileCtrls(player) {
  var c = player && player.elements && player.elements.container;
  if (!c || c.querySelector(".svp-tc")) return;
  svpTileCtrlsCss();
  var pill = function (where, cls) {
    var el = document.createElement("div");
    el.className = "svp-tc svp-tc-" + where;
    el.innerHTML =
      '<button type="button" class="svp-tc-btn ' + cls + '"></button>';
    return el;
  };
  var top = pill("top", "svp-tc-mute");
  var bottom = pill("bottom", "svp-tc-play");
  var mute = top.firstChild;
  var play = bottom.firstChild;
  var sync = function () {
    var muted = true;
    var playing = false;
    try {
      muted = !!player.muted || !player.volume;
      playing = !!player.playing;
    } catch (e) {}
    mute.innerHTML = muted ? SVP_TC_ICON.muted : SVP_TC_ICON.sound;
    mute.setAttribute("aria-label", svpT(muted ? "plyr_unmute" : "plyr_mute"));
    play.innerHTML = playing ? SVP_TC_ICON.pause : SVP_TC_ICON.play;
    play.setAttribute("aria-label", svpT(playing ? "plyr_pause" : "plyr_play"));
    c.classList.toggle("svp-tc-live", playing || !!player.__svpUserPaused);
  };
  // Our buttons sit on the video (and over the popup opener): keep their
  // taps from toggling play underneath or opening anything.
  [top, bottom].forEach(function (box) {
    ["click", "pointerdown", "mousedown", "touchstart", "dblclick"].forEach(
      function (ev) {
        box.addEventListener(
          ev,
          function (e) {
            e.stopPropagation();
          },
          ev === "touchstart" ? { passive: true } : false,
        );
      },
    );
  });
  mute.addEventListener("click", function (e) {
    e.preventDefault();
    try {
      var on = !!player.muted || !player.volume;
      player.muted = !on;
      if (on && !player.volume) player.volume = 1;
    } catch (err) {}
    sync();
  });
  play.addEventListener("click", function (e) {
    e.preventDefault();
    try {
      if (player.playing) {
        // The automatic playback leaves a video the shopper paused alone.
        player.__svpUserPaused = true;
        player.pause();
      } else {
        player.__svpUserPaused = false;
        var r = player.play();
        if (r && r.catch) r.catch(function () {});
      }
    } catch (err) {}
    sync();
  });
  ["play", "playing", "pause", "ended", "volumechange", "ready"].forEach(
    function (ev) {
      try {
        player.on(ev, sync);
      } catch (e) {}
    },
  );
  c.appendChild(top);
  c.appendChild(bottom);
  sync();
}

// Full width (gridSettings.fullWidth): the block spans the whole page,
// edge to edge, out of the theme's content column. It is measured rather
// than done with 100vw, which counts the scrollbar (a sideways scroll) and
// assumes the column is centred: the block takes the page's width and is
// shifted left by however far from the page edge it starts.
function svpFullBleed(el) {
  if (!el || el.__svpBleed) return;
  el.__svpBleed = true;
  var fit = function () {
    if (!el.isConnected) return window.removeEventListener("resize", later);
    var vw = document.documentElement.clientWidth || window.innerWidth;
    el.style.setProperty("box-sizing", "border-box", "important");
    el.style.setProperty("width", vw + "px", "important");
    el.style.setProperty("max-width", "none", "important");
    // The wrapper is a flex item (#audioPlayerContainer is display:flex), and
    // flex items shrink by default: without this the page width set above was
    // squeezed back to the theme's content column (e.g. 1440px), then shifted
    // to the left edge — leaving an empty strip on the right.
    el.style.setProperty("flex", "0 0 auto", "important");
    el.style.setProperty("min-width", "0px", "important");
    el.style.setProperty("margin-left", "0px", "important");
    el.style.setProperty("margin-right", "0px", "important");
    el.style.position = "relative";
    el.style.left = "0px";
    var x = el.getBoundingClientRect().left;
    el.style.left = -x + "px";
  };
  var t = 0;
  var later = function () {
    clearTimeout(t);
    t = setTimeout(fit, 120);
  };
  fit();
  window.addEventListener("resize", later);
  // Fonts, images and the theme's own scripts can move the column after load.
  setTimeout(fit, 600);
}

// Grid view layouts for a multiple-video player (gridSettings.gridLayout).
// Mirrors gridTile in app/utils/popupSettings.js, which draws the admin
// preview. Standard needs nothing; the rest:
//   masonry  — CSS columns of tiles in mixed heights (ratios cycle every 6)
//   featured — the first tile spans 2 × 2
//   mosaic   — every 3rd tile spans 2 × 2, alternating left and right
// Spans only apply at breakpoints with 2+ columns: a 2-wide tile in a
// one-column grid would add a column. Big tiles fill their area and their
// video covers it; Plyr's pinned ratio is lifted there (not in fullscreen).
var SVP_MASONRY_RATIOS = ["4/5", "16/9", "1/1", "3/4", "16/10", "4/3"];
function svpGridLayoutCss(id, layout, gap, cd, ct, cm) {
  if (layout !== "masonry" && layout !== "featured" && layout !== "mosaic")
    return "";
  var track = ".multi-player-track-" + id + ".grid-view.svp-gl-" + layout;
  var item = track + " > .multi-player-item-" + id;
  var wrap = ".multi-item-plyr-wrap-" + id;
  var media = function (q, body) {
    return body ? "@media " + q + "{" + body + "}" : "";
  };
  var css = "";
  if (layout === "masonry") {
    var colsCss = function (c) {
      return (
        track +
        "{display:block;column-count:" +
        c +
        ";column-gap:" +
        gap +
        "px}"
      );
    };
    css += colsCss(cd);
    css += media("(min-width:768px) and (max-width:1023px)", colsCss(ct));
    css += media("(max-width:767px)", colsCss(cm));
    css +=
      item + "{break-inside:avoid;display:block;margin-bottom:" + gap + "px}";
    SVP_MASONRY_RATIOS.forEach(function (r, i) {
      css +=
        item +
        ":nth-child(6n+" +
        (i + 1) +
        ") > " +
        wrap +
        "{--svp-ratio:" +
        r +
        "}";
    });
    // Mixed shapes: fill each tile rather than letterbox in it.
    css +=
      track +
      " " +
      wrap +
      ":not(.svp-is-fs) .plyr__video-wrapper > video{object-fit:cover}";
    css +=
      track +
      " " +
      wrap +
      ":not(.svp-is-fs) .plyr__poster{background-size:cover}";
    return css;
  }
  var big =
    item + (layout === "featured" ? ":first-child" : ":nth-child(3n+1)");
  var spans = function (c) {
    if (c < 2) return "";
    // The big tile has its own 16:9 shape (about two rows tall) and is
    // stretched to the rows it spans; its player is pinned inside it, so the
    // video's own size (a portrait source) can never make the rows taller.
    // Same as the admin preview (app.videos_.$id.jsx, tile.big).
    var r =
      big +
      "{grid-column:span 2;grid-row:span 2;align-self:stretch;position:relative;aspect-ratio:16/9;min-width:0;min-height:0}";
    if (layout === "mosaic")
      r += item + ":nth-child(6n+4){grid-column:span 2 / -1}";
    r += big + " > " + wrap + "{aspect-ratio:auto;height:100%}";
    r +=
      big +
      " > " +
      wrap +
      ":not(.svp-is-fs){position:absolute;inset:0;width:100%;height:100%}";
    r +=
      big +
      " > " +
      wrap +
      ":not(.svp-is-fs) .plyr__video-wrapper{aspect-ratio:auto!important;height:100%!important}";
    r +=
      big +
      " > " +
      wrap +
      ":not(.svp-is-fs) .plyr__video-wrapper > video{object-fit:cover}";
    r +=
      big +
      " > " +
      wrap +
      ":not(.svp-is-fs) .plyr__poster{background-size:cover}";
    return r;
  };
  css +=
    track +
    "{grid-auto-flow:row dense;grid-template-columns:repeat(" +
    cd +
    ",minmax(0,1fr))}";
  css += media("(min-width:1024px)", spans(cd));
  css += media(
    "(min-width:768px) and (max-width:1023px)",
    track +
      "{grid-template-columns:repeat(" +
      ct +
      ",minmax(0,1fr))}" +
      spans(ct),
  );
  css += media(
    "(max-width:767px)",
    track +
      "{grid-template-columns:repeat(" +
      cm +
      ",minmax(0,1fr))}" +
      spans(cm),
  );
  return css;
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
              color: ${overlay?.backgroundColor || "#000000"} !important;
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
    const node = htmlToElement(overlayElement);
    plyrEl.appendChild(node);
    const badge = node.querySelector(".h5vp_overlay");
    if (badge) svpGuardOverlay(badge, plyrEl, overlay.position || "top_right");
  } else {
    console.error(
      "overlayElement is not a DOM node!",
      htmlToElement(overlayElement),
    );
  }
}

// ── Overlay collision guard ──
// The overlay badge is pinned to a corner, and so is the rest of our UI that
// can share a player with it: the shop button, product cards and bag, the
// popup/lightbox close button, story header and progress bar, the unmute pill.
// None of them know about each other, so with two on the same corner one
// covers the other. After any of that UI changes, measure it, and if it
// covers the badge, keep the badge in the corner the merchant chose and
// slide it inward (down from a top corner, up from a bottom one) until it
// clears whatever is in the way. It never switches corners.
// Only the badge moves; the other UI stays put.
// With nothing in the way the badge stays exactly where it was set, so
// players without shop/popup UI look the same as before.
//
// Elements that carry data-svp-avoid are avoided too; add it to new UI that
// sits on the video.
var SVP_OVERLAY_OBSTACLES = [
  ".svp-shop-cards > *",
  ".svp-shop-bag",
  ".svp-shop-dot",
  // A story's own header (close, sound, full screen, avatar, title) is not
  // here: it moves out of the badge's way instead (svpStoryHeadBelowBadge).
  ".svp-pp-close:not(.svp-pp-shead .svp-pp-close,.svp-pp-top .svp-pp-close)",
  ".svp-pp-unmute",
  ".svp-pp-nav",
  ".svp-pp-top",
  ".svp-pp-sbar",
  "[data-svp-avoid]",
].join(",");
var SVP_OVERLAY_GAP = 10; // matches the 10px corner offset in OverlayInit
var SVP_OVERLAY_ORDER = {
  top_right: 1,
  top_left: 1,
  bottom_right: 1,
  bottom_left: 1,
};
var __svpGuarded = [];
var __svpGuardQueued = false;

function svpRectsHit(a, b) {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

// Seen = laid out, not visibility:hidden, and no faded-out ancestor (the shop
// layer hides its cards by fading the whole layer).
function svpSeen(el, stop) {
  if (window.getComputedStyle(el).visibility === "hidden") return false;
  for (var n = el; n && n !== stop && n !== document.body; n = n.parentElement)
    if (Number(window.getComputedStyle(n).opacity) === 0) return false;
  return true;
}

function svpObstacleRects(badge, area) {
  var out = [];
  // A badge in a popup only avoids that popup's UI; a badge on the page
  // ignores popup UI (the open popup covers it anyway).
  var pop = badge.closest(".svp-pp-root");
  var nodes = (pop || document).querySelectorAll(SVP_OVERLAY_OBSTACLES);
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    if (el === badge || badge.contains(el) || el.contains(badge)) continue;
    if (!pop && el.closest(".svp-pp-root")) continue;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || !svpRectsHit(r, area)) continue;
    if (!svpSeen(el, pop)) continue;
    out.push(r);
  }
  return out;
}

// The overlay badge comes first: when it sits at the top right, a
// self-playing tile's sound / pause circles (and the top-right products
// under them) move down below it, instead of the badge moving for them.
// Set as --svp-tc-off on the player; written only when it changes, so the
// guard's own mutation watcher doesn't loop.
function svpTileCtrlsBelowBadge(plyr, badge) {
  if (!plyr || !plyr.querySelector(".svp-tc")) return;
  var off = 0;
  var area = plyr.getBoundingClientRect();
  var b = badge && badge.isConnected ? badge.getBoundingClientRect() : null;
  // The circles' column: the right-hand 56px, top 100px of the player.
  if (b && b.width >= 1 && b.height >= 1 && area.width >= 1) {
    var col = {
      left: area.right - 56,
      right: area.right,
      top: area.top,
      bottom: area.top + 100,
    };
    if (svpRectsHit(b, col))
      off = Math.max(0, Math.min(b.bottom - area.top - 4, area.height - 100));
  }
  var v = off ? Math.round(off) + "px" : "";
  if (plyr.style.getPropertyValue("--svp-tc-off") !== v) {
    if (v) plyr.style.setProperty("--svp-tc-off", v);
    else plyr.style.removeProperty("--svp-tc-off");
  }
}

function svpPlaceOverlay(g) {
  svpPlaceOverlayBadge(g);
  svpTileCtrlsBelowBadge(g.plyr, g.badge);
  svpStoryHeadBelowBadge(g.badge);
}

// In a story / Reels viewer the badge keeps its corner too, and the header's
// buttons (sound, full screen, close) or its avatar / title move out of its
// way: down below a top badge, up above a bottom one. Each group moves only
// if the badge covers one of its items. Set as --svp-pp-bo1 / --svp-pp-bo2
// (a CSS translate, so the header's layout is untouched), written only when
// it changes.
function svpStoryHeadBelowBadge(badge) {
  var root = badge && badge.closest && badge.closest(".svp-pp-story");
  var head = root && root.querySelector(".svp-pp-shead");
  if (!head) return;
  var b = badge.isConnected ? badge.getBoundingClientRect() : null;
  var stage = root.querySelector(".svp-pp-stage") || root;
  var sr = stage.getBoundingClientRect();
  var down = b && (b.top + b.bottom) / 2 < (sr.top + sr.bottom) / 2;
  [
    ["--svp-pp-bo1", ".svp-pp-sbtn,.svp-pp-close"],
    ["--svp-pp-bo2", ".svp-pp-savatar,.svp-pp-stitle"],
  ].forEach(function (grp) {
    var cur = parseFloat(head.style.getPropertyValue(grp[0])) || 0;
    var off = 0;
    if (b && b.width >= 1 && b.height >= 1) {
      var els = head.querySelectorAll(grp[1]);
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        // Where it sits without the shift.
        var at = {
          left: r.left,
          right: r.right,
          top: r.top - cur,
          bottom: r.bottom - cur,
        };
        if (!svpRectsHit(at, b)) continue;
        off = down
          ? Math.max(off, b.bottom + 6 - at.top)
          : Math.min(off, b.top - 6 - at.bottom);
      }
    }
    var v = off ? Math.round(off) + "px" : "";
    if (head.style.getPropertyValue(grp[0]) !== v) {
      if (v) head.style.setProperty(grp[0], v);
      else head.style.removeProperty(grp[0]);
    }
  });
}

function svpPlaceOverlayBadge(g) {
  var badge = g.badge;
  var area = g.plyr.getBoundingClientRect();
  // Back to the merchant's corner before measuring, so a badge moved earlier
  // returns once its corner is free again.
  badge.style.top =
    badge.style.bottom =
    badge.style.left =
    badge.style.right =
      "";
  if (area.width < 1 || area.height < 1) return;
  var w = badge.offsetWidth;
  var h = badge.offsetHeight;
  if (!w || !h) return;
  var obstacles = svpObstacleRects(badge, area);
  if (!obstacles.length) return;

  var gap = SVP_OVERLAY_GAP;
  var rectAt = function (corner, inset) {
    var top = corner.indexOf("top") === 0;
    var left = corner.indexOf("left") > 0;
    var y = top ? area.top + inset : area.bottom - inset - h;
    var x = left ? area.left + gap : area.right - gap - w;
    return { left: x, right: x + w, top: y, bottom: y + h };
  };
  var free = function (r) {
    for (var i = 0; i < obstacles.length; i++)
      if (svpRectsHit(r, obstacles[i])) return false;
    return true;
  };
  var apply = function (corner, inset) {
    var top = corner.indexOf("top") === 0;
    var left = corner.indexOf("left") > 0;
    badge.style[top ? "top" : "bottom"] = inset + "px";
    badge.style[top ? "bottom" : "top"] = "auto";
    badge.style[left ? "left" : "right"] = gap + "px";
    badge.style[left ? "right" : "left"] = "auto";
  };

  // Never leave the corner the merchant picked: slide inward along it (down
  // from a top corner, up from a bottom one), past each obstacle in turn,
  // while the badge still fits inside the player.
  var order = [SVP_OVERLAY_ORDER[g.corner] ? g.corner : "top_right"];
  if (free(rectAt(order[0], gap))) return;
  var inset = gap;
  var maxInset = area.height - h - gap;
  var top = order[0].indexOf("top") === 0;
  for (
    var guard = 0;
    guard < obstacles.length + 1 && inset <= maxInset;
    guard++
  ) {
    var r = rectAt(order[0], inset);
    var hit = null;
    for (var j = 0; j < obstacles.length; j++)
      if (svpRectsHit(r, obstacles[j])) {
        hit = obstacles[j];
        break;
      }
    if (!hit) return apply(order[0], inset);
    inset = top ? hit.bottom - area.top + gap : area.bottom - hit.top + gap;
  }
  // No clear spot at all (tiny player, busy UI): leave the merchant's corner.
}

function svpRunOverlayGuards() {
  __svpGuardQueued = false;
  __svpGuarded = __svpGuarded.filter(function (g) {
    return g.badge.isConnected;
  });
  __svpGuarded.forEach(svpPlaceOverlay);
}

function svpQueueOverlayGuards() {
  if (__svpGuardQueued || !__svpGuarded.length) return;
  __svpGuardQueued = true;
  // A short timer, not rAF: it batches bursts of changes, and still runs
  // for a player that loads while its tab is in the background.
  setTimeout(svpRunOverlayGuards, 50);
}

function svpGuardOverlay(badge, plyr, corner) {
  __svpGuarded.push({ badge: badge, plyr: plyr, corner: corner });
  if (!window.__svpOverlayWatch) {
    window.__svpOverlayWatch = true;
    // Shop cards come and go on a timeline and popups open and close, so
    // re-check whenever our UI changes. Plyr's own control bar updates
    // constantly (time, progress) and never holds an obstacle: skip it.
    if (typeof MutationObserver === "function") {
      new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var t = list[i].target;
          var el = t.nodeType === 1 ? t : t.parentElement;
          if (el && el.closest && el.closest(".plyr__controls, .h5vp_overlay"))
            continue;
          return svpQueueOverlayGuards();
        }
      }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden"],
      });
    }
    window.addEventListener("resize", svpQueueOverlayGuards);
    document.addEventListener("transitionend", svpQueueOverlayGuards, true);
  }
  svpQueueOverlayGuards();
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
// The same CSS is used by the admin preview (app.videos_.$id.jsx).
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

// ── Social share (options.share) ─────────────────────────────────────────
// A Share button, in Plyr's control bar or floating over the video's top
// corner (the merchant picks), opening a menu of share targets. It shares the
// store page the shopper is on, tagged with UTM parameters. The settings
// model and the link building mirror app/utils/shareSettings.js
// (normalizeShare / sharePageUrl / shareTargetUrl): keep the two in step.
var SVP_SHARE_NETWORKS = [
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
  "sms",
];
// Ticked on a player saved without a list: the original eight.
var SVP_SHARE_DEFAULT_NETWORKS = SVP_SHARE_NETWORKS.slice(0, 8);
var SVP_SHARE_UTM_SOURCE = {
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
var SVP_SHARE_BRAND = {
  copy: ["#444", ""],
  facebook: ["#1877F2", "Facebook"],
  x: ["#000", "X"],
  whatsapp: ["#25D366", "WhatsApp"],
  pinterest: ["#E60023", "Pinterest"],
  linkedin: ["#0A66C2", "LinkedIn"],
  telegram: ["#26A5E4", "Telegram"],
  email: ["#6d7175", ""],
  reddit: ["#FF4500", "Reddit"],
  threads: ["#000", "Threads"],
  bluesky: ["#1185FE", "Bluesky"],
  tumblr: ["#36465D", "Tumblr"],
  line: ["#06C755", "LINE"],
  sms: ["#34C759", ""],
};
var SVP_SHARE_STROKE =
  'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
var SVP_SHARE_ICONS = {
  share:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  copy:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>',
  facebook:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M9.5 22v-8.5H7v-3h2.5V8.3c0-2.4 1.5-3.8 3.7-3.8 1 0 2 .1 2.3.2v2.7h-1.6c-1.2 0-1.5.6-1.5 1.5v1.6h3l-.4 3h-2.6V22z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>',
  whatsapp:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 20.5l1.3-4.6A8.5 8.5 0 1 1 8.2 19.3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path fill="currentColor" d="M9 7.8c.3-.3.7-.3.9 0l1 1.6c.2.3.1.6-.1.9l-.5.5c.6 1.2 1.6 2.2 2.8 2.8l.5-.5c.3-.2.6-.3.9-.1l1.6 1c.3.2.3.6 0 .9l-.7.7c-.6.6-1.6.7-2.4.3A10 10 0 0 1 8.1 11c-.4-.8-.3-1.8.3-2.4z"/></svg>',
  pinterest:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><path d="M9.5 21l2.2-9"/><path d="M10.4 15.2c.6.9 1.6 1.3 2.7 1.3 3 0 4.9-2.7 4.9-5.8 0-3.3-2.6-5.7-6-5.7-3.9 0-6.2 2.8-6.2 5.6 0 1.3.5 2.6 1.4 3.1"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M4.5 8.5h3V20h-3zM6 3.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM10 8.5h2.9v1.6h.04c.4-.76 1.38-1.56 2.85-1.56 3.05 0 3.61 2 3.61 4.6V20h-3v-6.1c0-1.45-.03-3.3-2.02-3.3-2.02 0-2.33 1.58-2.33 3.2V20H10z"/></svg>',
  telegram:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M21.9 4.3 18.7 19.4c-.24 1.06-.87 1.32-1.76.82l-4.86-3.58-2.34 2.25c-.26.26-.48.48-.98.48l.35-4.94 9-8.13c.39-.35-.09-.54-.6-.2L6.4 13.1 1.6 11.6c-1.04-.33-1.06-1.04.22-1.54L20.6 2.8c.87-.32 1.63.2 1.3 1.5z"/></svg>',
  email:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/></svg>',
  reddit:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg>',
  threads:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"/></svg>',
  bluesky:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"/></svg>',
  tumblr:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M14.563 24c-5.093 0-7.031-3.756-7.031-6.411V9.747H5.116V6.648c3.63-1.313 4.512-4.596 4.71-6.469C9.84.051 9.941 0 9.999 0h3.517v6.114h4.801v3.633h-4.82v7.47c.016 1.001.375 2.371 2.207 2.371h.09c.631-.02 1.486-.205 1.936-.419l1.156 3.425c-.436.636-2.4 1.374-4.156 1.404h-.178l.011.002z"/></svg>',
  line: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>',
  sms:
    '<svg viewBox="0 0 24 24" ' +
    SVP_SHARE_STROKE +
    ' aria-hidden="true" focusable="false"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>',
};

// Page CSS for the parts that live in the player's own markup. The popup and
// the floating button are drawn inside a shadow root (svpShareHost), where
// the theme's CSS can't reach them, so they look the same on every theme.
var SVP_SHARE_CSS =
  // Control-bar button: Plyr paints every control svg with fill, so the
  // stroked icon needs its fill turned back off.
  ".plyr .svp-share-ctl svg{fill:none!important;stroke:currentColor}" +
  // Themes style every <button>; keep this one sized like Plyr's others.
  ".plyr .plyr__controls .svp-share-ctl{min-height:0!important;min-width:0!important;height:auto!important;margin:0!important;border:0!important;box-shadow:none!important;letter-spacing:normal!important;text-transform:none!important}" +
  // The shadow host: covers the player, lets clicks through to it.
  ".plyr>.svp-share-host{position:absolute!important;top:0!important;left:0!important;right:0!important;bottom:0!important;z-index:7!important;" +
  "display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;pointer-events:none!important;transition:opacity .3s,visibility .3s}" +
  // The floating button fades with Plyr's controls.
  ".plyr.plyr--playing.plyr--hide-controls:not(.svp-share-open)>.svp-share-host{opacity:0;visibility:hidden}" +
  // Keep the control bar up while the popup is open.
  ".plyr.svp-share-open .plyr__controls{opacity:1!important;pointer-events:auto!important;transform:none!important}";

// CSS inside the shadow root: the floating button and the popup, a small
// card of round icons with an arrow pointing at the button (svpSharePlace).
var SVP_SHARE_POP_CSS =
  ":host{all:initial}" +
  "*{box-sizing:border-box}" +
  ".svp-share-ov{position:absolute;top:10px;right:10px;pointer-events:auto;width:36px;height:36px;margin:0;padding:0;border:0;border-radius:50%;" +
  "display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);color:#fff;cursor:pointer;transition:background .2s}" +
  ".svp-share-ov:hover,.svp-share-ov:focus-visible{background:rgba(0,0,0,.8);outline:none}" +
  ".svp-share-ov:focus-visible{box-shadow:0 0 0 2px #fff}" +
  ".svp-share-ov svg{width:18px;height:18px;display:block}" +
  // Other floating spots (options.share.placement); the default above is
  // the top right corner.
  ".svp-share-ov.svp-share-at-top-left{right:auto;left:10px}" +
  ".svp-share-ov.svp-share-at-middle-right{top:50%;transform:translateY(-50%)}" +
  ".svp-share-ov.svp-share-at-middle-left{top:50%;right:auto;left:10px;transform:translateY(-50%)}" +
  ".svp-share-menu{position:absolute;pointer-events:auto;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:calc(100% - 16px);" +
  "margin:0;padding:10px;list-style:none;background:#fff;color:#202223;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.3);" +
  "font:12px/1.3 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;text-align:center;animation:svp-share-in .15s ease-out}" +
  ".svp-share-menu[hidden]{display:none}" +
  ".svp-share-menu::after{content:'';position:absolute;left:var(--svp-share-arrow,50%);bottom:-6px;width:12px;height:12px;margin-left:-6px;background:#fff;transform:rotate(45deg)}" +
  ".svp-share-menu.svp-share-below::after{bottom:auto;top:-6px}" +
  "@keyframes svp-share-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}" +
  ".svp-share-menu li{display:block;margin:0;padding:0;list-style:none}" +
  ".svp-share-menu li[hidden]{display:none}" +
  ".svp-share-item{display:flex;align-items:center;justify-content:center;width:38px;height:38px;margin:0;padding:0;border:0;border-radius:50%;" +
  "background:none;color:inherit;text-decoration:none;cursor:pointer;transition:transform .15s}" +
  ".svp-share-item:hover,.svp-share-item:focus-visible{transform:scale(1.12);outline:none}" +
  ".svp-share-item:focus-visible .svp-share-ico{box-shadow:0 0 0 2px #fff,0 0 0 4px #005bd3}" +
  ".svp-share-ico{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;transition:background .2s}" +
  ".svp-share-ico svg{width:18px;height:18px;display:block}" +
  ".svp-share-item.svp-share-done .svp-share-ico{background:#008060!important}" +
  ".svp-share-label{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
  // "Link copied", under the icons.
  ".svp-share-status{flex-basis:100%;text-align:center;color:#008060;font-weight:600}" +
  ".svp-share-status:empty{display:none}" +
  ".svp-share-field{display:block;width:100%;margin:2px 0 0;padding:5px 7px;border:1px solid #8a8a8a;border-radius:6px;font:inherit;color:#202223;background:#fff}" +
  // A small player: smaller icons, so the popup fits inside it.
  ".svp-share-menu.svp-share-sm{gap:6px;padding:7px;border-radius:10px}" +
  ".svp-share-sm .svp-share-item,.svp-share-sm .svp-share-ico{width:30px;height:30px}" +
  ".svp-share-sm .svp-share-ico svg{width:15px;height:15px}" +
  ".svp-share-menu.svp-share-scroll{overflow-y:auto}" +
  ".svp-share-menu.svp-share-scroll::after{display:none}";

// The shadow root the popup (and a floating button) go in, over the player.
function svpShareHost(container) {
  var host = document.createElement("div");
  host.className = "svp-share-host";
  var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
  var style = document.createElement("style");
  style.textContent = SVP_SHARE_POP_CSS;
  root.appendChild(style);
  container.appendChild(host);
  return root;
}

// Puts the popup next to its button: above a control-bar button, below a
// floating one, kept inside the player, with its arrow on the button.
function svpSharePlace(container, btn, menu, above) {
  var c = container.getBoundingClientRect();
  var b = btn.getBoundingClientRect();
  menu.classList.toggle("svp-share-sm", c.height < 280 || c.width < 360);
  var mid = b.left + b.width / 2 - c.left;
  var w = menu.offsetWidth;
  var left = Math.max(8, Math.min(c.width - w - 8, mid - w / 2));
  menu.style.left = left + "px";
  menu.style.right = "auto";
  menu.style.setProperty(
    "--svp-share-arrow",
    Math.max(14, Math.min(w - 14, mid - left)) + "px",
  );
  if (above) {
    menu.style.top = "auto";
    menu.style.bottom = c.bottom - b.top + 10 + "px";
  } else {
    menu.style.bottom = "auto";
    menu.style.top = b.bottom - c.top + 10 + "px";
  }
  menu.classList.toggle("svp-share-below", !above);
  // Still too tall for the room beside the button (a very small player):
  // scroll inside it rather than be cut off by the player's edge.
  var room = Math.floor(above ? b.top - c.top - 18 : c.bottom - b.bottom - 18);
  var tooTall = menu.scrollHeight > room;
  menu.style.maxHeight = tooTall ? Math.max(48, room) + "px" : "";
  menu.classList.toggle("svp-share-scroll", tooTall);
}

/** options.share as the player uses it, or null when sharing is off. */
function svpShareConfig(options) {
  var r = options && options.share;
  if (!r || typeof r !== "object" || r.enabled !== true) return null;
  var networks = Array.isArray(r.networks)
    ? SVP_SHARE_NETWORKS.filter(function (n) {
        return r.networks.indexOf(n) !== -1;
      })
    : SVP_SHARE_DEFAULT_NETWORKS.slice();
  if (!networks.length) return null;
  return {
    // Mirrors SHARE_PLACEMENTS in app/utils/shareSettings.js.
    placement:
      [
        "controls",
        "overlay",
        "top-left",
        "middle-right",
        "middle-left",
      ].indexOf(r.placement) !== -1
        ? r.placement
        : "controls",
    networks: networks,
    utm: r.utm !== false,
  };
}

// options for a multiple-player tile that hides Plyr's control bar: one
// that plays by itself (svpTileCtrls swaps the bar for corner circles at the
// top right) or one that opens the popup. A Share button in the bar would
// never be seen, so it floats at the top left, clear of those circles; a
// floating spot on the left or middle right is kept. Mirrors
// floatShareForTile in app/utils/shareSettings.js.
function svpShareFloat(options) {
  var s = options && options.share;
  if (!s || typeof s !== "object") return options;
  if (["top-left", "middle-left", "middle-right"].indexOf(s.placement) !== -1)
    return options;
  return Object.assign({}, options, {
    share: Object.assign({}, s, { placement: "top-left" }),
  });
}

// ── Previous / next in full screen (multiple player) ──
// A grid / carousel / slider tile in full screen gets two arrows at its
// sides. One moves full screen to the neighbouring video and plays it, so
// the shopper can watch the whole set without leaving full screen. The
// arrows sit in the player's container (the element shown full screen) and
// fade with Plyr's controls. `list` is the group's players by item index,
// read on each click. iPhone's own video full screen draws no page content,
// so the arrows can't show there.
var SVP_FSNAV_CSS =
  ".plyr .svp-fsnav{display:none!important}" +
  ".plyr.plyr--fullscreen-active .svp-fsnav,.plyr.plyr--fullscreen-fallback .svp-fsnav{display:flex!important}" +
  ".plyr .svp-fsnav{all:unset;box-sizing:border-box!important;position:absolute!important;top:50%!important;z-index:4!important;" +
  "align-items:center;justify-content:center;width:48px!important;height:48px!important;min-width:0!important;min-height:0!important;" +
  "margin:-24px 0 0!important;padding:0!important;border:0!important;border-radius:50%!important;background:rgba(0,0,0,.5)!important;" +
  "color:#fff!important;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:opacity .3s ease,background .15s ease}" +
  ".plyr .svp-fsnav-prev{left:16px!important;right:auto!important}" +
  ".plyr .svp-fsnav-next{right:16px!important;left:auto!important}" +
  ".plyr .svp-fsnav:hover{background:rgba(0,0,0,.75)!important}" +
  ".plyr .svp-fsnav:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
  ".plyr .svp-fsnav[hidden]{display:none!important}" +
  ".plyr .svp-fsnav svg{display:block!important;width:26px!important;height:26px!important;fill:none!important;stroke:currentColor!important;" +
  "stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}" +
  ".plyr.plyr--hide-controls .svp-fsnav{opacity:0;pointer-events:none}";

function svpFsIsNative() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

// Enters full screen on `next` once the page has left it. A page can't hand
// native full screen from one element to another (the first comes back when
// the second exits), so it waits for the exit, then enters, still inside
// the click's user activation. Plyr's own (fallback) full screen has no
// exit to wait for: it enters at once.
function svpFsEnterWhenOut(next) {
  var enter = function () {
    try {
      next.fullscreen.enter();
      var p = next.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {}
  };
  if (!svpFsIsNative()) {
    enter();
    return;
  }
  var done = false;
  var stop = function () {
    done = true;
    document.removeEventListener("fullscreenchange", go);
    document.removeEventListener("webkitfullscreenchange", go);
  };
  var go = function () {
    if (done || svpFsIsNative()) return;
    stop();
    enter();
  };
  document.addEventListener("fullscreenchange", go);
  document.addEventListener("webkitfullscreenchange", go);
  setTimeout(function () {
    go();
    stop();
  }, 1500);
}

// The element Plyr puts in full screen for `p`.
function svpFsTarget(p) {
  try {
    return (p.fullscreen && p.fullscreen.target) || p.elements.container;
  } catch (e) {
    return null;
  }
}

// Handing native full screen straight over (like YouTube: no exit, no
// re-enter). A request on another element while in full screen switches at
// once, but the browser keeps the earlier element underneath: leaving full
// screen from the new video would bring the old one back. So while a hand-
// over is live, any element that surfaces other than the current video is
// exited too (hidden by .svp-fs-left so it doesn't flash), until the page
// is fully out. Esc leaves everything at once anyway.
var svpFsChain = { cur: null, left: [] };
function svpFsChainReset() {
  for (var i = 0; i < svpFsChain.left.length; i++) {
    svpFsChain.left[i].classList.remove("svp-fs-left");
  }
  svpFsChain.left = [];
  svpFsChain.cur = null;
}
function svpFsChainWatch() {
  if (window.__svpFsChainWatch) return;
  window.__svpFsChainWatch = true;
  var st = document.createElement("style");
  st.textContent =
    ".plyr.svp-fs-left{background:#000!important}" +
    ".plyr.svp-fs-left>*{visibility:hidden!important}";
  document.head.appendChild(st);
  var onChange = function () {
    if (!svpFsChain.cur) return;
    var el = document.fullscreenElement || document.webkitFullscreenElement;
    if (!el) {
      svpFsChainReset();
      return;
    }
    if (el !== svpFsChain.cur) {
      try {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (e) {}
    }
  };
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
}

// Leaves full screen on `cur` and enters it on `next`.
function svpFsMove(cur, next) {
  try {
    cur.pause();
  } catch (e) {}
  var from = svpFsTarget(cur);
  var to = svpFsTarget(next);
  var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (
    from &&
    to &&
    fsEl === from &&
    (to.requestFullscreen || to.webkitRequestFullscreen)
  ) {
    svpFsChainWatch();
    if (svpFsChain.left.indexOf(from) === -1) svpFsChain.left.push(from);
    from.classList.add("svp-fs-left");
    var i = svpFsChain.left.indexOf(to);
    if (i !== -1) svpFsChain.left.splice(i, 1);
    to.classList.remove("svp-fs-left");
    svpFsChain.cur = to;
    // The browser refused the hand-over: fall back to exit, then enter.
    var offErr = function () {
      document.removeEventListener("fullscreenerror", onErr);
      document.removeEventListener("webkitfullscreenerror", onErr);
    };
    var onErr = function () {
      offErr();
      if (svpFsChain.cur !== to) return;
      svpFsChain.cur = null;
      from.classList.remove("svp-fs-left");
      try {
        cur.fullscreen.exit();
      } catch (e) {}
      svpFsEnterWhenOut(next);
    };
    document.addEventListener("fullscreenerror", onErr);
    document.addEventListener("webkitfullscreenerror", onErr);
    setTimeout(offErr, 2000);
    try {
      next.fullscreen.enter();
      var p = next.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {}
    return;
  }
  try {
    cur.fullscreen.exit();
  } catch (e) {}
  svpFsEnterWhenOut(next);
}

// The arrow buttons themselves, in `player`'s container. `go(dir)` moves
// to the previous (-1) / next (1) video; `has(dir)` says whether there is
// one. Returns false when the player already has them.
function svpFsNavButtons(player, go, has) {
  var c = player && player.elements && player.elements.container;
  if (!c || c.querySelector(".svp-fsnav")) return false;
  if (!document.getElementById("svp-fsnav-css")) {
    var st = document.createElement("style");
    st.id = "svp-fsnav-css";
    st.textContent = SVP_FSNAV_CSS;
    document.head.appendChild(st);
  }
  var make = function (dir) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "svp-fsnav svp-fsnav-" + (dir < 0 ? "prev" : "next");
    b.setAttribute("aria-label", svpT(dir < 0 ? "previous" : "next"));
    b.innerHTML = svpNavIcon("chevron", dir);
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (has(dir)) go(dir);
    });
    // Plyr shows its controls on a tap; keep a tap on an arrow from also
    // pausing the video under it.
    b.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
    });
    c.appendChild(b);
    return b;
  };
  var prev = make(-1);
  var next = make(1);
  // No arrow past the first or last video.
  var sync = function () {
    prev.hidden = !has(-1);
    next.hidden = !has(1);
  };
  sync();
  player.on("enterfullscreen", sync);
  return true;
}

function svpFsNav(player, list, idx) {
  // Skips tiles without a player of ours (Instagram's embed).
  var at = function (dir) {
    for (var i = idx + dir; i >= 0 && i < list.length; i += dir) {
      if (list[i]) return list[i];
    }
    return null;
  };
  svpFsNavButtons(
    player,
    function (dir) {
      var next = at(dir);
      if (next && next !== player) svpFsMove(player, next);
    },
    function (dir) {
      return !!at(dir);
    },
  );
}

// The same arrows on the player inside a popup / lightbox gallery. The
// gallery builds a new player for each video, and full screen ends when the
// element showing it leaves the page. So full screen goes to the popup's
// frame (.svp-pp-media), which stays while the videos inside it change: the
// next video plays on in full screen, with no exit and re-enter.
function svpPopupFsFrame(ctx) {
  return (ctx && ctx.root && ctx.root.querySelector(".svp-pp-media")) || null;
}
// A video with a player of ours (Instagram's embed has none).
function svpPopupFsPlays(item) {
  return !!item && svpPopupSource(item.url, item.videoType) !== "instagram";
}
function svpPopupFsNav(ctx, p) {
  if (!ctx || ctx.story || ctx.items.length < 2) return;
  var frame = svpPopupFsFrame(ctx);
  var c = p && p.elements && p.elements.container;
  // `elements.fullscreen` is what Plyr shows full screen (its own
  // fullscreen.container option sets it). Not when the shopper was quicker
  // and the player itself is full screen already, and not without element
  // full screen (iPhone): see svpPopupFsCarry for both.
  if (frame && c && svpFsOk() && svpFsEl() !== c) {
    p.elements.fullscreen = frame;
    // Already in full screen from the video before: tell this player, now
    // and once an embed has built its controls.
    var sync = function () {
      try {
        if (svpFsEl() === frame) p.fullscreen.onChange();
      } catch (e) {}
    };
    p.on("ready", sync);
    sync();
  }
  // Steps to the next video with a player; the gallery wraps round.
  var step = function (dir) {
    var n = ctx.items.length;
    for (var k = 1; k < n; k++) {
      if (svpPopupFsPlays(ctx.items[(ctx.index + dir * k + n * k) % n]))
        return dir * k;
    }
    return 0;
  };
  svpFsNavButtons(
    p,
    function (dir) {
      if (window.__svpPopupOpenCtx === ctx) svpPopupGo(step(dir));
    },
    function (dir) {
      return !!step(dir);
    },
  );
}
// Before the gallery swaps videos: a player that is itself full screen takes
// full screen with it. Where that is Plyr's own (fallback) full screen, the
// frame covers the page until the next player takes over, so the popup never
// shows in between. svpPopupFsResume puts the next video in full screen.
function svpPopupFsCarry(ctx) {
  var frame = svpPopupFsFrame(ctx);
  var p = frame && svpPopupPlayer(ctx.root);
  var c = p && p.elements && p.elements.container;
  if (!c) return;
  var fallback = c.classList.contains("plyr--fullscreen-fallback");
  if (!fallback && svpFsEl() !== c) return;
  ctx.fsCarry = true;
  try {
    p.fullscreen.exit();
  } catch (e) {}
  // After the exit: this player uncovers the frame on it (svpPopupFsRelease).
  if (fallback) frame.classList.add("svp-pp-fshold");
}
function svpPopupFsResume(ctx, p) {
  if (ctx.fsCarry) svpFsEnterWhenOut(p);
  ctx.fsCarry = false;
  svpPopupFsRelease(svpPopupFsFrame(ctx), p);
}
// Uncovers the page once the new player is drawn: it stays hidden behind its
// loader (.wrapper) for a moment. At once when the shopper leaves full screen.
function svpPopupFsRelease(frame, p) {
  if (!frame || !frame.classList.contains("svp-pp-fshold")) return;
  var until = Date.now() + 4000;
  var release = function () {
    clearInterval(timer);
    frame.classList.remove("svp-pp-fshold");
  };
  var timer = setInterval(function () {
    // Another video since: that one's player uncovers it.
    if (!p.elements || !frame.contains(p.elements.container))
      return clearInterval(timer);
    if (!frame.querySelector(".wrapper") || Date.now() > until) release();
  }, 50);
  p.on("exitfullscreen", release);
}
// Out of full screen: the popup closes, or the video has no player of ours
// and so no button to leave with.
function svpPopupFsDrop(ctx) {
  ctx.fsCarry = false;
  var frame = svpPopupFsFrame(ctx);
  if (!frame) return;
  frame.classList.remove("svp-pp-fshold");
  if (svpFsEl() !== frame) return;
  try {
    var r = (document.exitFullscreen || document.webkitExitFullscreen).call(
      document,
    );
    if (r && r.catch) r.catch(function () {});
  } catch (e) {}
}

// The app's public host, where the video share page (/share/<id>) lives.
// The same host the settings and tracking calls above use.
var SVP_APP_ORIGIN = "https://shopify-video-app-test.bplugins.com";

// Where share links start: the app's public address, which social crawlers
// can reach. Not the store's own domain: a store with a storefront password
// (every development store, and stores before launch) sends crawlers to its
// /password page, so posts would show no video preview. On a storefront the
// address comes from the app itself, through the app proxy (it is the dev
// tunnel under `shopify app dev`, the live server in production). The share
// page sets window.__svpShareBase itself.
var SVP_SHARE_ORIGIN_KEY = "svp-share-origin";
var SVP_ORIGIN_RE = /^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i;
function svpShareLoadOrigin() {
  if (window.__svpShareOrigin !== undefined) return;
  window.__svpShareOrigin = "";
  if (!window.Shopify || window.__svpEmbed || window.__svpShareBase) return;
  try {
    var kept = sessionStorage.getItem(SVP_SHARE_ORIGIN_KEY);
    if (kept && SVP_ORIGIN_RE.test(kept)) {
      window.__svpShareOrigin = kept;
      return;
    }
  } catch (e) {}
  fetch("/apps/svp-player/share-origin", { credentials: "same-origin" })
    .then(function (r) {
      return r.ok ? r.json() : null;
    })
    .then(function (j) {
      var o = j && typeof j.origin === "string" ? j.origin : "";
      if (!SVP_ORIGIN_RE.test(o)) return;
      window.__svpShareOrigin = o;
      try {
        sessionStorage.setItem(SVP_SHARE_ORIGIN_KEY, o);
      } catch (e) {}
    })
    .catch(function () {});
}
function svpShareBase() {
  if (window.__svpShareBase) return window.__svpShareBase;
  if (window.__svpShareOrigin) return window.__svpShareOrigin;
  // Not known (yet): the store's own proxy path still opens the video page.
  if (window.Shopify && !window.__svpEmbed) {
    return window.location.origin + "/apps/svp-player";
  }
  return SVP_APP_ORIGIN;
}

// The video share page's link, with the store page to send viewers back to.
// Mirrors shareVideoUrl in app/utils/sharePage.js: keep the two in step.
function svpShareVideoUrl(origin, id, storeUrl, item) {
  if (!origin || !/^[a-f\d]{24}$/i.test(String(id || ""))) return "";
  var qs = [];
  if (item !== undefined && item !== null && /^\d{1,3}$/.test(String(item))) {
    qs.push("item=" + item);
  }
  if (storeUrl) qs.push("to=" + encodeURIComponent(storeUrl));
  return origin + "/share/" + id + (qs.length ? "?" + qs.join("&") : "");
}

// The page the shopper is on. On the video share page, the store page the
// video was shared from. Inside the /embed iframe, the parent page when the
// browser lets us see it, else the embed page itself.
function svpSharePage() {
  if (window.__svpShareTo) return window.__svpShareTo;
  try {
    if (window.top !== window) return window.top.location.href;
  } catch (e) {
    try {
      var ref = document.referrer && new URL(document.referrer);
      if (ref && ref.pathname.length > 1) return ref.href;
    } catch (e2) {}
  }
  return window.location.href;
}

function svpSharePageUrl(network, utm) {
  var u;
  try {
    u = new URL(svpSharePage());
  } catch (e) {
    return "";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "";
  u.hash = "";
  Array.from(u.searchParams.keys()).forEach(function (k) {
    if (k.toLowerCase().indexOf("utm_") === 0) u.searchParams.delete(k);
  });
  if (utm) {
    u.searchParams.set("utm_source", SVP_SHARE_UTM_SOURCE[network] || "share");
    u.searchParams.set(
      "utm_medium",
      network === "email" ? "email" : network === "sms" ? "sms" : "social",
    );
    u.searchParams.set("utm_campaign", "video_share");
  }
  return u.toString();
}

function svpShareLink(network, url, title, image) {
  if (!url) return "";
  var e = encodeURIComponent;
  var text = String(title || "").trim();
  switch (network) {
    case "facebook":
      return "https://www.facebook.com/sharer/sharer.php?u=" + e(url);
    case "x":
      return (
        "https://twitter.com/intent/tweet?url=" +
        e(url) +
        (text ? "&text=" + e(text) : "")
      );
    case "whatsapp":
      return "https://wa.me/?text=" + e(text ? text + " " + url : url);
    case "pinterest":
      return (
        "https://pinterest.com/pin/create/button/?url=" +
        e(url) +
        (image ? "&media=" + e(image) : "") +
        (text ? "&description=" + e(text) : "")
      );
    case "linkedin":
      return "https://www.linkedin.com/sharing/share-offsite/?url=" + e(url);
    case "telegram":
      return (
        "https://t.me/share/url?url=" +
        e(url) +
        (text ? "&text=" + e(text) : "")
      );
    case "email":
      return (
        "mailto:?subject=" +
        e(text) +
        "&body=" +
        e(text ? text + "\n\n" + url : url)
      );
    case "reddit":
      return (
        "https://www.reddit.com/submit?url=" +
        e(url) +
        (text ? "&title=" + e(text) : "")
      );
    case "threads":
      return (
        "https://www.threads.net/intent/post?text=" +
        e(text ? text + " " + url : url)
      );
    case "bluesky":
      return (
        "https://bsky.app/intent/compose?text=" +
        e(text ? text + " " + url : url)
      );
    case "tumblr":
      return (
        "https://www.tumblr.com/widgets/share/tool?canonicalUrl=" +
        e(url) +
        (text ? "&title=" + e(text) : "")
      );
    case "line":
      return "https://social-plugins.line.me/lineit/share?url=" + e(url);
    case "sms":
      return "sms:?&body=" + e(text ? text + " " + url : url);
    default:
      return "";
  }
}

function svpShareCopy(text) {
  // The Clipboard API first; if the browser refuses it (no permission, an
  // iframe without clipboard access), the older execCommand copy.
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(function () {
      return svpShareCopyLegacy(text);
    });
  }
  return svpShareCopyLegacy(text);
}

function svpShareCopyLegacy(text) {
  return new Promise(function (resolve, reject) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      ok ? resolve() : reject();
    } catch (e) {
      reject(e);
    }
  });
}

function svpShareLabel(network) {
  if (network === "copy") return svpT("share_copy_link");
  if (network === "email") return svpT("share_email");
  return SVP_SHARE_BRAND[network][1];
}

// Adds the Share button and menu to a Plyr player. `image` is the poster,
// which Pinterest pins; `id` the player and `item` a grid video's index.
// What gets shared is the video's share page (/share/<id>), so social sites
// show the video, with the store page (UTM-tagged) as its way back to the
// store. Safe to call more than once for the same player.
// `own` (optional) is for viewers without a Plyr control bar, such as the
// story viewer: { container, button, onOpen, onClose }. Its button opens the
// menu, and the menu sits in `container`, below the button. There `image`
// and `item` may be functions, read each time the menu opens, so the link
// follows the story on screen.
function svpShareAttach(player, options, image, id, item, own) {
  var cfg = svpShareConfig(options);
  if (!cfg || (!player && !own)) return;
  svpShareLoadOrigin();
  var val = function (v) {
    return typeof v === "function" ? v() : v;
  };
  var shareUrl = function (network) {
    var store = svpSharePageUrl(network, cfg.utm);
    return svpShareVideoUrl(svpShareBase(), id, store, val(item)) || store;
  };
  if (!document.getElementById("svp-share-css")) {
    var styleEl = document.createElement("style");
    styleEl.id = "svp-share-css";
    styleEl.textContent = SVP_SHARE_CSS;
    document.head.appendChild(styleEl);
  }

  var build = function () {
    var container = own
      ? own.container
      : player.elements && player.elements.container;
    if (!container || container.querySelector(".svp-share-host")) return;
    var bar =
      !own &&
      cfg.placement === "controls" &&
      container.querySelector(".plyr__controls");
    // Plyr builds an empty bar when every control is off: that counts as none.
    if (bar && !bar.querySelector(".plyr__controls__item")) bar = null;
    // The control bar is turned off (or not built yet for a YouTube/Vimeo
    // player): float the button instead of losing it. "ready" retries.
    if (!own && cfg.placement === "controls" && !bar && !player.ready) return;
    var inBar = !!bar;

    var btn = own ? own.button : document.createElement("button");
    if (own) {
      btn.setAttribute("aria-label", svpT("share"));
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.title = svpT("share");
      btn.innerHTML = SVP_SHARE_ICONS.share;
      btn.hidden = false;
    } else {
      btn.type = "button";
      btn.className = inBar
        ? "plyr__controls__item plyr__control svp-share-btn svp-share-ctl"
        : "svp-share-btn svp-share-ov svp-share-at-" + cfg.placement;
      btn.setAttribute("aria-label", svpT("share"));
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.innerHTML =
        SVP_SHARE_ICONS.share +
        (inBar
          ? '<span class="plyr__tooltip">' + svpT("share") + "</span>"
          : "");
      if (!inBar) btn.title = svpT("share");
    }

    var menu = document.createElement("ul");
    menu.className = "svp-share-menu";
    menu.setAttribute("aria-label", svpT("share"));
    menu.hidden = true;
    var status = document.createElement("li");
    status.className = "svp-share-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    var copiedTimer = 0;

    var title = document.title || "";
    var items = cfg.networks.map(function (network) {
      var li = document.createElement("li");
      var isLink = network !== "copy";
      var el = document.createElement(isLink ? "a" : "button");
      el.className = "svp-share-item";
      if (isLink) {
        if (network !== "email") {
          el.target = "_blank";
          el.rel = "noopener noreferrer";
        }
      } else {
        el.type = "button";
      }
      var label = svpShareLabel(network);
      el.innerHTML =
        '<span class="svp-share-ico" style="background:' +
        SVP_SHARE_BRAND[network][0] +
        '">' +
        SVP_SHARE_ICONS[network] +
        '</span><span class="svp-share-label"></span>';
      el.querySelector(".svp-share-label").textContent = label;
      // The icon's name on hover.
      el.title =
        isLink && SVP_SHARE_BRAND[network][1]
          ? svpT("share_on", { network: label })
          : label;
      if (isLink && SVP_SHARE_BRAND[network][1]) {
        el.setAttribute("aria-label", el.title);
      }
      el.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var url = shareUrl(network);
        if (network === "copy") {
          ev.preventDefault();
          svpShareCopy(url).then(
            function () {
              // A green tick and "Link copied" for 2 s.
              clearTimeout(copiedTimer);
              el.classList.add("svp-share-done");
              el.querySelector(".svp-share-ico").innerHTML =
                SVP_SHARE_ICONS.check;
              status.textContent = svpT("share_link_copied");
              replace();
              copiedTimer = setTimeout(function () {
                el.classList.remove("svp-share-done");
                el.querySelector(".svp-share-ico").innerHTML =
                  SVP_SHARE_ICONS.copy;
                status.textContent = "";
                replace();
              }, 2000);
            },
            function () {
              // The browser refused to copy: show the link, selected, so the
              // shopper can copy it themselves.
              clearTimeout(copiedTimer);
              status.textContent = "";
              var field = document.createElement("input");
              field.className = "svp-share-field";
              field.readOnly = true;
              field.value = url;
              field.setAttribute("aria-label", svpT("share_copy_link"));
              status.appendChild(field);
              replace();
              field.focus({ preventScroll: true });
              field.select();
            },
          );
        } else {
          // Refresh the link in case the page URL changed since the popup
          // opened (a variant picked, for example).
          var href = svpShareLink(network, url, title, val(image));
          el.href = href;
          // On a computer the network's share page opens in a small window
          // with the link filled in. On a phone the link is followed as is,
          // so WhatsApp, Telegram, Facebook… open in their app. Email always
          // goes to the mail app. If the window is blocked, the link opens
          // in a new tab instead.
          var touch =
            window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
          if (network !== "email" && !touch) {
            var w = 620;
            var h = 640;
            var win = window.open(
              href,
              "svp-share",
              "popup=yes,width=" +
                w +
                ",height=" +
                h +
                ",left=" +
                Math.max(0, (screen.width - w) / 2) +
                ",top=" +
                Math.max(0, (screen.height - h) / 2),
            );
            if (win) {
              ev.preventDefault();
              try {
                win.opener = null;
              } catch (e) {}
            }
          }
          setTimeout(function () {
            close(false);
          }, 0);
        }
      });
      li.appendChild(el);
      menu.appendChild(li);
      return { network: network, el: el };
    });
    menu.appendChild(status);

    // The popup is in a shadow root, so the event's path, not its target
    // (which is retargeted to the host), says where the click was.
    // The popup changed size ("Link copied" shown or gone): place it again.
    function replace() {
      if (!menu.hidden) svpSharePlace(container, btn, menu, inBar);
    }
    var onDocDown = function (ev) {
      var path = ev.composedPath ? ev.composedPath() : [ev.target];
      if (path.indexOf(menu) === -1 && path.indexOf(btn) === -1) close(false);
    };
    function open() {
      items.forEach(function (it) {
        if (it.el.tagName === "A") {
          var href = svpShareLink(
            it.network,
            shareUrl(it.network),
            title,
            val(image),
          );
          // No shareable page (not http/https): hide the target rather than
          // leave a link that points back at this page.
          it.el.parentNode.hidden = !href;
          if (href) it.el.href = href;
        }
      });
      status.textContent = "";
      menu.hidden = false;
      svpSharePlace(container, btn, menu, inBar);
      btn.setAttribute("aria-expanded", "true");
      container.classList.add("svp-share-open");
      document.addEventListener("pointerdown", onDocDown, true);
      if (own && own.onOpen) own.onOpen();
      var first = menu.querySelector("li:not([hidden]) .svp-share-item");
      if (first) first.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      container.classList.remove("svp-share-open");
      document.removeEventListener("pointerdown", onDocDown, true);
      if (own && own.onClose) own.onClose();
      if (refocus) btn.focus({ preventScroll: true });
    }

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      menu.hidden ? open() : close(false);
    });
    // Keys inside the menu are the menu's: Escape closes it, arrows move, and
    // nothing reaches Plyr's own shortcuts (space = play, f = fullscreen).
    menu.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      var els = items
        .map(function (it) {
          return it.el;
        })
        .filter(function (el) {
          return !el.parentNode.hidden;
        });
      var i = els.indexOf(root.activeElement || document.activeElement);
      if (ev.key === "Escape") {
        ev.preventDefault();
        close(true);
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowRight") {
        ev.preventDefault();
        els[(i + 1) % els.length].focus();
      } else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
        ev.preventDefault();
        els[(i - 1 + els.length) % els.length].focus();
      }
    });
    menu.addEventListener("click", function (ev) {
      ev.stopPropagation();
    });

    var root = svpShareHost(container);
    if (own) {
      // The viewer's own button is already in place; let it close the menu.
      own.close = close;
    } else if (inBar) {
      var fs = bar.querySelector('[data-plyr="fullscreen"]');
      bar.insertBefore(btn, fs || null);
    } else {
      root.appendChild(btn);
    }
    root.appendChild(menu);
    if (own) return;
    // Fullscreen moves the player; a menu left open would sit in the wrong place.
    player.on("enterfullscreen", function () {
      close(false);
    });
    player.on("exitfullscreen", function () {
      close(false);
    });
  };

  build();
  if (player && typeof player.on === "function") player.on("ready", build);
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
    // Name the container we actually have rather than guessing HEVC: the
    // server's Content-Type when the probe returns one (cloud URLs such as
    // the Drive API carry no file extension), else the URL's extension.
    function codecAdvice(contentType) {
      if (!playsH264) return "No supported video format was found.";
      var ct = String(contentType || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      var ext = "";
      try {
        var m = /\.([a-z0-9]{2,5})$/i.exec(
          new URL(src, location.href).pathname,
        );
        ext = m ? m[1].toLowerCase() : "";
      } catch (e) {}
      var fix =
        " Re-encode it as H.264 MP4, or add it to Shopify as a Video " +
        "(Shopify transcodes those) instead of as a file under Content > Files.";
      if (ct === "video/webm" || ext === "webm") {
        return (
          "The file is WebM. H.264/MP4 plays in this browser, so the codec " +
          "inside this WebM is not supported here \u2014 often VP9 with " +
          "transparency or AV1, which Safari and older browsers cannot " +
          "decode." +
          fix
        );
      }
      if (ct === "video/quicktime" || ext === "mov") {
        return (
          "The file is a QuickTime .mov. H.264/MP4 plays in this browser, so " +
          "the codec inside is not supported here \u2014 most often " +
          "H.265/HEVC (an iPhone's default) or ProRes." +
          fix
        );
      }
      if (
        ct &&
        ct.indexOf("video/") !== 0 &&
        ct !== "application/octet-stream"
      ) {
        return (
          "The server sent " +
          ct +
          ", not a video \u2014 the URL may point " +
          "to a web page or an error page instead of the video file itself."
        );
      }
      return (
        "H.264/MP4 plays in this browser, so the file is in a format it does " +
        "not support \u2014 most often H.265/HEVC, which plays in Safari but " +
        "not in Chrome or Firefox." +
        fix
      );
    }

    function report(reachability, contentType) {
      try {
        console.error(prefix + reachability + codecAdvice(contentType));
      } catch (e) {}
    }
    if (!src) {
      report("No source URL was set. ");
    } else {
      try {
        // A 2-byte GET, not HEAD: some hosts answer HEAD with 200 while the
        // real GET the <video> sends is refused (Google's Drive API returns
        // 403 to browsers streaming a keyed URL), which a HEAD probe would
        // misreport as a codec problem.
        fetch(src, { headers: { Range: "bytes=0-1" } })
          .then(function (r) {
            var ct = "";
            try {
              ct = r.headers.get("content-type") || "";
            } catch (e) {}
            try {
              if (r.body) r.body.cancel();
            } catch (e) {}
            report(
              r.ok
                ? "The URL responds (HTTP " +
                    r.status +
                    (ct ? ", " + ct : "") +
                    "), so the link is not broken. "
                : "The file itself returned HTTP " +
                    r.status +
                    " \u2014 fix the video URL first. ",
              r.ok ? ct : "",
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

// ═══════════════════════════════════════════════════════════════════════════
// Shoppable video (data.shoppable, Pro)
// ═══════════════════════════════════════════════════════════════════════════
// Product tags shown inside the video: product cards in a corner, or pulsing
// hotspots on the product, each for the whole video or for a time range, plus
// a "Shop" bag listing every product. Tapping one opens a product panel
// (images, price, options, quantity, add to cart) without leaving the video.
//
// Only the product handle comes from the app. Everything the shopper sees is
// read live from the theme's own /products/<handle>.js and the cart is the
// theme's own /cart/add.js, so prices follow the shopper's currency, market
// and language, stock is always current, and nothing goes through the app
// server. svpShopAttach() is called wherever a player is built: single,
// grid item, popup / lightbox (through the inline renderer) and stories.
//
// Mirrors app/utils/shoppable.js (normalizeShoppable) — keep the two in step.
// The admin preview uses a copy of the styles: after changing
// svpShopInjectCss(), run `node scripts/gen-shop-css.mjs`.

window.__svpShopProducts = window.__svpShopProducts || {};

var SVP_SHOP_LAYOUTS = ["card", "hotspot"];
// Cards: a corner, the bottom centre, a full-width bar along the bottom, or
// "below" — under the video, outside the player (inside it in fullscreen and
// popups, where there is no "under").
var SVP_SHOP_POSITIONS = [
  "bottom-left",
  "bottom-right",
  "top-left",
  "top-right",
  "bottom-center",
  "bottom-full",
  "below",
];
var SVP_SHOP_AFTER = ["stay", "drawer", "cart", "checkout"];
// Card styles. Mirrors SHOP_CARD_STYLES in app/utils/shoppable.js.
var SVP_SHOP_CARD_STYLES = ["card", "pill", "detailed", "glass", "tile", "bar"];
var SVP_SHOP_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
var SVP_SHOP_HANDLE_BAD = /[\s\/\\?#%"'<>`{}|^]/;

var SVP_SHOP_ICON = {
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus:
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
};

// Off in the iframe embed (its cart would be the app's domain, not the
// shop's) and anywhere that isn't a Shopify storefront (the headless script).
function svpShopCanSell() {
  return !window.__svpEmbed && !!window.Shopify && typeof fetch === "function";
}

// The storefront's locale-aware root ("/", "/fr/", "/en-ca/").
function svpShopRoot() {
  var r = window.Shopify && window.Shopify.routes && window.Shopify.routes.root;
  r =
    typeof r === "string" && r.charAt(0) === "/" && r.indexOf("//") === -1
      ? r
      : "/";
  return r.charAt(r.length - 1) === "/" ? r : r + "/";
}

function svpShopNum(v, min, max, d) {
  var n = Number(v);
  if (v === null || v === "" || !isFinite(n)) return d;
  return Math.min(max, Math.max(min, n));
}

// The settings and tags for one video (`itemId` is a grid item's _id, "" for
// a single player), or null when there is nothing to show.
function svpShopConfig(data, itemId) {
  var s = data && data.data && data.data.shoppable;
  if (!s || s.enabled !== true || !svpShopCanSell()) return null;
  var item = itemId || "";
  var tags = (Array.isArray(s.tags) ? s.tags : [])
    .filter(function (t) {
      return (
        t &&
        typeof t.handle === "string" &&
        t.handle &&
        t.handle.length <= 255 &&
        !SVP_SHOP_HANDLE_BAD.test(t.handle) &&
        String(t.item || "") === item
      );
    })
    .slice(0, 30)
    .map(function (t, i) {
      var start = svpShopNum(t.start, 0, 86400, 0);
      var end = svpShopNum(t.end, 0, 86400, 0);
      return {
        id: "s" + i,
        handle: t.handle,
        range: t.timing === "range",
        start: start,
        end: end > start ? end : 0,
        x: svpShopNum(t.x, 3, 97, 50),
        y: svpShopNum(t.y, 3, 97, 50),
        order: i,
      };
    });
  if (!tags.length) return null;
  var pick = function (v, list) {
    return list.indexOf(v) > -1 ? v : list[0];
  };
  var hex = function (v, d) {
    return typeof v === "string" && SVP_SHOP_HEX.test(v) ? v : d;
  };
  return {
    layout: pick(s.layout, SVP_SHOP_LAYOUTS),
    position: pick(s.position, SVP_SHOP_POSITIONS),
    cardStyle: pick(s.cardStyle, SVP_SHOP_CARD_STYLES),
    showBag: s.showBag !== false,
    afterAdd: pick(s.afterAdd, SVP_SHOP_AFTER),
    accent: hex(s.accent, "#111111"),
    accentText: hex(s.accentText, "#ffffff"),
    tags: tags,
  };
}

function svpShopActive(tag, t) {
  if (!tag.range) return true;
  return t >= tag.start && (tag.end <= 0 || t < tag.end);
}

// Product JSON from the theme, cached per handle for the page. Resolves to
// null for a product that's gone, unpublished or unreadable.
function svpShopProduct(handle) {
  var cache = window.__svpShopProducts;
  if (!cache[handle]) {
    cache[handle] = fetch(
      svpShopRoot() + "products/" + encodeURIComponent(handle) + ".js",
      { credentials: "same-origin", headers: { Accept: "application/json" } },
    )
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (p) {
        return p && p.id && Array.isArray(p.variants) && p.variants.length
          ? p
          : null;
      })
      .catch(function () {
        return null;
      });
  }
  return cache[handle];
}

// Money from the theme's JSON (always in the currency's minor unit × 100).
function svpShopMoney(cents) {
  var n = Number(cents) / 100;
  if (!isFinite(n)) return "";
  var cur =
    (window.Shopify &&
      window.Shopify.currency &&
      window.Shopify.currency.active) ||
    "";
  if (cur) {
    try {
      return new Intl.NumberFormat(svpLocale() || undefined, {
        style: "currency",
        currency: cur,
      }).format(n);
    } catch (e) {}
  }
  return n.toFixed(2);
}

function svpShopPriceText(p) {
  var price = svpShopMoney(p.price);
  return p.price_varies ? svpT("shop_from", { price: price }) : price;
}

// A CDN image at about `w` pixels wide.
function svpShopImg(src, w) {
  if (!src || typeof src !== "string") return "";
  var url = src.replace(/([?&])width=\d+&?/, "$1");
  url += (url.indexOf("?") > -1 ? "&" : "?") + "width=" + w;
  return svpSafeUrl(url);
}

function svpShopFirstImage(p) {
  return (
    (p.featured_image && (p.featured_image.src || p.featured_image)) ||
    (p.images && p.images[0]) ||
    ""
  );
}

// ── The layer over the video ──
// `host` is only given for the story viewer's own <video> (no Plyr there).
// Analytics for shoppable videos: "product_click" when the shopper opens a
// product, "add_to_cart" when one goes into the cart. Sent to the same track
// endpoint as plays, but with an `event` field, so the server files them apart
// and play counts are never affected. Beacon, so a redirect to the cart or
// checkout right after the add doesn't cancel it.
function svpShopTrack(ctx, type, handle, value) {
  try {
    var id = ctx && ctx.data && svpSafeId(ctx.data.id);
    if (!id || typeof __svpSend !== "function") return;
    var payload = {
      videoId: id,
      event: type,
      handle: handle || "",
      visitorId: window.__svpVisitorId,
      pageUrl: window.__svpEmbedParent || window.location.href,
    };
    if (typeof value === "number" && isFinite(value) && value >= 0)
      payload.value = value;
    __svpSend(payload, true);
  } catch (e) {}
}

// The value of one add to cart, in the STORE's currency (major units), for
// "Total Viewer Revenue". /cart/add.js prices are in the shopper's presentment
// currency, in cents; Shopify.currency.rate is presentment per store unit, so
// dividing by it converts back and every add sums in one currency. The line's
// `quantity` is the merged cart total, so the added `qty` is used instead.
function svpShopLineValue(line, qty) {
  try {
    var unit = Number(
      line && (line.final_price != null ? line.final_price : line.price),
    );
    var n = Number(qty) || 1;
    if (!isFinite(unit) || unit < 0) return null;
    var rate = Number(
      window.Shopify && window.Shopify.currency && window.Shopify.currency.rate,
    );
    if (!isFinite(rate) || rate <= 0) rate = 1;
    return Math.round((unit * n) / rate) / 100;
  } catch (e) {
    return null;
  }
}

function svpShopAttach(player, data, itemId, host) {
  try {
    if (!player || player.isAudio) return;
    var container = host || (player.elements && player.elements.container);
    if (!container) {
      if (player.once) {
        player.once("ready", function () {
          if (player.elements && player.elements.container)
            svpShopAttach(player, data, itemId);
        });
      }
      return;
    }
    // In the story viewer a tap surface covers the video; the tags go above it.
    var stage =
      !host &&
      container.closest &&
      container.closest(".svp-pp-story .svp-pp-stage");
    if (stage) container = stage;
    var bare = !!host || !!stage;
    // "Below": the layer sits under the player — after a grid tile's video,
    // or after a single player's box (which clips what overflows it).
    var belowHost = null;
    var belowAfter = null;
    if (
      !bare &&
      svpShopConfig(data, itemId) &&
      data.data.shoppable.layout !== "hotspot" &&
      data.data.shoppable.position === "below"
    ) {
      var tileEl =
        container.closest && container.closest('[class*="multi-player-item-"]');
      var single =
        !tileEl &&
        container.closest &&
        container.closest('[id^="starVideoPlayer-"]');
      if (tileEl) belowHost = tileEl;
      else if (single && single.parentNode) {
        belowHost = single.parentNode;
        belowAfter = single;
      }
    }
    var old = container.__svpShop;
    if (old) {
      if (old.player === player && !old.dead) return;
      old.destroy();
    }
    var cfg = svpShopConfig(data, itemId);
    if (!cfg) return;
    svpShopInjectCss();

    var layer = document.createElement("div");
    layer.className =
      "svp-shop svp-shop-l-" +
      cfg.layout +
      " svp-shop-pos-" +
      // Nowhere to go "below" in a banner or story: the corner.
      (bare && cfg.position === "below" ? "bottom-left" : cfg.position) +
      (cfg.layout === "card" ? " svp-shop-st-" + cfg.cardStyle : "") +
      (bare ? " svp-shop-bare" : "");
    layer.style.setProperty("--svp-shop-accent", cfg.accent);
    layer.style.setProperty("--svp-shop-accent-text", cfg.accentText);
    layer.innerHTML =
      '<div class="svp-shop-cards"></div>' +
      (cfg.showBag
        ? '<button type="button" class="svp-shop-bag" style="display:none">' +
          SVP_SHOP_ICON.bag +
          '<span class="svp-shop-bag-t">' +
          svpEsc(svpT("shop_bag")) +
          '</span><span class="svp-shop-bag-n"></span></button>'
        : "");
    // Our buttons sit on the video: keep their taps from also toggling play,
    // seeking, or moving to the next story.
    [
      "click",
      "dblclick",
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "touchstart",
      "touchend",
    ].forEach(function (ev) {
      layer.addEventListener(ev, function (e) {
        e.stopPropagation();
      });
    });
    container.appendChild(layer);

    var ctx = {
      player: player,
      data: data,
      cfg: cfg,
      container: container,
      layer: layer,
      cards: layer.querySelector(".svp-shop-cards"),
      bag: layer.querySelector(".svp-shop-bag"),
      products: {},
      els: {},
      dead: false,
      small: false,
      maxCards: 2,
      full: false,
      fs: false,
      sideDismissed: "",
      sideCur: "",
    };
    ctx.destroy = function () {
      ctx.dead = true;
      if (ctx.onFs) {
        document.removeEventListener("fullscreenchange", ctx.onFs);
        document.removeEventListener("webkitfullscreenchange", ctx.onFs);
      }
      if (ctx.ro) {
        try {
          ctx.ro.disconnect();
        } catch (e) {}
      }
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      if (container.__svpShop === ctx) container.__svpShop = null;
    };
    container.__svpShop = ctx;

    var update = function () {
      if (ctx.dead) return;
      if (!layer.isConnected) {
        ctx.destroy();
        return;
      }
      svpShopUpdate(ctx);
    };
    ["timeupdate", "seeked", "play", "loadedmetadata"].forEach(function (ev) {
      try {
        player.on(ev, update);
      } catch (e) {}
    });

    // Small players (a phone, a grid tile, a corner popup) get compact
    // cards, and a short one only one card, so the video stays visible.
    var measure = function () {
      var w = container.clientWidth || 0;
      var h = container.clientHeight || 0;
      // The banner's product column isn't a video: it is a fixed 328px
      // column beside the text, so "small" (which hides the name and price)
      // and the short-player one-card limit don't apply to it.
      var small = !host && w > 0 && w < 520;
      var max = !host && (small || (h > 0 && h < 340)) ? 1 : 2;
      if (small !== ctx.small || max !== ctx.maxCards) {
        ctx.small = small;
        ctx.maxCards = max;
        layer.classList.toggle("svp-shop-sm", small);
        update();
      }
    };
    measure();
    if (typeof ResizeObserver === "function") {
      ctx.ro = new ResizeObserver(measure);
      ctx.ro.observe(container);
    }

    // Full-screen viewing (Plyr fullscreen, a popup / lightbox, stories):
    // the cards keep the merchant's chosen style; only "Below" becomes a
    // wide bar along the bottom of the video (see `on` below).
    var setFull = function () {
      if (ctx.dead) return;
      var fs = !bare && svpShopIsFs(container);
      if (fs !== ctx.fs) {
        ctx.fs = fs;
        ctx.sideDismissed = "";
        ctx.sideCur = "";
        // Leaving fullscreen takes the side panel with it.
        var open = window.__svpShopSheet;
        if (!fs && open && open.ctx === ctx && open.side) svpShopClose(true);
        if (fs) update();
      }
      // A popup / lightbox keeps the merchant's chosen card style (it used
      // to be forced into the wide bar, so every style looked the same
      // there). Only "Below", which has no room under the video inside the
      // dialog, still turns into the bar.
      var inDialog = !!(
        container.closest && container.closest(".svp-pp-dialog")
      );
      ctx.inDialog = inDialog;
      // The banner (a host element beside its text) keeps the chosen style
      // too; the story viewer stays the bar. Fullscreen keeps it as well
      // (as the admin preview does): forcing the wide bar there made every
      // style the same full-width strip. Only "Below", which has no room
      // under a fullscreen video, still turns into the bar.
      var below = ctx.cfg.position === "below";
      var on = (bare && !host) || ((fs || inDialog) && below);
      if (on !== ctx.full) {
        ctx.full = on;
        layer.classList.toggle("svp-shop-full", on);
        update();
      }
      // "Below" moves out under the player, and back in for fullscreen and
      // popups (a wide bar there, like the other positions).
      var out = !!belowHost && !on;
      if (out !== !!ctx.below) {
        ctx.below = out;
        layer.classList.toggle("svp-shop-below", out);
        if (out)
          belowHost.insertBefore(
            layer,
            belowAfter ? belowAfter.nextSibling : null,
          );
        else container.appendChild(layer);
        update();
      }
    };
    setFull();
    ["enterfullscreen", "exitfullscreen"].forEach(function (ev) {
      try {
        player.on(ev, function () {
          setTimeout(setFull, 30);
        });
      } catch (e) {}
    });
    ctx.onFs = function () {
      setTimeout(setFull, 30);
    };
    document.addEventListener("fullscreenchange", ctx.onFs);
    document.addEventListener("webkitfullscreenchange", ctx.onFs);

    if (ctx.bag) {
      ctx.bag.addEventListener("click", function () {
        svpShopOpen(ctx, null, ctx.bag);
      });
    }

    cfg.tags.forEach(function (tag) {
      svpShopProduct(tag.handle).then(function (p) {
        if (ctx.dead || !p) return;
        ctx.products[tag.id] = p;
        var el =
          cfg.layout === "hotspot"
            ? svpShopDotEl(ctx, tag, p)
            : svpShopCardEl(ctx, tag, p);
        el.style.order = tag.order;
        ctx.els[tag.id] = el;
        (cfg.layout === "hotspot" ? layer : ctx.cards).appendChild(el);
        svpShopBagCount(ctx);
        update();
      });
    });
  } catch (e) {}
}

function svpShopBagCount(ctx) {
  if (!ctx.bag) return;
  var n = Object.keys(ctx.products).length;
  ctx.bag.style.display = n ? "" : "none";
  ctx.bag.querySelector(".svp-shop-bag-n").textContent = String(n);
  ctx.bag.setAttribute("aria-label", svpT("shop_title") + " (" + n + ")");
}

// Fullscreen on a screen wide enough to keep the video beside the panel.
function svpShopSideOk(ctx) {
  return !!ctx.fs && window.innerWidth >= 600;
}

// The product the video is showing now: the active tag that started last.
function svpShopCurrentTag(ctx, t) {
  var best = null;
  ctx.cfg.tags.forEach(function (tag) {
    if (!ctx.products[tag.id] || !svpShopActive(tag, t)) return;
    if (
      !best ||
      tag.start > best.start ||
      (tag.start === best.start && tag.order < best.order)
    )
      best = tag;
  });
  return best;
}

// A video's first product (the earliest tag whose product has loaded).
function svpShopFirstTag(ctx) {
  var best = null;
  ctx.cfg.tags.forEach(function (tag) {
    if (!ctx.products[tag.id]) return;
    if (
      !best ||
      tag.start < best.start ||
      (tag.start === best.start && tag.order < best.order)
    )
      best = tag;
  });
  return best;
}

// The popup / lightbox / story viewer a player is in, if any.
function svpShopPp(ctx) {
  var c = ctx && ctx.container;
  return (c && c.closest && c.closest(".svp-pp-root")) || null;
}

// The side panel always shows the product the video is showing now, and goes
// away while the video shows none. It follows:
//  - in fullscreen, on its own;
//  - in a popup / story once the shopper opened a product there: swiping to
//    another video shows that video's product (svpShopDockWatch).
// The panel moves on when the video's product changes; a product the shopper
// picked themselves (a card, the list) stays until then. In a popup a
// product's time running out leaves the panel open; swiping to another video
// shows that video's product, or closes the panel if it has none. Closed by
// the shopper in a popup: gone for that video, back with the next one (on a
// phone: off until the popup is opened again). In fullscreen: back with the
// next product. Never while an add to cart is in flight.
function svpShopFollow(ctx, t) {
  if (ctx.dead) return;
  var pp = !ctx.fs && svpShopPp(ctx);
  var docked = !!pp && svpShopDockAuto(pp, ctx);
  if (!svpShopSideOk(ctx) && !docked) return;
  var sh = window.__svpShopSheet;
  // Another player's panel is open (unless it's the previous video of this
  // popup: then this one takes it over).
  if (sh && sh.ctx !== ctx && !(docked && sh.pp === pp)) return;
  var cur = svpShopCurrentTag(ctx, t);
  var id = cur ? cur.id : "";
  var changed = id !== ctx.sideCur;
  ctx.sideCur = id;
  if (!cur) {
    if (docked && (!sh || sh.pp === pp)) {
      // Same video, its product's time ran out: the panel stays on it.
      if (sh && sh.ctx === ctx) return;
      // Swiped to this video (or the popup just opened): show its product
      // even before that product's time in the video, or close the panel
      // when it has none.
      var first = svpShopFirstTag(ctx);
      if (first) {
        if (!sh || !sh.busy)
          svpShopOpen(ctx, first.id, null, { side: true, auto: true });
      } else if (sh && !sh.busy) svpShopClose(true);
      return;
    }
    if (sh && sh.side && !sh.busy && (sh.byVideo || sh.ctx !== ctx))
      svpShopClose(true);
    return;
  }
  if (!sh) {
    if (docked || ctx.sideDismissed !== id)
      svpShopOpen(ctx, id, null, { side: true, auto: true });
  } else if (sh.side && (changed || sh.ctx !== ctx) && !sh.busy) {
    svpShopOpen(ctx, id, null, { side: true, auto: true });
  }
}

// Whether a popup / story shows its products beside it. On by itself as soon
// as a Lightbox or centered Popup opens (shoppers don't have to find the
// product first), except in a corner Popup, on a phone (the sheet would cover most of the video: a tap opens it) and in a
// small corner story card until it's expanded. A product the shopper opens
// turns it on; the panel's close button turns it off until the popup is
// opened again.
function svpShopDockAuto(pp, ctx) {
  var f = pp.__svpShopFollow;
  // Closed by the shopper: only for the video it was closed on. The next
  // video (a swipe, an arrow, the end of the last one) shows its product
  // again — beside the popup, not on a phone, where the sheet would cover
  // the video (a tap opens it there).
  if (
    f === false &&
    ctx &&
    pp.__svpShopClosedOn &&
    pp.__svpShopClosedOn !== ctx &&
    window.innerWidth >= 600
  ) {
    pp.__svpShopFollow = f = undefined;
    pp.__svpShopClosedOn = null;
  }
  if (f === true || f === false) return f;
  if (window.innerWidth < 600) return false;
  // Only the Lightbox and a centered Popup open it by themselves: a Popup in
  // a bottom corner is a small window beside the page (a tap on a product
  // still opens it there).
  if (pp.classList.contains("svp-pp-corner")) return false;
  return (
    !pp.classList.contains("svp-pp-scorner") ||
    pp.classList.contains("svp-pp-sexp")
  );
}

// A docked panel in a popup: the popup swaps players as the shopper moves
// between videos (stories reuse the stage, a lightbox builds a new player),
// and closes. Hand the panel to the video now on screen; a video without
// products takes it away.
function svpShopDockWatch(sh) {
  clearInterval(sh.watch);
  sh.watch = setInterval(function () {
    if (window.__svpShopSheet !== sh) {
      clearInterval(sh.watch);
      return;
    }
    if (!sh.pp.isConnected) {
      svpShopClose(true);
      return;
    }
    var c = sh.ctx;
    if (!c.dead && c.layer.isConnected) return;
    var live = null;
    Array.prototype.forEach.call(
      sh.pp.querySelectorAll(".svp-shop"),
      function (l) {
        var x = l.parentNode && l.parentNode.__svpShop;
        if (!live && x && x !== c && !x.dead && x.layer === l) live = x;
      },
    );
    // Swiped to a video without products: the panel closes (and comes
    // back with the next video that has one).
    if (live) {
      var t = 0;
      try {
        t = Number(live.player.currentTime) || 0;
      } catch (e) {}
      svpShopFollow(live, t);
    } else if (!sh.busy) {
      svpShopClose(true);
    }
  }, 300);
}

function svpShopIsFs(c) {
  var f = document.fullscreenElement || document.webkitFullscreenElement;
  // A lightbox / popup put in fullscreen with its own button (the whole
  // dialog, not this player) still works as the lightbox: its product panel
  // docks beside it (svpShopPp). Treating it as a fullscreen video squeezed
  // the small player and the panel never showed.
  if (
    f &&
    f !== c &&
    f.classList &&
    f.classList.contains("svp-pp-root") &&
    f.contains(c)
  ) {
    return !!(c.closest && c.closest(".plyr--fullscreen-fallback"));
  }
  if (f && (f === c || (f.contains && f.contains(c)))) return true;
  return !!(c.closest && c.closest(".plyr--fullscreen-fallback"));
}

// Show the tags that are on at the current time (in a popup: every card).
// Cards: the two that started most recently (one on a small or short
// player), so a busy video never fills up.
function svpShopUpdate(ctx) {
  var t = 0;
  try {
    t = Number(ctx.player.currentTime) || 0;
  } catch (e) {}
  // In a popup / lightbox / story the video's product cards stay up for the
  // whole video (the shopper swipes on quickly; a card that only shows for a
  // few seconds was easy to miss). Hotspots keep their timing: they point
  // at something on screen at that moment.
  var always = ctx.cfg.layout !== "hotspot" && !!svpShopPp(ctx);
  var active = ctx.cfg.tags.filter(function (tag) {
    return ctx.els[tag.id] && (always || svpShopActive(tag, t));
  });
  if (ctx.below) {
    // Under the video every product stays listed, whatever its timing, so
    // the page doesn't jump as cards come and go.
    active = ctx.cfg.tags.filter(function (tag) {
      return ctx.els[tag.id];
    });
  } else if (
    ctx.cfg.layout === "card" &&
    !ctx.full &&
    ctx.cfg.position !== "bottom-full"
  ) {
    active = active
      .slice()
      .sort(function (a, b) {
        return b.start - a.start || a.order - b.order;
      })
      .slice(0, ctx.maxCards || 2);
  }
  ctx.layer.classList.toggle("svp-shop-many", active.length > 1);
  svpShopFollow(ctx, t);
  ctx.cfg.tags.forEach(function (tag) {
    var el = ctx.els[tag.id];
    if (!el) return;
    var on = active.indexOf(tag) > -1;
    if (on === !!el.__svpOn) return;
    el.__svpOn = on;
    clearTimeout(el.__svpT);
    if (on) {
      el.style.display = "";
      void el.offsetWidth;
      el.classList.add("svp-shop-in");
    } else {
      el.classList.remove("svp-shop-in");
      el.__svpT = setTimeout(function () {
        if (!el.__svpOn) el.style.display = "none";
      }, 260);
    }
  });
}

// Whether the product can go straight into the cart from the card (a single
// variant that is in stock).
function svpShopQuick(p) {
  return p.variants.length === 1 && p.variants[0].available;
}

function svpShopCardEl(ctx, tag, p) {
  var el = document.createElement("div");
  el.className = "svp-shop-card";
  el.style.display = "none";
  var img = svpShopImg(svpShopFirstImage(p), 160);
  var soldOut = !p.available;
  var quick = svpShopQuick(p);
  el.innerHTML =
    '<button type="button" class="svp-shop-card-main" aria-label="' +
    svpEsc(svpT("shop_view", { title: p.title })) +
    '">' +
    (img
      ? '<img src="' + img + '" alt="" loading="lazy">'
      : '<span class="svp-shop-card-noimg">' + SVP_SHOP_ICON.bag + "</span>") +
    '<span class="svp-shop-card-text"><span class="svp-shop-card-title">' +
    svpEsc(p.title) +
    '</span><span class="svp-shop-card-price">' +
    svpEsc(soldOut ? svpT("shop_sold_out") : svpShopPriceText(p)) +
    "</span></span></button>" +
    '<button type="button" class="svp-shop-card-add" aria-label="' +
    svpEsc(
      (quick ? svpT("shop_add_to_cart") : svpT("shop_options")) +
        ": " +
        p.title,
    ) +
    '">' +
    (quick ? SVP_SHOP_ICON.plus : SVP_SHOP_ICON.bag) +
    '<span class="svp-shop-card-add-t">' +
    svpEsc(quick ? svpT("shop_add") : svpT("shop_bag")) +
    "</span></button>";
  el.querySelector(".svp-shop-card-main").addEventListener(
    "click",
    function (e) {
      svpShopOpen(ctx, tag.id, e.currentTarget);
    },
  );
  var add = el.querySelector(".svp-shop-card-add");
  add.addEventListener("click", function () {
    if (!svpShopQuick(p)) {
      svpShopOpen(ctx, tag.id, add);
      return;
    }
    svpShopQuickAdd(ctx, p, add);
  });
  return el;
}

function svpShopDotEl(ctx, tag, p) {
  var el = document.createElement("button");
  el.type = "button";
  el.className = "svp-shop-dot";
  el.style.display = "none";
  el.style.left = tag.x + "%";
  el.style.top = tag.y + "%";
  var label =
    p.title +
    " · " +
    (p.available ? svpShopPriceText(p) : svpT("shop_sold_out"));
  el.setAttribute("aria-label", svpT("shop_view", { title: label }));
  el.innerHTML =
    '<span class="svp-shop-dot-label' +
    (tag.x > 70 ? " svp-shop-dot-l" : tag.x < 30 ? " svp-shop-dot-r" : "") +
    (tag.y < 25 ? " svp-shop-dot-b" : "") +
    '">' +
    svpEsc(label) +
    "</span>";
  el.addEventListener("click", function () {
    svpShopOpen(ctx, tag.id, el);
  });
  return el;
}

// The card's own add button: spinner, then a tick.
function svpShopQuickAdd(ctx, p, btn) {
  if (btn.__svpBusy) return;
  btn.__svpBusy = true;
  var before = btn.innerHTML;
  btn.classList.add("svp-shop-busy");
  btn.innerHTML = '<span class="svp-shop-spin" aria-hidden="true"></span>';
  btn.setAttribute("aria-busy", "true");
  svpShopAdd(ctx, p.variants[0].id, 1)
    .then(function (res) {
      btn.classList.remove("svp-shop-busy");
      btn.classList.add("svp-shop-ok");
      btn.innerHTML =
        SVP_SHOP_ICON.check +
        '<span class="svp-shop-card-add-t">' +
        svpEsc(svpT("shop_added")) +
        "</span>";
      svpShopAnnounce(ctx, svpT("shop_added"));
      svpShopAfterAdd(ctx, res, null);
      setTimeout(function () {
        btn.classList.remove("svp-shop-ok");
        btn.innerHTML = before;
        btn.__svpBusy = false;
        btn.removeAttribute("aria-busy");
      }, 2200);
    })
    .catch(function () {
      btn.classList.remove("svp-shop-busy");
      btn.innerHTML = before;
      btn.__svpBusy = false;
      btn.removeAttribute("aria-busy");
      // Show the reason (stock limit, …) in the product panel.
      var tagId = Object.keys(ctx.products).filter(function (k) {
        return ctx.products[k] === p;
      })[0];
      svpShopOpen(ctx, tagId || null, btn, { error: true });
    });
}

// A polite screen-reader announcement on the video.
function svpShopAnnounce(ctx, msg) {
  var live = ctx.layer.querySelector(".svp-shop-live");
  if (!live) {
    live = document.createElement("span");
    live.className = "svp-shop-live";
    live.setAttribute("aria-live", "polite");
    ctx.layer.appendChild(live);
  }
  live.textContent = "";
  setTimeout(function () {
    live.textContent = msg;
  }, 50);
}

// ── Cart ──
// Dawn and the themes built on it: a <cart-drawer> / <cart-notification>
// that can render the sections /cart/add.js returns, and opens itself.
function svpShopThemeDrawer() {
  var els = [
    document.querySelector("cart-drawer"),
    document.querySelector("cart-notification"),
  ];
  for (var i = 0; i < els.length; i++) {
    var d = els[i];
    if (
      d &&
      typeof d.renderContents === "function" &&
      typeof d.getSectionsToRender === "function"
    )
      return d;
  }
  return null;
}

function svpShopAdd(ctx, variantId, qty) {
  var body = { id: variantId, quantity: qty, sections_url: location.pathname };
  var drawer = ctx.cfg.afterAdd === "drawer" ? svpShopThemeDrawer() : null;
  try {
    body.sections = drawer
      ? drawer.getSectionsToRender().map(function (s) {
          return s.id;
        })
      : ["cart-icon-bubble"];
  } catch (e) {
    body.sections = ["cart-icon-bubble"];
  }
  return fetch(svpShopRoot() + "cart/add.js", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify(body),
  }).then(function (r) {
    return r
      .json()
      .catch(function () {
        return {};
      })
      .then(function (j) {
        if (!r.ok || (j && j.status && j.status >= 400)) {
          var err = new Error("cart");
          err.detail = (j && (j.description || j.message)) || "";
          throw err;
        }
        svpShopTrack(
          ctx,
          "add_to_cart",
          j && j.handle,
          svpShopLineValue(j, qty),
        );
        return j;
      });
  });
}

// Bring the theme's cart icon / drawer / cart page up to date without a
// reload. Themes refresh their cart in different ways, so this covers each
// family it knows and falls back to the Section Rendering API for the rest:
//   - Dawn & its descendants: the cart-icon-bubble section, plus Dawn's own
//     pub/sub "cartUpdate", which re-renders the drawer and cart page items.
//   - Horizon: "cart:update" (cart icon, drawer and cart page listen to it).
//   - Prestige / Impact / Warehouse / Focal (Maestrooo): "cart:refresh",
//     listened for on <html> — so events are dispatched on <html>, from where
//     they also bubble to document and window for the themes listening there.
//   - Impulse / Motion / Streamline (Archetype): "cart:build".
//   - Anything else: re-render the page's cart sections, and rewrite plain
//     number cart counters.
function svpShopRefreshTheme(line, ctx) {
  var root = svpShopRoot();
  try {
    var html = line && line.sections && line.sections["cart-icon-bubble"];
    var bubble = document.getElementById("cart-icon-bubble");
    if (html && bubble) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var sec = doc.querySelector(".shopify-section");
      if (sec) bubble.innerHTML = sec.innerHTML;
    }
  } catch (e) {}
  var detail = {
    source: "svp-player",
    videoId: ctx && ctx.data && ctx.data.id,
    item: line,
  };
  var fire = function (name, d) {
    try {
      var target = document.documentElement || document;
      target.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: d }));
    } catch (e) {}
  };
  // Dawn's pub/sub (window.publish / window.PUB_SUB_EVENTS from pubsub.js).
  var dawn =
    typeof window.publish === "function" &&
    window.PUB_SUB_EVENTS &&
    window.PUB_SUB_EVENTS.cartUpdate;
  fetch(root + "cart.js", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  })
    .then(function (r) {
      return r.json();
    })
    .then(function (cart) {
      var n =
        cart && typeof cart.item_count === "number" ? cart.item_count : null;
      if (n !== null) {
        // Counters that only hold a number are safe to rewrite.
        Array.prototype.forEach.call(
          document.querySelectorAll(
            "[data-cart-count],[data-header-cart-count],[data-cart-item-count],.cart-count,.cart_count,.cart-counter," +
              ".cart-count-bubble span[aria-hidden='true'],.js-cart-count,.header__cart-count,.site-header__cart-count span," +
              "#CartCount span,#CartCount,.cart-link__bubble-num,.header-cart-count,.cart-item-count",
          ),
          function (el) {
            if (/^\s*\d*\s*$/.test(el.textContent || "") && !el.children.length)
              el.textContent = String(n);
          },
        );
      }
      detail.cart = cart;
      if (dawn) {
        try {
          window.publish(window.PUB_SUB_EVENTS.cartUpdate, {
            source: "svp-player",
            productVariantId: line && line.variant_id,
            cartData: cart,
          });
        } catch (e) {}
        // Dawn's drawer hides its items while it carries "is-empty".
        if (n) {
          var dd = document.querySelector("cart-drawer");
          if (dd) dd.classList.remove("is-empty");
        }
      }
      // These only refresh, never navigate or open anything.
      fire("cart:refresh", detail);
      fire("cart:updated", detail);
      fire("cart:build", detail);
      fire("cart:update", {
        resource: cart,
        sourceId: "svp-player",
        data: {
          source: "svp-player",
          itemCount: n,
          productId: line && line.product_id,
        },
      });
    })
    .catch(function () {});
  fire("svp:add-to-cart", detail);
  // Every theme: patch the header count and drawer from fresh HTML. Short
  // delay so a theme's own re-render (Dawn's pub/sub, Horizon's cart:update)
  // goes first; the morph then only fixes what is still out of date.
  setTimeout(svpShopSyncCartDom, 350);
}

// ── Universal cart sync (every theme) ──
// Themes refresh their cart in their own ways and many listen for no event at
// all, so after an add this fetches the page's HTML fresh from Shopify (it
// already reflects the new cart) and patches the cart parts of the live page
// in place: the header cart icon / count, the cart drawer and the cart page
// items. Nothing else on the page is touched, and inserted HTML never runs
// scripts.
//
// Patching is a minimal morph, not an innerHTML swap: unchanged nodes are left
// alone, so the drawer's close button, overlay and the theme's listeners on
// them survive, and state the theme's JS set (open / active classes, inline
// styles, aria-expanded) is kept.
var SVP_CART_SELECTORS = [
  // Cart drawers
  "cart-drawer",
  "cart-drawer-component",
  "cart-drawer-items",
  "mini-cart",
  "side-cart",
  "drawer-cart",
  "#CartDrawer",
  "#cart-drawer",
  "#mini-cart",
  "#sidebar-cart",
  "#CartDrawer-Container",
  "[id*='cart-drawer' i]",
  "[id*='cartdrawer' i]",
  "[id*='mini-cart' i]",
  "[class~='cart-drawer']",
  "[class~='mini-cart']",
  // Cart page
  "cart-items",
  "#main-cart-items",
  "#main-cart-footer",
  // Header cart icon / count
  "cart-icon",
  "cart-count",
  "[id*='cart-icon' i]",
  "[id*='cartcount' i]",
  "[id*='cart-count' i]",
  "[class*='cart-count' i]",
  "[class*='cart-bubble' i]",
  "[class*='cart_count' i]",
  "[data-cart-count]",
  "[data-header-cart-count]",
  "a[href$='/cart']",
  "a[href$='/cart/']",
];
// Live classes / attributes the theme's JS sets for state: never removed.
var SVP_STATE_CLASS =
  /open|active|show|visible|animat|transition|enter|leave|expanded|loaded|ready|focus|sticky|fixed|scroll/i;
var SVP_STATE_ATTR =
  /^(style|open|inert|tabindex|aria-hidden|aria-expanded|aria-busy|aria-modal|data-open|data-active|data-state)$/i;

function svpCartOwn(el) {
  return !!(
    el.closest &&
    el.closest(
      ".svp-shop,.svp-shop-sheet,.plyr,[class^='svp-'],[class*=' svp-']",
    )
  );
}

// The page's cart parts, outermost only (a count inside a drawer is morphed
// with the drawer), each with the selector that found it.
function svpCartTargets() {
  var found = [];
  SVP_CART_SELECTORS.forEach(function (sel) {
    var list;
    try {
      list = document.querySelectorAll(sel);
    } catch (e) {
      return; // a selector this browser doesn't support
    }
    Array.prototype.forEach.call(list, function (el) {
      if (
        el === document.body ||
        el === document.documentElement ||
        svpCartOwn(el)
      )
        return;
      for (var i = 0; i < found.length; i++) if (found[i].el === el) return;
      found.push({ el: el, sel: sel });
    });
  });
  return found
    .filter(function (t) {
      return !found.some(function (o) {
        return o.el !== t.el && o.el.contains(t.el);
      });
    })
    .slice(0, 20);
}

// The same element in the freshly rendered HTML: by id, else by its position
// among the elements its selector matches inside the same section.
function svpCartCounterpart(t, fresh) {
  try {
    var el = t.el;
    if (el.id) {
      var byId = fresh.getElementById(el.id);
      if (byId) return byId;
    }
    var sec = el.closest(".shopify-section[id]");
    var liveScope = sec || document;
    var freshScope = sec ? fresh.getElementById(sec.id) : fresh;
    if (!freshScope) return null;
    // Our own player / panel elements are built by script, so they're never in
    // the fresh HTML: leave them out of the count on both sides.
    var notOwn = function (n) {
      return !svpCartOwn(n);
    };
    var liveList = Array.prototype.filter.call(
      liveScope.querySelectorAll(t.sel),
      notOwn,
    );
    var freshList = Array.prototype.filter.call(
      freshScope.querySelectorAll(t.sel),
      notOwn,
    );
    var idx = liveList.indexOf(el);
    return idx < 0 ? null : freshList[idx] || null;
  } catch (e) {
    return null;
  }
}

function svpCartSyncAttrs(live, fresh, root) {
  // Classes: take the fresh ones, keep live state classes, and let "empty"
  // classes follow the cart (Dawn's is-empty and friends).
  var fc = (fresh.getAttribute("class") || "").split(/\s+/).filter(Boolean);
  var lc = (live.getAttribute("class") || "").split(/\s+/).filter(Boolean);
  var next = root
    ? lc
        .filter(function (c) {
          return !/empty/i.test(c);
        })
        .concat(
          fc.filter(function (c) {
            return /empty/i.test(c) && lc.indexOf(c) === -1;
          }),
        )
    : fc.concat(
        lc.filter(function (c) {
          return (
            fc.indexOf(c) === -1 &&
            SVP_STATE_CLASS.test(c) &&
            !/empty|hidden/i.test(c)
          );
        }),
      );
  var cls = next.join(" ");
  if (cls !== (live.getAttribute("class") || "")) {
    if (cls) live.setAttribute("class", cls);
    else live.removeAttribute("class");
  }
  if (root) return; // the cart part itself: only its "empty" state follows
  Array.prototype.slice.call(fresh.attributes).forEach(function (a) {
    if (a.name === "class" || SVP_STATE_ATTR.test(a.name)) return;
    if (live.getAttribute(a.name) !== a.value)
      live.setAttribute(a.name, a.value);
  });
  Array.prototype.slice.call(live.attributes).forEach(function (a) {
    if (a.name === "class" || SVP_STATE_ATTR.test(a.name)) return;
    if (!fresh.hasAttribute(a.name)) live.removeAttribute(a.name);
  });
  // A quantity box shows its value property, not the attribute.
  if (
    live.tagName === "INPUT" &&
    document.activeElement !== live &&
    "value" in live
  ) {
    var v = fresh.getAttribute("value");
    if (v !== null && live.value !== v) live.value = v;
  }
}

function svpCartSame(a, b) {
  return (
    a.nodeType === b.nodeType &&
    a.nodeName === b.nodeName &&
    (a.nodeType !== 1 || (a.id || "") === (b.id || ""))
  );
}

function svpCartMorph(live, fresh, root) {
  if (live.isEqualNode(fresh)) return;
  svpCartSyncAttrs(live, fresh, root);
  var lk = Array.prototype.slice.call(live.childNodes);
  var fk = Array.prototype.slice.call(fresh.childNodes);
  for (var i = 0; i < Math.max(lk.length, fk.length); i++) {
    var l = lk[i];
    var f = fk[i];
    if (!f) {
      if (l && l.parentNode === live) live.removeChild(l);
    } else if (!l) {
      live.appendChild(document.importNode(f, true));
    } else if (!svpCartSame(l, f)) {
      live.replaceChild(document.importNode(f, true), l);
    } else if (l.nodeType === 1) {
      // <script> / <template> content is the theme's business: swap whole.
      if (/^(SCRIPT|TEMPLATE|STYLE)$/.test(l.nodeName)) {
        if (!l.isEqualNode(f))
          live.replaceChild(document.importNode(f, true), l);
      } else {
        svpCartMorph(l, f, false);
      }
    } else if (l.nodeValue !== f.nodeValue) {
      l.nodeValue = f.nodeValue;
    }
  }
}

function svpShopSyncCartDom() {
  try {
    if (typeof DOMParser === "undefined") return;
    var targets = svpCartTargets();
    if (!targets.length) return;
    // All inside sections (at most 5): ask only for those sections. Otherwise
    // (e.g. Dawn renders its drawer outside any section) fetch the page.
    var ids = [];
    var allInSections = targets.every(function (t) {
      var sec = t.el.closest(".shopify-section[id^='shopify-section-']");
      if (!sec) return false;
      var id = sec.id.slice("shopify-section-".length);
      if (ids.indexOf(id) === -1) ids.push(id);
      return true;
    });
    var useSections = allInSections && ids.length <= 5;
    var sep = location.search ? "&" : "?";
    var url = useSections
      ? location.pathname +
        location.search +
        sep +
        "sections=" +
        encodeURIComponent(ids.join(","))
      : location.pathname + location.search;
    fetch(url, {
      credentials: "same-origin",
      headers: { Accept: useSections ? "application/json" : "text/html" },
    })
      .then(function (r) {
        if (!r.ok) return null;
        return useSections ? r.json() : r.text();
      })
      .then(function (res) {
        if (!res) return;
        var html = useSections
          ? ids
              .map(function (id) {
                return res[id] || "";
              })
              .join("")
          : res;
        var fresh = new DOMParser().parseFromString(html, "text/html");
        targets.forEach(function (t) {
          if (!t.el.isConnected) return;
          var f = svpCartCounterpart(t, fresh);
          if (!f) return;
          try {
            svpCartMorph(t.el, f, true);
          } catch (e) {}
        });
      })
      .catch(function () {});
  } catch (e) {}
}

// What the merchant chose for after the add. Returns true when the shopper
// is being taken somewhere else (so the panel needn't show its confirmation).
function svpShopAfterAdd(ctx, line, sh) {
  svpShopRefreshTheme(line, ctx);
  var mode = ctx.cfg.afterAdd;
  if (mode === "cart" || mode === "checkout") {
    window.location.href =
      mode === "cart" ? svpShopRoot() + "cart" : "/checkout";
    return true;
  }
  if (mode === "drawer") {
    var drawer = svpShopThemeDrawer();
    if (drawer && line && line.sections) {
      // The drawer must be visible: close the panel, leave fullscreen and
      // close a popup / lightbox, and pause the video.
      try {
        ctx.player.pause();
      } catch (e) {}
      if (sh) svpShopClose(true);
      try {
        if (document.fullscreenElement && document.exitFullscreen)
          document.exitFullscreen();
      } catch (e) {}
      if (window.__svpPopupOpenCtx && typeof svpPopupClose === "function")
        svpPopupClose(true);
      try {
        drawer.classList.remove("is-empty");
        drawer.renderContents(line);
        return true;
      } catch (e) {}
    }
    // Shopify's Horizon theme opens its own drawer.
    var hz = document.querySelector("cart-drawer-component");
    if (hz && typeof hz.open === "function") {
      if (sh) svpShopClose(true);
      try {
        hz.open();
        return true;
      } catch (e) {}
    }
  }
  return false;
}

// ── The product panel ──
// One at a time, mounted on <body> — or in the fullscreen element, which is
// the only thing visible in fullscreen.
// Where the panel lives: in fullscreen it must be inside the fullscreen
// element (native fullscreen shows nothing else, and the fallback (iOS) is
// pinned at the highest z-index, above anything on <body>).
function svpShopHost(ctx) {
  var host =
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    (ctx.container.closest &&
      ctx.container.closest(".plyr--fullscreen-fallback")) ||
    document.body;
  if (!host || /^(VIDEO|IFRAME)$/.test(host.tagName)) host = document.body;
  return host;
}

// A panel opened before fullscreen (the lightbox opens it by itself) stays
// on <body>, where fullscreen hides it: move it in and out with fullscreen.
function svpShopRehost() {
  var sh = window.__svpShopSheet;
  if (!sh || !sh.root || !sh.ctx) return;
  var host = svpShopHost(sh.ctx);
  if (sh.root.parentNode === host) return;
  var had = sh.root.contains(document.activeElement);
  host.appendChild(sh.root);
  if (had) {
    var panel = sh.root.querySelector(".svp-shop-panel");
    if (panel) panel.focus({ preventScroll: true });
  }
}
if (!window.__svpShopRehostOn) {
  window.__svpShopRehostOn = true;
  document.addEventListener("fullscreenchange", svpShopRehost);
  document.addEventListener("webkitfullscreenchange", svpShopRehost);
}

function svpShopOpen(ctx, tagId, opener, opts) {
  opts = opts || {};
  // The side panel is already open beside this video: show the new choice
  // in place.
  var open = window.__svpShopSheet;
  var pp = svpShopSideOk(ctx) ? null : svpShopPp(ctx);
  if (
    open &&
    open.side &&
    (open.ctx === ctx || (pp && open.pp === pp)) &&
    opts.side !== false
  ) {
    // The popup moved to another video: the panel is now this one's.
    if (open.ctx !== ctx) {
      open.ctx = ctx;
      open.root.style.setProperty("--svp-shop-accent", ctx.cfg.accent);
      open.root.style.setProperty("--svp-shop-accent-text", ctx.cfg.accentText);
    }
    svpShopRehost();
    open.auto = !!opts.auto;
    open.byVideo = !!opts.auto;
    open.fromList = !tagId;
    if (tagId) svpShopRenderProduct(open, tagId, opts);
    else svpShopRenderList(open);
    return;
  }
  if (open) svpShopClose(true);
  var sh = {
    ctx: ctx,
    opener: opener || document.activeElement,
    fromList: !tagId,
    // Beside a fullscreen video: a companion panel, not a dialog. It follows
    // the video's current product until the shopper takes over.
    // In a popup / story: docked beside it, not over it, so the shopper can
    // keep swiping between videos.
    side: opts.side === undefined ? svpShopSideOk(ctx) || !!pp : !!opts.side,
    pp: pp,
    auto: !!opts.auto,
    // Opened by the video (not the shopper): it also goes away with it.
    byVideo: !!opts.auto,
  };
  // The video keeps playing: shoppers browse while they watch.
  var host = svpShopHost(ctx);

  var root = document.createElement("div");
  // Over a full-screen video the panel floats beside it, without dimming it.
  root.className =
    "svp-shop-sheet" +
    (sh.side
      ? " svp-shop-side" + (pp ? " svp-shop-dock" : "")
      : ctx.full || ctx.inDialog
        ? " svp-shop-over"
        : "");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", sh.side ? "false" : "true");
  if (sh.side && !pp) ctx.container.classList.add("svp-shop-side-on");
  if (pp) {
    // From now on the panel follows this popup's videos.
    pp.__svpShopFollow = true;
    pp.classList.add("svp-pp-shopdock");
    svpShopDockWatch(sh);
  }
  root.style.setProperty("--svp-shop-accent", ctx.cfg.accent);
  root.style.setProperty("--svp-shop-accent-text", ctx.cfg.accentText);
  root.innerHTML =
    '<div class="svp-shop-backdrop"></div>' +
    '<div class="svp-shop-panel" tabindex="-1">' +
    '<div class="svp-shop-head">' +
    '<button type="button" class="svp-shop-ib svp-shop-back" aria-label="' +
    svpEsc(svpT("shop_back")) +
    '">' +
    SVP_SHOP_ICON.back +
    "</button>" +
    '<p class="svp-shop-htitle"></p>' +
    '<button type="button" class="svp-shop-ib svp-shop-x" aria-label="' +
    svpEsc(svpT("close")) +
    '">' +
    SVP_SHOP_ICON.close +
    "</button></div>" +
    '<div class="svp-shop-body"></div><div class="svp-shop-foot"></div>' +
    '<span class="svp-shop-live" aria-live="polite"></span></div>';
  sh.root = root;
  root
    .querySelector(".svp-shop-backdrop")
    .addEventListener("click", function () {
      svpShopClose();
    });
  root.querySelector(".svp-shop-x").addEventListener("click", function () {
    svpShopClose();
  });
  root.querySelector(".svp-shop-back").addEventListener("click", function () {
    sh.auto = false;
    svpShopRenderList(sh);
  });
  // Any choice in the panel means the shopper is busy with this product:
  // stop following the video.
  root.addEventListener("pointerdown", function () {
    sh.auto = false;
  });
  // Keep the player (and a story viewer) from reacting to taps in here.
  [
    "click",
    "pointerdown",
    "pointerup",
    "touchstart",
    "touchend",
    "wheel",
  ].forEach(function (ev) {
    root.addEventListener(ev, function (e) {
      e.stopPropagation();
    });
  });
  host.appendChild(root);
  window.__svpShopSheet = sh;
  if (tagId) svpShopRenderProduct(sh, tagId, opts);
  else svpShopRenderList(sh);
  void root.offsetWidth;
  root.classList.add("svp-shop-open");
  // The side panel opens by itself: leave focus (and the keyboard) with the
  // player.
  if (sh.side && !opener) return;
  // Focus the panel (screen readers announce it; Tab moves into it). The
  // list puts focus on its first product instead.
  setTimeout(function () {
    var f = tagId ? null : root.querySelector(".svp-shop-row");
    try {
      (f || root.querySelector(".svp-shop-panel")).focus({
        preventScroll: true,
      });
    } catch (e) {}
  }, 60);
}

function svpShopClose(instant) {
  var sh = window.__svpShopSheet;
  if (!sh) return;
  window.__svpShopSheet = null;
  var root = sh.root;
  root.classList.remove("svp-shop-open");
  setTimeout(
    function () {
      if (root.parentNode) root.parentNode.removeChild(root);
    },
    instant ? 0 : 280,
  );
  if (!instant && sh.opener && sh.opener.isConnected) {
    try {
      sh.opener.focus({ preventScroll: true });
    } catch (e) {}
  }
  clearInterval(sh.watch);
  if (sh.pp) {
    sh.pp.classList.remove("svp-pp-shopdock");
    // Closed by the shopper: stop following this popup's videos.
    if (!instant) {
      sh.pp.__svpShopFollow = false;
      sh.pp.__svpShopClosedOn = sh.ctx;
    }
  }
  if (sh.side) {
    sh.ctx.container.classList.remove("svp-shop-side-on");
    // Closed by the shopper: stays closed until the video's next product.
    if (!instant) sh.ctx.sideDismissed = sh.ctx.sideCur;
  }
}

function svpShopHead(sh, title, back) {
  sh.root.classList.toggle("svp-shop-v-list", !!title);
  sh.root.classList.toggle("svp-shop-v-product", !title);
  sh.root.querySelector(".svp-shop-htitle").textContent = title;
  sh.root.querySelector(".svp-shop-back").style.display = back ? "" : "none";
}

// Every product in the video.
function svpShopRenderList(sh) {
  var ctx = sh.ctx;
  sh.view = "list";
  svpShopHead(sh, svpT("shop_title"), false);
  sh.root.setAttribute("aria-label", svpT("shop_title"));
  var body = sh.root.querySelector(".svp-shop-body");
  sh.root.querySelector(".svp-shop-foot").innerHTML = "";
  sh.root.querySelector(".svp-shop-foot").style.display = "none";
  var seen = {};
  var rows = ctx.cfg.tags.filter(function (tag) {
    var p = ctx.products[tag.id];
    if (!p || seen[p.id]) return false;
    seen[p.id] = true;
    return true;
  });
  body.innerHTML =
    '<ul class="svp-shop-list">' +
    rows
      .map(function (tag) {
        var p = ctx.products[tag.id];
        var img = svpShopImg(svpShopFirstImage(p), 160);
        return (
          '<li><button type="button" class="svp-shop-row" data-tag="' +
          svpEsc(tag.id) +
          '">' +
          (img
            ? '<img src="' + img + '" alt="" loading="lazy">'
            : '<span class="svp-shop-card-noimg">' +
              SVP_SHOP_ICON.bag +
              "</span>") +
          '<span class="svp-shop-row-text"><span class="svp-shop-row-title">' +
          svpEsc(p.title) +
          '</span><span class="svp-shop-row-price">' +
          svpEsc(p.available ? svpShopPriceText(p) : svpT("shop_sold_out")) +
          "</span></span>" +
          SVP_SHOP_ICON.next +
          "</button></li>"
        );
      })
      .join("") +
    "</ul>";
  Array.prototype.forEach.call(
    body.querySelectorAll(".svp-shop-row"),
    function (b) {
      b.addEventListener("click", function () {
        sh.fromList = true;
        svpShopRenderProduct(sh, b.getAttribute("data-tag"));
      });
    },
  );
  var first = body.querySelector(".svp-shop-row");
  if (first && sh.root.classList.contains("svp-shop-open")) {
    try {
      first.focus({ preventScroll: true });
    } catch (e) {}
  }
}

// The product's options as [{ name, values }] (the JSON has had both
// shapes over the years).
function svpShopOptions(p) {
  return (p.options || []).map(function (o, i) {
    if (o && typeof o === "object")
      return { name: o.name, values: o.values || [] };
    var values = [];
    p.variants.forEach(function (v) {
      var val = v.options ? v.options[i] : v["option" + (i + 1)];
      if (val != null && values.indexOf(val) === -1) values.push(val);
    });
    return { name: String(o), values: values };
  });
}

function svpShopVariantOpts(v) {
  return (
    v.options ||
    [v.option1, v.option2, v.option3].filter(function (x) {
      return x != null;
    })
  );
}

function svpShopFindVariant(p, sel) {
  return (
    p.variants.filter(function (v) {
      var o = svpShopVariantOpts(v);
      return sel.every(function (val, i) {
        return o[i] === val;
      });
    })[0] || null
  );
}

// The product description as plain text (the theme's HTML is never
// inserted): parsed inertly, tags dropped, trimmed to a readable length.
function svpShopDescription(p) {
  var html = p && typeof p.description === "string" ? p.description : "";
  if (!html) return "";
  var text = "";
  try {
    var doc = new DOMParser().parseFromString(html, "text/html");
    Array.prototype.forEach.call(
      doc.querySelectorAll("script,style,iframe"),
      function (n) {
        n.remove();
      },
    );
    Array.prototype.forEach.call(
      doc.querySelectorAll("br,p,li,div,h1,h2,h3,h4,h5,h6"),
      function (n) {
        n.insertAdjacentText("afterend", "\n");
      },
    );
    text = (doc.body && doc.body.textContent) || "";
  } catch (e) {
    text = html.replace(/<[^>]*>/g, " ");
  }
  text = text
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  if (!text) return "";
  if (text.length > 1200)
    text = text.slice(0, 1200).replace(/\s+\S*$/, "") + "…";
  return (
    '<div class="svp-shop-desc"><p class="svp-shop-opt-name">' +
    svpEsc(svpT("shop_description")) +
    '</p><p class="svp-shop-desc-t">' +
    svpEsc(text) +
    "</p></div>"
  );
}

function svpShopRenderProduct(sh, tagId, opts) {
  var ctx = sh.ctx;
  var p = ctx.products[tagId];
  if (p && !(opts && (opts.auto || opts.error))) {
    var tagObj = (ctx.cfg.tags || []).filter(function (t) {
      return t.id === tagId;
    })[0];
    svpShopTrack(ctx, "product_click", tagObj && tagObj.handle);
  }
  sh.view = "product";
  sh.tagId = tagId;
  svpShopHead(sh, "", sh.fromList && Object.keys(ctx.products).length > 1);
  var body = sh.root.querySelector(".svp-shop-body");
  var foot = sh.root.querySelector(".svp-shop-foot");
  foot.style.display = "";
  if (!p) {
    body.innerHTML =
      '<p class="svp-shop-msg">' + svpEsc(svpT("shop_unavailable")) + "</p>";
    foot.innerHTML = "";
    return;
  }
  sh.root.setAttribute("aria-label", p.title);
  var start =
    p.variants.filter(function (v) {
      return v.available;
    })[0] || p.variants[0];
  sh.variant = start;
  sh.sel = svpShopVariantOpts(start).slice();
  sh.qty = 1;
  var options = svpShopOptions(p);
  // One variant: nothing to choose ("Title: Default" helps nobody).
  var simple = p.variants.length === 1;
  var imgs = (p.images || []).slice(0, 8);
  if (!imgs.length && svpShopFirstImage(p)) imgs = [svpShopFirstImage(p)];
  body.innerHTML =
    (imgs.length
      ? '<div class="svp-shop-gallery' +
        (imgs.length > 1 ? " svp-shop-gallery-multi" : "") +
        '">' +
        imgs
          .map(function (src, i) {
            return (
              '<img src="' +
              svpShopImg(src, 720) +
              '" alt="' +
              svpEsc(i === 0 ? p.title : "") +
              '"' +
              (i ? ' loading="lazy"' : "") +
              ">"
            );
          })
          .join("") +
        "</div>"
      : "") +
    '<h2 class="svp-shop-title">' +
    svpEsc(p.title) +
    "</h2>" +
    '<p class="svp-shop-price"></p>' +
    (simple
      ? ""
      : options
          .map(function (o, i) {
            return (
              '<div class="svp-shop-opt"><p class="svp-shop-opt-name">' +
              svpEsc(o.name) +
              ': <span class="svp-shop-opt-val"></span></p><div class="svp-shop-pills" role="radiogroup" aria-label="' +
              svpEsc(o.name) +
              '">' +
              o.values
                .map(function (val) {
                  return (
                    '<button type="button" role="radio" class="svp-shop-pill" data-i="' +
                    i +
                    '" data-v="' +
                    svpEsc(val) +
                    '">' +
                    svpEsc(val) +
                    "</button>"
                  );
                })
                .join("") +
              "</div></div>"
            );
          })
          .join("")) +
    '<div class="svp-shop-qrow"><p class="svp-shop-opt-name">' +
    svpEsc(svpT("shop_quantity")) +
    '</p><div class="svp-shop-qty"><button type="button" class="svp-shop-qbtn" data-d="-1" aria-label="' +
    svpEsc(svpT("shop_decrease")) +
    '">' +
    SVP_SHOP_ICON.minus +
    '</button><input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="' +
    svpEsc(svpT("shop_quantity")) +
    '"><button type="button" class="svp-shop-qbtn" data-d="1" aria-label="' +
    svpEsc(svpT("shop_increase")) +
    '">' +
    SVP_SHOP_ICON.plus +
    "</button></div></div>" +
    svpShopDescription(p);
  foot.innerHTML =
    '<p class="svp-shop-status" role="status"></p>' +
    '<button type="button" class="svp-shop-add"></button>' +
    '<a class="svp-shop-link" href="' +
    svpEsc(
      svpSafeUrl(svpShopRoot() + "products/" + encodeURIComponent(p.handle)),
    ) +
    '">' +
    svpEsc(svpT("shop_details")) +
    "</a>";

  Array.prototype.forEach.call(
    body.querySelectorAll(".svp-shop-pill"),
    function (b) {
      b.addEventListener("click", function () {
        var i = Number(b.getAttribute("data-i"));
        var val = b.getAttribute("data-v");
        var sel = sh.sel.slice();
        sel[i] = val;
        var v = svpShopFindVariant(p, sel);
        if (!v) {
          // That combination doesn't exist: the closest one with this value,
          // preferring one in stock.
          var withVal = p.variants.filter(function (x) {
            return svpShopVariantOpts(x)[i] === val;
          });
          v =
            withVal.filter(function (x) {
              return x.available;
            })[0] || withVal[0];
          if (!v) return;
          sel = svpShopVariantOpts(v).slice();
        }
        sh.sel = sel;
        sh.variant = v;
        svpShopSyncProduct(sh, p, true);
      });
    },
  );
  var qIn = body.querySelector(".svp-shop-qty input");
  var setQty = function (n) {
    sh.qty = Math.max(1, Math.min(99, Math.round(Number(n) || 1)));
    qIn.value = String(sh.qty);
  };
  Array.prototype.forEach.call(
    body.querySelectorAll(".svp-shop-qbtn"),
    function (b) {
      b.addEventListener("click", function () {
        setQty(sh.qty + Number(b.getAttribute("data-d")));
      });
    },
  );
  qIn.addEventListener("change", function () {
    setQty(qIn.value);
  });
  foot.querySelector(".svp-shop-add").addEventListener("click", function () {
    svpShopPanelAdd(sh, p);
  });
  svpShopSyncProduct(sh, p, false);
  if (opts && opts.error) svpShopStatus(sh, svpT("shop_error"), true);
  // Following the video never moves focus away from the player.
  if (sh.root.classList.contains("svp-shop-open") && !sh.auto) {
    try {
      foot.querySelector(".svp-shop-add").focus({ preventScroll: true });
    } catch (e) {}
  }
}

// Reflect the chosen variant: pills, price, image, button.
function svpShopSyncProduct(sh, p, scrollToImage) {
  var root = sh.root;
  var v = sh.variant;
  var sel = sh.sel;
  Array.prototype.forEach.call(
    root.querySelectorAll(".svp-shop-pill"),
    function (b) {
      var i = Number(b.getAttribute("data-i"));
      var val = b.getAttribute("data-v");
      var on = sel[i] === val;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      var test = sel.slice();
      test[i] = val;
      var cand = svpShopFindVariant(p, test);
      b.classList.toggle("svp-shop-na", !cand || !cand.available);
    },
  );
  Array.prototype.forEach.call(
    root.querySelectorAll(".svp-shop-opt-val"),
    function (s, i) {
      s.textContent = sel[i] != null ? sel[i] : "";
    },
  );
  // Every option group keeps at least one tab stop.
  Array.prototype.forEach.call(
    root.querySelectorAll(".svp-shop-pills"),
    function (g) {
      if (!g.querySelector('[tabindex="0"]')) {
        var f = g.querySelector(".svp-shop-pill");
        if (f) f.tabIndex = 0;
      }
    },
  );
  var price = root.querySelector(".svp-shop-price");
  price.innerHTML =
    '<span class="svp-shop-now">' +
    svpEsc(svpShopMoney(v.price)) +
    "</span>" +
    (v.compare_at_price && v.compare_at_price > v.price
      ? ' <s class="svp-shop-was">' +
        svpEsc(svpShopMoney(v.compare_at_price)) +
        "</s>"
      : "");
  var add = root.querySelector(".svp-shop-add");
  add.disabled = !v.available;
  add.innerHTML = svpEsc(
    v.available ? svpT("shop_add_to_cart") : svpT("shop_sold_out"),
  );
  svpShopStatus(sh, "", false);
  if (scrollToImage && v.featured_image && v.featured_image.src) {
    var g = root.querySelector(".svp-shop-gallery");
    var key = String(v.featured_image.src).split("?")[0].split("/").pop();
    if (g && key) {
      var imgs = g.querySelectorAll("img");
      for (var k = 0; k < imgs.length; k++) {
        if (imgs[k].getAttribute("src").indexOf(key) > -1) {
          try {
            g.scrollTo({
              left: imgs[k].offsetLeft - g.offsetLeft,
              behavior: "smooth",
            });
          } catch (e) {}
          break;
        }
      }
    }
  }
}

function svpShopStatus(sh, msg, isError, html) {
  var s = sh.root.querySelector(".svp-shop-status");
  if (!s) return;
  s.className =
    "svp-shop-status" +
    (isError ? " svp-shop-err" : msg || html ? " svp-shop-okmsg" : "");
  if (html) s.innerHTML = html;
  else s.textContent = msg || "";
}

function svpShopPanelAdd(sh, p) {
  var add = sh.root.querySelector(".svp-shop-add");
  if (!add || add.disabled || sh.busy) return;
  sh.busy = true;
  add.classList.add("svp-shop-busy");
  add.setAttribute("aria-busy", "true");
  add.innerHTML =
    '<span class="svp-shop-spin" aria-hidden="true"></span>' +
    svpEsc(svpT("shop_adding"));
  svpShopStatus(sh, "", false);
  var ctx = sh.ctx;
  svpShopAdd(ctx, sh.variant.id, sh.qty)
    .then(function (line) {
      sh.busy = false;
      // The shopper closed the panel while the add was in flight: the item is
      // in the cart all the same, so the theme's cart still has to catch up.
      if (window.__svpShopSheet !== sh) {
        svpShopRefreshTheme(line, ctx);
        return;
      }
      add.classList.remove("svp-shop-busy");
      add.removeAttribute("aria-busy");
      add.innerHTML = SVP_SHOP_ICON.check + svpEsc(svpT("shop_added"));
      add.classList.add("svp-shop-ok");
      if (svpShopAfterAdd(ctx, line, sh)) return;
      svpShopStatus(
        sh,
        "",
        false,
        SVP_SHOP_ICON.check +
          "<span>" +
          svpEsc(svpT("shop_added")) +
          '</span><a href="' +
          svpEsc(svpShopRoot() + "cart") +
          '">' +
          svpEsc(svpT("shop_view_cart")) +
          '</a><a href="/checkout">' +
          svpEsc(svpT("shop_checkout")) +
          "</a>",
      );
      setTimeout(function () {
        if (window.__svpShopSheet !== sh || !add.isConnected) return;
        add.classList.remove("svp-shop-ok");
        add.innerHTML = svpEsc(svpT("shop_add_to_cart"));
      }, 1800);
    })
    .catch(function (err) {
      sh.busy = false;
      if (window.__svpShopSheet !== sh) return;
      add.classList.remove("svp-shop-busy");
      add.removeAttribute("aria-busy");
      add.innerHTML = svpEsc(svpT("shop_add_to_cart"));
      svpShopStatus(sh, (err && err.detail) || svpT("shop_error"), true);
    });
}

// Esc closes the panel (not the popup under it), Tab stays inside it, and no
// other key reaches the player or the popup while it is open (Plyr's number
// keys would seek the video while a shopper types a quantity). Registered
// before the popup's own handler, so it runs first.
if (!window.__svpShopKeysBound) {
  window.__svpShopKeysBound = true;
  window.addEventListener(
    "keydown",
    function (e) {
      var sh = window.__svpShopSheet;
      if (!sh || !sh.root) return;
      if (sh.side && !sh.root.contains(document.activeElement)) return;
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        e.stopImmediatePropagation();
        svpShopClose();
        return;
      }
      if (e.key === "Tab") {
        var f = Array.prototype.filter.call(
          sh.root.querySelectorAll(
            "button:not([disabled]),a[href],input,[tabindex='0']",
          ),
          function (el) {
            return el.offsetParent !== null || el === document.activeElement;
          },
        );
        if (f.length) {
          var first = f[0],
            last = f[f.length - 1];
          var inside = sh.root.contains(document.activeElement);
          if (e.shiftKey && (!inside || document.activeElement === first)) {
            e.preventDefault();
            last.focus();
          } else if (
            !e.shiftKey &&
            (!inside || document.activeElement === last)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
        e.stopImmediatePropagation();
        return;
      }
      // Arrow keys move between an option group's values (radio pattern).
      var pill =
        e.target && e.target.closest && e.target.closest(".svp-shop-pill");
      if (pill && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
        e.preventDefault();
        var group = Array.prototype.slice.call(
          pill.parentNode.querySelectorAll(".svp-shop-pill"),
        );
        var i = group.indexOf(pill) + (/Left|Up/.test(e.key) ? -1 : 1);
        var next = group[(i + group.length) % group.length];
        next.focus();
        next.click();
      }
      // Docked beside a story: up / down still move between its videos.
      if (
        !pill &&
        sh.pp &&
        /^Arrow(Up|Down)$/.test(e.key) &&
        !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
      )
        return;
      e.stopImmediatePropagation();
    },
    true,
  );
}

// ── Styles, injected once ──
function svpShopInjectCss() {
  if (document.getElementById("svp-shop-css")) return;
  var css =
    // The layer over the video. Only its buttons take taps.
    ".svp-shop{position:absolute;inset:0;z-index:4;pointer-events:none;font-family:inherit;line-height:1.3;--svp-shop-b:58px;--svp-shop-t:12px;--svp-shop-s:12px}" +
    ".plyr--hide-controls .svp-shop,.svp-shop-bare{--svp-shop-b:14px}" +
    ".svp-shop-bare{z-index:6}" +
    ".svp-shop button{-webkit-tap-highlight-color:transparent}" +
    ".svp-shop-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    // Product cards in a corner.
    ".svp-shop-cards{position:absolute;display:flex;flex-direction:column;gap:8px;width:min(300px,calc(100% - 24px));transition:bottom .25s ease}" +
    ".svp-shop-pos-bottom-left .svp-shop-cards{left:var(--svp-shop-s);bottom:var(--svp-shop-b);align-items:flex-start}" +
    ".svp-shop-pos-bottom-right .svp-shop-cards{right:var(--svp-shop-s);bottom:var(--svp-shop-b);align-items:flex-end}" +
    ".svp-shop-pos-top-left .svp-shop-cards{left:var(--svp-shop-s);top:var(--svp-shop-t);align-items:flex-start}" +
    ".svp-shop-pos-top-right .svp-shop-cards{right:var(--svp-shop-s);top:var(--svp-shop-t);align-items:flex-end}" +
    ".svp-shop-bare.svp-shop-pos-top-left .svp-shop-cards,.svp-shop-bare.svp-shop-pos-top-right .svp-shop-cards{top:64px}" +
    ".svp-shop-card{pointer-events:auto;display:flex;align-items:center;gap:8px;max-width:100%;padding:6px;box-sizing:border-box;background:rgba(255,255,255,.96);color:#111;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.22);opacity:0;transform:translateY(8px) scale(.97);transition:opacity .25s ease,transform .25s ease}" +
    ".svp-shop-card.svp-shop-in{opacity:1;transform:none}" +
    ".svp-shop-card-main{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto;cursor:pointer;border-radius:10px}" +
    ".svp-shop-card img,.svp-shop-card-noimg,.svp-shop-row img{width:44px;height:44px;flex:none;border-radius:10px;object-fit:cover;background:#f2f2f2;display:block;margin:0}" +
    ".svp-shop-card-noimg{display:flex;align-items:center;justify-content:center;color:#888}.svp-shop-card-noimg svg{width:20px;height:20px}" +
    ".svp-shop-card-text,.svp-shop-row-text{display:flex;flex-direction:column;min-width:0;text-align:left}" +
    ".svp-shop-card-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}" +
    ".svp-shop-card-price{font-size:12px;color:#555;margin-top:2px;white-space:nowrap}" +
    ".svp-shop-card-add{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;min-width:34px;padding:0 12px;border-radius:999px;background:var(--svp-shop-accent,#111);color:var(--svp-shop-accent-text,#fff);font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;transition:transform .15s ease,filter .15s ease}" +
    ".svp-shop-card-add:hover{filter:brightness(1.12)}.svp-shop-card-add:active{transform:scale(.95)}" +
    ".svp-shop-card-add svg{width:15px;height:15px;flex:none}" +
    ".svp-shop-card-add.svp-shop-ok{background:#0a7d3c;color:#fff}" +
    ".svp-shop-sm .svp-shop-card-text{display:none}" +
    ".svp-shop-sm .svp-shop-card img,.svp-shop-sm .svp-shop-card-noimg{width:36px;height:36px;border-radius:8px}" +
    ".svp-shop-sm .svp-shop-card-add{height:30px;min-width:30px;padding:0 8px}.svp-shop-sm .svp-shop-card-add-t{display:none}" +
    ".svp-shop-sm{--svp-shop-s:8px;--svp-shop-t:8px}.svp-shop-sm .svp-shop-cards{gap:6px}" +
    // Hotspots on the product. Scoped under .svp-shop so Plyr's
    // `.plyr button{width:auto}` can't shrink them.
    ".svp-shop .svp-shop-dot{all:unset;pointer-events:auto;position:absolute;width:32px;height:32px;margin:-16px 0 0 -16px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.5);transition:opacity .25s ease,transform .25s ease}" +
    ".svp-shop-dot.svp-shop-in{opacity:1;transform:none}" +
    ".svp-shop-dot:before{content:'';width:12px;height:12px;border-radius:50%;background:var(--svp-shop-accent,#111);box-shadow:0 0 0 4px #fff,0 3px 12px rgba(0,0,0,.45);transition:transform .15s ease}" +
    ".svp-shop-dot:hover:before{transform:scale(1.15)}" +
    ".svp-shop-dot:after{content:'';position:absolute;inset:4px;border-radius:50%;border:2px solid rgba(255,255,255,.9);animation:svpShopPulse 2s ease-out infinite;pointer-events:none}" +
    "@keyframes svpShopPulse{0%{transform:scale(.85);opacity:.9}100%{transform:scale(1.7);opacity:0}}" +
    ".svp-shop-dot-label{position:absolute;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.96);color:#111;font-size:12px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .2s ease}" +
    ".svp-shop-dot-l{left:auto;right:-6px;transform:none}.svp-shop-dot-r{left:-6px;transform:none}.svp-shop-dot-b{bottom:auto;top:calc(100% + 6px)}" +
    ".svp-shop-dot:hover .svp-shop-dot-label,.svp-shop-dot:focus-visible .svp-shop-dot-label{opacity:1}" +
    "@media(hover:none){.svp-shop-dot.svp-shop-in .svp-shop-dot-label{opacity:1}.svp-shop-sm .svp-shop-dot-label{display:none}}" +
    // The "Shop" bag: every product in the video.
    ".svp-shop-bag{all:unset;pointer-events:auto;box-sizing:border-box;position:absolute;top:var(--svp-shop-t);right:var(--svp-shop-s);display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 10px 0 12px;border-radius:999px;background:rgba(17,17,17,.72);color:#fff;font-size:13px;font-weight:700;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .15s ease}" +
    ".svp-shop-bag:hover{background:rgba(17,17,17,.88)}" +
    ".svp-shop-pos-top-right .svp-shop-bag{right:auto;left:var(--svp-shop-s)}" +
    ".svp-shop-bare .svp-shop-bag{top:auto;bottom:var(--svp-shop-b)}" +
    ".svp-shop-bare.svp-shop-pos-bottom-right .svp-shop-bag{right:auto;left:var(--svp-shop-s)}" +
    ".svp-shop-bag svg{width:18px;height:18px;flex:none}" +
    ".svp-shop-bag-n{min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:#fff;color:#111;font-size:11px;display:inline-flex;align-items:center;justify-content:center}" +
    ".svp-shop-sm .svp-shop-bag{height:30px;padding:0 6px 0 8px}.svp-shop-sm .svp-shop-bag-t{display:none}" +
    // Full-screen viewing: one wide bar along the bottom (swipe when several).
    ".svp-shop-full .svp-shop-cards,.svp-shop-pos-bottom-full .svp-shop-cards{left:12px;right:12px;top:auto;bottom:var(--svp-shop-b);width:auto;flex-direction:row;align-items:stretch;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;pointer-events:auto}" +
    ".svp-shop-full .svp-shop-cards::-webkit-scrollbar,.svp-shop-pos-bottom-full .svp-shop-cards::-webkit-scrollbar{display:none}" +
    ".svp-shop-full .svp-shop-card,.svp-shop-pos-bottom-full .svp-shop-card{flex:0 0 100%;height:80px;padding:0;gap:0;border-radius:12px;overflow:hidden;scroll-snap-align:center;background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 8px 28px rgba(0,0,0,.25)}" +
    ".svp-shop-full.svp-shop-many .svp-shop-card,.svp-shop-pos-bottom-full.svp-shop-many .svp-shop-card{flex-basis:86%}" +
    ".svp-shop-full .svp-shop-card-main,.svp-shop-pos-bottom-full .svp-shop-card-main{gap:0;height:100%;border-radius:0}" +
    ".svp-shop-full .svp-shop-card img,.svp-shop-full .svp-shop-card-noimg,.svp-shop-pos-bottom-full .svp-shop-card img,.svp-shop-pos-bottom-full .svp-shop-card-noimg{width:80px;height:80px;border-radius:0;background:#fff;object-fit:contain}" +
    ".svp-shop-full .svp-shop-card-text,.svp-shop-pos-bottom-full .svp-shop-card-text{display:flex;padding:0 16px}" +
    ".svp-shop-full .svp-shop-card-title,.svp-shop-pos-bottom-full .svp-shop-card-title{font-size:14px;max-width:none}" +
    ".svp-shop-full .svp-shop-card-price,.svp-shop-pos-bottom-full .svp-shop-card-price{font-size:12.5px;color:#333;margin-top:4px}" +
    ".svp-shop-full .svp-shop-card-add,.svp-shop-pos-bottom-full .svp-shop-card-add{display:none}" +
    // Bottom centre.
    ".svp-shop-pos-bottom-center:not(.svp-shop-full) .svp-shop-cards{left:50%;bottom:var(--svp-shop-b);transform:translateX(-50%);align-items:center}" +
    // Full-width bar on a small tile: a shorter bar.
    ".svp-shop-sm.svp-shop-pos-bottom-full:not(.svp-shop-full) .svp-shop-card{height:60px}" +
    ".svp-shop-sm.svp-shop-pos-bottom-full:not(.svp-shop-full) .svp-shop-card img,.svp-shop-sm.svp-shop-pos-bottom-full:not(.svp-shop-full) .svp-shop-card-noimg{width:60px;height:60px}" +
    ".svp-shop-sm.svp-shop-pos-bottom-full:not(.svp-shop-full) .svp-shop-card-text{padding:0 10px}" +
    // Below the video: every product, a row under the player (swipe when
    // several). The bag would only repeat them, so it hides.
    ".svp-shop.svp-shop-below{position:relative;inset:auto;z-index:auto;pointer-events:auto;margin-top:10px}" +
    ".svp-shop-below .svp-shop-cards{position:static;width:100%;flex-direction:row;align-items:stretch;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;transform:none}" +
    ".svp-shop-below .svp-shop-cards::-webkit-scrollbar{display:none}" +
    ".svp-shop-below .svp-shop-card{flex:0 0 100%;scroll-snap-align:start;background:#fff;border:1px solid rgba(0,0,0,.1);box-shadow:none;transform:none}" +
    ".svp-shop-below.svp-shop-many .svp-shop-card{flex-basis:86%}" +
    ".svp-shop-below .svp-shop-card-main{flex:1 1 auto}" +
    ".svp-shop-below .svp-shop-card-text{display:flex}" +
    ".svp-shop-below .svp-shop-card-title{max-width:none}" +
    ".svp-shop-below .svp-shop-bag{display:none!important}" +
    // Card styles (shoppable.cardStyle). The full-width bar keeps its own look.
    ".svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{padding:4px 12px 4px 4px;border-radius:999px;gap:8px}" +
    ".svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{width:30px;height:30px;border-radius:50%}" +
    ".svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-text{display:flex}" +
    ".svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-title,.svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add{display:none}" +
    ".svp-shop-st-pill:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{margin:0;font-size:13px;font-weight:700;color:inherit}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{flex-direction:column;align-items:stretch;gap:10px;padding:10px;width:min(260px,100%)}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-main{gap:12px}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{width:64px;height:64px}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-text{display:flex}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-title{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-width:none;font-size:14px}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{font-size:13px;margin-top:4px}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add{width:100%;height:38px;border-radius:10px;font-size:13px}" +
    ".svp-shop-st-detailed:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add-t{display:inline}" +
    ".svp-shop-st-glass:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{background:rgba(17,17,17,.55);color:#fff;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.14);box-shadow:0 8px 24px rgba(0,0,0,.3)}" +
    ".svp-shop-st-glass:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{color:rgba(255,255,255,.78)}" +
    ".svp-shop-st-glass:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-st-glass:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{background:rgba(255,255,255,.12)}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{position:relative;flex-direction:column;align-items:stretch;padding:0;gap:0;width:120px;border-radius:14px;overflow:hidden}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-main{flex-direction:column;gap:0;width:100%;border-radius:0}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{width:100%;height:auto;aspect-ratio:1/1;border-radius:0}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-text{display:flex;position:absolute;inset:0;flex-direction:column;justify-content:space-between;padding:8px;pointer-events:none}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{order:-1;align-self:flex-start;margin:0;padding:3px 8px;border-radius:999px;background:var(--svp-shop-accent,#111);color:var(--svp-shop-accent-text,#fff);font-size:11px;font-weight:700}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-title{display:block;max-width:none;padding-right:34px;white-space:normal;font-size:12px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.7);opacity:0;transition:opacity .2s ease}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card:hover .svp-shop-card-title,.svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card:focus-within .svp-shop-card-title{opacity:1}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add{position:absolute;right:8px;bottom:8px;width:30px;height:30px;min-width:30px;padding:0}" +
    ".svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add-t{display:none}" +
    ".svp-shop-sm.svp-shop-st-tile:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{width:96px}" +
    // Wide bar: the full-screen bar's look (image flush left, frosted
    // white, name + price, no button) as a card style for any position.
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{width:100%;height:80px;padding:0;gap:0;border-radius:12px;overflow:hidden;background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 8px 28px rgba(0,0,0,.25)}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-main{gap:0;height:100%;border-radius:0}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{width:80px;height:80px;border-radius:0;background:#fff;object-fit:contain}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-text{display:flex;padding:0 16px}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-title{font-size:14px;max-width:none}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{font-size:12.5px;color:#333;margin-top:4px}" +
    ".svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-add{display:none}" +
    ".svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card{height:60px}" +
    ".svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card img,.svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-noimg{width:60px;height:60px}" +
    ".svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-text{display:flex;padding:0 12px}" +
    ".svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-title{font-size:13px}" +
    ".svp-shop-sm.svp-shop-st-bar:not(.svp-shop-full):not(.svp-shop-pos-bottom-full) .svp-shop-card-price{font-size:12px;margin-top:2px}" +
    ".svp-shop-below.svp-shop-st-tile .svp-shop-card{flex:0 0 140px}" +
    ".svp-shop-below.svp-shop-st-pill .svp-shop-card{flex:0 0 auto}" +
    // Below, standard card: a flat grey row — the image flush on the left,
    // title and price beside it; the card opens the product.
    ".svp-shop-below.svp-shop-st-card .svp-shop-card{height:72px;padding:0;gap:0;background:#f6f6f7;border:0;border-radius:12px;overflow:hidden}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card-main{height:100%;gap:0;border-radius:0}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card img,.svp-shop-below.svp-shop-st-card .svp-shop-card-noimg{width:72px;height:72px;border-radius:0;object-fit:cover}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card-text{padding:0 14px}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card-title{font-size:14px;font-weight:700;color:#111}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card-price{font-size:13px;color:#303030;margin-top:6px}" +
    ".svp-shop-below.svp-shop-st-card .svp-shop-card-add{display:none}" +
    ".svp-shop-bare.svp-shop-full.svp-shop-l-card .svp-shop-bag{bottom:calc(var(--svp-shop-b) + 90px);left:var(--svp-shop-s);right:auto}" +
    ".svp-shop :focus-visible,.svp-shop-sheet :focus-visible{outline:3px solid #2c6ecb;outline-offset:2px}" +
    ".svp-shop-sheet .svp-shop-panel:focus-visible{outline:0}" +
    // Fullscreen companion panel: a column on the right, the video beside it.
    ":root{--svp-side-w:min(400px,42vw)}" +
    ".svp-shop-sheet.svp-shop-side{left:auto;width:var(--svp-side-w);pointer-events:none}" +
    ".svp-shop-side .svp-shop-backdrop{display:none}" +
    // Docked beside a popup / story: the popup moves over to make room.
    "@media(min-width:601px){" +
    ".svp-pp-lightbox.svp-pp-shopdock .svp-pp-dialog{right:var(--svp-side-w)}" +
    ".svp-pp-shopdock .svp-pp-frame{max-width:calc(100vw - var(--svp-side-w) - var(--svp-pp-side,32px))}" +
    ".svp-pp-root.svp-pp-shopdock:not(.svp-pp-lightbox){padding-right:calc(var(--svp-side-w) + 16px)}" +
    ".svp-pp-root.svp-pp-shopdock:not(.svp-pp-lightbox) .svp-pp-dialog{max-width:calc(100vw - var(--svp-side-w) - 48px)}}" +
    ".svp-shop-side .svp-shop-panel{pointer-events:auto;width:calc(100% - 16px);box-shadow:0 10px 40px rgba(0,0,0,.5)}" +
    ".plyr.svp-shop-side-on{padding-right:var(--svp-side-w)!important;box-sizing:border-box!important;background:#000}" +
    ".plyr.svp-shop-side-on .plyr__controls,.plyr.svp-shop-side-on>.svp-shop{right:var(--svp-side-w)!important}" +
    ".plyr.svp-shop-side-on .plyr__video-wrapper{left:0!important;right:auto!important;width:calc(100% - var(--svp-side-w))!important;max-width:calc(100% - var(--svp-side-w))!important}" +
    ".plyr.svp-shop-side-on .plyr__control--overlaid{left:calc(50% - var(--svp-side-w) / 2)}" +
    // The product panel: a side drawer, a bottom sheet on phones.
    ".svp-shop-sheet{position:fixed;inset:0;z-index:2147483200;display:flex;justify-content:flex-end;color:#111;font-family:inherit;font-size:14px;line-height:1.4;text-align:left;-webkit-text-size-adjust:100%}" +
    ".svp-shop-sheet *{box-sizing:border-box}" +
    ".svp-shop-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .25s ease}" +
    ".svp-shop-over .svp-shop-backdrop{background:transparent}" +
    ".svp-shop-panel{position:relative;display:flex;flex-direction:column;width:min(384px,calc(100% - 16px));height:calc(100% - 16px);margin:8px;overflow:hidden;background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);transform:translateX(calc(100% + 16px));transition:transform .3s cubic-bezier(.2,.8,.2,1);outline:0}" +
    ".svp-shop-open .svp-shop-backdrop{opacity:1}.svp-shop-open .svp-shop-panel{transform:none}" +
    "@media(max-width:600px){.svp-shop-sheet{align-items:flex-end}.svp-shop-panel{width:100%;height:auto;margin:0;max-height:88vh;max-height:88dvh;border-radius:18px 18px 0 0;transform:translateY(100%)}.svp-shop-panel:before{content:'';position:absolute;top:6px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:#ddd}}" +
    // Phone: a shorter sheet, so the video above it can still be swiped.
    "@media(max-width:600px){.svp-shop-sheet.svp-shop-dock{left:0;width:auto}.svp-shop-dock .svp-shop-panel{width:100%;max-height:56vh;max-height:56dvh;box-shadow:0 -8px 30px rgba(0,0,0,.35)}.svp-shop-dock .svp-shop-gallery img{max-height:24vh;max-height:24dvh;padding:28px 16px 8px}}" +
    ".svp-shop-head{display:flex;align-items:center;gap:8px;padding:12px 12px 8px 16px;min-height:56px}" +
    ".svp-shop-htitle{flex:1;min-width:0;margin:0;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".svp-shop-ib{all:unset;flex:none;width:36px;height:36px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#111;transition:background .15s ease}" +
    ".svp-shop-ib:hover{background:#f2f2f2}.svp-shop-ib svg{width:20px;height:20px}" +
    ".svp-shop-v-product .svp-shop-head{position:absolute;top:0;left:0;right:0;z-index:3;min-height:0;padding:12px;pointer-events:none}" +
    ".svp-shop-v-product .svp-shop-htitle{visibility:hidden}" +
    ".svp-shop-v-product .svp-shop-body>.svp-shop-title:first-child{margin-top:56px}" +
    ".svp-shop-v-product .svp-shop-ib{pointer-events:auto;width:32px;height:32px;background:rgba(48,48,48,.82);color:#fff}" +
    ".svp-shop-v-product .svp-shop-ib:hover{background:#111}.svp-shop-v-product .svp-shop-ib svg{width:17px;height:17px}" +
    ".svp-shop-body{flex:1 1 auto;overflow:auto;padding:0 16px 16px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}" +
    ".svp-shop-gallery{display:flex;gap:0;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px 16px;padding:0;scrollbar-width:none;background:#fff}" +
    ".svp-shop-gallery::-webkit-scrollbar{display:none}" +
    ".svp-shop-gallery img{flex:0 0 100%;width:100%;max-width:none;height:auto;aspect-ratio:1/1;max-height:min(46vh,400px);object-fit:contain;background:#fff;border-radius:0;scroll-snap-align:center;display:block;margin:0;padding:24px 16px}" +
    ".svp-shop-title{margin:0 0 6px;padding:0;font-size:17px;font-weight:600;line-height:1.25;color:#111;font-family:inherit;letter-spacing:0;text-transform:none}" +
    ".svp-shop-price{margin:0 0 18px;font-size:15px}.svp-shop-now{font-weight:500}.svp-shop-was{color:#888;margin-left:6px;font-size:14px}" +
    ".svp-shop-opt{margin:0 0 16px}.svp-shop-opt-name{margin:0 0 8px;font-size:14px;font-weight:600;color:#111}" +
    ".svp-shop-qrow{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 0 14px;margin:0 0 16px;border-bottom:1px solid #ececec}.svp-shop-qrow .svp-shop-opt-name{margin:0}" +
    ".svp-shop-desc-t{margin:0;font-size:13.5px;line-height:1.55;color:#555;white-space:pre-line;overflow-wrap:anywhere}.svp-shop-opt-val{font-weight:400;color:#666}" +
    ".svp-shop-pills{display:flex;flex-wrap:wrap;gap:8px}" +
    ".svp-shop-pill{all:unset;box-sizing:border-box;min-height:38px;padding:8px 14px;border:1.5px solid #d9d9d9;border-radius:999px;font-size:13px;color:#111;background:#fff;cursor:pointer;transition:border-color .15s ease,background .15s ease}" +
    ".svp-shop-pill:hover{border-color:#111}" +
    ".svp-shop-pill[aria-checked=true]{border-color:var(--svp-shop-accent,#111);background:var(--svp-shop-accent,#111);color:var(--svp-shop-accent-text,#fff)}" +
    ".svp-shop-pill.svp-shop-na{color:#999;text-decoration:line-through}.svp-shop-pill.svp-shop-na[aria-checked=true]{color:var(--svp-shop-accent-text,#fff);opacity:.6}" +
    ".svp-shop-qty{display:inline-flex;align-items:center;background:#f1f1f1;border-radius:8px;height:34px}" +
    ".svp-shop-qbtn{all:unset;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;border-radius:8px}.svp-shop-qbtn svg{width:14px;height:14px}" +
    ".svp-shop-qty input{all:unset;width:28px;text-align:center;font-size:14px;font-weight:500;-moz-appearance:textfield}" +
    ".svp-shop-qty input::-webkit-outer-spin-button,.svp-shop-qty input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}" +
    ".svp-shop-foot{display:flex;flex-direction:column;gap:12px;padding:12px 16px;padding-bottom:max(14px,env(safe-area-inset-bottom));background:#fff}" +
    ".svp-shop-add{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;padding:0 16px;border-radius:10px;background:var(--svp-shop-accent,#111);color:var(--svp-shop-accent-text,#fff);font-size:15px;font-weight:500;text-align:center;cursor:pointer;transition:filter .15s ease,transform .15s ease}" +
    ".svp-shop-add:hover{filter:brightness(1.12)}.svp-shop-add:active{transform:scale(.99)}" +
    ".svp-shop-add[disabled]{opacity:.45;cursor:not-allowed;filter:none}" +
    ".svp-shop-add.svp-shop-ok{background:#0a7d3c;color:#fff}.svp-shop-add svg{width:18px;height:18px}" +
    ".svp-shop-link{display:block;text-align:center;font-size:13px;color:#111;text-decoration:underline;text-underline-offset:3px}" +
    ".svp-shop-status{margin:0;font-size:13px}.svp-shop-status:empty{display:none}" +
    ".svp-shop-err{color:#c62828}" +
    ".svp-shop-okmsg{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;color:#0a7d3c;font-weight:600}.svp-shop-okmsg svg{width:16px;height:16px;flex:none}" +
    ".svp-shop-okmsg a{color:#111;text-decoration:underline;text-underline-offset:3px;font-weight:600}" +
    ".svp-shop-msg{margin:24px 0;color:#555;text-align:center}" +
    ".svp-shop-list{list-style:none;margin:0;padding:0}.svp-shop-list li{margin:0;padding:0;border-bottom:1px solid #f0f0f0}" +
    ".svp-shop-row{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;padding:12px 4px;cursor:pointer;border-radius:10px}" +
    ".svp-shop-row:hover{background:#fafafa}.svp-shop-row img{width:56px;height:56px}" +
    ".svp-shop-row-text{flex:1}.svp-shop-row-title{font-size:14px;font-weight:600}.svp-shop-row-price{font-size:13px;color:#555;margin-top:2px}" +
    ".svp-shop-row>svg{width:18px;height:18px;flex:none;color:#999}" +
    ".svp-shop-spin{width:16px;height:16px;flex:none;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:svpShopSpin .7s linear infinite}" +
    "@keyframes svpShopSpin{to{transform:rotate(360deg)}}" +
    "@media(prefers-reduced-motion:reduce){.svp-shop-card,.svp-shop-dot,.svp-shop-panel,.svp-shop-backdrop{transition:none!important}.svp-shop-dot:after{animation:none}}";
  var st = document.createElement("style");
  st.id = "svp-shop-css";
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
}

// ═══════════════════════════════════════════════════════════════════════════
// Popup & Lightbox display mode (data.popup, Pro)
// ═══════════════════════════════════════════════════════════════════════════
// A player whose data.popup.mode is "popup" or "lightbox" renders a trigger
// (thumbnail, button, or nothing when the merchant's own element opens it)
// where the block sits. Opening puts a fresh placeholder —
// <div class="video-plyr-by-bplugins" data-svp-inline …> — into a shared
// dialog on <body> and runs svpRefresh() on it, so the normal renderer builds
// the player: overlay, watermark, password, captions and watch-time tracking
// all behave exactly as they do inline. Settings come from
// window.__svpVideoCache, so opening never refetches.
//
// Mirrors app/utils/popupSettings.js (normalizePopup / popupShape) — keep
// the two in step.

window.__svpVideoCache = window.__svpVideoCache || {};
window.__svpPopups = window.__svpPopups || {};
window.__svpPopupSelectors = window.__svpPopupSelectors || [];

// Settings for the given ids: from the cache when every id is already there,
// otherwise one request that also fills the cache. Resolves to the API's JSON.
function svpFetchSettings(ids) {
  var cache = window.__svpVideoCache;
  if (
    ids.length &&
    ids.every(function (id) {
      return cache[id];
    })
  ) {
    return Promise.resolve({
      data: ids.map(function (id) {
        return cache[id];
      }),
    });
  }
  return fetch(
    `https://shopify-video-app.bplugins.com/app/api/video?ids=${JSON.stringify(ids)}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    },
  )
    .then(function (res) {
      if (!res.ok)
        throw new Error("settings request failed: HTTP " + res.status);
      return res.json();
    })
    .then(function (json) {
      ((json && json.data) || []).forEach(function (rec) {
        if (rec && rec.id) cache[svpSafeId(rec.id)] = rec;
      });
      return json;
    });
}

var SVP_PP = {
  modes: ["inline", "popup", "lightbox"],
  triggers: ["thumbnail", "button", "selector"],
  buttonStyles: ["filled", "outline", "link"],
  aligns: ["left", "center", "right"],
  views: ["grid", "stories"],
  displays: ["all", "one"],
  autoOn: ["delay", "scroll", "exit"],
  freq: ["always", "session", "days"],
  // "custom": style.width px; "original": an uploaded file's real width.
  sizes: ["sm", "md", "lg", "full", "custom", "original"],
  positions: ["center", "bottom-right", "bottom-left"],
  anims: ["fade", "zoom", "slide"],
  // "custom": customRatio (w:h).
  shapes: ["auto", "landscape", "portrait", "square", "custom"],
};

function svpPpPick(v, list, d) {
  return list.indexOf(v) !== -1 ? v : d;
}
function svpPpNum(v, min, max, d) {
  var n = Number(v);
  return isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d;
}
function svpPpBool(v, d) {
  return typeof v === "boolean" ? v : d;
}
function svpPpColor(v, d) {
  var s = typeof v === "string" ? v.trim() : "";
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ? s : d;
}
function svpPpText(v, max, d) {
  return typeof v === "string"
    ? v
        .replace(/<[^>]*>?/g, "")
        .replace(/[<>]/g, "")
        .trim()
        .slice(0, max)
    : d;
}

// A grid player in the "Stories (circle bubbles)" view mode
// (gridSettings.viewMode === "stories"): round bubbles that open the
// full-screen story viewer. Its popup config, built from the bubble settings.
// Mirrors storiesPopup() in app/utils/popupSettings.js.
function svpStoriesConfig(data) {
  var d = (data && data.data) || {};
  var multi =
    data &&
    (data.isMultiplePlayer ||
      d.isMultiplePlayer ||
      d.playerType === "multiple");
  var gs = d.gridSettings || (data && data.gridSettings) || {};
  if (!multi || gs.viewMode !== "stories") return null;
  var st = gs.stories || {};
  var cfg = svpPopupConfig({
    data: {
      popup: {
        mode: "lightbox",
        trigger: {
          type: "thumbnail",
          view: "stories",
          align: st.align,
          bubbleSize: st.bubbleSize,
          ringFrom: st.ringFrom,
          ringTo: st.ringTo,
          bubbleLabels: st.labels,
        },
        style: {
          animation: "zoom",
          overlayColor: "#000000",
          overlayOpacity: 80,
          closeOnBackdrop: true,
          showCloseButton: true,
        },
      },
    },
  });
  cfg.story = svpStoryOptions(st);
  return cfg;
}

// The story-only options (mirrors normalizeStories in popupSettings.js):
// bubbles that play their video, the swipe direction, and where the viewer
// opens (full screen, or a small video-only card in a corner).
var SVP_STORY_OPENS = [
  "lightbox",
  "bottom-right",
  "bottom-left",
  "top-right",
  "top-left",
];
function svpStoryOptions(st) {
  st = st || {};
  return {
    bubblePlay: svpPpBool(st.bubblePlay, false),
    direction: svpPpPick(
      st.direction,
      ["horizontal", "vertical"],
      "horizontal",
    ),
    open: svpPpPick(st.open, SVP_STORY_OPENS, "lightbox"),
  };
}
function svpStoryOpts(ctx) {
  if (ctx && ctx.cfg && ctx.cfg.story) return ctx.cfg.story;
  // A lightbox gallery in the story viewer: its own swipe setting, full screen.
  return svpStoryOptions({
    direction: ctx && ctx.cfg && ctx.cfg.style && ctx.cfg.style.swipe,
  });
}

// The player's popup settings, every field whitelisted. null = inline.
// The Stories view mode wins over the player's own popup settings.
function svpPopupConfig(data) {
  var story = svpStoriesConfig(data);
  if (story) return story;
  var r = data && data.data && data.data.popup;
  if (!r || typeof r !== "object") return null;
  var mode = svpPpPick(r.mode, SVP_PP.modes, "inline");
  if (mode === "inline") return null;
  // Single and grid players alike: Popup (a floating window, in a corner or
  // the center) or Lightbox, as chosen in Customize → Popup / Lightbox.
  var t = r.trigger || {},
    a = r.autoOpen || {},
    s = r.style || {},
    c = r.cta || {};
  var sel =
    typeof t.selector === "string" ? t.selector.trim().slice(0, 200) : "";
  if (/[<>{}"'`;\\]/.test(sel)) sel = "";
  return {
    mode: mode,
    shape: svpPpPick(r.shape, SVP_PP.shapes, "auto"),
    customRatio: {
      w: svpPpNum(r.customRatio && r.customRatio.w, 1, 100, 4),
      h: svpPpNum(r.customRatio && r.customRatio.h, 1, 100, 3),
    },
    trigger: {
      // The Lightbox ignores it: a click on the player opens it
      // (svpPopupMount).
      type: svpPpPick(t.type, SVP_PP.triggers, "thumbnail"),
      buttonText: svpPpText(t.buttonText, 60, ""),
      buttonStyle: svpPpPick(
        t.buttonStyle === "button" ? "filled" : t.buttonStyle,
        SVP_PP.buttonStyles,
        "filled",
      ),
      buttonBg: svpPpColor(t.buttonBg, "#111111"),
      buttonColor: svpPpColor(t.buttonColor, "#ffffff"),
      buttonRadius: svpPpNum(t.buttonRadius, 0, 40, 8),
      align: svpPpPick(t.align, SVP_PP.aligns, "center"),
      playIconColor: svpPpColor(t.playIconColor, "#ffffff"),
      playIconBg: svpPpColor(t.playIconBg, "#111111"),
      thumbnailMaxWidth: svpPpNum(t.thumbnailMaxWidth, 160, 1600, 720),
      thumbnailRadius: svpPpNum(t.thumbnailRadius, 0, 40, 12),
      // A custom thumbnail image; empty = the video's poster.
      thumbnailImage: svpSafeUrl(
        typeof t.thumbnailImage === "string" ? t.thumbnailImage.trim() : "",
      ),
      showTitle: svpPpBool(t.showTitle, false),
      pulse: svpPpBool(t.pulse, true),
      selector: sel,
      view: svpPpPick(t.view, SVP_PP.views, "grid"),
      // A grid player: every video's tile, or one thumbnail ("one").
      display: svpPpPick(t.display, SVP_PP.displays, "all"),
      bubbleSize: svpPpNum(t.bubbleSize, 56, 140, 80),
      ringFrom: svpPpColor(t.ringFrom, "#f58529"),
      ringTo: svpPpColor(t.ringTo, "#dd2a7b"),
      bubbleLabels: svpPpBool(t.bubbleLabels, true),
    },
    autoOpen: {
      enabled: svpPpBool(a.enabled, false),
      on: svpPpPick(a.on, SVP_PP.autoOn, "delay"),
      delaySeconds: svpPpNum(a.delaySeconds, 0, 300, 5),
      scrollPercent: svpPpNum(a.scrollPercent, 5, 100, 50),
      frequency: svpPpPick(a.frequency, SVP_PP.freq, "session"),
      days: svpPpNum(a.days, 1, 365, 7),
    },
    style: {
      size: svpPpPick(s.size, SVP_PP.sizes, "lg"),
      width: svpPpNum(s.width, 200, 3000, 800),
      position: svpPpPick(s.position, SVP_PP.positions, "center"),
      overlayColor: svpPpColor(s.overlayColor, "#000000"),
      overlayOpacity: svpPpNum(s.overlayOpacity, 0, 100, 50),
      animation: svpPpPick(s.animation, SVP_PP.anims, "zoom"),
      closeOnBackdrop: svpPpBool(s.closeOnBackdrop, true),
      // A Corner Video has no background to click: its close button is the
      // only way to dismiss it, so it always shows (mirrors popupLayout).
      showCloseButton:
        (mode === "popup" &&
          (s.position === "bottom-right" || s.position === "bottom-left")) ||
        svpPpBool(s.showCloseButton, true),
      closeOnEnd: svpPpBool(s.closeOnEnd, false),
      // Missing on players saved before the story viewer: the old look.
      viewer: svpPpPick(s.viewer, ["classic", "story", "reels"], "classic"),
      swipe: svpPpPick(s.swipe, ["horizontal", "vertical"], "horizontal"),
      // The story / Shorts & Reels viewer's buttons (Customize → Popup →
      // Viewer controls). Missing on players saved before the option: all on.
      controls: (function () {
        var vc = s.controls && typeof s.controls === "object" ? s.controls : {};
        return {
          playPause: svpPpBool(vc.playPause, true),
          sound: svpPpBool(vc.sound, true),
          fullscreen: svpPpBool(vc.fullscreen, true),
          rewind: svpPpBool(vc.rewind, true),
          forward: svpPpBool(vc.forward, true),
        };
      })(),
      // The Classic lightbox's gallery parts (Customize → Lightbox). Missing
      // on players saved before the option: all on, the old look.
      gallery: (function () {
        var g = s.gallery && typeof s.gallery === "object" ? s.gallery : {};
        return {
          slideshow: svpPpBool(g.slideshow, true),
          sound: svpPpBool(g.sound, true),
          fullscreen: svpPpBool(g.fullscreen, true),
          arrows: svpPpBool(g.arrows, true),
          strip: svpPpBool(g.strip, true),
          counter: svpPpBool(g.counter, true),
          autoNext: svpPpBool(g.autoNext, true),
        };
      })(),
    },
    cta: {
      enabled: svpPpBool(c.enabled, false) && !!svpSafeUrl(c.url || ""),
      text: svpPpText(c.text, 40, ""),
      url: svpSafeUrl(typeof c.url === "string" ? c.url.trim() : ""),
      newTab: svpPpBool(c.newTab, false),
      bg: svpPpColor(c.bg, "#111111"),
      color: svpPpColor(c.color, "#ffffff"),
    },
  };
}

// The iframe embed (/embed/<id>) always plays inline: an overlay inside an
// iframe would be clipped to the iframe's box.
function svpPopupAllowed() {
  return !window.__svpEmbed;
}

// "shorts" | "youtube" | "vimeo" | "tiktok" | "instagram" | "file"
function svpPopupSource(url, videoType) {
  var u = String(url || "");
  var vt = String(videoType || "").toLowerCase();
  if (vt === "tiktok" || /(^|\.)tiktok\.com\//i.test(u)) return "tiktok";
  if (vt === "instagram" || /(^|\.)instagram\.com\//i.test(u))
    return "instagram";
  if (/youtube(?:-nocookie)?\.com\/shorts\//i.test(u)) return "shorts";
  if (vt === "youtube" || /youtu\.?be/i.test(u)) return "youtube";
  if (vt === "vimeo" || /vimeo\.com/i.test(u)) return "vimeo";
  return "file";
}

// The frame's aspect ratio [w, h]. "auto" = portrait for Shorts, TikTok and
// Reels; the player's own desktop ratio for everything else. "custom" = the
// merchant's own ratio.
function svpPopupShape(cfg, url, videoType, data) {
  if (cfg.shape === "custom" && cfg.customRatio)
    return [cfg.customRatio.w, cfg.customRatio.h];
  if (cfg.shape === "portrait") return [9, 16];
  if (cfg.shape === "square") return [1, 1];
  if (cfg.shape === "landscape") return [16, 9];
  var src = svpPopupSource(url, videoType);
  if (src === "shorts" || src === "tiktok" || src === "instagram")
    return [9, 16];
  var r = String(svpRatio(data, "desktop")).split("/");
  var w = parseFloat(r[0]),
    h = parseFloat(r[1]);
  return w > 0 && h > 0 ? [w, h] : [16, 9];
}

function svpPopupPoster(url, poster) {
  if (poster) return poster;
  var m = String(url || "").match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?(?:.*&)?v=))([\w-]{11})/i,
  );
  return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : "";
}

// The videos a popup player cycles through: one for a single player, every
// grid item for a grid player. URLs are the ORIGINAL ones (a /shorts/ URL is
// rewritten by svpNormalizeYouTubeUrl, and the shape needs to see it).
function svpPopupItems(data, origUrl) {
  var d = data.data || {};
  var isMulti =
    data.isMultiplePlayer || d.isMultiplePlayer || d.playerType === "multiple";
  if (isMulti) {
    var items = d.items || d.multiItems || data.multiItems || [];
    return items
      .map(function (it, i) {
        var url = svpSafeUrl((it && it.video) || "");
        return {
          index: i,
          url: url,
          poster: svpPopupPoster(url, svpSafeUrl((it && it.poster) || "")),
          title: svpPpText(it && it.label, 200, ""),
          videoType: "",
        };
      })
      .filter(function (it) {
        return it.url;
      });
  }
  var url = origUrl || data.url || "";
  return [
    {
      index: null,
      url: url,
      poster: svpPopupPoster(url, data.poster),
      title: svpPpText(data.title, 200, ""),
      videoType: data.videoType || "",
    },
  ];
}

// ── Styles, injected once ──
// The admin preview uses a copy: after changing these, run
// `node scripts/gen-popup-css.mjs` (writes app/components/PopupSettings/popupCss.js).
function svpPopupInjectCss() {
  if (document.getElementById("svp-pp-css")) return;
  var css =
    // The block always spans its section, even in a theme's flex/grid
    // layout that would shrink it to its content, so the trigger can centre.
    ".svp-pp-host{display:block!important;width:100%!important;max-width:100%;align-self:stretch;justify-self:stretch;flex:1 1 100%;box-sizing:border-box}" +
    ".svp-pp-row{display:flex;width:100%}" +
    ".svp-pp-al-left{justify-content:flex-start}.svp-pp-al-center{justify-content:center}.svp-pp-al-right{justify-content:flex-end}" +
    ".svp-pp-thumb{position:relative;display:block;width:100%;max-width:var(--svp-pp-mw,720px);aspect-ratio:var(--svp-pp-ar,16/9);padding:0;margin:0;border:0;border-radius:var(--svp-pp-r,12px);overflow:hidden;cursor:pointer;background:linear-gradient(135deg,#2b2b2b,#0d0d0d);font:inherit;color:#fff}" +
    ".svp-pp-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s ease}" +
    ".svp-pp-thumb:hover img{transform:scale(1.03)}" +
    ".svp-pp-thumb:focus-visible,.svp-pp-btn:focus-visible{outline:3px solid var(--svp-pp-pbg,#111);outline-offset:3px}" +
    ".svp-pp-play{position:absolute;left:50%;top:50%;width:68px;height:68px;transform:translate(-50%,-50%);border-radius:50%;background:var(--svp-pp-pbg,#111);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 22px rgba(0,0,0,.35)}" +
    ".svp-pp-play svg{width:26px;height:26px;fill:var(--svp-pp-pc,#fff);margin-left:4px}" +
    ".svp-pp-pulse:after{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid var(--svp-pp-pbg,#111);animation:svpPpPulse 2s ease-out infinite}" +
    "@keyframes svpPpPulse{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.6);opacity:0}}" +
    ".svp-pp-sm .svp-pp-play{width:46px;height:46px}.svp-pp-sm .svp-pp-play svg{width:18px;height:18px;margin-left:3px}" +
    ".svp-pp-cap{position:absolute;left:12px;right:12px;bottom:10px;text-align:left;font-weight:600;font-size:14px;line-height:1.3;text-shadow:0 1px 4px rgba(0,0,0,.7)}" +
    ".svp-pp-thumb:has(.svp-pp-cap):before{content:'';position:absolute;inset:auto 0 0;height:45%;background:linear-gradient(transparent,rgba(0,0,0,.55));z-index:0}" +
    ".svp-pp-thumb>*{z-index:1}.svp-pp-thumb img{z-index:0}" +
    // The merchant's columns per device; the grid is at most cols × the card
    // cap wide (--svp-pp-g*), centred unless aligned left/right.
    ".svp-pp-grid{display:grid;width:100%;margin:0 auto!important;gap:var(--svp-pp-gap,16px);max-width:var(--svp-pp-gd,none);grid-template-columns:repeat(var(--svp-pp-cd,3),minmax(0,1fr))}" +
    ".svp-pp-grid.svp-pp-gal-left{margin-left:0!important}.svp-pp-grid.svp-pp-gal-right{margin-right:0!important}" +
    "@media(max-width:1023px){.svp-pp-grid{max-width:var(--svp-pp-gt,none);grid-template-columns:repeat(var(--svp-pp-ct,2),minmax(0,1fr))}}" +
    "@media(max-width:767px){.svp-pp-grid{gap:min(var(--svp-pp-gap,16px),12px);max-width:var(--svp-pp-gm,none);grid-template-columns:repeat(var(--svp-pp-cm,1),minmax(0,1fr))}}" +
    ".svp-pp-grid .svp-pp-thumb{max-width:none}" +
    // Carousel / slider (the player's View mode): one row that scrolls and
    // snaps, --svp-pp-c cards per view, arrows over the ends.
    ".svp-pp-car{position:relative;width:100%;margin:0 auto!important;max-width:var(--svp-pp-gd,none);--svp-pp-c:var(--svp-pp-cd,3);--svp-pp-cg:var(--svp-pp-gap,16px)}" +
    ".svp-pp-car.svp-pp-gal-left{margin-left:0!important}.svp-pp-car.svp-pp-gal-right{margin-right:0!important}" +
    "@media(max-width:1023px){.svp-pp-car{max-width:var(--svp-pp-gt,none);--svp-pp-c:var(--svp-pp-ct,2)}}" +
    "@media(max-width:767px){.svp-pp-car{max-width:var(--svp-pp-gm,none);--svp-pp-c:var(--svp-pp-cm,1);--svp-pp-cg:min(var(--svp-pp-gap,16px),12px)}}" +
    ".svp-pp-ctrack{display:flex;gap:var(--svp-pp-cg);overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;overscroll-behavior-x:contain}" +
    ".svp-pp-ctrack::-webkit-scrollbar{display:none}" +
    ".svp-pp-ctrack>.svp-pp-thumb{flex:0 0 calc((100% - (var(--svp-pp-c) - 1) * var(--svp-pp-cg)) / var(--svp-pp-c));max-width:none;scroll-snap-align:start}" +
    ".svp-pp-cnav{position:absolute;top:50%;z-index:2;width:40px;height:40px;margin:-20px 0 0;padding:0;border:0;border-radius:50%;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25);transition:opacity .2s ease,transform .15s ease}" +
    ".svp-pp-cnav:hover{transform:scale(1.06)}.svp-pp-cnav:focus-visible{outline:3px solid #2c6ecb;outline-offset:2px}" +
    ".svp-pp-cprev{left:8px}.svp-pp-cnext{right:8px}[dir=rtl] .svp-pp-cprev{left:auto;right:8px}[dir=rtl] .svp-pp-cnext{right:auto;left:8px}[dir=rtl] .svp-pp-cnav svg{transform:scaleX(-1)}" +
    ".svp-pp-cnav svg{width:18px;height:18px;stroke:currentColor;stroke-width:2.8;fill:none;stroke-linecap:round;stroke-linejoin:round}" +
    ".svp-pp-cnav[disabled],.svp-pp-cfit .svp-pp-cnav{opacity:0;pointer-events:none}" +
    ".svp-pp-btn{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 22px;border-radius:var(--svp-pp-br,8px);font:inherit;font-weight:600;font-size:16px;cursor:pointer;line-height:1.2;border:2px solid var(--svp-pp-bg,#111)}" +
    ".svp-pp-btn svg{width:14px;height:14px;fill:currentColor;flex:none}" +
    ".svp-pp-btn--filled{background:var(--svp-pp-bg,#111);color:var(--svp-pp-fg,#fff)}" +
    ".svp-pp-btn--outline{background:transparent;color:var(--svp-pp-bg,#111)}" +
    ".svp-pp-btn--link{background:none;border:0;padding:0;min-height:0;color:var(--svp-pp-bg,#111);text-decoration:underline;text-underline-offset:4px}" +
    "html.svp-pp-lock,html.svp-pp-lock body{overflow:hidden!important}" +
    ".svp-pp-root{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}" +
    ".svp-pp-root *{box-sizing:border-box}" +
    ".svp-pp-backdrop{position:absolute;inset:0;background:var(--svp-pp-ov,rgba(0,0,0,.5));opacity:0;transition:opacity .6s ease}" +
    ".svp-pp-dialog{position:relative;width:min(var(--svp-pp-w),calc(100vw - 32px),calc((100vh - var(--svp-pp-chrome,150px)) * var(--svp-pp-arn,1.7778)));opacity:0;transition:opacity .7s ease,transform .8s cubic-bezier(.22,1,.36,1),width .3s ease;outline:none}" +
    "@supports(height:100dvh){.svp-pp-dialog{width:min(var(--svp-pp-w),calc(100vw - 32px),calc((100dvh - var(--svp-pp-chrome,150px)) * var(--svp-pp-arn,1.7778)))}}" +
    ".svp-pp-anim-zoom .svp-pp-dialog{transform:scale(.55)}.svp-pp-anim-slide .svp-pp-dialog{transform:translateY(180px)}" +
    ".svp-pp-root.svp-pp-in .svp-pp-backdrop,.svp-pp-root.svp-pp-in .svp-pp-dialog{opacity:1;transform:none}" +
    ".svp-pp-stage{position:relative}" +
    ".svp-pp-media{position:relative;width:100%;aspect-ratio:var(--svp-pp-ar,16/9);background:#0b0b0b center/cover no-repeat;border-radius:12px;overflow:hidden}" +
    // Vimeo: Plyr wraps the iframe in a 240%-tall container shifted up by a
    // fixed offset worked out from the VIDEO's ratio. In a popup the frame
    // takes the popup's shape (portrait, square, the player's ratio), so that
    // offset pinned the video to the top. Let the iframe fill the frame like
    // YouTube's; Vimeo centres the video in it (and "hide UI" crops its bars).
    ".svp-pp-media .plyr--vimeo .plyr__video-embed__container{position:absolute!important;inset:0!important;height:100%!important;padding-bottom:0!important;transform:none!important}" +
    // Loading state inside the dialog: the player's inline skeleton (a 16:9
    // frame with a white controls bar) is replaced by the poster, dimmed,
    // with a spinner — the same look for every shape and mode.
    ".svp-pp-media .wrapper{position:absolute;inset:0;z-index:4;margin:0;padding:0}" +
    ".svp-pp-media .video-loader,.svp-pp-media .vl-media{width:100%!important;height:100%!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;background:rgba(0,0,0,.42)!important}" +
    ".svp-pp-media .vl-controls{display:none!important}" +
    ".svp-pp-media .vl-play{position:absolute!important;inset:0!important;display:flex!important;align-items:center;justify-content:center}" +
    // "Couldn't be played" in the dialog's dark style, and no unmute pill on top of it.
    ".svp-pp-media .svp-player-message{background:rgba(10,10,10,.82)!important;color:rgba(255,255,255,.78)!important}" +
    ".svp-pp-media .svp-player-message>div>div:first-child{color:#fff!important}" +
    ".svp-pp-stage:has(.svp-player-message) .svp-pp-unmute{display:none!important}" +
    ".svp-pp-media .vl-play-btn{width:52px!important;height:52px!important;border-radius:50%;background:none!important;border:3px solid rgba(255,255,255,.25)!important;border-top-color:#fff!important;animation:svpPpSpin .8s linear infinite}" +
    ".svp-pp-media .vl-play-btn:after{display:none!important}" +
    "@keyframes svpPpSpin{to{transform:rotate(360deg)}}" +
    ".svp-pp-media>.video-plyr-by-bplugins{position:absolute;inset:0;width:100%!important;height:100%}" +
    ".svp-pp-media>.video-plyr-by-bplugins>div,.svp-pp-media [id^=audioPlayerContainer-],.svp-pp-media [id^=starVideoPlayer-]{width:100%!important;height:100%!important;margin:0!important;padding:0!important}" +
    ".svp-pp-media .plyr{height:100%}" +
    // A gallery's frame in full screen (svpPopupFsNav). Two rules: a browser
    // drops a whole rule over a selector it doesn't know.
    ".svp-pp-media:fullscreen{border-radius:0!important;box-shadow:none!important;aspect-ratio:auto!important;background-color:#000;background-size:contain}" +
    ".svp-pp-media:-webkit-full-screen{width:100%;height:100%;border-radius:0!important;box-shadow:none!important;aspect-ratio:auto!important;background-color:#000;background-size:contain}" +
    ".svp-pp-media .plyr--fullscreen-active{border-radius:0!important}" +
    ".svp-pp-media .plyr--fullscreen-active.plyr--hide-controls{cursor:none}" +
    ".svp-pp-media .video-plyr-by-bplugins .plyr--vimeo.plyr--fullscreen-active:not(.plyr--fullscreen-fallback) .plyr__video-wrapper{width:auto!important;height:100%!important;max-width:100%}" +
    // Holds the screen between two videos in Plyr's fallback full screen.
    ".svp-pp-media.svp-pp-fshold{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;aspect-ratio:auto!important;border-radius:0!important;background-color:#000;background-size:contain;z-index:2147483647!important}" +
    ".svp-pp-close{position:absolute;top:2px;right:0;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;z-index:3}" +
    ".svp-pp-close:hover{background:rgba(255,255,255,.28)}" +
    ".svp-pp-close svg,.svp-pp-nav svg{width:20px;height:20px;stroke:currentColor;stroke-width:2.8;fill:none;stroke-linecap:round;stroke-linejoin:round}" +
    ".svp-pp-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;z-index:3}" +
    ".svp-pp-prev{left:10px}.svp-pp-next{right:10px}" +
    // Gallery arrows only show while the shopper is interacting (pointer over
    // the popup, a tap, the keyboard), like the player's own controls, and
    // fade out ~2.5s after. Hidden arrows can't be clicked, so a first tap on
    // a phone only reveals them.
    ".svp-pp-nav{opacity:0;visibility:hidden;transition:opacity .25s ease,visibility 0s linear .25s,background-color .15s ease}" +
    ".svp-pp-root.svp-pp-awake .svp-pp-nav,.svp-pp-nav:focus-visible{opacity:1;visibility:visible;transition:opacity .2s ease,visibility 0s,background-color .15s ease}" +
    ".svp-pp-nav:hover{background:rgba(0,0,0,.75)}" +
    ".svp-pp-close:focus-visible,.svp-pp-nav:focus-visible,.svp-pp-unmute:focus-visible,.svp-pp-cta:focus-visible{outline:3px solid #fff;outline-offset:2px}" +
    ".svp-pp-unmute{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:5;border:0;border-radius:18px;padding:8px 16px;background:rgba(0,0,0,.72);color:#fff;font:600 13px/1.2 inherit;cursor:pointer;white-space:nowrap}" +
    ".svp-pp-meta{display:flex;justify-content:space-between;align-items:center;gap:12px;color:#fff;padding-top:10px;font-size:14px;line-height:1.3}" +
    ".svp-pp-meta:empty{display:none}" +
    ".svp-pp-count{opacity:.75;white-space:nowrap;font-variant-numeric:tabular-nums}" +
    ".svp-pp-cta{display:flex;align-items:center;justify-content:center;min-height:46px;margin-top:10px;padding:0 20px;border-radius:8px;background:var(--svp-pp-cbg,#111);color:var(--svp-pp-cfg,#fff)!important;font-weight:600;text-decoration:none!important;font-size:15px}" +
    // ── Lightbox: full-screen viewer ──
    ".svp-pp-lightbox{padding:0}" +
    ".svp-pp-lightbox .svp-pp-backdrop{-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}" +
    ".svp-pp-lightbox .svp-pp-dialog{position:absolute;inset:0;width:auto!important;display:flex;flex-direction:column;transform:none!important;padding:0}" +
    ".svp-pp-top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;height:64px;padding:0 16px 0 24px;color:#fff;font-size:14px;line-height:1.3}" +
    ".svp-pp-info{display:flex;align-items:center;gap:12px;min-width:0}" +
    ".svp-pp-lightbox .svp-pp-count{flex:none;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.14);font-size:13px;font-weight:600;opacity:1}" +
    ".svp-pp-count:empty,.svp-pp-title:empty{display:none}" +
    ".svp-pp-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:15px}" +
    ".svp-pp-lightbox .svp-pp-close{position:relative;top:auto;right:auto;flex:none;width:44px;height:44px;margin-left:auto;background:rgba(255,255,255,.14)}" +
    ".svp-pp-lightbox .svp-pp-close:hover{background:rgba(255,255,255,.26)}" +
    ".svp-pp-main{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 16px}" +
    ".svp-pp-frame{position:relative;width:min(var(--svp-pp-w),calc(100vw - var(--svp-pp-side,32px)),calc((100vh - var(--svp-pp-chrome,150px)) * var(--svp-pp-arn,1.7778)));transition:transform .8s cubic-bezier(.22,1,.36,1),width .3s ease}" +
    "@supports(height:100dvh){.svp-pp-frame{width:min(var(--svp-pp-w),calc(100vw - var(--svp-pp-side,32px)),calc((100dvh - var(--svp-pp-chrome,150px)) * var(--svp-pp-arn,1.7778)))}}" +
    ".svp-pp-lightbox.svp-pp-multi{--svp-pp-side:160px}" +
    ".svp-pp-lightbox.svp-pp-anim-zoom .svp-pp-frame{transform:scale(.55)}.svp-pp-lightbox.svp-pp-anim-slide .svp-pp-frame{transform:translateY(160px)}" +
    ".svp-pp-lightbox.svp-pp-in .svp-pp-frame{transform:none}" +
    ".svp-pp-lightbox .svp-pp-media{border-radius:10px;box-shadow:0 24px 80px rgba(0,0,0,.55)}" +
    ".svp-pp-lightbox .svp-pp-cta{width:max-content;max-width:100%;min-width:200px;margin:16px auto 0;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.3)}" +
    ".svp-pp-lightbox .svp-pp-nav{width:52px;height:52px;background:rgba(255,255,255,.12);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}" +
    ".svp-pp-lightbox .svp-pp-nav:hover{background:rgba(255,255,255,.26)}" +
    ".svp-pp-lightbox .svp-pp-prev{left:20px}.svp-pp-lightbox .svp-pp-next{right:20px}" +
    ".svp-pp-strip{flex:none;display:flex;gap:10px;overflow-x:auto;padding:12px 16px 16px;scrollbar-width:none}" +
    ".svp-pp-strip::-webkit-scrollbar{display:none}" +
    ".svp-pp-sthumb{flex:none;position:relative;width:104px;height:60px;padding:0;border:0;border-radius:8px;overflow:hidden;background:#262626;color:#fff;font:600 14px/1 inherit;cursor:pointer;opacity:.45;outline:2px solid transparent;outline-offset:3px;transition:opacity .2s ease,outline-color .2s ease}" +
    ".svp-pp-sthumb:first-child{margin-left:auto}.svp-pp-sthumb:last-child{margin-right:auto}" +
    ".svp-pp-sthumb img{width:100%;height:100%;object-fit:cover;display:block}" +
    ".svp-pp-sthumb span{display:flex;width:100%;height:100%;align-items:center;justify-content:center}" +
    ".svp-pp-sthumb:hover{opacity:.8}" +
    ".svp-pp-sthumb[aria-current=true]{opacity:1;outline-color:#fff}" +
    ".svp-pp-sthumb:focus-visible{opacity:1;outline-color:#fff}" +
    "@media(max-width:899px){.svp-pp-lightbox.svp-pp-multi{--svp-pp-side:32px}.svp-pp-lightbox .svp-pp-prev{left:12px}.svp-pp-lightbox .svp-pp-next{right:12px}}" +
    "@media(max-width:600px){.svp-pp-top{height:56px;padding:0 10px 0 16px}.svp-pp-lightbox{--svp-pp-side:16px!important}.svp-pp-main{padding:0 8px}.svp-pp-lightbox .svp-pp-nav{display:none}.svp-pp-strip{gap:8px;padding:10px 12px 12px}.svp-pp-sthumb{width:72px;height:44px}}" +
    // Classic lightbox buttons (Customize → Lightbox → Lightbox buttons):
    // play / pause, sound and fullscreen in the top bar, beside close.
    ".svp-pp-tools{display:flex;align-items:center;gap:8px;margin-left:auto;flex:none}" +
    ".svp-pp-tbtn{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;cursor:pointer;transition:background .15s ease}" +
    ".svp-pp-tbtn:hover{background:rgba(255,255,255,.26)}" +
    ".svp-pp-tbtn:focus-visible{outline:3px solid #fff;outline-offset:2px}" +
    ".svp-pp-tbtn[hidden]{display:none}" +
    ".svp-pp-tbtn svg{width:22px;height:22px;fill:currentColor;stroke:none;display:block}" +
    // Separate rules: a browser drops a whole rule over a selector it
    // doesn't know.
    ".svp-pp-lightbox:fullscreen{width:100%;height:100%;background:#000}" +
    ".svp-pp-lightbox:-webkit-full-screen{width:100%;height:100%;background:#000}" +
    "@media(max-width:600px){.svp-pp-tools{gap:6px}.svp-pp-tbtn{width:38px;height:38px}.svp-pp-tbtn svg{width:20px;height:20px}}" +
    // …and the gallery's arrows, strip and counter.
    ".svp-pp-g-noarrows .svp-pp-nav{display:none!important}" +
    // The story viewer in Lightbox mode: counter, slideshow button, strip.
    ".svp-pp-scount{flex:none;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.18);font-size:12px;font-weight:600;line-height:1.4;white-space:nowrap;font-variant-numeric:tabular-nums;pointer-events:none}" +
    ".svp-pp-scount:empty{display:none}" +
    ".svp-pp-sbtn.svp-pp-sslide svg{fill:currentColor;stroke:none;width:22px;height:22px}" +
    ".svp-pp-story.svp-pp-lightbox .svp-pp-strip{position:relative;z-index:6}" +
    ".svp-pp-story .svp-pp-top{position:relative;z-index:6}" +
    ".svp-pp-story .svp-pp-top .svp-pp-sbtn,.svp-pp-story .svp-pp-top .svp-pp-close{width:44px;height:44px;margin:0;background:rgba(255,255,255,.14)}" +
    ".svp-pp-story .svp-pp-top .svp-pp-sbtn:hover,.svp-pp-story .svp-pp-top .svp-pp-close:hover{background:rgba(255,255,255,.26)}" +
    ".svp-pp-story .svp-pp-top .svp-pp-sbtn svg{width:22px;height:22px}" +
    ".svp-pp-story .svp-pp-top .svp-pp-scount{padding:5px 11px;background:rgba(255,255,255,.14);font-size:13px}" +
    ".svp-pp-g-nostrip .svp-pp-strip{display:none!important}" +
    ".svp-pp-g-nocount .svp-pp-count{display:none!important}" +
    ".svp-pp-popup .svp-pp-media{border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.45)}" +
    ".svp-pp-popup .svp-pp-close{top:-12px;right:-12px;width:32px;height:32px;background:#111;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}" +
    ".svp-pp-popup .svp-pp-close svg{width:16px;height:16px}" +
    ".svp-pp-popup .svp-pp-meta{position:absolute;top:10px;left:10px;max-width:calc(100% - 20px);padding:5px 10px;border-radius:14px;background:rgba(0,0,0,.6);color:#fff;font-size:12px;gap:8px;z-index:5;pointer-events:none}" +
    ".svp-pp-popup .svp-pp-meta span:empty{display:none}" +
    ".svp-pp-popup .svp-pp-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".svp-pp-popup .svp-pp-cta{box-shadow:0 8px 24px rgba(0,0,0,.3)}" +
    ".svp-pp-corner{pointer-events:none;align-items:flex-end;padding:20px}" +
    ".svp-pp-corner.svp-pp-pos-bottom-right{justify-content:flex-end}.svp-pp-corner.svp-pp-pos-bottom-left{justify-content:flex-start}" +
    ".svp-pp-corner .svp-pp-backdrop{display:none}" +
    ".svp-pp-corner .svp-pp-dialog{pointer-events:auto}" +
    "@media(max-width:600px){.svp-pp-corner{padding:12px}.svp-pp-corner .svp-pp-dialog{width:min(var(--svp-pp-w),calc(100vw - 24px),calc((100vh - var(--svp-pp-chrome,150px)) * var(--svp-pp-arn,1.7778)))}}" +
    // A corner popup is a small window beside the page: a full control bar
    // (time, volume slider, settings, captions, PiP…) crowds it. It keeps
    // only play, the progress bar, sound on / off, Share (svpShare) and full
    // screen, smaller,
    // over a soft fade, and a smaller big play button. The merchant's other
    // controls are still there in full screen.
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__controls{padding:28px 8px 6px!important;gap:2px;background:linear-gradient(transparent,rgba(0,0,0,.65))}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__controls>:not([data-plyr=play]):not(.plyr__progress__container):not(.plyr__volume):not([data-plyr=mute]):not([data-plyr=fullscreen]):not(.svp-share-ctl)," +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__volume input{display:none!important}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__volume{min-width:0;max-width:none;width:auto;flex:none}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__controls .plyr__control{padding:6px}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__controls .plyr__control svg{width:16px;height:16px}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__progress__container{flex:1 1 auto;margin:0 6px}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__control--overlaid{padding:14px}" +
    ".svp-pp-corner .plyr:not(.plyr--fullscreen-active) .plyr__control--overlaid svg{width:16px;height:16px}" +
    // ── Stories: round bubbles on the page ──
    // A horizontal row that scrolls when it overflows. Alignment uses auto
    // margins (not justify-content), so a scrolled row is never clipped.
    ".svp-pp-swrap,.svp-pp-swrap *{box-sizing:border-box}" +
    // Bubbles are always exactly the merchant's size (--svp-pp-bs) on every
    // screen; they never shrink to fit. When they overflow, the row scrolls,
    // with faded edges and (on desktop) arrows.
    ".svp-pp-swrap{position:relative;width:100%;--svp-pp-g:var(--svp-pp-sgap,16px);--svp-pp-bmax:var(--svp-pp-bs,80px);--svp-pp-bz:var(--svp-pp-bmax)}" +
    ".svp-pp-stories{display:flex;gap:var(--svp-pp-g);width:100%;overflow-x:auto;overflow-y:hidden;padding:4px 4px 8px;scroll-padding-inline:4px;scroll-snap-type:x proximity;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}" +
    ".svp-pp-swrap.svp-pp-ovl .svp-pp-stories{-webkit-mask-image:linear-gradient(to right,transparent,#000 40px);mask-image:linear-gradient(to right,transparent,#000 40px)}" +
    ".svp-pp-swrap.svp-pp-ovr .svp-pp-stories{-webkit-mask-image:linear-gradient(to left,transparent,#000 40px);mask-image:linear-gradient(to left,transparent,#000 40px)}" +
    ".svp-pp-swrap.svp-pp-ovl.svp-pp-ovr .svp-pp-stories{-webkit-mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent)}" +
    ".svp-pp-sarrow{position:absolute;top:calc(4px + (var(--svp-pp-bz) + 10px) / 2);transform:translateY(-50%);z-index:2;width:32px;height:32px;padding:0;margin:0;border:1px solid rgba(0,0,0,.08);border-radius:50%;background:#fff;color:#111;box-shadow:0 2px 8px rgba(0,0,0,.18);cursor:pointer;display:none;align-items:center;justify-content:center}" +
    ".svp-pp-sarrow svg{width:16px;height:16px;stroke:currentColor;stroke-width:2.4;fill:none;stroke-linecap:round;stroke-linejoin:round}" +
    ".svp-pp-sarrow-prev{left:0}.svp-pp-sarrow-next{right:0}" +
    ".svp-pp-sarrow:focus-visible{outline:3px solid var(--svp-pp-r2,#dd2a7b);outline-offset:2px}" +
    "@media(hover:hover) and (pointer:fine){.svp-pp-swrap.svp-pp-ovl .svp-pp-sarrow-prev,.svp-pp-swrap.svp-pp-ovr .svp-pp-sarrow-next{display:flex}}" +
    ".svp-pp-stories::-webkit-scrollbar{display:none}" +
    ".svp-pp-st-center>:first-child,.svp-pp-st-right>:first-child{margin-left:auto}.svp-pp-st-center>:last-child{margin-right:auto}" +
    ".svp-pp-bubble{flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;width:calc(var(--svp-pp-bz) + 10px);padding:0;margin:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;scroll-snap-align:start;-webkit-tap-highlight-color:transparent}" +
    ".svp-pp-ring{display:block;width:calc(var(--svp-pp-bz) + 10px);height:calc(var(--svp-pp-bz) + 10px);padding:3px;border-radius:50%;background:linear-gradient(45deg,var(--svp-pp-r1,#f58529),var(--svp-pp-r2,#dd2a7b));transition:transform .2s ease}" +
    ".svp-pp-bubble.svp-pp-seen .svp-pp-ring{background:#c9c9c9}" +
    ".svp-pp-bimg{position:relative;display:block;width:100%;height:100%;border-radius:50%;overflow:hidden;border:3px solid #fff;background:linear-gradient(135deg,#2b2b2b,#0d0d0d)}" +
    ".svp-pp-bimg img,.svp-pp-bimg video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}" +
    ".svp-pp-bimg svg{position:absolute;left:50%;top:50%;width:32%;height:32%;transform:translate(-42%,-50%);fill:#fff;opacity:.9}" +
    ".svp-pp-bubble:hover .svp-pp-ring{transform:scale(1.05)}" +
    ".svp-pp-bubble:focus-visible{outline:none}.svp-pp-bubble:focus-visible .svp-pp-ring{outline:3px solid var(--svp-pp-r2,#dd2a7b);outline-offset:2px}" +
    ".svp-pp-blabel{display:block;max-width:100%;font-size:clamp(11px,calc(var(--svp-pp-bz) * .16),13px);line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    // "Wrap onto more rows": every bubble shows, at the merchant's size.
    ".svp-pp-wrap .svp-pp-stories{flex-wrap:wrap;overflow:visible;row-gap:14px;justify-content:center}" +
    ".svp-pp-wrap .svp-pp-stories>*{margin:0!important}" +
    ".svp-pp-wrap .svp-pp-st-left{justify-content:flex-start}.svp-pp-wrap .svp-pp-st-right{justify-content:flex-end}" +
    // ── Stories: the viewer ──
    // A 9:16 frame with progress bars and a header over the video; tap the
    // left third for the previous video, elsewhere for the next, hold to pause.
    ".svp-pp-lightbox.svp-pp-story{--svp-pp-side:200px!important}" +
    ".svp-pp-story .svp-pp-main{padding:24px 16px}" +
    ".svp-pp-story .svp-pp-media{border-radius:20px;background-color:#000}" +
    ".svp-pp-story .plyr__controls,.svp-pp-story .plyr__control--overlaid{display:none!important}" +
    // The progress bar: a bold, rounded line across the top, in from the
    // sides like the header's buttons.
    ".svp-pp-sbar{position:absolute;left:14px;right:14px;top:10px;z-index:7;display:flex;gap:4px;pointer-events:auto;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}" +
    // The bar is a scrubber: tap or drag to seek. The thin line gets an
    // invisible 10px band above and below, so a finger can catch it.
    ".svp-pp-sbar:before{content:'';position:absolute;left:0;right:0;top:-10px;bottom:-10px}" +
    ".svp-pp-sbar:focus-visible{outline:2px solid #fff;outline-offset:6px;border-radius:4px}" +
    ".svp-pp-seg{transition:height .15s ease}" +
    ".svp-pp-sbar:hover .svp-pp-seg,.svp-pp-sscrub .svp-pp-seg{height:6px}" +
    // YouTube-style scrubber: a knob at the playhead, a lighter fill up to
    // the mouse, and the time under the cursor (hover and drag).
    ".svp-pp-sbar .svp-pp-seg{position:relative;overflow:visible}" +
    ".svp-pp-sbar .svp-pp-seg i{position:relative;z-index:1}" +
    ".svp-pp-seg b{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:inherit;background:rgba(255,255,255,.45);opacity:0;transition:opacity .15s ease}" +
    ".svp-pp-sknob{position:absolute;top:50%;left:0;z-index:2;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4);transform:scale(0);transition:transform .15s ease;pointer-events:none}" +
    ".svp-pp-stip{position:absolute;bottom:16px;left:0;z-index:3;padding:3px 7px;border-radius:6px;background:rgba(0,0,0,.78);color:#fff;font:600 12px/1.2 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;white-space:nowrap;transform:translateX(-50%);opacity:0;transition:opacity .15s ease;pointer-events:none}" +
    // The story bar is at the top: its time goes underneath.
    ".svp-pp-story .svp-pp-stip{bottom:auto;top:16px}" +
    ".svp-pp-sbar:hover .svp-pp-sknob,.svp-pp-sscrub .svp-pp-sknob{transform:scale(1)}" +
    ".svp-pp-sbar:hover .svp-pp-seg b,.svp-pp-sbar:hover .svp-pp-stip,.svp-pp-sscrub .svp-pp-stip{opacity:1}" +
    ".svp-pp-sscrub .svp-pp-seg b{opacity:0}" +
    ".svp-pp-seg{flex:1 1 0;height:4px;border-radius:4px;background:rgba(255,255,255,.4);overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.25)}" +
    ".svp-pp-seg i{display:block;width:0;height:100%;background:#fff;border-radius:4px}" +
    ".svp-pp-shead{position:absolute;left:0;right:0;top:0;z-index:6;display:flex;align-items:center;gap:8px;padding:24px 10px 28px 16px;color:#fff;background:linear-gradient(rgba(0,0,0,.5),transparent);border-radius:20px 20px 0 0}" +
    ".svp-pp-savatar{flex:none;width:32px;height:32px;border-radius:50%;object-fit:cover;background:#333;border:1.5px solid rgba(255,255,255,.85)}" +
    ".svp-pp-stitle{flex:1 1 auto;min-width:0;font-weight:600;font-size:14px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.5)}" +
    ".svp-pp-sbtn,.svp-pp-story .svp-pp-close{position:relative;top:auto;right:auto;flex:none;width:36px;height:36px;margin:0;border:0;border-radius:50%;background:transparent;color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;box-shadow:none}" +
    ".svp-pp-sbtn:hover,.svp-pp-story .svp-pp-close:hover{background:rgba(255,255,255,.18)}" +
    ".svp-pp-sbtn svg{width:20px;height:20px;fill:currentColor}" +
    ".svp-pp-sbtn.svp-pp-sshare svg{fill:none;stroke:currentColor;width:19px;height:19px}" +
    // The share menu's host (svpShareAttach) in the story viewer: over the
    // stage, or the dialog when the button is in the top bar.
    ".svp-pp-root .svp-share-host{position:absolute!important;top:0!important;left:0!important;right:0!important;bottom:0!important;z-index:8!important;display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;pointer-events:none!important}" +
    ".svp-pp-sbtn:focus-visible{outline:3px solid #fff;outline-offset:1px}" +
    // One touch surface over the whole video: tap = pause / play, swipe =
    // next / previous. The header lets clicks through except on its buttons.
    ".svp-pp-tap{position:absolute;inset:0;z-index:5;padding:0;margin:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:none}" +
    ".svp-pp-shead{pointer-events:none}.svp-pp-shead>*{pointer-events:auto}.svp-pp-shead>.svp-pp-stitle,.svp-pp-shead>.svp-pp-savatar{pointer-events:none}" +
    // A big play mark while paused.
    ".svp-pp-sstate{position:absolute;left:50%;top:50%;z-index:6;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:0;transform:scale(.8);transition:opacity .2s ease,transform .2s ease}" +
    ".svp-pp-sstate svg{width:30px;height:30px;fill:#fff;margin-left:4px}" +
    ".svp-pp-story.svp-pp-spaused .svp-pp-sstate{opacity:1;transform:none}" +
    // Rewind / forward 10s: either side of the play / pause icon, over the
    // tap surface (z-index 5) so a tap on them doesn't also pause.
    ".svp-pp-sseek{position:absolute;left:0;right:0;top:50%;z-index:6;display:flex;justify-content:center;gap:96px;transform:translateY(-50%);pointer-events:none}" +
    ".svp-pp-sskip{all:unset;box-sizing:border-box;pointer-events:auto;width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;background:rgba(0,0,0,.38);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);transition:background .15s ease,transform .15s ease}" +
    ".svp-pp-sskip:hover{background:rgba(0,0,0,.58)}.svp-pp-sskip:active{transform:scale(.92)}" +
    ".svp-pp-sskip:focus-visible{outline:3px solid #fff;outline-offset:1px}" +
    ".svp-pp-sskip[hidden]{display:none}" +
    // Out of the way while the video plays: they fade in when it is paused,
    // when the mouse is over the video, or when one has keyboard focus.
    // Hidden ones take no taps, so a tap there still pauses as before.
    ".svp-pp-sseek{opacity:0;transition:opacity .2s ease}" +
    ".svp-pp-sseek .svp-pp-sskip{pointer-events:none}" +
    ".svp-pp-story.svp-pp-spaused .svp-pp-sseek,.svp-pp-sseek:focus-within{opacity:1}" +
    ".svp-pp-story.svp-pp-spaused .svp-pp-sseek .svp-pp-sskip,.svp-pp-sseek:focus-within .svp-pp-sskip{pointer-events:auto}" +
    "@media(hover:hover){.svp-pp-stage:hover .svp-pp-sseek{opacity:1}.svp-pp-stage:hover .svp-pp-sseek .svp-pp-sskip{pointer-events:auto}}" +
    ".svp-pp-sskip svg{width:28px;height:28px;fill:currentColor}" +
    ".svp-pp-scorner .svp-pp-sseek{gap:72px}.svp-pp-scorner .svp-pp-sskip{width:36px;height:36px}.svp-pp-scorner .svp-pp-sskip svg{width:22px;height:22px}" +
    // Play / pause switched off: no paused icon either.
    ".svp-pp-snopause .svp-pp-sstate{display:none}" +
    // The swipe hint: a hand sweeping up (or left) over a soft shade.
    ".svp-pp-shint{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;pointer-events:none;color:#fff;background:radial-gradient(ellipse at center,rgba(0,0,0,.5),rgba(0,0,0,0) 65%);animation:svpPpHintIn .35s ease both;transition:opacity .3s ease}" +
    ".svp-pp-shint-out{opacity:0}" +
    ".svp-pp-shint-hand{display:block;width:60px;height:60px;filter:drop-shadow(0 3px 10px rgba(0,0,0,.45))}" +
    ".svp-pp-shint-hand svg{display:block;width:100%;height:100%;fill:#fff}" +
    ".svp-pp-shint-v .svp-pp-shint-hand{animation:svpPpHintUp 1.5s cubic-bezier(.45,0,.2,1) infinite}" +
    ".svp-pp-shint-h .svp-pp-shint-hand{animation:svpPpHintSide 1.5s cubic-bezier(.45,0,.2,1) infinite}" +
    ".svp-pp-shint-t{max-width:85%;font-size:15px;font-weight:600;line-height:1.3;text-align:center;text-shadow:0 1px 6px rgba(0,0,0,.6)}" +
    ".svp-pp-scorner:not(.svp-pp-sexp) .svp-pp-shint-hand{width:44px;height:44px}.svp-pp-scorner:not(.svp-pp-sexp) .svp-pp-shint-t{font-size:13px}" +
    "@keyframes svpPpHintIn{from{opacity:0}to{opacity:1}}" +
    "@keyframes svpPpHintUp{0%{transform:translateY(46px) scale(.92);opacity:0}18%{transform:translateY(34px) scale(1);opacity:1}72%{transform:translateY(-38px);opacity:1}100%{transform:translateY(-48px);opacity:0}}" +
    "@keyframes svpPpHintSide{0%{transform:translateX(46px) scale(.92);opacity:0}18%{transform:translateX(34px) scale(1);opacity:1}72%{transform:translateX(-38px);opacity:1}100%{transform:translateX(-48px);opacity:0}}" +
    "@media(prefers-reduced-motion:reduce){.svp-pp-shint,.svp-pp-shint-hand{animation:none!important}}" +
    ".svp-pp-sbtn[hidden]{display:none}" +
    ".svp-pp-sbtn.svp-pp-sfs svg,.svp-pp-sbtn.svp-pp-ssound svg{fill:currentColor;stroke:none;width:24px;height:24px}" +
    ".svp-pp-sbtn.svp-pp-sfs svg{width:28px;height:28px}.svp-pp-scorner .svp-pp-sbtn.svp-pp-sfs svg{width:24px;height:24px}" +
    // Each header button sits in a soft dark circle, like Reels / TikTok.
    ".svp-pp-story .svp-pp-shead .svp-pp-sbtn,.svp-pp-story .svp-pp-shead .svp-pp-close{width:38px;height:38px;background:rgba(0,0,0,.38);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}" +
    ".svp-pp-story .svp-pp-shead .svp-pp-sbtn:hover,.svp-pp-story .svp-pp-shead .svp-pp-close:hover{background:rgba(0,0,0,.58)}" +
    ".svp-pp-story .svp-pp-shead{gap:8px}" +
    // Out of the overlay badge's way (svpStoryHeadBelowBadge).
    ".svp-pp-story .svp-pp-shead .svp-pp-sbtn,.svp-pp-story .svp-pp-shead .svp-pp-close{translate:0 var(--svp-pp-bo1,0px)}" +
    ".svp-pp-story .svp-pp-shead .svp-pp-savatar,.svp-pp-story .svp-pp-shead .svp-pp-stitle{translate:0 var(--svp-pp-bo2,0px)}" +
    ".svp-pp-story .svp-pp-close svg{stroke-width:3;width:18px;height:18px}" +
    // The story in fullscreen: the 9:16 video centred on black, chrome on top.
    // "Full screen" for the corner card: it grows to the middle of the
    // screen, as tall as fits, over a dark see-through overlay; the arrows sit
    // beside it. The page can't be used until it shrinks back.
    ".svp-pp-scorner.svp-pp-sexp{pointer-events:auto}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-backdrop{display:block;opacity:1;background:var(--svp-pp-ov,rgba(0,0,0,.8));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-dialog{left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;width:min(calc(100vw - 32px),calc((100vh - 40px) * .5625))}" +
    "@supports(height:100dvh){.svp-pp-scorner.svp-pp-sexp .svp-pp-dialog{width:min(calc(100vw - 32px),calc((100dvh - 40px) * .5625))}}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-media{box-shadow:0 24px 80px rgba(0,0,0,.5)}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-nav{width:40px;height:40px;opacity:1;visibility:visible;background:#fff;color:#111;box-shadow:0 4px 14px rgba(0,0,0,.3)}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-nav:hover{background:#f1f1f1}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-prev{left:-58px!important}.svp-pp-scorner.svp-pp-sexp .svp-pp-next{right:-58px!important}" +
    ".svp-pp-root.svp-pp-scorner.svp-pp-sexp.svp-pp-sdir-v .svp-pp-prev,.svp-pp-root.svp-pp-scorner.svp-pp-sexp.svp-pp-sdir-v .svp-pp-next{left:auto!important;right:-58px!important;margin:0;transform:translateY(-50%)}" +
    ".svp-pp-root.svp-pp-scorner.svp-pp-sexp.svp-pp-sdir-v .svp-pp-prev{top:calc(50% - 28px)!important}" +
    ".svp-pp-root.svp-pp-scorner.svp-pp-sexp.svp-pp-sdir-v .svp-pp-next{top:calc(50% + 28px)!important;bottom:auto}" +
    "@media(max-width:600px){.svp-pp-scorner.svp-pp-sexp .svp-pp-dialog{width:min(calc(100vw - 24px),calc((100vh - 24px) * .5625))}.svp-pp-scorner.svp-pp-sexp .svp-pp-nav{display:none}}" +
    // On a phone it takes the whole screen, edge to edge, like a story app.
    "@media(max-width:600px){" +
    ".svp-pp-root.svp-pp-scorner.svp-pp-sexp .svp-pp-dialog{left:0!important;top:0!important;right:0!important;bottom:0!important;transform:none!important;width:100vw!important;height:100vh;height:100dvh;display:flex;flex-direction:column}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-main{flex:1 1 auto;min-height:0;display:flex!important}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-frame{flex:1 1 auto;display:flex;flex-direction:column;height:100%;max-width:none}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-stage{position:relative;flex:1 1 auto;min-height:0}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-media{aspect-ratio:auto!important;height:100%;border-radius:0!important;box-shadow:none}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-shead{border-radius:0!important}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-sbar{top:calc(env(safe-area-inset-top,0px) + 10px)}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-shead{padding-top:max(24px,calc(env(safe-area-inset-top,0px) + 20px))}" +
    ".svp-pp-scorner.svp-pp-sexp .svp-pp-sv,.svp-pp-scorner.svp-pp-sexp .svp-pp-media video{object-fit:cover}}" +
    // Slide the next video in from the swipe direction.
    ".svp-pp-sv{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:transparent;opacity:0;pointer-events:none}.svp-pp-sv.svp-pp-sv-on{opacity:1}" +
    '.svp-pp-media.svp-pp-sbuf:after{content:"";position:absolute;top:50%;left:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:#fff;animation:svpPpSpin .8s linear infinite;z-index:3;pointer-events:none}' +
    ".svp-pp-story .svp-pp-media .video-loader,.svp-pp-story .svp-pp-media .vl-media{background:transparent!important}.svp-pp-story .svp-pp-media .vl-play-btn{opacity:0;animation:svpPpSpin .8s linear infinite,svpPpShow .2s .9s forwards!important}@keyframes svpPpShow{to{opacity:1}}" +
    "@keyframes svpPpInL{from{transform:translateX(18%);opacity:.3}to{transform:none;opacity:1}}" +
    "@keyframes svpPpInR{from{transform:translateX(-18%);opacity:.3}to{transform:none;opacity:1}}" +
    "@keyframes svpPpInU{from{transform:translateY(18%);opacity:.3}to{transform:none;opacity:1}}" +
    "@keyframes svpPpInD{from{transform:translateY(-18%);opacity:.3}to{transform:none;opacity:1}}" +
    ".svp-pp-media.svp-pp-in-l{animation:svpPpInL .28s ease}.svp-pp-media.svp-pp-in-r{animation:svpPpInR .28s ease}.svp-pp-media.svp-pp-in-u{animation:svpPpInU .28s ease}.svp-pp-media.svp-pp-in-d{animation:svpPpInD .28s ease}" +
    ".svp-pp-story .svp-pp-unmute{bottom:24px;z-index:7}" +
    // ── Shorts & Reels viewer (style.viewer "reels") ──
    // The story viewer laid out like YouTube Shorts / Instagram Reels: the
    // buttons float top right with no header bar, the title (and avatar)
    // sit bottom left over a soft shade, and the progress is a thin line
    // along the bottom edge.
    ".svp-pp-reels .svp-pp-shead{bottom:0;align-items:flex-start;justify-content:flex-end;padding:24px 12px 14px;background:linear-gradient(transparent 62%,rgba(0,0,0,.6));border-radius:20px}" +
    ".svp-pp-reels .svp-pp-savatar,.svp-pp-reels .svp-pp-stitle{position:absolute;bottom:22px}" +
    ".svp-pp-reels .svp-pp-savatar{left:16px;width:36px;height:36px}" +
    ".svp-pp-reels .svp-pp-stitle{left:16px;right:16px;font-size:15px;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}" +
    ".svp-pp-reels .svp-pp-savatar:not([hidden])+.svp-pp-stitle{left:62px;bottom:24px}" +
    ".svp-pp-reels .svp-pp-sbar{left:0;right:0;top:10px;bottom:auto;padding:0 12px}" +
    ".svp-pp-reels .svp-pp-seg{height:3px;border-radius:3px;background:rgba(255,255,255,.3);box-shadow:none}" +
    ".svp-pp-reels .svp-pp-unmute{bottom:auto;top:72px}" +
    // Product cards at the bottom sit above the avatar / title (and the bag
    // above a wide bar of cards).
    ".svp-pp-reels .svp-shop-bare:not(.svp-shop-pos-top-left):not(.svp-shop-pos-top-right) .svp-shop-cards{bottom:76px}" +
    ".svp-pp-reels .svp-shop-bare.svp-shop-full.svp-shop-l-card .svp-shop-bag{bottom:166px}" +
    ".svp-pp-story .svp-pp-prev{left:-76px!important}.svp-pp-story .svp-pp-next{right:-76px!important}" +
    // Top-to-bottom stories: both arrows on the right, pointing up / down.
    ".svp-pp-sdir-v .svp-pp-prev,.svp-pp-sdir-v .svp-pp-next{left:auto!important;right:-76px!important}" +
    ".svp-pp-sdir-v .svp-pp-prev{top:calc(50% - 34px)!important}.svp-pp-sdir-v .svp-pp-next{top:calc(50% + 34px)!important}" +
    ".svp-pp-sdir-v .svp-pp-nav svg{transform:rotate(90deg)}" +
    // Corner card: just the video, floating over the page (which stays
    // usable), in the chosen corner.
    ".svp-pp-scorner{pointer-events:none;padding:0}" +
    ".svp-pp-scorner .svp-pp-backdrop{display:none}" +
    // 340px wide on desktop, never taller than the screen allows (9:16,
    // with room for the margins and a button under the video).
    ".svp-pp-scorner .svp-pp-dialog{position:fixed;width:min(var(--svp-pp-cw,340px),calc((100vh - 100px) * .5625));pointer-events:auto;outline:none}" +
    "@supports(height:100dvh){.svp-pp-scorner .svp-pp-dialog{width:min(var(--svp-pp-cw,340px),calc((100dvh - 100px) * .5625))}}" +
    ".svp-pp-spos-bottom-right .svp-pp-dialog{right:20px;bottom:20px}.svp-pp-spos-bottom-left .svp-pp-dialog{left:20px;bottom:20px}" +
    ".svp-pp-spos-top-right .svp-pp-dialog{right:20px;top:20px}.svp-pp-spos-top-left .svp-pp-dialog{left:20px;top:20px}" +
    ".svp-pp-scorner .svp-pp-main{padding:0!important;display:block}" +
    ".svp-pp-scorner .svp-pp-frame{width:100%!important}" +
    ".svp-pp-scorner .svp-pp-media,.svp-pp-scorner .svp-pp-shead{border-radius:20px 20px 0 0!important}" +
    ".svp-pp-scorner .svp-pp-media{border-radius:20px!important;box-shadow:0 14px 40px rgba(0,0,0,.4)}" +
    ".svp-pp-scorner .svp-pp-savatar,.svp-pp-scorner .svp-pp-stitle{visibility:hidden}" +
    ".svp-pp-scorner .svp-pp-shead{padding:20px 8px 20px 12px;gap:2px}" +
    ".svp-pp-scorner .svp-pp-sbar{left:12px;right:12px;top:9px}" +
    ".svp-pp-scorner .svp-pp-sbtn,.svp-pp-scorner.svp-pp-story .svp-pp-close{width:32px;height:32px}" +
    ".svp-pp-scorner .svp-pp-sbtn svg{width:20px;height:20px}" +
    ".svp-pp-scorner .svp-pp-shead .svp-pp-sbtn,.svp-pp-scorner .svp-pp-shead .svp-pp-close{width:32px;height:32px}.svp-pp-scorner .svp-pp-shead{gap:6px}" +
    ".svp-pp-scorner .svp-pp-unmute{bottom:14px;font-size:12px;padding:6px 12px}" +
    ".svp-pp-scorner .svp-pp-cta{width:100%;min-width:0;margin:8px 0 0;min-height:40px;font-size:14px}" +
    ".svp-pp-scorner .svp-pp-nav{width:34px;height:34px;z-index:8}" +
    ".svp-pp-scorner .svp-pp-prev{left:6px!important}.svp-pp-scorner .svp-pp-next{right:6px!important}" +
    // Top to bottom: up / down arrows stacked on the right, centred.
    ".svp-pp-scorner.svp-pp-sdir-v .svp-pp-prev,.svp-pp-scorner.svp-pp-sdir-v .svp-pp-next{left:auto!important;right:6px!important;transform:translateY(-50%)}" +
    ".svp-pp-scorner.svp-pp-sdir-v .svp-pp-prev{top:calc(50% - 21px)!important}.svp-pp-scorner.svp-pp-sdir-v .svp-pp-next{top:calc(50% + 21px)!important}" +
    "@media(hover:none),(pointer:coarse){.svp-pp-scorner .svp-pp-nav{display:none}}" +
    ".svp-pp-scorner.svp-pp-anim-slide .svp-pp-dialog,.svp-pp-scorner.svp-pp-anim-zoom .svp-pp-dialog{transform:translateY(100px);opacity:0;transition:opacity .7s ease,transform .8s cubic-bezier(.22,1,.36,1)}" +
    ".svp-pp-scorner.svp-pp-in .svp-pp-dialog{transform:none;opacity:1}" +
    "@media(max-width:600px){.svp-pp-scorner .svp-pp-dialog{width:min(var(--svp-pp-cw,340px),62vw,calc((100vh - 90px) * .5625))}.svp-pp-spos-bottom-right .svp-pp-dialog,.svp-pp-spos-top-right .svp-pp-dialog{right:12px}.svp-pp-spos-bottom-left .svp-pp-dialog,.svp-pp-spos-top-left .svp-pp-dialog{left:12px}.svp-pp-spos-bottom-right .svp-pp-dialog,.svp-pp-spos-bottom-left .svp-pp-dialog{bottom:12px}.svp-pp-spos-top-right .svp-pp-dialog,.svp-pp-spos-top-left .svp-pp-dialog{top:12px}}" +
    "@media(max-width:600px){.svp-pp-reels .svp-pp-shead{padding-top:max(24px,calc(env(safe-area-inset-top,0px) + 20px))}.svp-pp-reels .svp-pp-sbar{top:max(10px,calc(env(safe-area-inset-top,0px) + 6px))}.svp-pp-reels .svp-pp-savatar,.svp-pp-reels .svp-pp-stitle{bottom:max(22px,calc(env(safe-area-inset-bottom,0px) + 16px))}}" +
    "@media(max-width:600px){.svp-pp-lightbox.svp-pp-story{--svp-pp-side:0px!important}.svp-pp-story .svp-pp-backdrop{background:#000}.svp-pp-story .svp-pp-main{padding:0!important}.svp-pp-story .svp-pp-media,.svp-pp-story .svp-pp-shead{border-radius:0}.svp-pp-story .svp-pp-cta{margin:10px auto}}" +
    "@media(prefers-reduced-motion:reduce){.svp-pp-media{animation:none!important}.svp-pp-backdrop,.svp-pp-dialog,.svp-pp-frame,.svp-pp-thumb img,.svp-pp-ring{transition:none!important;transform:none!important}.svp-pp-pulse:after{animation:none}}";
  var st = document.createElement("style");
  st.id = "svp-pp-css";
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
}

var SVP_PP_ICON = {
  // Skip back / forward 10 seconds: a circular arrow around "10".
  back10:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/><text x="12" y="16.2" text-anchor="middle" font-size="6.6" font-weight="700" font-family="Arial,Helvetica,sans-serif">10</text></svg>',
  fwd10:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z"/><text x="12" y="16.2" text-anchor="middle" font-size="6.6" font-weight="700" font-family="Arial,Helvetica,sans-serif">10</text></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  resume:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  // Solid rounded icons (filled, see .svp-pp-ssound / .svp-pp-sfs svg):
  // speaker with sound waves / with a slash, fullscreen corners out / in.
  sound:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L7 9H4c-.55 0-1 .45-1 1zm13.5 2A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 4.45v.2c0 .38.25.71.6.85C17.18 6.53 19 9.06 19 12s-1.82 5.47-4.4 6.5c-.36.14-.6.47-.6.85v.2c0 .63.63 1.07 1.21.85C18.6 19.11 21 15.84 21 12s-2.4-7.11-5.79-8.4c-.58-.23-1.21.22-1.21.85z"/></svg>',
  muted:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.63 3.63a.996.996 0 0 0 0 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34a.996.996 0 1 0 1.41-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0zM19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-3.83-2.4-7.11-5.78-8.4-.59-.23-1.22.23-1.22.86v.19c0 .38.25.71.61.85C17.18 6.54 19 9.06 19 12zm-8.71-6.29-.17.17L12 7.76V6.41c0-.89-1.08-1.33-1.71-.7zM16.5 12A4.5 4.5 0 0 0 14 7.97v1.79l2.48 2.48c.01-.08.02-.16.02-.24z"/></svg>',
  // A finger on the screen, for the swipe hint.
  hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.24V7.5a2.5 2.5 0 0 1 5 0v3.74c1.21-.81 2-2.18 2-3.74a4.5 4.5 0 0 0-9 0c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26a1.4 1.4 0 0 0-.54-.11H13v-6a1.5 1.5 0 0 0-3 0v10.74l-3.43-.72a1.1 1.1 0 0 0-1.03.3l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg>',
  fs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-2c0-.55-.45-1-1-1zm0-4c.55 0 1-.45 1-1V7h2c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1zm11 7h-2c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1s-1 .45-1 1v2zM14 6c0 .55.45 1 1 1h2v2c0 .55.45 1 1 1s1-.45 1-1V6c0-.55-.45-1-1-1h-3c-.55 0-1 .45-1 1z"/></svg>',
  fsExit:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16h2v2c0 .55.45 1 1 1s1-.45 1-1v-3c0-.55-.45-1-1-1H6c-.55 0-1 .45-1 1s.45 1 1 1zm2-8H6c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1V6c0-.55-.45-1-1-1s-1 .45-1 1v2zm7 11c.55 0 1-.45 1-1v-2h2c.55 0 1-.45 1-1s-.45-1-1-1h-3c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1zm1-11V6c0-.55-.45-1-1-1s-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1h-2z"/></svg>',
};

// ── Classic lightbox buttons (players with several videos) ──
// In the lightbox's top bar, beside close (style.controls: playPause,
// sound, fullscreen):
//   play / pause  the slideshow: when on, the next video starts when one
//                 ends (ctx.autoNext, starting from style.gallery.autoNext);
//                 when off, the lightbox stays on the current video
//   sound         mute / unmute the video
//   fullscreen    the whole lightbox in the browser's fullscreen (hidden
//                 where the browser can't, e.g. iPhone Safari)
function svpFsEl() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function svpFsOk() {
  return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}
// The lightbox in / out of the browser's fullscreen.
function svpLbToggleFs(root) {
  try {
    if (svpFsEl() === root) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      var req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) {
        var r = req.call(root);
        if (r && r.catch) r.catch(function () {});
      }
    }
  } catch (e) {}
}
function svpLbToolsHtml(cfg, multi) {
  // A single video has only sound and fullscreen; galleries also have the
  // slideshow play / pause.
  // style.gallery, not the story viewer's style.controls: switching Viewer
  // Style never changes these.
  var c = cfg.style.gallery || {};
  var b = function (cls, on) {
    return on
      ? '<button type="button" class="svp-pp-tbtn ' + cls + '"></button>'
      : "";
  };
  return (
    b("svp-pp-tplay", multi && c.slideshow !== false) +
    b("svp-pp-tsound", c.sound !== false) +
    b("svp-pp-tfs", c.fullscreen !== false && svpFsOk())
  );
}
function svpLbToolsSync(ctx) {
  var root = ctx && ctx.root;
  if (!root) return;
  var p = svpPopupPlayer(root);
  var play = root.querySelector(".svp-pp-tplay");
  var sound = root.querySelector(".svp-pp-tsound");
  var fs = root.querySelector(".svp-pp-tfs");
  // Instagram embeds have no player to drive: no sound button.
  if (sound) sound.hidden = !p;
  if (play) {
    // The slideshow: pause shows while it moves on by itself.
    var on = !!ctx.autoNext;
    play.innerHTML = on ? SVP_PP_ICON.pause : SVP_PP_ICON.resume;
    play.setAttribute("aria-label", svpT(on ? "plyr_pause" : "plyr_play"));
    play.setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (sound) {
    var muted = p ? !!p.muted || !p.volume : !!ctx.muted;
    sound.innerHTML = muted ? SVP_PP_ICON.muted : SVP_PP_ICON.sound;
    sound.setAttribute("aria-label", svpT(muted ? "plyr_unmute" : "plyr_mute"));
  }
  if (fs) {
    var inFs = svpFsEl() === root;
    fs.innerHTML = inFs ? SVP_PP_ICON.fsExit : SVP_PP_ICON.fs;
    fs.setAttribute(
      "aria-label",
      svpT(inFs ? "plyr_exit_fullscreen" : "plyr_enter_fullscreen"),
    );
  }
}
function svpLbToolsBind(ctx) {
  var root = ctx.root;
  var play = root.querySelector(".svp-pp-tplay");
  var sound = root.querySelector(".svp-pp-tsound");
  var fs = root.querySelector(".svp-pp-tfs");
  if (play)
    play.addEventListener("click", function () {
      ctx.autoNext = !ctx.autoNext;
      svpLbToolsSync(ctx);
      // Turned on after the current video already ended: go on now.
      var p = svpPopupPlayer(root);
      if (ctx.autoNext && p && p.ended && ctx.index < ctx.items.length - 1)
        svpPopupGo(1, true);
    });
  if (sound)
    sound.addEventListener("click", function () {
      var p = svpPopupPlayer(root);
      if (!p) return;
      try {
        var muted = !!p.muted || !p.volume;
        p.muted = !muted;
        if (muted) {
          if (!p.volume) p.volume = 1;
          // Unmuted here: the "tap for sound" pill has done its job.
          ctx.muted = false;
          var pill = root.querySelector(".svp-pp-unmute");
          if (pill) pill.hidden = true;
        }
      } catch (e) {}
      svpLbToolsSync(ctx);
    });
  if (fs)
    fs.addEventListener("click", function () {
      svpLbToggleFs(root);
    });
  ctx.onFsChange = function () {
    svpLbToolsSync(ctx);
  };
  document.addEventListener("fullscreenchange", ctx.onFsChange);
  document.addEventListener("webkitfullscreenchange", ctx.onFsChange);
  svpLbToolsSync(ctx);
}
function svpLbToolsUnbind(ctx, root) {
  if (ctx.onFsChange) {
    document.removeEventListener("fullscreenchange", ctx.onFsChange);
    document.removeEventListener("webkitfullscreenchange", ctx.onFsChange);
    ctx.onFsChange = null;
  }
  if (root && svpFsEl() === root) {
    try {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } catch (e) {}
  }
}

// The gallery's thumbnail strip (the Classic lightbox, and the story
// viewer in Lightbox mode): one button per video, the current one marked
// in svpPopupShow (svpPopupStripSync).
function svpPopupStripHtml(ctx) {
  return (
    '<div class="svp-pp-strip">' +
    ctx.items
      .map(function (it, k) {
        var label =
          it.title ||
          svpT("gallery_count", { n: k + 1, total: ctx.items.length });
        return (
          '<button type="button" class="svp-pp-sthumb" data-i="' +
          k +
          '" aria-label="' +
          svpEsc(label) +
          '">' +
          (it.poster
            ? '<img src="' +
              svpEsc(svpSafeUrl(it.poster)) +
              '" alt="" loading="lazy" decoding="async">'
            : "<span>" + (k + 1) + "</span>") +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function svpPopupStripSync(ctx) {
  var strip = ctx.root && ctx.root.querySelector(".svp-pp-strip");
  if (!strip) return;
  Array.prototype.forEach.call(strip.children, function (b, k) {
    if (k === ctx.index) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
  var cur = strip.children[ctx.index];
  if (cur && strip.scrollWidth > strip.clientWidth)
    strip.scrollTo({
      left: cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2,
      behavior: "smooth",
    });
}

// The Classic lightbox's gallery switches as classes on its root: arrows /
// strip / counter (svp-pp-g-*). Mirrors lightboxClasses in
// app/utils/popupSettings.js.
function svpLightboxClasses(cfg, multi) {
  var g = cfg.style.gallery || {},
    out = "";
  if (multi) {
    if (g.arrows === false) out += " svp-pp-g-noarrows";
    if (g.strip === false) out += " svp-pp-g-nostrip";
    if (g.counter === false) out += " svp-pp-g-nocount";
  }
  return out;
}

// Frame widths (px) by size, for each shape. Corner popups are smaller.
function svpPopupWidth(cfg, shape, px) {
  // Custom: the merchant's own width. Original: the video's real width (an
  // uploaded file, once it has loaded); Large until then and for embeds.
  // The screen still limits both (the dialog's CSS).
  if (cfg.style.size === "custom") return cfg.style.width || 800;
  if (cfg.style.size === "original" && px > 0) return px;
  var portrait = shape[0] < shape[1];
  var square = shape[0] === shape[1];
  var i = SVP_PP.sizes.indexOf(cfg.style.size);
  if (i > 3) i = 2;
  var corner = cfg.mode === "popup" && cfg.style.position !== "center";
  // The lightbox is a full-screen viewer: much larger caps (the screen's
  // height still limits it), "Full" fills the screen.
  var table =
    cfg.mode === "lightbox"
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
  return table[i < 0 ? 2 : i];
}

// Largest width of one gallery card on the page. Cards take the player's
// shape, so without a cap 3 columns of 9:16 cards become ~700px-tall
// posters. "Thumbnail width" can make cards smaller.
function svpPopupCardMax(cfg, shape) {
  var cap = shape[0] < shape[1] ? 300 : shape[0] === shape[1] ? 400 : 560;
  var tw = cfg.trigger.thumbnailMaxWidth;
  return tw && tw < cap ? tw : cap;
}

// ── Trigger ──
function svpPopupThumbHtml(ctx, item, small) {
  var t = ctx.cfg.trigger;
  var shape = ctx.thumbShapeOf(item);
  var label = svpT("play_video") + (item.title ? ": " + item.title : "");
  // The single thumbnail (not a grid card) can use the merchant's own image.
  var img = (!small && t.thumbnailImage) || item.poster;
  return (
    '<button type="button" class="svp-pp-thumb' +
    (small ? " svp-pp-sm" : "") +
    '" data-svp-pp-open="' +
    (item.index === null ? 0 : ctx.items.indexOf(item)) +
    '" aria-haspopup="dialog" aria-label="' +
    svpEsc(label) +
    '" style="--svp-pp-ar:' +
    shape[0] +
    "/" +
    shape[1] +
    ";--svp-pp-r:" +
    t.thumbnailRadius +
    "px;--svp-pp-mw:" +
    t.thumbnailMaxWidth +
    "px;--svp-pp-pbg:" +
    t.playIconBg +
    ";--svp-pp-pc:" +
    t.playIconColor +
    '">' +
    (img
      ? '<img src="' + svpEsc(img) + '" alt="" loading="lazy" decoding="async">'
      : "") +
    '<span class="svp-pp-play' +
    (t.pulse ? " svp-pp-pulse" : "") +
    '">' +
    SVP_PP_ICON.play +
    "</span>" +
    (t.showTitle && item.title
      ? '<span class="svp-pp-cap">' + svpEsc(item.title) + "</span>"
      : "") +
    "</button>"
  );
}

// ── Stories ──
// Which story videos this shopper has watched (grey ring), by video URL so
// reordering the grid doesn't mix them up. Kept on this device only.
function svpStoryKey(ctx) {
  return "svp_story_seen_" + ctx.id;
}
function svpStorySeen(ctx) {
  try {
    var v = JSON.parse(localStorage.getItem(svpStoryKey(ctx)) || "[]");
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}
function svpStoryMarkSeen(ctx, item) {
  // Seen rings only exist on story bubbles.
  if (!ctx.storyTrigger) return;
  var seen = svpStorySeen(ctx);
  if (seen.indexOf(item.url) === -1) {
    seen.push(item.url);
    try {
      localStorage.setItem(svpStoryKey(ctx), JSON.stringify(seen.slice(-200)));
    } catch (e) {}
  }
  var b = ctx.el.querySelector(
    '.svp-pp-bubble[data-svp-pp-open="' + ctx.items.indexOf(item) + '"]',
  );
  if (b) b.classList.add("svp-pp-seen");
}

function svpStoryBubblesHtml(ctx) {
  var t = ctx.cfg.trigger;
  var seen = svpStorySeen(ctx);
  var gap = svpPpNum((ctx.grid || {}).gap, 4, 40, 16);
  var wrap = ((ctx.grid || {}).stories || {}).layout === "wrap";
  var live = svpStoryOpts(ctx).bubblePlay;
  return (
    '<div class="svp-pp-swrap' +
    (wrap ? " svp-pp-wrap" : "") +
    '" style="--svp-pp-bs:' +
    t.bubbleSize +
    "px;--svp-pp-sgap:" +
    gap +
    'px">' +
    '<div class="svp-pp-stories svp-pp-st-' +
    t.align +
    '" role="list" style="--svp-pp-r1:' +
    t.ringFrom +
    ";--svp-pp-r2:" +
    t.ringTo +
    '">' +
    ctx.items
      .map(function (it, k) {
        var label =
          svpT("play_video") +
          ": " +
          (it.title ||
            svpT("gallery_count", { n: k + 1, total: ctx.items.length }));
        var isFile = svpPopupSource(it.url, it.videoType) === "file";
        // "Play videos in the bubbles": an uploaded file loops inside its
        // circle, muted (svpStoryBubbleVideos starts it while on screen).
        // YouTube / Vimeo can't, so they keep their picture.
        // No poster on an uploaded file: its first frame stands in.
        var pic =
          live && isFile && it.url
            ? '<video class="svp-pp-blive" src="' +
              svpEsc(it.url) +
              '" muted loop playsinline preload="metadata" tabindex="-1" aria-hidden="true"' +
              (it.poster ? ' poster="' + svpEsc(it.poster) + '"' : "") +
              "></video>"
            : it.poster
              ? '<img src="' +
                svpEsc(it.poster) +
                '" alt="" loading="lazy" decoding="async">'
              : isFile
                ? '<video src="' +
                  svpEsc(it.url) +
                  '#t=0.5" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>'
                : SVP_PP_ICON.play;
        return (
          '<button type="button" role="listitem" class="svp-pp-bubble' +
          (seen.indexOf(it.url) !== -1 ? " svp-pp-seen" : "") +
          '" data-svp-pp-open="' +
          k +
          '" aria-haspopup="dialog" aria-label="' +
          svpEsc(label) +
          '"><span class="svp-pp-ring"><span class="svp-pp-bimg">' +
          pic +
          "</span></span>" +
          (t.bubbleLabels && it.title
            ? '<span class="svp-pp-blabel">' + svpEsc(it.title) + "</span>"
            : "") +
          "</button>"
        );
      })
      .join("") +
    "</div>" +
    '<button type="button" class="svp-pp-sarrow svp-pp-sarrow-prev" tabindex="-1" aria-hidden="true">' +
    SVP_PP_ICON.prev +
    "</button>" +
    '<button type="button" class="svp-pp-sarrow svp-pp-sarrow-next" tabindex="-1" aria-hidden="true">' +
    SVP_PP_ICON.next +
    "</button>" +
    "</div>"
  );
}

// Bubbles that play their video: only while on screen (many looping videos
// off screen would waste data and battery), never with reduced motion.
function svpStoryBubbleVideos(el) {
  var vids = el.querySelectorAll("video.svp-pp-blive");
  if (!vids.length) return;
  var still =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Array.prototype.forEach.call(vids, function (v) {
    v.muted = true;
    v.defaultMuted = true;
  });
  if (still) return;
  var play = function (v) {
    try {
      var r = v.play();
      if (r && r.catch) r.catch(function () {});
    } catch (e) {}
  };
  if (!window.IntersectionObserver) {
    Array.prototype.forEach.call(vids, play);
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) play(en.target);
      else
        try {
          en.target.pause();
        } catch (e) {}
    });
  });
  Array.prototype.forEach.call(vids, function (v) {
    io.observe(v);
  });
}

// A row of bubbles wider than its block scrolls: mark which edges have more
// (faded edge + arrow), and let the arrows page through. The arrows are mouse
// helpers only — keyboard users Tab through the bubbles, which scroll into
// view by themselves.
function svpStoryScroller(wrap) {
  var row = wrap && wrap.querySelector(".svp-pp-stories");
  if (!row) return;
  var update = function () {
    var max = row.scrollWidth - row.clientWidth;
    var x = Math.abs(row.scrollLeft);
    var rtl = getComputedStyle(row).direction === "rtl";
    var start = x > 2;
    var end = x < max - 2;
    wrap.classList.toggle("svp-pp-ovl", rtl ? end : start);
    wrap.classList.toggle("svp-pp-ovr", rtl ? start : end);
  };
  row.addEventListener("scroll", update, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(update).observe(row);
  else window.addEventListener("resize", update);
  Array.prototype.forEach.call(
    wrap.querySelectorAll(".svp-pp-sarrow"),
    function (b) {
      var dir = b.classList.contains("svp-pp-sarrow-prev") ? -1 : 1;
      b.addEventListener("click", function (e) {
        e.preventDefault();
        row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: "smooth" });
      });
    },
  );
  update();
}

// A Link or Outline button is drawn in the merchant's Button colour straight
// on the page (no fill of its own). The default colour is near-black, which
// vanishes on a dark theme even though the admin preview (a light mock page)
// shows it. When that colour is too close to the background behind the
// button, use the theme's own text colour instead; a colour that reads well
// is left as the merchant chose it.
function svpPpRgb(c) {
  var m = String(c || "").match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  var p = m[1]
    .split(/[\s,\/]+/)
    .filter(Boolean)
    .map(Number);
  return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
}
function svpPpLum(rgb) {
  var v = rgb.map(function (x) {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function svpPpContrast(a, b) {
  var x = svpPpLum(a),
    y = svpPpLum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function svpPpPageBg(el) {
  for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
    var c = svpPpRgb(getComputedStyle(n).backgroundColor);
    if (c && c.a > 0.5) return c.rgb;
  }
  return [255, 255, 255];
}
function svpPpKeepVisible(btn) {
  try {
    var host = btn.parentElement;
    var bg = svpPpPageBg(host);
    var own = svpPpRgb(getComputedStyle(btn).color);
    if (!own || svpPpContrast(own.rgb, bg) >= 2.5) return;
    var theme = svpPpRgb(getComputedStyle(host).color);
    var fallback =
      theme && svpPpContrast(theme.rgb, bg) >= 2.5
        ? "rgb(" + theme.rgb.join(",") + ")"
        : svpPpLum(bg) < 0.5
          ? "#ffffff"
          : "#111111";
    btn.style.setProperty("--svp-pp-bg", fallback);
  } catch (e) {
    /* never let a colour check break the player */
  }
}

function svpPopupRenderTrigger(el, ctx) {
  var t = ctx.cfg.trigger;
  var html = "";
  if (t.type === "selector") {
    // Nothing visible: the merchant's own element opens it.
    el.innerHTML = "";
    el.style.setProperty("display", "none", "important");
    return;
  }
  if (t.type === "button") {
    html =
      '<div class="svp-pp-row svp-pp-al-' +
      t.align +
      '"><button type="button" class="svp-pp-btn svp-pp-btn--' +
      t.buttonStyle +
      '" data-svp-pp-open="0" aria-haspopup="dialog" style="--svp-pp-bg:' +
      t.buttonBg +
      ";--svp-pp-fg:" +
      t.buttonColor +
      ";--svp-pp-br:" +
      t.buttonRadius +
      'px">' +
      SVP_PP_ICON.play +
      "<span>" +
      svpEsc(t.buttonText || svpT("watch_video")) +
      "</span></button></div>";
  } else if (ctx.storyTrigger) {
    html = svpStoryBubblesHtml(ctx);
  } else if (ctx.isMulti && !ctx.oneThumb) {
    var gs = ctx.grid || {};
    var cols = gs.columns || {};
    var max = svpPopupCardMax(ctx.cfg, ctx.thumbShapeOf(ctx.items[0]));
    var gap = svpPpNum(gs.gap, 0, 80, 16);
    var n = ctx.items.length;
    // The merchant's columns per device (never more than there are videos,
    // so a short gallery stays centred). Each card is capped at `max`, so
    // the grid is at most cols × max wide and sits per the alignment.
    var colStyle = function (key, c) {
      c = Math.min(n, c);
      return (
        ";--svp-pp-c" +
        key +
        ":" +
        c +
        ";--svp-pp-g" +
        key +
        ":" +
        (c * max + (c - 1) * gap) +
        "px"
      );
    };
    // The player's View mode: a grid, or a carousel / slider — a row the
    // shopper swipes (or steps with the arrows) through.
    var mode =
      gs.viewMode === "carousel" || gs.viewMode === "slider"
        ? gs.viewMode
        : "grid";
    var slider = mode === "slider";
    var vars =
      "--svp-pp-gap:" +
      gap +
      "px" +
      colStyle("d", slider ? 1 : svpPpNum(cols.desktop, 1, 6, 3)) +
      colStyle("t", slider ? 1 : svpPpNum(cols.tablet, 1, 6, 2)) +
      colStyle("m", slider ? 1 : svpPpNum(cols.mobile, 1, 4, 1));
    var thumbs = ctx.items
      .map(function (it) {
        return svpPopupThumbHtml(ctx, it, true);
      })
      .join("");
    html =
      mode === "grid"
        ? '<div class="svp-pp-grid svp-pp-gal-' +
          t.align +
          '" style="' +
          vars +
          '">' +
          thumbs +
          "</div>"
        : '<div class="svp-pp-car svp-pp-gal-' +
          t.align +
          '" style="' +
          vars +
          '"><div class="svp-pp-ctrack">' +
          thumbs +
          '</div><button type="button" class="svp-pp-cnav svp-pp-cprev" aria-label="' +
          svpEsc(svpT("previous")) +
          '">' +
          SVP_PP_ICON.prev +
          '</button><button type="button" class="svp-pp-cnav svp-pp-cnext" aria-label="' +
          svpEsc(svpT("next")) +
          '">' +
          SVP_PP_ICON.next +
          "</button></div>";
  } else {
    html =
      '<div class="svp-pp-row svp-pp-al-' +
      t.align +
      '">' +
      svpPopupThumbHtml(ctx, ctx.items[0], false) +
      "</div>";
  }
  el.innerHTML = html;
  var ppBtn = el.querySelector(".svp-pp-btn--link, .svp-pp-btn--outline");
  if (ppBtn) svpPpKeepVisible(ppBtn);
  var car = el.querySelector(".svp-pp-car");
  if (car) svpPopupCarousel(car, ctx.grid || {});
  if (ctx.storyTrigger) {
    svpStoryScroller(el.querySelector(".svp-pp-swrap"));
    svpStoryBubbleVideos(el);
  }
  Array.prototype.forEach.call(
    el.querySelectorAll("[data-svp-pp-open]"),
    function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        svpPopupOpen(ctx, Number(btn.getAttribute("data-svp-pp-open")) || 0, {
          opener: btn,
        });
      });
    },
  );
}

// The carousel / slider of popup thumbnails: arrows step a page at a time
// and hide at either end; the merchant's carousel autoplay moves it on its
// own (wrapping round) until the shopper hovers or touches it.
function svpPopupCarousel(car, gs) {
  var track = car.querySelector(".svp-pp-ctrack");
  var prev = car.querySelector(".svp-pp-cprev");
  var next = car.querySelector(".svp-pp-cnext");
  if (!track || !prev || !next) return;
  // The arrows' slide, animated here with snapping off (see SVP_SLIDE_MS).
  svpTrackMotion(track, "slide", "normal");
  var rtl = function () {
    return getComputedStyle(track).direction === "rtl";
  };
  var sync = function () {
    var max = track.scrollWidth - track.clientWidth;
    var x = Math.abs(track.scrollLeft);
    prev.disabled = x <= 2;
    next.disabled = x >= max - 2;
    car.classList.toggle("svp-pp-cfit", max <= 2);
  };
  var step = function (dir) {
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({
      left: dir * (rtl() ? -1 : 1) * (track.clientWidth + gap),
      behavior: "smooth",
    });
  };
  prev.addEventListener("click", function () {
    step(-1);
  });
  next.addEventListener("click", function () {
    step(1);
  });
  track.addEventListener("scroll", sync, { passive: true });
  if (typeof ResizeObserver === "function")
    new ResizeObserver(sync).observe(track);
  sync();
  if (gs.autoplay) {
    var held = false;
    var on = function () {
      held = true;
    };
    var off = function () {
      held = false;
    };
    car.addEventListener("mouseenter", on);
    car.addEventListener("mouseleave", off);
    car.addEventListener("touchstart", on, { passive: true });
    car.addEventListener("focusin", on);
    car.addEventListener("focusout", off);
    var timer = setInterval(
      function () {
        if (!car.isConnected) return clearInterval(timer);
        if (held || document.hidden || window.__svpPopupOpenCtx) return;
        if (next.disabled) track.scrollTo({ left: 0, behavior: "smooth" });
        else step(1);
      },
      Math.max(1, svpPpNum(gs.autoplaySpeed, 1, 30, 3)) * 1000,
    );
  }
}

// Called from svpRefresh for a player in popup / lightbox mode. Returns true
// when it took over the placeholder (the normal renderer then skips it).
function svpPopupMount(el, data, origUrl) {
  // data-svp-no-popup: the block's hero background video always plays inline.
  if (
    !svpPopupAllowed() ||
    el.hasAttribute("data-svp-inline") ||
    el.hasAttribute("data-svp-no-popup")
  )
    return false;
  var cfg = svpPopupConfig(data);
  if (!cfg) return false;
  var items = svpPopupItems(data, origUrl);
  if (!items.length) return false;
  svpPopupInjectCss();
  var d = data.data || {};
  var ctx = {
    id: data.id,
    el: el,
    data: data,
    cfg: cfg,
    items: items,
    isMulti: items[0].index !== null,
    grid: d.gridSettings || data.gridSettings || {},
  };
  // A grid player shown as round story bubbles, opened in the story viewer.
  ctx.storyTrigger =
    ctx.isMulti &&
    cfg.trigger.type === "thumbnail" &&
    cfg.trigger.view === "stories";
  // A grid player opening from its thumbnails keeps its real grid (see
  // below). Its shape comes from the grid / player too: the popup's own
  // "Video shape" is ignored and the frame follows each video ("auto").
  // With "One thumbnail" (trigger.display) it shows only the first video's
  // thumbnail instead, drawn like a single player's; the popup still holds
  // every video. Mirrors isGridOpener in app/utils/popupSettings.js.
  // The Lightbox has no trigger of its own (no Button, no Thumbnail): the
  // player is drawn as it is, single or grid, and a click on a video opens
  // it in the lightbox. Mirrors isGridOpener in app/utils/popupSettings.js.
  var lbOpener = cfg.mode === "lightbox" && !ctx.storyTrigger;
  ctx.oneThumb =
    !lbOpener &&
    ctx.isMulti &&
    !ctx.storyTrigger &&
    cfg.trigger.type === "thumbnail" &&
    cfg.trigger.display === "one";
  var gridOpener =
    lbOpener ||
    (ctx.isMulti &&
      !ctx.storyTrigger &&
      !ctx.oneThumb &&
      cfg.trigger.type === "thumbnail");
  // A grid player in full-screen (lightbox) mode whose merchant picked the
  // "Story" viewer opens in the same story viewer as the bubbles: progress
  // bar, avatar / title header, sound and close, the 9:16 card, swipe / tap
  // navigation and the shop panel docked beside it. Its trigger (thumbnails,
  // grid, button) stays its own. "Classic" (the default) keeps the old
  // lightbox, so existing players don't change.
  ctx.story =
    ctx.storyTrigger ||
    (ctx.isMulti &&
      cfg.mode === "lightbox" &&
      (cfg.style.viewer === "story" || cfg.style.viewer === "reels"));
  // "Shorts & Reels": the same viewer, laid out like YouTube Shorts /
  // Instagram Reels — title at the bottom, buttons top right with no
  // header bar, a thin progress line along the bottom edge (.svp-pp-reels).
  ctx.reels = !ctx.storyTrigger && ctx.story && cfg.style.viewer === "reels";
  ctx.shapeOf = function (item) {
    return svpPopupShape(cfg, item.url, item.videoType, data);
  };
  // The thumbnails on the page keep the video's own shape (Shorts / Reels /
  // TikTok tall, others the player's ratio): "Video shape" only shapes the
  // popup window. Mirrors thumbShapeOf in PopupPreview.jsx.
  ctx.thumbShapeOf = function (item) {
    return svpPopupShape({ shape: "auto" }, item.url, item.videoType, data);
  };
  // The dialog's frame. With "Auto" it follows the VIDEO, not the block's
  // layout (a grid of tall cards must not put a landscape video in a tall
  // frame): Shorts/TikTok/Reels are 9:16, YouTube and Vimeo 16:9 until the
  // player reports otherwise, and an uploaded file uses the player's ratio
  // only until its real size is known (svpPopupFitNatural).
  ctx.natural = {};
  // Popup and Lightbox alike: "Auto" follows the video, any other shape
  // (landscape, portrait, square, custom) is kept.
  ctx.fitsVideo = !ctx.story && cfg.shape === "auto";
  ctx.frameOf = function (item) {
    // Stories are always a tall 9:16 card; other videos letterbox inside it.
    if (ctx.story) return [9, 16];
    if (!ctx.fitsVideo) return ctx.shapeOf(item);
    var key = item.index === null ? "s" : String(item.index);
    if (ctx.natural[key]) return ctx.natural[key];
    var src = svpPopupSource(item.url, item.videoType);
    if (src === "shorts" || src === "tiktok" || src === "instagram")
      return [9, 16];
    if (src === "youtube" || src === "vimeo") return [16, 9];
    return svpPopupShape({ shape: "auto" }, item.url, item.videoType, data);
  };
  // A grid player opening from its thumbnails keeps its real grid, drawn by
  // the normal renderer with every Grid / Layout setting (view mode, layout,
  // carousel style, columns, gap, ratio, the player's own look); each tile
  // then opens its video here (svpPopupGridOpener). The popup settings only
  // shape the popup itself. A button or the merchant's own selector still
  // replaces the block, as before.
  if (gridOpener) {
    el.__svpPopupGrid = ctx;
  } else {
    el.classList.add("svp-pp-host");
    svpPopupRenderTrigger(el, ctx);
  }
  // The first block on the page owns the id for links and auto-open.
  if (!window.__svpPopups[ctx.id]) {
    window.__svpPopups[ctx.id] = ctx;
    if (cfg.trigger.type === "selector" && cfg.trigger.selector) {
      window.__svpPopupSelectors.push({
        sel: cfg.trigger.selector,
        id: ctx.id,
      });
    }
    svpPopupBindGlobal();
    svpPopupScheduleAuto(ctx);
    // A shareable link: /pages/x#svp-<id> opens the video on arrival.
    if (location.hash === "#svp-" + ctx.id) {
      setTimeout(function () {
        svpPopupOpen(ctx, 0, { auto: true });
      }, 300);
    }
  }
  // The grid opener lets the normal renderer draw the block.
  return !gridOpener;
}

// A tile of a grid player in popup / lightbox mode (see svpPopupMount): it
// keeps its grid look, its controls are hidden, and a click anywhere on it
// opens its video in the popup instead of playing it in place. The cover
// sits inside Plyr's box under the shoppable cards (z-index 4), so products
// stay clickable. Mirrors PlyrGridItem's onOpen in the admin preview.
// ── Password-protected videos unlocked on this page ──
// The settings API withholds a locked video's url; only /api/video/:id with
// the right password returns it. Once a shopper has unlocked a video, keep
// what that call returned (per video id, for this page view only, never
// stored) so every other render of the same video — above all the player
// built inside the popup / lightbox, which reads the cached settings that
// still have no url — plays it straight away instead of asking again.
window.__svpUnlocked = window.__svpUnlocked || {};

function svpRememberUnlock(id, rec) {
  if (!id || !rec || !rec.url) return;
  window.__svpUnlocked = window.__svpUnlocked || {};
  window.__svpUnlocked[id] = {
    url: rec.url,
    poster: rec.poster || "",
    videoType: rec.videoType || "",
  };
}

// The settings record as it is once unlocked: the url filled in and the
// password screen off. A copy: the cached record stays locked as served.
function svpUnlockedRecord(data) {
  var u = data && data.id && (window.__svpUnlocked || {})[data.id];
  var pp = data && data.data && data.data.passwordProtected;
  if (!u || !pp || !pp.enabled || data.url) return data;
  var out = {};
  Object.keys(data).forEach(function (k) {
    out[k] = data[k];
  });
  out.url = u.url;
  if (u.poster) out.poster = u.poster;
  if (u.videoType) out.videoType = u.videoType;
  var d = {};
  Object.keys(data.data).forEach(function (k) {
    d[k] = data.data[k];
  });
  var p = {};
  Object.keys(pp).forEach(function (k) {
    p[k] = pp[k];
  });
  p.enabled = false;
  d.passwordProtected = p;
  out.data = d;
  return out;
}

// After a locked player in Lightbox mode is unlocked on the page: give the
// popup the real video (it was set up with an empty url) and put back the
// click-to-open cover that the locked placeholder went without. Then open the
// lightbox, since the shopper just asked to watch it.
function svpPopupAfterUnlock(ctx, player, wrap, rec) {
  if (!ctx || !rec || !rec.url) return;
  ctx.items.forEach(function (it) {
    if (it.index !== null) return;
    it.url = rec.url;
    it.poster = svpPopupPoster(rec.url, rec.poster || it.poster || "");
    it.videoType = rec.videoType || it.videoType;
  });
  var pause = function () {
    try {
      player.pause();
    } catch (e) {}
  };
  svpPopupGridOpener(ctx, player, wrap, null, pause);
  pause();
  var btn = wrap && wrap.querySelector(".svp-pp-tileopen");
  svpPopupOpen(ctx, 0, { opener: btn || undefined });
}

function svpPopupGridOpener(ctx, player, wrap, itemIndex, pauseAll) {
  if (!ctx) return;
  var k = -1;
  for (var i = 0; i < ctx.items.length; i++) {
    if (ctx.items[i].index === itemIndex) {
      k = i;
      break;
    }
  }
  // An item without a video stays as it is.
  if (k === -1) return;
  if (!document.getElementById("svp-pp-tile-css")) {
    var st = document.createElement("style");
    st.id = "svp-pp-tile-css";
    st.textContent =
      ".svp-pp-tile:not(.svp-is-fs) .plyr__controls{display:none!important}" +
      ".svp-pp-tileopen{position:absolute;inset:0;z-index:3;width:100%;height:100%;margin:0;padding:0;border:0;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      ".svp-pp-tileopen:focus-visible{outline:2px solid #fff;outline-offset:-4px;box-shadow:inset 0 0 0 4px rgba(0,0,0,.45)}";
    document.head.appendChild(st);
  }
  if (wrap) wrap.classList.add("svp-pp-tile");
  var host = (player && player.elements && player.elements.container) || wrap;
  if (!host) return;
  var item = ctx.items[k];
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "svp-pp-tileopen";
  btn.setAttribute("aria-haspopup", "dialog");
  btn.setAttribute(
    "aria-label",
    svpT("play_video") + (item.title ? ": " + item.title : ""),
  );
  btn.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (typeof pauseAll === "function") pauseAll();
    svpPopupOpen(ctx, k, { opener: btn });
  });
  host.appendChild(btn);
}

// ── Links, data attributes and the merchant's own selector ──
function svpPopupBindGlobal() {
  if (window.__svpPopupGlobalBound) return;
  window.__svpPopupGlobalBound = true;
  document.addEventListener(
    "click",
    function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      if (target.closest(".svp-pp-root")) return;
      var id = null,
        opener = null;
      var a = target.closest('a[href*="#svp-"],[data-svp-open]');
      if (a) {
        var raw =
          a.getAttribute("data-svp-open") ||
          (a.getAttribute("href") || "").split("#svp-")[1] ||
          "";
        id = svpSafeId(raw.trim());
        opener = a;
      }
      if (!id || !window.__svpPopups[id]) {
        id = null;
        window.__svpPopupSelectors.some(function (s) {
          var hit = null;
          try {
            hit = target.closest(s.sel);
          } catch (err) {
            return false; // invalid selector: ignore
          }
          if (hit) {
            id = s.id;
            opener = hit;
            return true;
          }
          return false;
        });
      }
      if (!id || !window.__svpPopups[id]) return;
      e.preventDefault();
      e.stopPropagation();
      svpPopupOpen(window.__svpPopups[id], 0, { opener: opener });
    },
    true,
  );
}

// ── Auto-open ──
// "Already shown" is remembered per player AND per auto-open setup, so a
// merchant who changes the rule (say from "after 5 s" to "after scrolling")
// sees it again straight away instead of being stuck behind an old flag.
function svpPopupSeenKey(ctx) {
  var a = ctx.cfg.autoOpen;
  return (
    "svp_popup_" +
    ctx.id +
    "_" +
    [a.on, a.delaySeconds, a.scrollPercent, a.frequency, a.days].join(".")
  );
}
function svpPopupSeen(ctx) {
  var a = ctx.cfg.autoOpen;
  var key = svpPopupSeenKey(ctx);
  try {
    if (a.frequency === "session") return !!sessionStorage.getItem(key);
    if (a.frequency === "days") {
      var ts = Number(localStorage.getItem(key) || 0);
      return Date.now() - ts < a.days * 864e5;
    }
  } catch (e) {}
  return false;
}
function svpPopupMarkSeen(ctx) {
  var key = svpPopupSeenKey(ctx);
  try {
    sessionStorage.setItem(key, "1");
    localStorage.setItem(key, String(Date.now()));
  } catch (e) {}
}

function svpPopupInfo(msg) {
  try {
    console.info("[Video Player by bPlugins] " + msg);
  } catch (e) {}
}

// The element the page actually scrolls in. Most themes scroll the window
// (null), but some lock <html> and scroll <body> or a wrapper div instead —
// those never fire window "scroll" and window.scrollY stays 0.
function svpPopupScroller(ctx) {
  var se = document.scrollingElement || document.documentElement;
  if (
    se.scrollHeight - window.innerHeight > 4 &&
    window.getComputedStyle(se).overflowY !== "hidden"
  ) {
    return null;
  }
  var n = ctx.el && ctx.el.parentElement;
  while (n && n !== document.documentElement) {
    var oy = window.getComputedStyle(n).overflowY;
    if (
      (oy === "auto" || oy === "scroll" || oy === "overlay") &&
      n.scrollHeight - n.clientHeight > 4
    ) {
      return n;
    }
    n = n.parentElement;
  }
  return null;
}

// { top, max } for whatever scrolls the page. max <= 0: nothing to scroll.
function svpPopupScrollPos(ctx) {
  var el = svpPopupScroller(ctx);
  if (el) return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight };
  var se = document.scrollingElement || document.documentElement;
  return {
    top: window.scrollY || se.scrollTop || 0,
    max: se.scrollHeight - window.innerHeight,
  };
}

function svpPopupScheduleAuto(ctx) {
  var a = ctx.cfg.autoOpen;
  if (!a.enabled) return;
  if (window.Shopify && window.Shopify.designMode) {
    svpPopupInfo(
      "auto-open is off in the theme editor; preview the store to test it.",
    );
    return;
  }
  if (window.__svpPopupAutoArmed) return; // one auto-open per page
  if (svpPopupSeen(ctx)) {
    svpPopupInfo(
      "auto-open skipped: already shown " +
        (a.frequency === "days"
          ? "in the last " + a.days + " day(s)"
          : "this visit") +
        ". Open a new private window to see it again.",
    );
    return;
  }
  window.__svpPopupAutoArmed = true;

  var done = false;
  var cleanups = [];
  var fire = function () {
    if (done) return;
    done = true;
    cleanups.forEach(function (f) {
      f();
    });
    if (window.__svpPopupOpenCtx) return; // shopper already opened one
    svpPopupMarkSeen(ctx);
    svpPopupOpen(ctx, 0, { auto: true });
  };
  var listen = function (target, ev, fn, opts) {
    target.addEventListener(ev, fn, opts);
    cleanups.push(function () {
      target.removeEventListener(ev, fn, opts);
    });
  };
  // Scroll events from the window AND from any scrolling element (capture),
  // handled at most once per frame.
  var onScroll = function (fn) {
    var queued = false;
    listen(
      document,
      "scroll",
      function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          queued = false;
          fn();
        });
      },
      { capture: true, passive: true },
    );
  };

  if (a.on === "delay") {
    var timer = setTimeout(fire, a.delaySeconds * 1000);
    cleanups.push(function () {
      clearTimeout(timer);
    });
  } else if (a.on === "scroll") {
    var check = function () {
      var pos = svpPopupScrollPos(ctx);
      // A page too short to scroll is read in full: treat it as 100%.
      var pct = pos.max <= 4 ? 100 : (pos.top / pos.max) * 100;
      if (pct >= a.scrollPercent) fire();
    };
    onScroll(check);
    // First look after a moment, so late-loading sections can still make
    // the page long enough to scroll.
    var first = setTimeout(check, 1000);
    cleanups.push(function () {
      clearTimeout(first);
    });
  } else if (a.on === "exit") {
    // Desktop: the cursor leaves through the top of the window.
    listen(document, "mouseout", function (e) {
      if (!e.relatedTarget && e.clientY <= 8) fire();
    });
    // Touch: a fast flick back up after reading part of the page.
    var lastY = svpPopupScrollPos(ctx).top,
      lastT = Date.now(),
      deepest = 0;
    onScroll(function () {
      var y = svpPopupScrollPos(ctx).top,
        now = Date.now();
      deepest = Math.max(deepest, y);
      if (deepest > 400 && lastY - y > 120 && now - lastT < 250) fire();
      lastY = y;
      lastT = now;
    });
  }
}

// ── The dialog ──
function svpPopupFocusable(root) {
  return Array.prototype.filter.call(
    root.querySelectorAll(
      'button,[href],input,select,textarea,iframe,video,[tabindex]:not([tabindex="-1"])',
    ),
    function (n) {
      return !n.disabled && n.offsetParent !== null && !n.hidden;
    },
  );
}

// The Plyr instance inside the dialog, once the renderer has built it.
function svpPopupPlayer(root) {
  // Plyr keeps its instance on the media element — but for YouTube / Vimeo
  // that element is swapped for the provider's iframe and leaves the page,
  // so the player is also kept on its container (svpTagPlayer). Without it
  // a YouTube / Vimeo story's pause and mute reached nothing: the video
  // played on, sound and all.
  var nodes = root.querySelectorAll(".svp-pp-media *");
  for (var i = 0; i < nodes.length; i++) {
    var p = nodes[i].plyr || nodes[i].__svpPlyr;
    if (p) return p;
  }
  return null;
}

// Keep a Plyr instance findable from its container (see svpPopupPlayer).
function svpTagPlayer(p) {
  try {
    if (p && p.elements && p.elements.container)
      p.elements.container.__svpPlyr = p;
  } catch (e) {}
  svpLayerCss();
  svpHoverHold(p);
  return p;
}

// ── Controls stay up while the shopper hovers ────────────────────────────
// Plyr hides its controls at once in two cases besides its usual 2 s after
// the last mouse move: when the player gets a "mouseleave", and when the
// video resumes after buffering with the pointer off the control bar. In
// Safari both happen while the shopper is still over the video — a stream
// that buffers often, or a mouseleave Safari sends when content under the
// cursor changes — so the controls flashed for ~100 ms and vanished.
//
// So whatever hides them: if the pointer is inside the playing video and
// moved less than 2 s ago, they come straight back, and hide when those
// 2 s are up. "Inside" is the pointer's last position against the player's
// box, not mouseenter / mouseleave, which are what Safari gets wrong.
var SVP_HOVER_HOLD_MS = 2000;
var svpPointer = { x: -1, y: -1, t: 0 };
function svpTrackPointer() {
  if (window.__svpPointerTracked) return;
  window.__svpPointerTracked = true;
  var at = function (e) {
    svpPointer.x = e.clientX;
    svpPointer.y = e.clientY;
    svpPointer.t = Date.now();
  };
  document.addEventListener("mousemove", at, { capture: true, passive: true });
  document.addEventListener(
    "pointermove",
    function (e) {
      if (e.pointerType === "mouse") at(e);
    },
    { capture: true, passive: true },
  );
  // Leaving the window really is leaving every player.
  document.addEventListener("mouseout", function (e) {
    if (!e.relatedTarget) svpPointer.t = 0;
  });
}
function svpPointerOver(el) {
  if (!el || !svpPointer.t) return false;
  var r = el.getBoundingClientRect();
  return (
    svpPointer.x >= r.left &&
    svpPointer.x <= r.right &&
    svpPointer.y >= r.top &&
    svpPointer.y <= r.bottom
  );
}
function svpHoverHold(p) {
  var c = p && p.elements && p.elements.container;
  if (!c || c.__svpHoverHold) return;
  c.__svpHoverHold = true;
  svpTrackPointer();
  var timer = 0;
  var onBar = function () {
    var bar = p.elements && p.elements.controls;
    return !!(bar && (bar.hover || bar.pressed));
  };
  var hold = function () {
    if (!p.playing || !svpPointerOver(c)) return;
    var left = svpPointer.t + SVP_HOVER_HOLD_MS - Date.now();
    if (left <= 30) return;
    p.toggleControls(true);
    clearTimeout(timer);
    timer = setTimeout(function () {
      // Moved again since? Then the next hide gets held in turn.
      if (Date.now() - svpPointer.t < SVP_HOVER_HOLD_MS - 30) return;
      if (p.playing && !onBar()) p.toggleControls(false);
    }, left);
  };
  try {
    p.on("controlshidden", hold);
  } catch (e) {}
}

// ── Everything on the video stays drawn above it ─────────────────────────
// Safari on a Mac hands a playing (hardware-decoded, typically HD) video to
// its own compositing layer. Page content positioned over it that has no
// layer of its own can then be painted UNDER the video: the controls,
// progress bar, product cards and overlay vanish or flicker while it plays,
// although they are there and clickable. Giving each its own layer (a
// no-op will-change), stacked above the video, keeps them on top.
function svpLayerCss() {
  if (document.getElementById("svp-layer-css")) return;
  var st = document.createElement("style");
  st.id = "svp-layer-css";
  st.textContent =
    // .plyr.plyr--video: one class stronger than plyr.css, which a theme
    // may load after this.
    ".plyr.plyr--video .plyr__video-wrapper{z-index:0}" +
    ".plyr.plyr--video .plyr__controls,.plyr.plyr--video .plyr__control--overlaid," +
    ".plyr.plyr--video .svp-shop,.plyr.plyr--video .h5vp_overlay,.plyr.plyr--video .svp-tc," +
    ".plyr.plyr--video .plyr__captions{will-change:transform,opacity;" +
    "-webkit-backface-visibility:hidden;backface-visibility:hidden}" +
    ".plyr.plyr--video .plyr__controls{z-index:5}" +
    ".plyr.plyr--video .svp-shop{z-index:6}";
  document.head.appendChild(st);
}

function svpPopupWhenPlayer(ctx, cb) {
  var tries = 0;
  var token = ctx.renderToken;
  var tick = function () {
    if (!ctx.root || token !== ctx.renderToken) return;
    var p = svpPopupPlayer(ctx.root);
    if (p) return cb(p);
    if (++tries < 75) setTimeout(tick, 200);
  };
  tick();
}

function svpPopupOpen(ctx, index, opts) {
  opts = opts || {};
  if (window.__svpPopupOpenCtx) svpPopupClose(true);
  svpPopupInjectCss();
  var cfg = ctx.cfg,
    st = cfg.style;
  var story = !!ctx.story;
  var sOpts = story ? svpStoryOpts(ctx) : null;
  // A story viewer opened as a small card in a corner: the page stays usable.
  var storyCorner = !!sOpts && sOpts.open !== "lightbox";
  var corner = !story && cfg.mode === "popup" && st.position !== "center";
  var modal = !corner && !storyCorner;
  var multi = ctx.items.length > 1;
  // The full-screen story viewer shares the lightbox's layout (and its
  // classes), with its own chrome on top.
  var lightbox = story ? !storyCorner : cfg.mode === "lightbox";
  // A grid player in Lightbox mode shown in the Story / Shorts & Reels
  // viewer: the Lightbox buttons apply to it too (slideshow, sound,
  // fullscreen, arrows, counter, strip). The Stories (bubbles) view and a
  // story in a corner keep their own look.
  var lbStory = story && !ctx.storyTrigger && !storyCorner && multi;
  ctx.lbStory = lbStory;
  var gal = cfg.style.gallery || {};

  var root = document.createElement("div");
  root.className = story
    ? "svp-pp-root svp-pp-story " +
      (storyCorner
        ? "svp-pp-scorner svp-pp-spos-" + sOpts.open
        : "svp-pp-lightbox") +
      " svp-pp-sdir-" +
      (sOpts.direction === "vertical" ? "v" : "h") +
      (ctx.reels ? " svp-pp-reels" : "") +
      " svp-pp-anim-" +
      st.animation +
      (multi ? " svp-pp-multi" : "") +
      (lbStory ? svpLightboxClasses(cfg, multi) : "")
    : "svp-pp-root svp-pp-" +
      (lightbox ? "lightbox" : cfg.mode) +
      " svp-pp-anim-" +
      st.animation +
      (corner ? " svp-pp-corner svp-pp-pos-" + st.position : "") +
      (multi ? " svp-pp-multi" : "") +
      (lightbox ? svpLightboxClasses(cfg, multi) : "");
  var hex = st.overlayColor.replace("#", "");
  if (hex.length <= 4)
    hex = hex
      .split("")
      .map(function (c) {
        return c + c;
      })
      .join("");
  var n = parseInt(hex.slice(0, 6), 16);
  root.style.setProperty(
    "--svp-pp-ov",
    "rgba(" +
      (n >> 16) +
      "," +
      ((n >> 8) & 255) +
      "," +
      (n & 255) +
      "," +
      st.overlayOpacity / 100 +
      ")",
  );
  var closeHtml = st.showCloseButton
    ? '<button type="button" class="svp-pp-close" aria-label="' +
      svpEsc(svpT("close")) +
      '">' +
      SVP_PP_ICON.close +
      "</button>"
    : "";
  var unmuteHtml =
    '<button type="button" class="svp-pp-unmute" hidden>' +
    svpEsc(svpT("unmute")) +
    "</button>";
  var navHtml = multi
    ? '<button type="button" class="svp-pp-nav svp-pp-prev" aria-label="' +
      svpEsc(svpT("previous")) +
      '">' +
      SVP_PP_ICON.prev +
      '</button><button type="button" class="svp-pp-nav svp-pp-next" aria-label="' +
      svpEsc(svpT("next")) +
      '">' +
      SVP_PP_ICON.next +
      "</button>"
    : "";
  var ctaHtml = cfg.cta.enabled
    ? '<a class="svp-pp-cta" href="' +
      svpEsc(cfg.cta.url) +
      '"' +
      (cfg.cta.newTab ? ' target="_blank" rel="noopener"' : "") +
      ' style="--svp-pp-cbg:' +
      cfg.cta.bg +
      ";--svp-pp-cfg:" +
      cfg.cta.color +
      '">' +
      svpEsc(cfg.cta.text || svpT("watch_video")) +
      "</a>"
    : "";
  if (story) {
    // Story viewer: progress bars and a header (avatar, title, pause, sound,
    // close) over a 9:16 video. Tapping the video pauses / plays it;
    // swiping moves to the next / previous one.
    root.innerHTML =
      '<div class="svp-pp-backdrop"></div>' +
      '<div class="svp-pp-dialog" role="dialog"' +
      (modal ? ' aria-modal="true"' : "") +
      ' tabindex="-1">' +
      // Lightbox mode: the Lightbox buttons sit in a top bar above the
      // video, as in the Classic viewer, never over it.
      (lbStory
        ? '<div class="svp-pp-top"><div class="svp-pp-info">' +
          (gal.counter !== false ? '<span class="svp-pp-scount"></span>' : "") +
          '</div><div class="svp-pp-tools">' +
          (gal.slideshow !== false
            ? '<button type="button" class="svp-pp-sbtn svp-pp-sslide"></button>'
            : "") +
          '<button type="button" class="svp-pp-sbtn svp-pp-ssound"></button>' +
          '<button type="button" class="svp-pp-sbtn svp-pp-sfs"></button>' +
          // Social share (options.share): wired by svpStoryShare.
          '<button type="button" class="svp-pp-sbtn svp-pp-sshare" hidden></button>' +
          closeHtml +
          "</div></div>"
        : "") +
      '<div class="svp-pp-main"><div class="svp-pp-frame"><div class="svp-pp-stage"><div class="svp-pp-media"></div>' +
      // One progress bar: the current video's.
      '<div class="svp-pp-sbar" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="' +
      svpEsc(svpT("plyr_seek")) +
      '"><span class="svp-pp-seg"><i></i><b></b><span class="svp-pp-sknob"></span><span class="svp-pp-stip"></span></span></div>' +
      // Mouse / touch only: keyboard users have Space (pause / play) and
      // the arrow keys.
      '<button type="button" class="svp-pp-tap" tabindex="-1" aria-hidden="true"></button>' +
      '<span class="svp-pp-sstate" aria-hidden="true">' +
      SVP_PP_ICON.resume +
      "</span>" +
      '<div class="svp-pp-sseek">' +
      '<button type="button" class="svp-pp-sskip svp-pp-sback" aria-label="' +
      svpEsc(svpT("plyr_rewind", { seektime: 10 })) +
      '">' +
      SVP_PP_ICON.back10 +
      "</button>" +
      '<button type="button" class="svp-pp-sskip svp-pp-sfwd" aria-label="' +
      svpEsc(svpT("plyr_fast_forward", { seektime: 10 })) +
      '">' +
      SVP_PP_ICON.fwd10 +
      "</button>" +
      "</div>" +
      '<div class="svp-pp-shead"><img class="svp-pp-savatar" alt="" hidden><span class="svp-pp-stitle"></span>' +
      (lbStory
        ? ""
        : '<button type="button" class="svp-pp-sbtn svp-pp-sfs"></button>' +
          // Sound: mute / unmute.
          '<button type="button" class="svp-pp-sbtn svp-pp-ssound"></button>' +
          // Social share (options.share): wired by svpStoryShare.
          '<button type="button" class="svp-pp-sbtn svp-pp-sshare" hidden></button>' +
          closeHtml) +
      "</div>" +
      unmuteHtml +
      "</div>" +
      ctaHtml +
      navHtml +
      "</div></div>" +
      (lbStory ? svpPopupStripHtml(ctx) : "") +
      "</div>";
  } else if (cfg.mode === "lightbox") {
    // Full-screen viewer: a top bar (counter, title, close), the video
    // centred in its own shape, side arrows, and a thumbnail strip for
    // galleries.
    root.innerHTML =
      '<div class="svp-pp-backdrop"></div>' +
      '<div class="svp-pp-dialog" role="dialog" aria-modal="true" tabindex="-1">' +
      '<div class="svp-pp-top"><div class="svp-pp-info"><span class="svp-pp-count"></span><span class="svp-pp-title"></span></div>' +
      '<div class="svp-pp-tools">' +
      svpLbToolsHtml(cfg, multi) +
      closeHtml +
      "</div></div>" +
      '<div class="svp-pp-main"><div class="svp-pp-frame"><div class="svp-pp-stage"><div class="svp-pp-media"></div>' +
      unmuteHtml +
      "</div>" +
      ctaHtml +
      "</div></div>" +
      navHtml +
      (multi ? svpPopupStripHtml(ctx) : "") +
      "</div>";
  } else {
    root.innerHTML =
      '<div class="svp-pp-backdrop"></div>' +
      '<div class="svp-pp-dialog" role="dialog"' +
      (modal ? ' aria-modal="true"' : "") +
      ' tabindex="-1">' +
      closeHtml +
      '<div class="svp-pp-stage"><div class="svp-pp-media"></div>' +
      unmuteHtml +
      navHtml +
      "</div>" +
      '<div class="svp-pp-meta"></div>' +
      ctaHtml +
      "</div>";
  }
  document.body.appendChild(root);

  ctx.root = root;
  ctx.storyCorner = storyCorner;
  ctx.expanded = false;
  ctx.index = Math.max(0, Math.min(ctx.items.length - 1, index || 0));
  ctx.muted = !!opts.auto;
  // The Classic lightbox's slideshow starts on or off as set; its play /
  // pause button switches it (svpLbToolsBind).
  ctx.autoNext = cfg.style.gallery.autoNext !== false;
  // Stories always open muted, like Instagram / TikTok / Shorts: the sound
  // button in the header unmutes (and that carries on to the next story).
  if (story) ctx.storyMuted = true;
  ctx.modal = modal;
  ctx.opener = opts.opener || document.activeElement;
  window.__svpPopupOpenCtx = ctx;
  if (modal) document.documentElement.classList.add("svp-pp-lock");

  var backdrop = root.querySelector(".svp-pp-backdrop");
  backdrop.addEventListener("click", function () {
    if (ctx.expanded) svpStorySetExpanded(ctx, false);
    else if (st.closeOnBackdrop) svpPopupClose();
  });
  if (lightbox) {
    // The viewer covers the screen: a click on its empty space (not on the
    // video, a button or the strip) is a backdrop click.
    root
      .querySelector(".svp-pp-dialog")
      .addEventListener("click", function (e) {
        var t = e.target;
        if (
          st.closeOnBackdrop &&
          t &&
          t.classList &&
          (t.classList.contains("svp-pp-dialog") ||
            t.classList.contains("svp-pp-main") ||
            t.classList.contains("svp-pp-top") ||
            t.classList.contains("svp-pp-strip"))
        )
          svpPopupClose();
      });
    Array.prototype.forEach.call(
      root.querySelectorAll(".svp-pp-sthumb"),
      function (b) {
        b.addEventListener("click", function () {
          svpPopupGo(Number(b.getAttribute("data-i")) - ctx.index);
        });
        // A poster that fails to load shows the video's number instead.
        var img = b.querySelector("img");
        if (img)
          img.addEventListener("error", function () {
            var sp = document.createElement("span");
            sp.textContent = String(Number(b.getAttribute("data-i")) + 1);
            img.replaceWith(sp);
          });
      },
    );
  }
  var closeBtn = root.querySelector(".svp-pp-close");
  if (closeBtn)
    closeBtn.addEventListener("click", function () {
      svpPopupClose();
    });
  if (story) {
    svpStoryBind(ctx);
    svpStoryShare(ctx);
    svpStoryHintLater(ctx);
  }
  if (multi) {
    root.querySelector(".svp-pp-prev").addEventListener("click", function () {
      svpPopupGo(-1);
    });
    root.querySelector(".svp-pp-next").addEventListener("click", function () {
      svpPopupGo(1);
    });
    // Swipe (HTML5 video; YouTube/Vimeo iframes keep their own touches).
    // Stories have their own touch surface (svpStoryBind).
    var sx = null,
      sy = null;
    var stage = root.querySelector(".svp-pp-stage");
    // Touches on the player's controls (progress bar, volume, buttons) or
    // the gallery arrows are the shopper using them, not a swipe: dragging
    // the progress bar on Android used to jump to the next video.
    var noSwipe =
      ".plyr__controls,.plyr__control,input,button,a,[role=slider],.svp-pp-nav,.svp-pp-cta";
    if (!story)
      stage.addEventListener(
        "touchstart",
        function (e) {
          var t = e.target;
          if (e.touches.length > 1 || (t && t.closest && t.closest(noSwipe))) {
            sx = null;
            return;
          }
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
        },
        { passive: true },
      );
    if (!story)
      stage.addEventListener(
        "touchend",
        function (e) {
          if (sx === null) return;
          var dx = e.changedTouches[0].clientX - sx;
          var dy = e.changedTouches[0].clientY - sy;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
            svpPopupGo(dx < 0 ? 1 : -1);
          sx = null;
        },
        { passive: true },
      );
    var wake = function () {
      svpPopupWake(ctx);
    };
    root.addEventListener("pointermove", wake, { passive: true });
    root.addEventListener("pointerdown", wake, { passive: true });
    root.addEventListener("focusin", wake);
    // While the pointer rests on an arrow, keep the arrows up.
    root.querySelectorAll(".svp-pp-nav").forEach(function (b) {
      b.addEventListener("pointerenter", function () {
        ctx.navHover = true;
        svpPopupWake(ctx);
      });
      b.addEventListener("pointerleave", function () {
        ctx.navHover = false;
        svpPopupWake(ctx);
      });
    });
    // Show them briefly on open, so shoppers see it's a gallery.
    svpPopupWake(ctx);
  }
  var unmute = root.querySelector(".svp-pp-unmute");
  unmute.addEventListener("click", function () {
    ctx.muted = false;
    unmute.hidden = true;
    if (ctx.story && ctx.paused) {
      ctx.paused = false;
      svpStoryButtons(ctx);
    }
    var p = svpPopupPlayer(root);
    if (p) {
      try {
        p.muted = false;
        if (!p.volume) p.volume = 1;
        p.play();
      } catch (e) {}
    }
  });

  if (lightbox && !story) svpLbToolsBind(ctx);

  svpPopupShow(ctx);
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      root.classList.add("svp-pp-in");
    });
  });
  // A corner popup that opened by itself doesn't block the page, so it
  // doesn't take the shopper's focus either. Everything else does.
  if (modal || !opts.auto) {
    try {
      (closeBtn || root.querySelector(".svp-pp-dialog")).focus({
        preventScroll: true,
      });
    } catch (e) {}
  }
}

// "Swipe up for more": a few seconds into the first story, a hand swipes
// over the video the way the next story is reached, like Instagram, TikTok
// and YouTube Shorts. Only with more than one story, once per browsing
// session, and gone at the first touch, swipe or after a few seconds. It
// lets every touch through.
var SVP_STORY_HINT_KEY = "svp-story-hint";
function svpStoryHintLater(ctx) {
  svpStoryHideHint(ctx);
  if (!ctx.items || ctx.items.length < 2) return;
  try {
    if (window.sessionStorage.getItem(SVP_STORY_HINT_KEY)) return;
  } catch (e) {}
  var root = ctx.root;
  var start = ctx.index;
  ctx.hintTimer = setTimeout(function () {
    if (ctx.root !== root || ctx.index !== start || ctx.paused) return;
    var stage = root.querySelector(".svp-pp-stage");
    if (!stage) return;
    try {
      window.sessionStorage.setItem(SVP_STORY_HINT_KEY, "1");
    } catch (e) {}
    var vertical = svpStoryOpts(ctx).direction === "vertical";
    var el = document.createElement("div");
    el.className =
      "svp-pp-shint " + (vertical ? "svp-pp-shint-v" : "svp-pp-shint-h");
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<span class="svp-pp-shint-hand">' +
      SVP_PP_ICON.hand +
      '</span><span class="svp-pp-shint-t">' +
      svpEsc(svpT(vertical ? "story_swipe_up" : "story_swipe")) +
      "</span>";
    stage.appendChild(el);
    ctx.hintEl = el;
    ctx.hintTimer = setTimeout(function () {
      svpStoryHideHint(ctx);
    }, 3800);
  }, 3000);
}

function svpStoryHideHint(ctx) {
  if (!ctx) return;
  clearTimeout(ctx.hintTimer);
  var el = ctx.hintEl;
  ctx.hintEl = null;
  if (!el) return;
  el.classList.add("svp-pp-shint-out");
  setTimeout(function () {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 300);
}

// ── Story viewer controls ──
// Which of the viewer's buttons are on (popup style.controls).
function svpStoryCtl(ctx) {
  var c = ctx && ctx.cfg && ctx.cfg.style && ctx.cfg.style.controls;
  return (
    c || {
      playPause: true,
      sound: true,
      fullscreen: true,
      rewind: true,
      forward: true,
    }
  );
}

// Skip the current story by `by` seconds, kept inside the video.
function svpStorySeek(ctx, by) {
  var p = ctx.root && svpPopupPlayer(ctx.root);
  if (!p) return;
  try {
    var d = Number(p.duration) || 0;
    var t = (Number(p.currentTime) || 0) + by;
    if (t < 0) t = 0;
    if (d > 0 && t > d - 0.25) t = Math.max(0, d - 0.25);
    p.currentTime = t;
  } catch (e) {}
}

// m:ss (h:mm:ss past an hour), for the scrubber's time tooltip.
function svpStoryFmt(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  var h = Math.floor(sec / 3600);
  var m = Math.floor((sec % 3600) / 60);
  var s2 = sec % 60;
  var pad = function (n) {
    return (n < 10 ? "0" : "") + n;
  };
  return h ? h + ":" + pad(m) + ":" + pad(s2) : m + ":" + pad(s2);
}

// The progress bar as a scrubber: tap or drag along it to seek; the arrow
// keys skip 5s. It sits above the tap surface, so it never also pauses or
// swipes. svpStoryProgress leaves the fill alone while a drag is on.
function svpStoryScrubBind(ctx) {
  var root = ctx.root;
  var bar = root.querySelector(".svp-pp-sbar");
  var seg = bar && bar.querySelector(".svp-pp-seg");
  if (!bar || !seg) return;
  var drag = null;
  var lastSeek = 0;
  var ghost = seg.querySelector("b");
  var knob = seg.querySelector(".svp-pp-sknob");
  var tip = seg.querySelector(".svp-pp-stip");
  var frac = function (e) {
    var r = seg.getBoundingClientRect();
    if (!r.width) return -1;
    var f = (e.clientX - r.left) / r.width;
    return f < 0 ? 0 : f > 1 ? 1 : f;
  };
  // The time under the cursor, over the bar.
  var showTip = function (f) {
    var p = svpPopupPlayer(root);
    var d = p ? Number(p.duration) || 0 : 0;
    if (!tip) return;
    tip.textContent = d > 0 ? svpStoryFmt(f * d) : "";
    tip.style.left = f * 100 + "%";
  };
  var at = function (e, final) {
    var p = svpPopupPlayer(root);
    var f = frac(e);
    if (!p || f < 0) return;
    var fill = seg.querySelector("i");
    if (fill) fill.style.width = f * 100 + "%";
    if (knob) knob.style.left = f * 100 + "%";
    showTip(f);
    bar.setAttribute("aria-valuenow", String(Math.round(f * 100)));
    var d = Number(p.duration) || 0;
    // Embeds seek over the network: at most every 150ms while dragging.
    var now = Date.now();
    if (d > 0 && (final || now - lastSeek > 150)) {
      lastSeek = now;
      try {
        p.currentTime = Math.min(f * d, Math.max(0, d - 0.25));
      } catch (err) {}
    }
  };
  bar.addEventListener("pointerdown", function (e) {
    if (e.button && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    svpStoryHideHint(ctx);
    drag = { id: e.pointerId };
    ctx.scrubbing = true;
    root.classList.add("svp-pp-sscrub");
    try {
      bar.setPointerCapture(e.pointerId);
    } catch (err) {}
    at(e, false);
  });
  bar.addEventListener("pointermove", function (e) {
    if (drag && drag.id === e.pointerId) return at(e, false);
    // Mouse hover: the lighter fill and the time follow the cursor.
    if (e.pointerType !== "mouse") return;
    var f = frac(e);
    if (f < 0) return;
    if (ghost) ghost.style.width = f * 100 + "%";
    showTip(f);
  });
  var end = function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === "pointerup") at(e, true);
    drag = null;
    ctx.scrubbing = false;
    root.classList.remove("svp-pp-sscrub");
  };
  bar.addEventListener("pointerup", end);
  bar.addEventListener("pointercancel", end);
  // Keep the click from reaching the dialog (backdrop close, pause).
  bar.addEventListener("click", function (e) {
    e.stopPropagation();
  });
  bar.addEventListener("keydown", function (e) {
    var by = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
    if (!by) return;
    e.preventDefault();
    // The viewer's own arrow keys move between stories; not from here.
    e.stopPropagation();
    svpStorySeek(ctx, by);
  });
}

function svpStoryBind(ctx) {
  var root = ctx.root;
  [
    [".svp-pp-sback", -10],
    [".svp-pp-sfwd", 10],
  ].forEach(function (b) {
    var btn = root.querySelector(b[0]);
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      svpStoryHideHint(ctx);
      svpStorySeek(ctx, b[1]);
    });
  });
  svpStoryScrubBind(ctx);
  root.querySelector(".svp-pp-sfs").addEventListener("click", function () {
    // In Lightbox mode: the browser's fullscreen (Lightbox buttons).
    if (ctx.lbStory) return svpLbToggleFs(root);
    svpStorySetExpanded(ctx, !ctx.expanded);
  });
  var slide = root.querySelector(".svp-pp-sslide");
  if (slide)
    slide.addEventListener("click", function () {
      ctx.autoNext = !ctx.autoNext;
      svpStoryButtons(ctx);
      // Turned on after the current video already ended: go on now.
      var p = svpPopupPlayer(root);
      if (ctx.autoNext && p && p.ended && ctx.index < ctx.items.length - 1)
        svpPopupGo(1, true);
    });
  if (ctx.lbStory) {
    ctx.onFsChange = function () {
      svpStoryButtons(ctx);
    };
    document.addEventListener("fullscreenchange", ctx.onFsChange);
    document.addEventListener("webkitfullscreenchange", ctx.onFsChange);
  }
  root.querySelector(".svp-pp-ssound").addEventListener("click", function () {
    var mute = !svpStoryMuted(ctx);
    ctx.storyMuted = mute;
    ctx.muted = false;
    root.querySelector(".svp-pp-unmute").hidden = true;
    var p = svpPopupPlayer(root);
    if (p) {
      try {
        p.muted = mute;
        // Unmuting goes back to the level the shopper last chose.
        if (!mute && !p.volume) p.volume = ctx.storyVolume || 1;
      } catch (e) {}
    }
    svpStoryButtons(ctx);
  });
  // The touch surface over the video: a tap pauses / plays, a swipe along
  // the chosen direction moves to the next / previous story (left or up =
  // next). Pointer events, so YouTube / Vimeo frames underneath can't
  // swallow the gesture.
  var vertical = svpStoryOpts(ctx).direction === "vertical";
  var surface = root.querySelector(".svp-pp-tap");
  var g = null;
  surface.addEventListener("pointerdown", function (e) {
    if (e.button && e.button !== 0) return;
    svpStoryHideHint(ctx);
    g = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    try {
      surface.setPointerCapture(e.pointerId);
    } catch (err) {}
  });
  surface.addEventListener("pointerup", function (e) {
    if (!g || g.id !== e.pointerId) return;
    var dx = e.clientX - g.x,
      dy = e.clientY - g.y,
      dt = Date.now() - g.t;
    g = null;
    var along = vertical ? dy : dx;
    var across = vertical ? dx : dy;
    if (
      ctx.items.length > 1 &&
      Math.abs(along) > 40 &&
      Math.abs(along) > Math.abs(across) * 1.2
    ) {
      svpPopupGo(along < 0 ? 1 : -1);
      return;
    }
    if (
      Math.abs(dx) < 12 &&
      Math.abs(dy) < 12 &&
      dt < 600 &&
      svpStoryCtl(ctx).playPause
    )
      svpStorySetPaused(ctx, !ctx.paused);
  });
  surface.addEventListener("pointercancel", function () {
    g = null;
  });
  surface.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });
  // Top to bottom: the mouse wheel / trackpad scroll moves between stories
  // too, one per gesture.
  if (vertical && ctx.items.length > 1) {
    var wheelAt = 0;
    root.querySelector(".svp-pp-stage").addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        if (Math.abs(e.deltaY) < 20 || Date.now() - wheelAt < 700) return;
        wheelAt = Date.now();
        svpPopupGo(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
  }
}

// The Share button in the story viewer. Stories don't build Plyr's control
// bar (and uploaded videos skip Plyr entirely), so the player's own Share
// button never appears there: the viewer gets one in its header instead,
// sharing the story on screen. The story pauses while the menu is open.
function svpStoryShare(ctx) {
  var root = ctx.root;
  var btn = root && root.querySelector(".svp-pp-sshare");
  if (!btn) return;
  var opts = ctx.data && ctx.data.options;
  if (typeof opts === "string") {
    try {
      opts = JSON.parse(opts);
    } catch (e) {
      opts = null;
    }
  }
  if (!svpShareConfig(opts)) {
    btn.remove();
    return;
  }
  var cur = function () {
    return ctx.items[ctx.index] || {};
  };
  var wasPaused = false;
  var own = {
    // The menu goes below the button: in the stage (header over the
    // video), or the whole dialog when the button is in the top bar.
    container:
      btn.closest(".svp-pp-stage") || root.querySelector(".svp-pp-dialog"),
    button: btn,
    onOpen: function () {
      wasPaused = !!ctx.paused;
      if (!wasPaused) svpStorySetPaused(ctx, true);
    },
    onClose: function () {
      if (!wasPaused && ctx.root === root) svpStorySetPaused(ctx, false);
    },
  };
  ctx.share = own;
  svpShareAttach(
    null,
    opts,
    function () {
      return cur().poster;
    },
    ctx.id,
    function () {
      var i = cur().index;
      return i === null || i === undefined ? undefined : i;
    },
    own,
  );
  // Keep the tap surface and swipe gestures off the button.
  btn.addEventListener("pointerdown", function (e) {
    e.stopPropagation();
  });
}

function svpStorySetPaused(ctx, paused) {
  ctx.paused = paused;
  var p = ctx.root && svpPopupPlayer(ctx.root);
  if (p) {
    try {
      if (paused) p.pause();
      else p.play();
    } catch (e) {}
  }
  svpStoryButtons(ctx);
}

// The player's real sound state (the browser may have started it muted).
function svpStoryMuted(ctx) {
  var p = ctx.root && svpPopupPlayer(ctx.root);
  if (p) {
    try {
      return !!p.muted || p.volume === 0;
    } catch (e) {}
  }
  return !!(ctx.muted || ctx.storyMuted);
}

// "Full screen" for a story in a corner card: the card grows to the middle
// of the screen over a dark overlay (and the page locks); again, a tap on
// the overlay, or Esc shrinks it back to its corner. The full-screen
// lightbox already looks like that, so it has no such button.
function svpStorySetExpanded(ctx, on) {
  if (!ctx.root || !ctx.storyCorner) return;
  ctx.expanded = !!on;
  ctx.root.classList.toggle("svp-pp-sexp", ctx.expanded);
  document.documentElement.classList.toggle("svp-pp-lock", ctx.expanded);
  var d = ctx.root.querySelector(".svp-pp-dialog");
  if (d) {
    if (ctx.expanded) d.setAttribute("aria-modal", "true");
    else d.removeAttribute("aria-modal");
  }
  ctx.modal = ctx.expanded;
  svpStoryButtons(ctx);
}

function svpStoryButtons(ctx) {
  if (!ctx.root) return;
  var fsBtn = ctx.root.querySelector(".svp-pp-sfs");
  var sound = ctx.root.querySelector(".svp-pp-ssound");
  var muted = svpStoryMuted(ctx);
  ctx.root.classList.toggle("svp-pp-spaused", !!ctx.paused);
  var inFs = !!ctx.expanded;
  var ctl = svpStoryCtl(ctx);
  ctx.root.classList.toggle("svp-pp-snopause", !ctl.playPause);
  var back = ctx.root.querySelector(".svp-pp-sback");
  var fwd = ctx.root.querySelector(".svp-pp-sfwd");
  if (back) back.hidden = !ctl.rewind;
  if (fwd) fwd.hidden = !ctl.forward;
  if (ctx.lbStory) {
    // Lightbox mode: the Lightbox buttons (style.gallery) decide sound and
    // fullscreen; fullscreen is the browser's.
    var gl = ctx.cfg.style.gallery || {};
    inFs = svpFsEl() === ctx.root;
    sound.hidden = gl.sound === false;
    fsBtn.hidden = !svpFsOk() || (gl.fullscreen === false && !inFs);
    var slide = ctx.root.querySelector(".svp-pp-sslide");
    if (slide) {
      slide.innerHTML = ctx.autoNext ? SVP_PP_ICON.pause : SVP_PP_ICON.resume;
      slide.setAttribute(
        "aria-label",
        svpT(ctx.autoNext ? "plyr_pause" : "plyr_play"),
      );
      slide.setAttribute("aria-pressed", ctx.autoNext ? "true" : "false");
    }
  } else {
    sound.hidden = !ctl.sound;
    // Leaving fullscreen stays possible even with the button switched off.
    fsBtn.hidden = !ctx.storyCorner || (!ctl.fullscreen && !inFs);
  }
  fsBtn.innerHTML = inFs ? SVP_PP_ICON.fsExit : SVP_PP_ICON.fs;
  fsBtn.setAttribute(
    "aria-label",
    svpT(inFs ? "plyr_exit_fullscreen" : "plyr_enter_fullscreen"),
  );
  sound.innerHTML = muted ? SVP_PP_ICON.muted : SVP_PP_ICON.sound;
  sound.setAttribute("aria-label", svpT(muted ? "plyr_unmute" : "plyr_mute"));
}

// Progress bars: earlier stories full, later ones empty, the current one
// follows the video's playback.
function svpStoryProgress(ctx) {
  cancelAnimationFrame(ctx.progRaf);
  var root = ctx.root;
  if (!root) return;
  var fill = root.querySelector(".svp-pp-seg i");
  if (fill) fill.style.width = "0%";
  var knob0 = root.querySelector(".svp-pp-sknob");
  if (knob0) knob0.style.left = "0%";
  var token = ctx.renderToken;
  var tick = function () {
    if (!ctx.root || token !== ctx.renderToken) return;
    var p = svpPopupPlayer(ctx.root);
    if (p && fill && !ctx.scrubbing) {
      var d = Number(p.duration) || 0;
      var c = Number(p.currentTime) || 0;
      if (d > 0) {
        var pc = Math.min(100, (c / d) * 100);
        fill.style.width = pc + "%";
        var kn =
          fill.parentNode && fill.parentNode.querySelector(".svp-pp-sknob");
        if (kn) kn.style.left = pc + "%";
        var bar = fill.parentNode && fill.parentNode.parentNode;
        if (bar && bar.setAttribute)
          bar.setAttribute("aria-valuenow", String(Math.round(pc)));
      }
    }
    ctx.progRaf = requestAnimationFrame(tick);
  };
  ctx.progRaf = requestAnimationFrame(tick);
}

// ── Instant story swipes ──
// Uploaded-file stories skip the full player build: each one is a plain
// <video> kept in a small pool, and the stories either side of the current
// one are already loading, so a swipe swaps to a buffered video at once (no
// skeleton, no spinner), like Instagram / TikTok. Plyr's controls are hidden
// in stories anyway; a player with a password, overlay, watermark or
// captions still takes the full path, since those need the renderer.
function svpStoryFastOk(ctx, item) {
  if (
    !ctx.story ||
    !item ||
    svpPopupSource(item.url, item.videoType) !== "file"
  )
    return false;
  var d = (ctx.data && ctx.data.data) || {};
  var on = function (o) {
    return !!(o && typeof o === "object" && o.enabled);
  };
  return (
    !on(d.passwordProtected) &&
    !on(d.overlay) &&
    !on(d.watermark) &&
    !on(d.captions)
  );
}

// The pooled <video> for story `i`, created (and starting to load) on demand.
function svpStoryVideo(ctx, i) {
  var pool = (ctx.pool = ctx.pool || {});
  if (pool[i]) return pool[i];
  var it = ctx.items[i];
  if (!svpStoryFastOk(ctx, it)) return null;
  var v = document.createElement("video");
  v.className = "svp-pp-sv";
  v.setAttribute("playsinline", "");
  v.setAttribute("webkit-playsinline", "");
  v.playsInline = true;
  v.muted = true;
  v.preload = "auto";
  if (it.poster) v.poster = svpSafeUrl(it.poster);
  v.src = it.url;
  pool[i] = v;
  return v;
}

// Start loading the next and previous stories, and drop the far ones so
// a long row of stories doesn't keep every video in memory.
function svpStoryPreload(ctx) {
  if (!ctx.root || !ctx.pool) return;
  var n = ctx.items.length;
  var keep = {};
  keep[ctx.index] = 1;
  [1, -1].forEach(function (d) {
    if (n < 2) return;
    var i = (ctx.index + d + n) % n;
    keep[i] = 1;
    var v = svpStoryVideo(ctx, i);
    var media = ctx.root.querySelector(".svp-pp-media");
    if (v && media && v.parentNode !== media)
      media.insertBefore(v, media.firstChild);
    if (v && v.readyState < 2) {
      try {
        v.load();
      } catch (e) {}
    }
  });
  Object.keys(ctx.pool).forEach(function (k) {
    if (keep[k]) return;
    svpStoryDropVideo(ctx.pool[k]);
    delete ctx.pool[k];
  });
}

function svpStoryDropVideo(v) {
  try {
    v.pause();
    v.removeAttribute("src");
    v.load();
  } catch (e) {}
  if (v.parentNode) v.parentNode.removeChild(v);
}

function svpStoryReleasePool(ctx) {
  if (!ctx.pool) return;
  Object.keys(ctx.pool).forEach(function (k) {
    svpStoryDropVideo(ctx.pool[k]);
  });
  ctx.pool = null;
}

// A Plyr-shaped handle on a pooled <video>, so the rest of the viewer (sound,
// progress, pause, analytics) works unchanged. One per showing: destroy()
// unhooks its listeners and leaves the video in the pool.
function svpStoryLite(v) {
  var subs = [];
  var a = {
    svpLite: true,
    isEmbed: false,
    media: v,
    on: function (ev, fn) {
      v.addEventListener(ev, fn);
      subs.push([ev, fn]);
    },
    play: function () {
      return v.play();
    },
    pause: function () {
      v.pause();
    },
    destroy: function () {
      subs.forEach(function (s) {
        v.removeEventListener(s[0], s[1]);
      });
      subs = [];
      try {
        v.pause();
      } catch (e) {}
      if (v.plyr === a) v.plyr = null;
      v.classList.remove("svp-pp-sv-on");
    },
  };
  ["muted", "volume", "currentTime"].forEach(function (k) {
    Object.defineProperty(a, k, {
      get: function () {
        return v[k];
      },
      set: function (val) {
        v[k] = val;
      },
    });
  });
  Object.defineProperty(a, "duration", {
    get: function () {
      return v.duration;
    },
  });
  Object.defineProperty(a, "playing", {
    get: function () {
      return !v.paused && !v.ended;
    },
  });
  // svpPopupPlayer finds the current player through `.plyr`.
  v.plyr = a;
  return a;
}

// Show story ctx.index from the pool. Returns the handle, or null when the
// item needs the full player.
function svpStoryShowFast(ctx, media) {
  if (ctx.poolRoot !== ctx.root) {
    svpStoryReleasePool(ctx);
    ctx.poolRoot = ctx.root;
  }
  var v = svpStoryVideo(ctx, ctx.index);
  if (!v) return null;
  // Leave only the pooled videos (a YouTube story before this one built a
  // full player here).
  Array.prototype.slice.call(media.children).forEach(function (c) {
    if (!c.classList.contains("svp-pp-sv")) media.removeChild(c);
  });
  if (v.parentNode !== media) media.appendChild(v);
  Array.prototype.forEach.call(
    media.querySelectorAll(".svp-pp-sv"),
    function (o) {
      if (o !== v) {
        o.classList.remove("svp-pp-sv-on");
        try {
          o.pause();
        } catch (e) {}
      }
    },
  );
  try {
    if (v.currentTime > 0) v.currentTime = 0;
  } catch (e) {}
  v.classList.add("svp-pp-sv-on");
  var a = svpStoryLite(v);
  // Only a real stall shows a spinner, and only after a moment.
  var bufTimer = 0;
  var buffering = function (on) {
    clearTimeout(bufTimer);
    if (on)
      bufTimer = setTimeout(function () {
        if (v.plyr === a) media.classList.add("svp-pp-sbuf");
      }, 700);
    else media.classList.remove("svp-pp-sbuf");
  };
  media.classList.remove("svp-pp-sbuf");
  a.on("waiting", function () {
    buffering(true);
  });
  a.on("playing", function () {
    buffering(false);
    // Load the neighbours once this one is going, so they don't compete
    // with it for the first frames.
    svpStoryPreload(ctx);
  });
  a.on("pause", function () {
    buffering(false);
  });
  if (v.readyState >= 3) svpStoryPreload(ctx);
  var id = svpSafeId(ctx.id);
  if (window.__svpRegisterWatch && id)
    window.__svpRegisterWatch(id, a, id + "::" + ctx.items[ctx.index].index);
  // Shoppable: this story's product tags, above the tap surface.
  var storyD = (ctx.data && ctx.data.data) || {};
  var storyItems = storyD.items || storyD.multiItems || [];
  var storyItem = storyItems[ctx.items[ctx.index].index] || {};
  svpShopAttach(
    a,
    ctx.data,
    String(storyItem._id || ""),
    media.closest(".svp-pp-stage") || media,
  );
  return a;
}

// Render the current item into the dialog.
function svpPopupShow(ctx) {
  var root = ctx.root;
  if (!root) return;
  var item = ctx.items[ctx.index];
  var shape = ctx.frameOf(item);
  var dialog = root.querySelector(".svp-pp-dialog");
  var story = !!ctx.story;
  var lightbox = story || ctx.cfg.mode === "lightbox";
  var multiItems = ctx.items.length > 1;
  var hasMeta = (ctx.cfg.trigger.showTitle && item.title) || multiItems;
  var phone = window.innerWidth <= 600;
  // Height the frame must leave free: lightbox top bar + strip (or bottom
  // margin) + CTA; a popup only needs its margins.
  var chrome = story
    ? (phone ? 0 : 48) +
      (ctx.cfg.cta.enabled ? 62 : 0) +
      (ctx.lbStory ? (phone ? 56 : 64) : 0) +
      (ctx.lbStory && ctx.cfg.style.gallery.strip ? (phone ? 72 : 88) : 0)
    : lightbox
      ? (phone ? 56 : 64) +
        (multiItems && ctx.cfg.style.gallery.strip
          ? phone
            ? 72
            : 88
          : phone
            ? 12
            : 20) +
        (ctx.cfg.cta.enabled ? 62 : 0)
      : 24 + (ctx.cfg.cta.enabled ? 58 : 0);
  svpPopupSetFrame(ctx, shape);
  dialog.style.setProperty("--svp-pp-chrome", chrome + "px");
  dialog.setAttribute("aria-label", item.title ? item.title : svpT("video"));

  var count = svpEsc(
    svpT("gallery_count", { n: ctx.index + 1, total: ctx.items.length }),
  );
  if (story) {
    var av = root.querySelector(".svp-pp-savatar");
    if (item.poster) {
      av.src = svpSafeUrl(item.poster);
      av.hidden = false;
    } else {
      av.removeAttribute("src");
      av.hidden = true;
    }
    root.querySelector(".svp-pp-stitle").textContent = item.title || "";
    var scount = root.querySelector(".svp-pp-scount");
    if (scount)
      scount.textContent = multiItems
        ? svpT("gallery_count", { n: ctx.index + 1, total: ctx.items.length })
        : "";
    if (ctx.lbStory) svpPopupStripSync(ctx);
    ctx.paused = false;
    ctx.held = false;
    svpStoryMarkSeen(ctx, item);
  } else if (lightbox) {
    root.querySelector(".svp-pp-count").innerHTML = multiItems ? count : "";
    root.querySelector(".svp-pp-title").textContent =
      ctx.cfg.trigger.showTitle && item.title ? item.title : "";
    svpPopupStripSync(ctx);
  }
  var meta = root.querySelector(".svp-pp-meta");
  if (meta)
    meta.innerHTML =
      (ctx.cfg.trigger.showTitle && item.title
        ? "<span>" + svpEsc(item.title) + "</span>"
        : "<span></span>") +
      (ctx.items.length > 1
        ? '<span class="svp-pp-count">' +
          svpEsc(
            svpT("gallery_count", {
              n: ctx.index + 1,
              total: ctx.items.length,
            }),
          ) +
          "</span>"
        : "");
  if (meta && !hasMeta) meta.innerHTML = "";

  var unmute = root.querySelector(".svp-pp-unmute");
  unmute.hidden = !ctx.muted;

  var media = root.querySelector(".svp-pp-media");
  // A product panel opened in full screen sits in the frame, which is about
  // to be emptied: close it properly.
  var fsSheet = window.__svpShopSheet;
  if (fsSheet && fsSheet.root && media.contains(fsSheet.root))
    svpShopClose(true);
  svpPopupStopPlayer(ctx);
  if (!svpPopupFsPlays(item)) svpPopupFsDrop(ctx);
  // The poster shows through the loading state, so there's no black flash.
  media.style.backgroundImage = item.poster
    ? 'url("' + svpSafeUrl(item.poster) + '")'
    : "";
  var fast = story && svpStoryShowFast(ctx, media);
  if (!fast) {
    var ph = document.createElement("div");
    ph.className = "video-plyr-by-bplugins";
    ph.setAttribute("data-id", ctx.id);
    ph.setAttribute("data-svp-inline", "1");
    ph.setAttribute("data-svp-shape", shape[0] + ":" + shape[1]);
    if (item.index !== null)
      ph.setAttribute("data-svp-item", String(item.index));
    if (ctx.muted) ph.setAttribute("data-svp-muted", "1");
    // Keep the pooled story videos (detached, still buffered) for later.
    Array.prototype.slice.call(media.children).forEach(function (c) {
      media.removeChild(c);
    });
    media.classList.remove("svp-pp-sbuf");
    media.appendChild(ph);
    // A YouTube / Vimeo story: once it has had a head start, get the
    // uploaded stories either side of it ready too.
    if (story) {
      if (ctx.poolRoot !== root) {
        svpStoryReleasePool(ctx);
        ctx.poolRoot = root;
      }
      ctx.pool = ctx.pool || {};
      var preToken = (ctx.renderToken || 0) + 1;
      setTimeout(function () {
        if (ctx.root === root && ctx.renderToken === preToken)
          svpStoryPreload(ctx);
      }, 1500);
    }
  }
  // Stories: the new video slides in from the swipe direction.
  if (story) {
    media.classList.remove(
      "svp-pp-in-l",
      "svp-pp-in-r",
      "svp-pp-in-u",
      "svp-pp-in-d",
    );
    if (ctx.goDir) {
      void media.offsetWidth;
      media.classList.add(
        svpStoryOpts(ctx).direction === "vertical"
          ? ctx.goDir > 0
            ? "svp-pp-in-u"
            : "svp-pp-in-d"
          : ctx.goDir > 0
            ? "svp-pp-in-l"
            : "svp-pp-in-r",
      );
    }
    ctx.goDir = 0;
    ctx.paused = false;
  }
  ctx.renderToken = (ctx.renderToken || 0) + 1;
  if (fast) svpPopupStartPlayback(fast, !ctx.muted);
  else window.svpRefresh();
  if (story) {
    svpStoryButtons(ctx);
    svpStoryProgress(ctx);
  }

  // No player after a while (the video couldn't load): don't leave the
  // shopper in full screen with no way out.
  var fsToken = ctx.renderToken;
  setTimeout(function () {
    if (ctx.root === root && ctx.renderToken === fsToken && !svpPopupPlayer(root))
      svpPopupFsDrop(ctx);
  }, 10000);
  svpPopupWhenPlayer(ctx, function (p) {
    svpPopupFitNatural(ctx, p, item);
    // Previous / next arrows while this player is in full screen, and
    // full screen carried over from the video before (svpPopupFsCarry).
    svpPopupFsNav(ctx, p);
    svpPopupFsResume(ctx, p);
    if (!story && ctx.cfg.mode === "lightbox") {
      try {
        ["play", "playing", "pause", "ended", "volumechange"].forEach(
          function (ev) {
            p.on(ev, function () {
              svpLbToolsSync(ctx);
            });
          },
        );
      } catch (e) {}
      svpLbToolsSync(ctx);
    }
    try {
      // The shopper's own mute carries on to the next story.
      if (story && ctx.storyMuted) p.muted = true;
      p.on("ended", function () {
        // Stories play through and close after the last one.
        // A gallery moves on to its next video; "close on end" only closes
        // the popup after the last one.
        // The Classic lightbox can turn moving on off ("Play next video").
        // The lightbox's slideshow (classic or story viewer) can be paused:
        // then it stays on the video that ended.
        var last = ctx.index >= ctx.items.length - 1;
        var lb = ctx.lbStory || (!story && ctx.cfg.mode === "lightbox");
        var autoNext = lb ? ctx.autoNext : true;
        if (!last && autoNext) svpPopupGo(1, true);
        else if (!last)
          return; // slideshow paused: stay on this video
        else if (story || ctx.cfg.style.closeOnEnd) svpPopupClose();
      });
      if (story) {
        p.on("volumechange", function () {
          svpStoryButtons(ctx);
        });
        // The shopper paused, but the video started anyway: YouTube and
        // Vimeo start late, so a pause tapped while they were still loading
        // lost to their "playing" — the story showed paused while the video
        // played on, sound and all. The shopper's pause wins.
        p.on("playing", function () {
          if (ctx.paused && svpPopupPlayer(ctx.root) === p) {
            try {
              p.pause();
            } catch (e) {}
          }
        });
      }
    } catch (e) {}
  });
}

function svpPopupSetFrame(ctx, shape) {
  var dialog = ctx.root && ctx.root.querySelector(".svp-pp-dialog");
  if (!dialog) return;
  var cfg = ctx.story ? { mode: "lightbox", style: ctx.cfg.style } : ctx.cfg;
  var item = ctx.items && ctx.items[ctx.index];
  var px =
    item && ctx.px ? ctx.px[item.index === null ? "s" : String(item.index)] : 0;
  dialog.style.setProperty("--svp-pp-w", svpPopupWidth(cfg, shape, px) + "px");
  dialog.style.setProperty("--svp-pp-arn", String(shape[0] / shape[1]));
  dialog.style.setProperty("--svp-pp-ar", shape[0] + "/" + shape[1]);
}

// "Auto" shape: once the player knows the video's real size, reshape the
// frame to it (remembered per item, so going back is instant). Sizes within
// 3% of the current frame are left alone to avoid a pointless jump.
function svpPopupFitNatural(ctx, p, item) {
  // "Original" size also needs an uploaded file's real width.
  var original = ctx.cfg.style.size === "original";
  if (!ctx.fitsVideo && !original) return;
  var src = svpPopupSource(item.url, item.videoType);
  if (src !== "file" && src !== "vimeo") return;
  if (!ctx.fitsVideo && src !== "file") return;
  var key = item.index === null ? "s" : String(item.index);
  var token = ctx.renderToken;
  var apply = function (w, h) {
    if (!(w > 0 && h > 0) || !ctx.root || token !== ctx.renderToken) return;
    if (!ctx.fitsVideo) {
      // Fixed shape: only the width follows the video.
      svpPopupSetFrame(ctx, ctx.frameOf(item));
      return;
    }
    var cur = ctx.frameOf(item);
    ctx.natural[key] = [w, h];
    if (!original && Math.abs(cur[0] / cur[1] - w / h) / (w / h) < 0.03) return;
    svpPopupSetFrame(ctx, [w, h]);
  };
  if (src === "file") {
    var v = p.media;
    if (!v) return;
    var read = function () {
      ctx.px = ctx.px || {};
      if (v.videoWidth > 0) ctx.px[key] = v.videoWidth;
      apply(v.videoWidth, v.videoHeight);
    };
    if (v.readyState >= 1) read();
    else v.addEventListener("loadedmetadata", read, { once: true });
    return;
  }
  // Vimeo: Plyr stores the video's ratio ("16:9") once the embed is ready.
  var tries = 0;
  var poll = function () {
    if (!ctx.root || token !== ctx.renderToken) return;
    var r = p.embed && p.embed.ratio;
    var parts =
      typeof r === "string" ? r.split(":") : Array.isArray(r) ? r : null;
    if (parts && parts.length === 2)
      return apply(parseFloat(parts[0]), parseFloat(parts[1]));
    if (++tries < 25) setTimeout(poll, 200);
  };
  poll();
}

// Start a popup / story video. With `sound`, it plays unmuted at the
// shopper's chosen story volume; if the browser refuses sound (no recent tap:
// an auto-advanced story, iOS Safari, an embed without permission) it plays
// muted instead and the dialog shows "Tap to unmute", so a video is never
// silently stuck or silently muted. HTML5 and Vimeo reject play() when sound
// is blocked; YouTube just doesn't start, so that is checked too.
function svpPopupStartPlayback(player, sound) {
  var ctx = window.__svpPopupOpenCtx;
  var token = ctx && ctx.renderToken;
  var current = function () {
    var c = window.__svpPopupOpenCtx;
    return !!c && c === ctx && c.renderToken === token;
  };
  var play = function () {
    try {
      return player.play();
    } catch (e) {
      return null;
    }
  };
  // A story the shopper muted stays muted.
  if (ctx && ctx.story && ctx.storyMuted) sound = false;
  var blocked = false;
  var started = false;
  try {
    player.on("playing", function () {
      started = true;
    });
  } catch (e) {}
  var fallBack = function (err) {
    // Only a refusal of sound counts; an AbortError (the story moved on,
    // the source changed) is not a reason to mute.
    if (err && err.name && err.name !== "NotAllowedError") return;
    if (blocked || started || !current()) return;
    blocked = true;
    try {
      player.muted = true;
      var r = play();
      if (r && r.catch) r.catch(function () {});
    } catch (e) {}
    svpPopupShowUnmute(ctx);
  };
  try {
    if (!sound) {
      player.muted = true;
    } else {
      player.muted = false;
      player.volume = (ctx && ctx.story && ctx.storyVolume) || 1;
    }
  } catch (e) {}
  var go = function () {
    if (!current()) return;
    var r = play();
    if (!sound) {
      if (r && r.catch) r.catch(function () {});
      return;
    }
    if (r && r.catch) r.catch(fallBack);
    // YouTube doesn't reject: it just never starts. A video that hasn't
    // started at all by now was blocked (one the shopper paused had started).
    // Embeds only (a file reports a refusal through play()), and with
    // time for a slow embed to buffer.
    if (player.isEmbed)
      setTimeout(function () {
        try {
          if (current() && !started && !player.playing && !(ctx && ctx.paused))
            fallBack();
        } catch (e) {}
      }, 3000);
  };
  // A pooled story video is ready now, and starting it inside the swipe's
  // own gesture is what lets the browser allow its sound.
  if (player.svpLite) go();
  else setTimeout(go, 300);
}

// Sound was blocked: show "Tap to unmute" and the muted icon. The tap is a
// user gesture, so sound then works for this video.
function svpPopupShowUnmute(ctx) {
  if (!ctx || !ctx.root) return;
  ctx.muted = true;
  var u = ctx.root.querySelector(".svp-pp-unmute");
  if (u) u.hidden = false;
  if (ctx.story) svpStoryButtons(ctx);
}

function svpPopupStopPlayer(ctx) {
  if (!ctx.root) return;
  var p = svpPopupPlayer(ctx.root);
  if (p) {
    try {
      p.pause();
    } catch (e) {}
    try {
      p.destroy();
    } catch (e) {}
  }
  Array.prototype.forEach.call(
    ctx.root.querySelectorAll(".svp-pp-media video"),
    function (v) {
      try {
        v.pause();
      } catch (e) {}
    },
  );
}

// Next / previous in a gallery. `fromEnd` = auto-advance after a video ends,
// which stops at the last one instead of wrapping.
// Show the gallery arrows, then hide them after a quiet spell (see the
// .svp-pp-awake CSS). Desktop pointers that leave the dialog hide them sooner.
function svpPopupWake(ctx) {
  if (!ctx || !ctx.root) return;
  ctx.root.classList.add("svp-pp-awake");
  clearTimeout(ctx.navTimer);
  if (ctx.navHover) return;
  ctx.navTimer = setTimeout(function () {
    if (ctx.root && !ctx.navHover) ctx.root.classList.remove("svp-pp-awake");
  }, 2500);
}

function svpPopupGo(delta, fromEnd) {
  var ctx = window.__svpPopupOpenCtx;
  if (!ctx || ctx.items.length < 2) return;
  if (fromEnd && ctx.index + delta >= ctx.items.length) return;
  if (!delta) return;
  // A share menu left open would share the previous story.
  if (ctx.share && ctx.share.close) ctx.share.close(false);
  svpPopupFsCarry(ctx);
  ctx.index = (ctx.index + delta + ctx.items.length) % ctx.items.length;
  svpStoryHideHint(ctx);
  ctx.muted = false;
  ctx.goDir = delta > 0 ? 1 : -1;
  if (!fromEnd) svpPopupWake(ctx);
  svpPopupShow(ctx);
}

function svpPopupClose(instant) {
  var ctx = window.__svpPopupOpenCtx;
  if (!ctx || !ctx.root) return;
  var root = ctx.root;
  // Close the share menu without resuming the story being closed.
  if (ctx.share && ctx.share.close) {
    ctx.share.onClose = null;
    ctx.share.close(false);
  }
  ctx.share = null;
  // The next opening starts from the default again (svpShopDockAuto).
  root.__svpShopFollow = undefined;
  root.__svpShopClosedOn = null;
  svpStoryHideHint(ctx);
  var shopSheet = window.__svpShopSheet;
  if (shopSheet && shopSheet.pp === root) svpShopClose(true);
  clearTimeout(ctx.navTimer);
  clearTimeout(ctx.holdTimer);
  cancelAnimationFrame(ctx.progRaf);
  ctx.navHover = false;
  ctx.expanded = false;
  svpPopupFsDrop(ctx);
  svpLbToolsUnbind(ctx, root);
  svpPopupStopPlayer(ctx);
  svpStoryReleasePool(ctx);
  ctx.poolRoot = null;
  ctx.renderToken = (ctx.renderToken || 0) + 1;
  ctx.root = null;
  window.__svpPopupOpenCtx = null;
  document.documentElement.classList.remove("svp-pp-lock");
  root.classList.remove("svp-pp-in");
  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}
  setTimeout(
    function () {
      if (root.parentNode) root.parentNode.removeChild(root);
    },
    instant || reduce ? 0 : 260,
  );
  if (
    !instant &&
    ctx.opener &&
    ctx.opener.focus &&
    document.contains(ctx.opener)
  ) {
    try {
      ctx.opener.focus({ preventScroll: true });
    } catch (e) {}
  }
  if (location.hash === "#svp-" + ctx.id && history.replaceState) {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch (e) {}
  }
}

// Esc, gallery arrows and the focus trap. Capture phase on window, so a
// handled arrow key never reaches Plyr's global seek shortcut.
if (!window.__svpPopupKeysBound) {
  window.__svpPopupKeysBound = true;
  window.addEventListener(
    "keydown",
    function (e) {
      var ctx = window.__svpPopupOpenCtx;
      if (!ctx || !ctx.root) return;
      // The share menu (in its shadow root) handles its own keys: Escape
      // closes the menu, not the viewer, and arrows move between targets.
      if (e.target && e.target.closest && e.target.closest(".svp-share-host"))
        return;
      if (e.key === "Escape" || e.key === "Esc") {
        if (document.fullscreenElement || document.webkitFullscreenElement)
          return;
        e.preventDefault();
        e.stopPropagation();
        if (ctx.expanded) svpStorySetExpanded(ctx, false);
        else svpPopupClose();
        return;
      }
      // Stories: Space pauses / resumes (a focused button keeps its own Space).
      if (
        ctx.story &&
        (e.key === " " || e.key === "Spacebar") &&
        !(
          e.target &&
          e.target.closest &&
          e.target.closest("button,a,input,textarea")
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        svpStorySetPaused(ctx, !ctx.paused);
        return;
      }
      // The story progress bar (a slider) seeks with ←/→ itself.
      if (
        (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
        e.target &&
        e.target.closest &&
        e.target.closest(".svp-pp-sbar")
      )
        return;
      var inMedia =
        e.target && e.target.closest && e.target.closest(".svp-pp-media");
      if (
        ctx.items.length > 1 &&
        !inMedia &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft")
      ) {
        e.preventDefault();
        e.stopPropagation();
        svpPopupGo(e.key === "ArrowRight" ? 1 : -1);
        return;
      }
      // Top-to-bottom stories: Down = next, Up = previous.
      if (
        ctx.story &&
        ctx.items.length > 1 &&
        !inMedia &&
        svpStoryOpts(ctx).direction === "vertical" &&
        (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        e.stopPropagation();
        svpPopupGo(e.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (e.key === "Tab" && ctx.modal) {
        var f = svpPopupFocusable(ctx.root);
        if (!f.length) return;
        var first = f[0],
          last = f[f.length - 1];
        var inside = ctx.root.contains(document.activeElement);
        if (e.shiftKey && (!inside || document.activeElement === first)) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (!inside || document.activeElement === last)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    true,
  );
}

// Called from svpRefresh for the placeholder inside the dialog: turn the
// stored record into what the dialog needs — one video (the chosen grid item
// for a grid player), filling the frame, starting on open.
function svpPopupPrepareInline(data, el) {
  var d = {};
  Object.keys(data.data || {}).forEach(function (k) {
    d[k] = data.data[k];
  });
  var idx = el.getAttribute("data-svp-item");
  if (idx !== null) {
    var list = d.items || d.multiItems || data.multiItems || [];
    var it = list[Number(idx)] || {};
    var url = svpSafeUrl(it.video || "");
    var src = svpPopupSource(url, "");
    data.url = svpNormalizeYouTubeUrl(svpNormalizeVimeoUrl(url));
    data.poster = svpPopupPoster(url, svpSafeUrl(it.poster || ""));
    data.videoType =
      src === "youtube" || src === "shorts"
        ? "youtube"
        : src === "file"
          ? "html5"
          : src;
    data.title = svpPpText(it.label, 200, data.title || "");
    // Shoppable tags belong to the item, not the player.
    data.__svpShopItem = String(it._id || "");
    d.playerType = "single";
    d.isMultiplePlayer = false;
    data.isMultiplePlayer = false;
  }
  delete d.popup;
  data.data = d;

  var shape = String(el.getAttribute("data-svp-shape") || "16:9").split(":");
  var ratio = [parseFloat(shape[0]) || 16, parseFloat(shape[1]) || 9];
  var zero = { values: [0, 0, 0, 0], unit: "px" };
  var four = function (v) {
    return { devices: { desktop: v, tablet: v, mobile: v } };
  };
  var st = {};
  Object.keys(data.styles || {}).forEach(function (k) {
    st[k] = data.styles[k];
  });
  st.width = "100%";
  delete st.dimension;
  st.margin = four(zero);
  st.padding = four(zero);
  st.videoRatio = four({ values: ratio, unit: "ratio" });
  data.styles = st;

  var o = {};
  var srcOpts = data.options || {};
  if (typeof srcOpts === "string") {
    try {
      srcOpts = JSON.parse(srcOpts) || {};
    } catch (e) {
      srcOpts = {};
    }
  }
  Object.keys(srcOpts).forEach(function (k) {
    o[k] = srcOpts[k];
  });
  // Sound is the popup's decision, not the player's "Muted" setting: a
  // shopper who clicked to open a video expects to hear it. Only auto-open
  // (no click, so browsers block sound) starts muted.
  var popupSound = !el.hasAttribute("data-svp-muted");
  o.muted = !popupSound;
  data.__svpPopup = { sound: popupSound };
  // In a popup/lightbox the video is the whole experience: YouTube/Vimeo's
  // own title bar, logo, hover overlays and end-screen suggestions are always
  // hidden (Plyr's controls are the only ones shown).
  o.hideEmbedUi = true;
  data.options = o;
  data.autoPlay = true;
  return data;
}

// ── Video banner (single players) ────────────────────────────────────────
// A single player whose merchant turned on Customize → Banner is drawn as a
// banner: the video plays muted and looping behind the merchant's text (a
// small label, a heading, a line of text and an optional button), the
// player's shoppable product cards sit under the text and open the product
// panel, and a button in the corner turns the sound on. Mirrors
// normalizeBanner in app/utils/bannerSettings.js — keep the two in step.
// Off (null) for every player saved before it existed, a grid player, a
// password-protected one and the theme block's own hero background.
function svpBannerConfig(data) {
  var d = (data && data.data) || {};
  var b = d.banner;
  if (!b || typeof b !== "object" || b.enabled !== true) return null;
  if (
    data.isMultiplePlayer ||
    d.isMultiplePlayer ||
    d.playerType === "multiple"
  )
    return null;
  if (d.passwordProtected && d.passwordProtected.enabled) return null;
  if (!data.url) return null;
  var btn = b.button && typeof b.button === "object" ? b.button : {};
  return {
    eyebrow: svpPpText(b.eyebrow, 60, ""),
    title: svpPpText(b.title, 120, ""),
    body: svpPpText(b.body, 300, ""),
    align: svpPpPick(b.align, ["left", "center", "right"], "left"),
    size: svpPpPick(b.size, ["ratio", "height"], "ratio"),
    height: svpPpNum(b.height, 240, 1000, 560),
    mobileHeight: svpPpNum(b.mobileHeight, 200, 900, 440),
    radius: svpPpNum(b.radius, 0, 40, 16),
    overlay: svpPpNum(b.overlay, 0, 80, 35),
    textColor: svpPpColor(b.textColor, "#ffffff"),
    showProducts: svpPpBool(b.showProducts, true),
    controls: (function () {
      var c = b.controls && typeof b.controls === "object" ? b.controls : {};
      return {
        // Banners saved before controls existed had a single "showMute".
        sound: svpPpBool(c.sound, svpPpBool(b.showMute, true)),
        play: svpPpBool(c.play, false),
        fullscreen: svpPpBool(c.fullscreen, false),
        position: svpPpPick(
          c.position,
          ["top-right", "top-left", "bottom-right", "bottom-left"],
          "top-right",
        ),
        theme: svpPpPick(c.theme, ["light", "dark"], "light"),
      };
    })(),
    button: {
      text: svpPpText(btn.text, 40, ""),
      url: svpSafeUrl(typeof btn.url === "string" ? btn.url.trim() : ""),
      newTab: svpPpBool(btn.newTab, false),
      bg: svpPpColor(btn.bg, "#ffffff"),
      color: svpPpColor(btn.color, "#111111"),
    },
  };
}

function svpBannerInjectCss() {
  if (document.getElementById("svp-bn-css")) return;
  var css =
    ".svp-bn,.svp-bn *{box-sizing:border-box}" +
    // Not overflow:hidden: text that needs more room than the banner's shape
    // makes it taller instead of being cut off (the media clips itself).
    ".svp-bn{position:relative;width:100%;height:var(--svp-bn-h,560px);border-radius:var(--svp-bn-r,16px);background:#111;color:var(--svp-bn-fg,#fff);isolation:isolate;display:flex;align-items:center}" +
    "@media(max-width:767px){.svp-bn{height:var(--svp-bn-hm,440px);align-items:flex-end}}" +
    // "Follow video ratio": the player's ratio for each device (Advanced).
    ".svp-bn.svp-bn-ratio{height:auto;min-height:0;aspect-ratio:var(--svp-bn-ar-d,16/9)}" +
    "@media(min-width:768px) and (max-width:1023px){.svp-bn.svp-bn-ratio{aspect-ratio:var(--svp-bn-ar-t,16/9)}}" +
    "@media(max-width:767px){.svp-bn.svp-bn-ratio{height:auto;aspect-ratio:var(--svp-bn-ar-m,16/9)}}" +
    // The video fills the banner (cover), behind everything, and takes no taps.
    ".svp-bn-media{position:absolute;inset:0;z-index:0;overflow:hidden;border-radius:inherit;pointer-events:none;background:#111 center/cover no-repeat}" +
    ".svp-bn-media .video-loader{display:none!important}" +
    ".svp-bn-media .video-plyr-by-bplugins,.svp-bn-media [id^=audioPlayerContainer-],.svp-bn-media [id^=starVideoPlayer-],.svp-bn-media .plyr,.svp-bn-media .plyr__video-wrapper,.svp-bn-media .plyr__video-embed{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;margin:0!important;padding:0!important;border-radius:0!important;aspect-ratio:auto!important;transform:none!important;background:transparent!important}" +
    // YouTube / Vimeo: an iframe can't object-fit, so it is sized in px
    // (svpBannerMount) to cover the banner, and made twice as tall as the
    // 16:9 picture inside it, so the provider's title bar and logo sit
    // outside the banner (the same crop "Hide YouTube/Vimeo UI" uses). More
    // specific than that option's rules (top:-50%; height:200%), which pushed
    // the picture out of the banner. Not in fullscreen (.svp-bn-fs, set by
    // svpBannerMount): there the player's own fullscreen rules apply.
    ".svp-bn:not(.svp-bn-fs) .svp-bn-media .plyr:not(.plyr--fullscreen-fallback) .plyr__video-embed__container{position:absolute!important;inset:0!important;padding:0!important;transform:none!important}" +
    ".svp-bn:not(.svp-bn-fs) .svp-bn-media .plyr:not(.plyr--fullscreen-fallback) .plyr__video-embed iframe{position:absolute!important;top:50%!important;left:50%!important;width:var(--svp-bn-ifw,100%)!important;height:var(--svp-bn-ifh,100%)!important;transform:translate(-50%,-50%)!important;max-width:none!important;max-height:none!important;pointer-events:none!important}" +
    ".svp-bn-media video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;max-width:none!important}" +
    ".svp-bn:not(.svp-bn-fs) .svp-bn-media .plyr__controls,.svp-bn:not(.svp-bn-fs) .svp-bn-media .plyr__control--overlaid,.svp-bn-media .plyr__poster,.svp-bn-media .svp-pp-unmute{display:none!important}" +
    // The shade that keeps the text readable.
    ".svp-bn-shade{position:absolute;inset:0;z-index:1;border-radius:inherit;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,var(--svp-bn-ov,.35)) 0%,rgba(0,0,0,calc(var(--svp-bn-ov,.35) * .5)) 45%,rgba(0,0,0,0) 75%)}" +
    ".svp-bn-a-right .svp-bn-shade{background:linear-gradient(270deg,rgba(0,0,0,var(--svp-bn-ov,.35)) 0%,rgba(0,0,0,calc(var(--svp-bn-ov,.35) * .5)) 45%,rgba(0,0,0,0) 75%)}" +
    ".svp-bn-a-center .svp-bn-shade{background:rgba(0,0,0,var(--svp-bn-ov,.35))}" +
    "@media(max-width:767px){.svp-bn .svp-bn-shade{background:linear-gradient(0deg,rgba(0,0,0,calc(var(--svp-bn-ov,.35) + .2)) 0%,rgba(0,0,0,0) 70%)}}" +
    // The text column.
    ".svp-bn-content{position:relative;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:10px;width:min(520px,100%);padding:40px 72px;text-align:left}" +
    ".svp-bn-a-right .svp-bn-content{margin-left:auto;align-items:flex-end;text-align:right}" +
    ".svp-bn-a-center .svp-bn-content{margin:0 auto;align-items:center;text-align:center;width:min(640px,100%)}" +
    "@media(max-width:1023px){.svp-bn-content{padding:32px 40px}}" +
    "@media(max-width:767px){.svp-bn .svp-bn-content{width:100%;padding:24px 20px 28px}}" +
    ".svp-bn .svp-bn-eyebrow{margin:0;font-size:12px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;line-height:1.4;color:inherit;opacity:.9}" +
    ".svp-bn .svp-bn-title{margin:0;font-size:clamp(24px,3.2vw,36px);font-weight:700;line-height:1.15;color:inherit;text-shadow:0 1px 12px rgba(0,0,0,.25)}" +
    ".svp-bn .svp-bn-body{margin:0;font-size:15px;line-height:1.5;color:inherit;opacity:.95}" +
    ".svp-bn .svp-bn-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:6px;padding:0 22px;border-radius:999px;background:var(--svp-bn-bbg,#fff);color:var(--svp-bn-bfg,#111);font-size:14px;font-weight:600;text-decoration:none;transition:filter .15s ease}" +
    ".svp-bn .svp-bn-btn:hover{filter:brightness(.93)}" +
    ".svp-bn .svp-bn-btn:focus-visible,.svp-bn-sound:focus-visible{outline:3px solid #fff;outline-offset:2px}" +
    // The product cards, in the text column instead of over the video.
    ".svp-bn-shop{position:relative;width:min(328px,100%);margin-top:8px}" +
    // Sized by svpBannerMount (svpBannerShopSlot): it opens smoothly and then
    // holds its height, so cards coming and going never move the text.
    ".svp-bn-shop.svp-bn-shop-fit{transition:height .35s ease,margin-top .35s ease}" +
    ".svp-bn-shop:empty{display:none}" +
    ".svp-bn-shop .svp-shop{position:relative;inset:auto;z-index:auto}" +
    ".svp-bn-shop .svp-shop-cards{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:100%;flex-direction:column;overflow:visible;scroll-snap-type:none}" +
    ".svp-bn-shop .svp-shop-full .svp-shop-card{flex:none;width:100%}" +
    // Card styles in the banner column: stacked from the left whatever
    // corner the merchant picked (corners mean nothing beside the text),
    // and the plain card fills the column like the bar it replaced.
    ".svp-bn-shop .svp-shop:not(.svp-shop-full) .svp-shop-cards{align-items:flex-start;top:auto!important;bottom:auto!important;left:auto!important;right:auto!important;transform:none}" +
    ".svp-bn-shop .svp-shop-st-card:not(.svp-shop-full) .svp-shop-card,.svp-bn-shop .svp-shop-st-bar:not(.svp-shop-full) .svp-shop-card{width:100%}" +
    ".svp-bn-shop .svp-shop-st-card:not(.svp-shop-full) .svp-shop-card-title{max-width:none}" +
    ".svp-bn-shop .svp-shop-bag{display:none!important}" +
    ".svp-bn-shop .svp-shop-card-text{text-align:left}" +
    // The banner's own controls: a row of round buttons in a corner.
    ".svp-bn-ctrl{position:absolute;z-index:3;display:flex;gap:8px}" +
    ".svp-bn-cp-top-right{top:16px;right:16px}.svp-bn-cp-top-left{top:16px;left:16px}" +
    ".svp-bn-cp-bottom-right{bottom:16px;right:16px}.svp-bn-cp-bottom-left{bottom:16px;left:16px}" +
    ".svp-bn .svp-bn-cbtn{all:unset;box-sizing:border-box;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s ease}" +
    ".svp-bn-ct-light .svp-bn-cbtn{background:rgba(255,255,255,.9);color:#111;box-shadow:0 2px 8px rgba(0,0,0,.2)}" +
    ".svp-bn-ct-light .svp-bn-cbtn:hover{background:#fff}" +
    ".svp-bn-ct-dark .svp-bn-cbtn{background:rgba(0,0,0,.45);color:#fff;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}" +
    ".svp-bn-ct-dark .svp-bn-cbtn:hover{background:rgba(0,0,0,.65)}" +
    ".svp-bn .svp-bn-cbtn svg{width:18px;height:18px;fill:currentColor;stroke:none}" +
    ".svp-bn .svp-bn-cbtn:focus-visible{outline:3px solid #fff;outline-offset:2px}" +
    // Fullscreen: the player as usual, with its own controls (and its
    // fullscreen button to leave). Plyr marks only the CSS fallback with a
    // class (native fullscreen is just :fullscreen), so svpBannerMount puts
    // .svp-bn-fs on the banner while either is on.
    ".svp-bn.svp-bn-fs .svp-bn-media{pointer-events:auto;overflow:visible;z-index:4}" +
    ".svp-bn.svp-bn-fs .svp-bn-media .plyr,.svp-bn.svp-bn-fs .svp-bn-media .plyr *{pointer-events:auto}" +
    ".svp-bn.svp-bn-fs .svp-bn-media .plyr{background:#000!important}" +
    ".svp-bn.svp-bn-fs .svp-bn-media .plyr.plyr--fullscreen-fallback{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;z-index:2147483647!important}" +
    ".svp-bn.svp-bn-fs .svp-bn-media .plyr__controls{display:flex!important}" +
    ".svp-bn.svp-bn-fs .svp-bn-media video{object-fit:contain!important}" +
    ".svp-bn.svp-bn-fs .svp-bn-ctrl{visibility:hidden}";
  var s = document.createElement("style");
  s.id = "svp-bn-css";
  s.textContent = css;
  document.head.appendChild(s);
}

// Draws the banner in place of the player. The video itself is a second
// player element inside it (data-svp-banner-media), built by the usual
// renderer from the same cached settings and reshaped by
// svpBannerPrepareInline.
function svpBannerMount(el, data) {
  if (
    el.hasAttribute("data-svp-inline") ||
    el.hasAttribute("data-svp-no-popup") ||
    el.hasAttribute("data-svp-banner-media")
  )
    return false;
  var cfg = svpBannerConfig(data);
  if (!cfg) return false;
  svpBannerInjectCss();

  var root = document.createElement("div");
  root.className =
    "svp-bn svp-bn-a-" +
    cfg.align +
    (cfg.size === "ratio" ? " svp-bn-ratio" : "");
  // The player's video ratio for each device (Customize → Advanced).
  var bnStyles = data.styles || {};
  if (typeof bnStyles === "string") {
    try {
      bnStyles = JSON.parse(bnStyles) || {};
    } catch (e) {
      bnStyles = {};
    }
  }
  var vr = (bnStyles.videoRatio && bnStyles.videoRatio.devices) || {};
  [
    ["desktop", "d"],
    ["tablet", "t"],
    ["mobile", "m"],
  ].forEach(function (dv) {
    var v = (vr[dv[0]] && vr[dv[0]].values) || [];
    var w = svpPpNum(v[0], 1, 100, 16);
    var h = svpPpNum(v[1], 1, 100, 9);
    root.style.setProperty("--svp-bn-ar-" + dv[1], w + " / " + h);
  });
  root.style.setProperty("--svp-bn-h", cfg.height + "px");
  root.style.setProperty("--svp-bn-hm", cfg.mobileHeight + "px");
  root.style.setProperty("--svp-bn-r", cfg.radius + "px");
  root.style.setProperty("--svp-bn-ov", String(cfg.overlay / 100));
  root.style.setProperty("--svp-bn-fg", cfg.textColor);
  root.style.setProperty("--svp-bn-bbg", cfg.button.bg);
  root.style.setProperty("--svp-bn-bfg", cfg.button.color);
  var label = cfg.title || data.title || svpT("video");
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", label);
  root.innerHTML =
    '<div class="svp-bn-media"></div>' +
    '<div class="svp-bn-shade"></div>' +
    '<div class="svp-bn-content">' +
    (cfg.eyebrow
      ? '<p class="svp-bn-eyebrow">' + svpEsc(cfg.eyebrow) + "</p>"
      : "") +
    (cfg.title
      ? '<h2 class="svp-bn-title">' + svpEsc(cfg.title) + "</h2>"
      : "") +
    (cfg.body ? '<p class="svp-bn-body">' + svpEsc(cfg.body) + "</p>" : "") +
    (cfg.button.text && cfg.button.url
      ? '<a class="svp-bn-btn" href="' +
        svpEsc(cfg.button.url) +
        '"' +
        (cfg.button.newTab ? ' target="_blank" rel="noopener"' : "") +
        ">" +
        svpEsc(cfg.button.text) +
        "</a>"
      : "") +
    '<div class="svp-bn-shop"></div>' +
    "</div>" +
    (function () {
      var c = cfg.controls;
      var btns =
        (c.play
          ? '<button type="button" class="svp-bn-cbtn svp-bn-play"></button>'
          : "") +
        (c.sound
          ? '<button type="button" class="svp-bn-cbtn svp-bn-sound" aria-pressed="false"></button>'
          : "") +
        (c.fullscreen
          ? '<button type="button" class="svp-bn-cbtn svp-bn-fs" aria-label="' +
            svpEsc(svpT("plyr_enter_fullscreen")) +
            '">' +
            SVP_PP_ICON.fs +
            "</button>"
          : "");
      return btns
        ? '<div class="svp-bn-ctrl svp-bn-cp-' +
            c.position +
            " svp-bn-ct-" +
            c.theme +
            '">' +
            btns +
            "</div>"
        : "";
    })();

  var media = root.querySelector(".svp-bn-media");
  // The poster shows until the video is playing.
  if (data.poster)
    media.style.backgroundImage = 'url("' + svpSafeUrl(data.poster) + '")';
  var ph = document.createElement("div");
  ph.className = "video-plyr-by-bplugins";
  ph.setAttribute("data-id", data.id);
  ph.setAttribute("data-svp-banner-media", "1");
  ph.setAttribute("data-svp-no-popup", "1");
  ["data-svp-locale", "data-svp-i18n"].forEach(function (a) {
    if (el.hasAttribute(a)) ph.setAttribute(a, el.getAttribute(a));
  });
  media.appendChild(ph);

  el.innerHTML = "";
  el.classList.add("svp-bn-host");
  el.appendChild(root);
  // Build the video element (settings are cached: no second request).
  setTimeout(function () {
    window.svpRefresh();
  }, 0);

  // The cover size for YouTube / Vimeo (an iframe can't object-fit): the
  // 16:9 picture as wide as needed to cover the banner, in an iframe twice
  // its height (see the CSS).
  var size = function () {
    var w = root.clientWidth || 0;
    var h = root.clientHeight || 0;
    var pw = Math.ceil(Math.max(w, (h * 16) / 9));
    root.style.setProperty("--svp-bn-ifw", pw + "px");
    root.style.setProperty("--svp-bn-ifh", Math.ceil(pw * 1.125) + "px");
  };
  size();
  if (typeof ResizeObserver === "function")
    new ResizeObserver(size).observe(root);

  var sound = root.querySelector(".svp-bn-sound");
  var playBtn = root.querySelector(".svp-bn-play");
  var fsBtn = root.querySelector(".svp-bn-fs");
  var player = null;
  // The shopper paused: the banner doesn't start the video again by itself.
  var held = false;
  var paint = function () {
    if (sound) {
      var muted = !player || player.muted || !player.volume;
      sound.innerHTML = muted ? SVP_PP_ICON.muted : SVP_PP_ICON.sound;
      sound.setAttribute(
        "aria-label",
        svpT(muted ? "plyr_unmute" : "plyr_mute"),
      );
      sound.setAttribute("aria-pressed", muted ? "false" : "true");
    }
    if (playBtn) {
      var playing = !!player && !player.paused;
      playBtn.innerHTML = playing ? SVP_PP_ICON.pause : SVP_PP_ICON.resume;
      playBtn.setAttribute(
        "aria-label",
        svpT(playing ? "plyr_pause" : "plyr_play"),
      );
    }
  };
  paint();
  if (playBtn)
    playBtn.addEventListener("click", function () {
      if (!player) return;
      try {
        if (player.paused) {
          held = false;
          var r = player.play();
          if (r && r.catch) r.catch(function () {});
        } else {
          held = true;
          player.pause();
        }
      } catch (e) {}
      paint();
    });
  if (fsBtn)
    fsBtn.addEventListener("click", function () {
      if (!player || !player.fullscreen) return;
      try {
        // Full screen keeps the sound as the shopper had it (muted unless
        // they turned it on): it no longer switches the sound on by itself.
        // The player's own volume control is there to unmute.
        held = false;
        player.fullscreen.enter();
        var r = player.play();
        if (r && r.catch) r.catch(function () {});
      } catch (e) {}
      paint();
    });
  if (sound)
    sound.addEventListener("click", function () {
      if (!player) return;
      try {
        var muted = player.muted || !player.volume;
        player.muted = !muted;
        if (muted && !player.volume) player.volume = 1;
        var r = player.play();
        if (r && r.catch) r.catch(function () {});
      } catch (e) {}
      paint();
    });

  // Wait for the renderer to build the video, then start it muted (the only
  // way browsers let a video start by itself) and add the product cards.
  var tries = 0;
  var find = function () {
    if (!root.isConnected) return;
    var nodes = media.querySelectorAll("*");
    for (var i = 0; i < nodes.length; i++) {
      var p = nodes[i].plyr || nodes[i].__svpPlyr;
      if (p) {
        player = p;
        break;
      }
    }
    if (!player) {
      if (++tries < 75) setTimeout(find, 200);
      return;
    }
    try {
      player.muted = true;
      player.loop = true;
      player.on("volumechange", paint);
      player.on("play", paint);
      player.on("pause", paint);
      // Fullscreen shows the player's own controls (see the CSS).
      player.on("enterfullscreen", function () {
        root.classList.add("svp-bn-fs");
      });
      player.on("exitfullscreen", function () {
        root.classList.remove("svp-bn-fs");
        // Back to a background: silent again, and playing unless paused.
        try {
          player.muted = true;
        } catch (e) {}
        paint();
      });
      player.on("playing", function () {
        media.style.backgroundImage = "";
        paint();
      });
      var start = function () {
        if (held) return;
        try {
          var r = player.play();
          if (r && r.catch) r.catch(function () {});
        } catch (e) {}
      };
      player.on("ready", start);
      start();
      // Embeds can ignore the first play() while they load.
      setTimeout(function () {
        if (player && !player.playing) start();
      }, 1500);
    } catch (e) {}
    paint();
    if (cfg.showProducts) {
      // Cards only: a hotspot marks a spot in the frame, which means nothing
      // beside the text.
      var shopData = { id: data.id, data: {} };
      Object.keys(data.data || {}).forEach(function (k) {
        shopData.data[k] = data.data[k];
      });
      var s = shopData.data.shoppable;
      if (s && typeof s === "object") {
        var copy = {};
        Object.keys(s).forEach(function (k) {
          copy[k] = s[k];
        });
        copy.layout = "card";
        // Stacked under the text: a corner or bar position means nothing
        // here (and the full-width bar would override the card style).
        copy.position = "bottom-left";
        shopData.data.shoppable = copy;
      }
      var slot = root.querySelector(".svp-bn-shop");
      svpBannerShopSlot(root, slot);
      svpShopAttach(player, shopData, "", slot);
    }
  };
  setTimeout(find, 0);
  return true;
}

// The banner's product slot sits in the text column, which is centred (or,
// on a phone, pinned to the bottom). Cards appear when their products load
// and come and go with their timing, and each change of the column's height
// moved the whole text block: the banner "jumped". Here the slot's height is
// set in px and animated instead: it opens smoothly to fit the cards, then
// never shrinks while the banner is up, so later cards only fade in and out
// in space already there. A change of the banner's width (rotation, resize)
// lets it measure again from scratch.
function svpBannerShopSlot(root, slot) {
  if (!slot || slot.__svpFit) return;
  slot.__svpFit = true;
  slot.classList.add("svp-bn-shop-fit");
  // Closed: no height, and the column's 10px gap taken back, so nothing
  // shifts until there is a card to show.
  slot.style.height = "0px";
  slot.style.marginTop = "-10px";
  var tallest = 0;
  var width = root.clientWidth;
  var fit = function () {
    if (!root.isConnected) return;
    var cards = slot.querySelector(".svp-shop-cards");
    if (!cards) return;
    if (root.clientWidth !== width) {
      width = root.clientWidth;
      tallest = 0;
    }
    var h = Math.ceil(cards.scrollHeight);
    if (h > tallest) {
      tallest = h;
      slot.style.height = h + "px";
      slot.style.marginTop = "";
    } else if (!tallest) {
      slot.style.height = "0px";
      slot.style.marginTop = "-10px";
    }
  };
  if (typeof ResizeObserver === "function") {
    var ro = new ResizeObserver(fit);
    ro.observe(root);
    // The cards box exists once svpShopAttach has run (right after this).
    setTimeout(function () {
      var cards = slot.querySelector(".svp-shop-cards");
      if (cards) ro.observe(cards);
      fit();
    }, 0);
  } else {
    // No ResizeObserver: leave the slot to size itself as before.
    slot.classList.remove("svp-bn-shop-fit");
    slot.style.height = "";
    slot.style.marginTop = "";
  }
}

// The banner's own video: the player record reshaped to fill the banner as a
// silent, looping background (no controls, no popup, no product layer of its
// own: the banner shows the products beside the text).
function svpBannerPrepareInline(data) {
  var d = {};
  Object.keys(data.data || {}).forEach(function (k) {
    d[k] = data.data[k];
  });
  delete d.popup;
  delete d.banner;
  delete d.shoppable;
  delete d.overlay;
  delete d.watermark;
  data.data = d;
  var zero = { values: [0, 0, 0, 0], unit: "px" };
  var four = function (v) {
    return { devices: { desktop: v, tablet: v, mobile: v } };
  };
  var srcSt = data.styles || {};
  if (typeof srcSt === "string") {
    try {
      srcSt = JSON.parse(srcSt) || {};
    } catch (e) {
      srcSt = {};
    }
  }
  var st = {};
  Object.keys(srcSt).forEach(function (k) {
    st[k] = srcSt[k];
  });
  st.width = "100%";
  delete st.dimension;
  st.margin = four(zero);
  st.padding = four(zero);
  st.borderRadius = four(zero);
  st.videoRatio = four({ values: [16, 9], unit: "ratio" });
  data.styles = st;
  var o = {};
  var srcOpts = data.options || {};
  if (typeof srcOpts === "string") {
    try {
      srcOpts = JSON.parse(srcOpts) || {};
    } catch (e) {
      srcOpts = {};
    }
  }
  Object.keys(srcOpts).forEach(function (k) {
    o[k] = srcOpts[k];
  });
  o.muted = true;
  o.hideEmbedUi = true;
  data.options = o;
  data.autoPlay = true;
  data.repeat = true;
  data.resetOnEnd = false;
  // The controls only show in fullscreen (the banner's fullscreen button),
  // where the shopper needs at least these, and the fullscreen button to
  // leave again: added to whatever the merchant picked.
  var need = function (c) {
    if (typeof c === "string") {
      try {
        c = JSON.parse(c);
      } catch (e) {
        c = null;
      }
    }
    var out = {};
    if (c && typeof c === "object")
      Object.keys(c).forEach(function (k) {
        out[k] = c[k];
      });
    out.play = true;
    out.progress = true;
    out.muted = true;
    out.fullscreen = true;
    return out;
  };
  data.controls = need(data.controls);
  if (d.controlsByDevice && typeof d.controlsByDevice === "object") {
    var cbd = {};
    Object.keys(d.controlsByDevice).forEach(function (k) {
      cbd[k] = need(d.controlsByDevice[k]);
    });
    d.controlsByDevice = cbd;
  }
  return data;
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
// The block's wrappers are stretched to the full width, so a theme's flex or
// grid container can't shrink the player to its content. But width:100% on an
// element with side padding (content-box), borders or margins makes it WIDER
// than its container, and on a phone the whole page then scrolls sideways.
// Such an element already fills its container, so it's left alone, as are
// <body> and <html>.
function svpFillWidth(node) {
  if (!node || node === document.body || node === document.documentElement)
    return;
  // Fill the container, as always. Measured AFTER width:100% so auto margins
  // (which collapse to 0 at full width) don't count — only real side margins,
  // or content-box padding/borders, which would push the element wider than
  // its container (sideways scroll on phones), are taken back off.
  node.style.width = "100%";
  try {
    var cs = getComputedStyle(node);
    var px = function (v) {
      return parseFloat(v) || 0;
    };
    var extra =
      px(cs.marginLeft) +
      px(cs.marginRight) +
      (cs.boxSizing === "border-box"
        ? 0
        : px(cs.paddingLeft) +
          px(cs.paddingRight) +
          px(cs.borderLeftWidth) +
          px(cs.borderRightWidth));
    if (extra > 0.5)
      node.style.width = "calc(100% - " + Math.ceil(extra) + "px)";
  } catch (e) {}
}

// ── Shape-matched skeleton loader ────────────────────────────────────────
// The loader used to be one 16:9 player for every block, so a grid, a
// carousel, a popup button or a banner "jumped" when the real thing arrived.
// The block's shape is only known once its settings are fetched, so it is
// remembered per player id (localStorage, plus this page's settings cache)
// and the NEXT load draws a skeleton of that shape straight away: the right
// ratio and width per device, the grid's columns and tiles, a carousel row,
// a button, a thumbnail, story bubbles or a banner. Unknown players (first
// visit, storage blocked) keep the classic 16:9 skeleton.
var SVP_SK_KEY = "svp-skel:";
var SVP_SK_VER = 1;
var SVP_SK_DEVS = ["d", "t", "m"];

function svpSkCssLen(v) {
  var s = String(v == null ? "" : v).trim();
  return /^\d+(\.\d+)?(px|%|rem|em|vw)$/.test(s) ? s : "";
}
function svpSkRatio(s) {
  var p = String(s || "").split("/");
  var w = parseFloat(p[0]),
    h = parseFloat(p[1]);
  return w > 0 && h > 0 ? w + "/" + h : "16/9";
}
// The block width per device, as the renderer computes it.
function svpSkWidth(data, dev) {
  var st = (data && data.styles) || {};
  var dd = st.dimension && st.dimension.devices;
  var v =
    dd && dd[dev] && dd[dev].values
      ? dd[dev].values[1] + (dd[dev].unit || "")
      : st.width;
  return svpSkCssLen(v) || "100%";
}
function svpSkPerDevice(fn) {
  var out = {};
  [
    ["d", "desktop"],
    ["t", "tablet"],
    ["m", "mobile"],
  ].forEach(function (p) {
    out[p[0]] = fn(p[1]);
  });
  return out;
}

// A small, plain description of what this block will render. null = nothing
// worth remembering (a player inside a popup dialog or a banner).
function svpSkelShape(el, data, origUrl) {
  if (!data || !el) return null;
  if (
    el.hasAttribute("data-svp-inline") ||
    el.hasAttribute("data-svp-banner-media")
  )
    return null;
  var d = data.data || {};
  var noPopup = el.hasAttribute("data-svp-no-popup");
  var isMulti = !!(
    data.isMultiplePlayer ||
    d.isMultiplePlayer ||
    d.playerType === "multiple"
  );
  var ratios = svpSkPerDevice(function (dev) {
    return svpSkRatio(svpRatio(data, dev));
  });
  var widths = svpSkPerDevice(function (dev) {
    return svpSkWidth(data, dev);
  });

  if (!noPopup) {
    var bn = svpBannerConfig(data);
    if (bn) {
      return {
        k: "banner",
        r: ratios,
        h: bn.size === "height" ? { d: bn.height, m: bn.mobileHeight } : null,
        br: bn.radius,
      };
    }
  }

  var cfg = !noPopup && svpPopupAllowed() ? svpPopupConfig(data) : null;
  if (cfg) {
    var t = cfg.trigger;
    if (t.type === "selector") return { k: "none" };
    if (t.type === "button") {
      return {
        k: "button",
        a: t.align,
        br: t.buttonRadius,
        tl: (t.buttonText || svpT("watch_video")).length,
      };
    }
    if (isMulti && t.view === "stories") {
      var items = d.items || d.multiItems || data.multiItems || [];
      var st = (d.gridSettings && d.gridSettings.stories) || {};
      return {
        k: "bubbles",
        n: Math.max(1, Math.min(items.length || 4, 10)),
        bs: t.bubbleSize,
        a: t.align,
        lb: t.bubbleLabels,
        wrap: st.layout === "wrap",
      };
    }
    if (!isMulti) {
      var sh = svpPopupShape(cfg, origUrl || data.url, data.videoType, data);
      return {
        k: "thumb",
        r: { d: sh[0] + "/" + sh[1] },
        mw: t.thumbnailMaxWidth,
        br: t.thumbnailRadius,
        a: t.align,
      };
    }
    // A grid player opening from its thumbnails keeps its real grid: below.
  }

  if (isMulti) {
    var gs = d.gridSettings || data.gridSettings || {};
    var list = d.items || d.multiItems || data.multiItems || [];
    var mode =
      gs.viewMode === "carousel" || gs.viewMode === "slider"
        ? gs.viewMode
        : "grid";
    var cols = gs.columns || {};
    var c =
      mode === "slider"
        ? { d: 1, t: 1, m: 1 }
        : {
            d: svpPpNum(cols.desktop, 1, 8, 3),
            t: svpPpNum(cols.tablet, 1, 8, 2),
            m: svpPpNum(cols.mobile, 1, 6, 1),
          };
    return {
      k: mode === "grid" ? "grid" : "row",
      r: ratios,
      w: widths,
      c: c,
      g: svpPpNum(gs.gap, 0, 120, 16),
      n: Math.max(1, Math.min(list.length || c.d, 12)),
    };
  }

  return { k: "single", r: ratios, w: widths };
}

// A hero background never shows the popup trigger, so it is remembered apart.
function svpSkelKey(el, id) {
  return id + (el && el.hasAttribute("data-svp-no-popup") ? ":np" : "");
}
window.__svpSkelMem = window.__svpSkelMem || {};
function svpSkelRead(id) {
  if (!id) return null;
  // Already worked out on this page (SPA navigation, the same player twice).
  if (window.__svpSkelMem[id]) return window.__svpSkelMem[id];
  try {
    var raw = window.localStorage && localStorage.getItem(SVP_SK_KEY + id);
    if (!raw) return null;
    var o = JSON.parse(raw);
    return o && o.v === SVP_SK_VER && o.s && o.s.k ? o.s : null;
  } catch (e) {
    return null;
  }
}
function svpSkelRemember(el, data, origUrl, id) {
  try {
    var s = svpSkelShape(el, data, origUrl);
    if (!s) return;
    window.__svpSkelMem[id] = s;
    var raw = JSON.stringify({ v: SVP_SK_VER, s: s });
    var key = SVP_SK_KEY + id;
    if (window.localStorage && localStorage.getItem(key) !== raw) {
      localStorage.setItem(key, raw);
    }
  } catch (e) {}
}

function svpSkelInjectCss() {
  if (document.getElementById("svp-sk-css")) return;
  var css =
    ".svp-sk{box-sizing:border-box;padding:0!important;margin:0 auto;max-width:100%;" +
    "width:var(--skw-d,100%);--skr:var(--skr-d,16/9);--skc:var(--skc-d,1);--skh:var(--skh-d,auto)}" +
    "@media(min-width:768px) and (max-width:1023px){.svp-sk{width:var(--skw-t,var(--skw-d,100%));" +
    "--skr:var(--skr-t,var(--skr-d,16/9));--skc:var(--skc-t,var(--skc-d,1))}}" +
    "@media(max-width:767px){.svp-sk{width:var(--skw-m,var(--skw-d,100%));" +
    "--skr:var(--skr-m,var(--skr-d,16/9));--skc:var(--skc-m,var(--skc-d,1));--skh:var(--skh-m,var(--skh-d,auto))}}" +
    ".svp-sk *{box-sizing:border-box}" +
    ".svp-sk .vl-media{aspect-ratio:var(--skr)}" +
    ".svp-sk-tile.vl-media{border-radius:10px}" +
    ".svp-sk-tile .vl-play-btn{width:48px;height:48px}" +
    ".svp-sk-grid{display:grid;grid-template-columns:repeat(var(--skc),minmax(0,1fr));gap:var(--skg,16px)}" +
    ".svp-sk-row{display:flex;gap:var(--skg,16px);overflow:hidden}" +
    ".svp-sk-row>.vl-media{flex:0 0 calc((100% - (var(--skc) - 1) * var(--skg,16px)) / var(--skc))}" +
    ".svp-sk-line{display:flex;align-items:center;gap:12px}" +
    ".svp-sk-a-left{justify-content:flex-start}.svp-sk-a-center{justify-content:center}.svp-sk-a-right{justify-content:flex-end}" +
    ".svp-sk-btn{display:block!important;height:48px;max-width:100%;border-radius:var(--skbr,8px)}" +
    ".svp-sk-thumb.vl-media{width:100%;max-width:var(--skmw,720px);border-radius:var(--skbr,12px)}" +
    ".svp-sk-bubs{display:flex;gap:14px;overflow:hidden;padding:4px 0}" +
    ".svp-sk-bubs.svp-sk-wrap{flex-wrap:wrap}" +
    ".svp-sk-bub{flex:none;display:flex;flex-direction:column;align-items:center;gap:6px}" +
    ".svp-sk-bub>.skel:first-child{display:block!important;width:var(--skbs,80px);height:var(--skbs,80px);border-radius:50%}" +
    ".svp-sk-bub>.skel+.skel{display:block!important;width:calc(var(--skbs,80px) * .7);height:10px;border-radius:4px}" +
    ".svp-sk-banner.vl-media{border-radius:var(--skbr,16px)}" +
    ".svp-sk-banner.svp-sk-fixed{aspect-ratio:auto!important;height:var(--skh)}";
  var tag = document.createElement("style");
  tag.id = "svp-sk-css";
  tag.textContent = css;
  (document.head || document.documentElement).appendChild(tag);
}

var SVP_SK_PLAYER_INNER =
  '<div class="vl-play"><div class="vl-play-btn skel" aria-hidden="true"></div></div>' +
  '<div class="vl-controls" aria-hidden="true"><div class="vl-row">' +
  '<div class="vl-left"><span class="ico skel"></span><div class="vl-progress skel"></div></div>' +
  '<div class="vl-right"><div class="vl-time skel"></div><span class="ico skel"></span>' +
  '<span class="ico skel"></span><span class="ico skel"></span></div></div></div>';

// The loader's HTML: shaped when this player's shape is known, the classic
// 16:9 player otherwise.
function svpSkelHtml(id) {
  var label = svpEsc(svpT("loading_video"));
  var s = svpSkelRead(id);
  var open =
    '<div class="video-loader" aria-busy="true" aria-label="' + label + '">';
  if (!s) {
    return (
      '<div class="wrapper">' +
      open +
      '<div class="vl-media">' +
      SVP_SK_PLAYER_INNER +
      "</div></div></div>"
    );
  }
  svpSkelInjectCss();
  var vars = [];
  var setDev = function (name, obj, check) {
    if (!obj) return;
    SVP_SK_DEVS.forEach(function (k) {
      var v = obj[k] != null ? check(obj[k]) : "";
      if (v !== "") vars.push("--" + name + "-" + k + ":" + v);
    });
  };
  var num = function (min, max, unit) {
    return function (v) {
      var n = Number(v);
      return isFinite(n) ? Math.min(max, Math.max(min, n)) + (unit || "") : "";
    };
  };
  var ratio = function (v) {
    return /^\d+(\.\d+)?\/\d+(\.\d+)?$/.test(String(v)) ? String(v) : "";
  };
  setDev("skr", s.r, ratio);
  setDev("skw", s.w, svpSkCssLen);
  setDev("skc", s.c, num(1, 8));
  setDev("skh", s.h, num(100, 1200, "px"));
  if (s.g != null) vars.push("--skg:" + num(0, 120, "px")(s.g));
  if (s.br != null) vars.push("--skbr:" + num(0, 60, "px")(s.br));
  if (s.mw != null) vars.push("--skmw:" + num(100, 1600, "px")(s.mw));
  if (s.bs != null) vars.push("--skbs:" + num(40, 160, "px")(s.bs));
  var align =
    "svp-sk-a-" + (["left", "right"].indexOf(s.a) > -1 ? s.a : "center");
  var n = Math.max(1, Math.min(Number(s.n) || 1, 12));
  var body = "";
  var repeat = function (html, count) {
    var out = "";
    for (var i = 0; i < count; i++) out += html;
    return out;
  };
  var tile =
    '<div class="vl-media svp-sk-tile"><div class="vl-play"><div class="vl-play-btn skel" aria-hidden="true"></div></div></div>';

  switch (s.k) {
    case "none":
      return (
        '<div class="wrapper svp-sk" style="display:none">' +
        open +
        "</div></div>"
      );
    case "button":
      var bw = Math.min(360, Math.max(120, 64 + (Number(s.tl) || 11) * 9));
      body =
        '<div class="svp-sk-line ' +
        align +
        '"><span class="skel svp-sk-btn" style="width:' +
        bw +
        'px"></span></div>';
      break;
    case "thumb":
      body =
        '<div class="svp-sk-line ' +
        align +
        '"><div class="vl-media svp-sk-thumb">' +
        '<div class="vl-play"><div class="vl-play-btn skel" aria-hidden="true"></div></div></div></div>';
      break;
    case "bubbles":
      var bub =
        '<div class="svp-sk-bub"><span class="skel"></span>' +
        (s.lb === false ? "" : '<span class="skel"></span>') +
        "</div>";
      body =
        '<div class="svp-sk-bubs ' +
        align +
        (s.wrap ? " svp-sk-wrap" : "") +
        '">' +
        repeat(bub, Math.min(n, 10)) +
        "</div>";
      break;
    case "banner":
      body =
        '<div class="vl-media svp-sk-banner' +
        (s.h ? " svp-sk-fixed" : "") +
        '"></div>';
      break;
    case "grid":
      body = '<div class="svp-sk-grid">' + repeat(tile, n) + "</div>";
      break;
    case "row":
      body =
        '<div class="svp-sk-row">' + repeat(tile, Math.min(n, 8)) + "</div>";
      break;
    default:
      body = '<div class="vl-media">' + SVP_SK_PLAYER_INNER + "</div>";
  }
  return (
    '<div class="wrapper svp-sk svp-sk--' +
    s.k +
    '" style="' +
    vars.join(";") +
    '">' +
    open +
    body +
    "</div></div>"
  );
}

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
      svpFillWidth(el.parentElement);
      const parent = el.parentElement?.parentElement;
      // Shaped like this block last rendered, when that is known.
      // A player inside a popup / lightbox or a banner is never shaped like
      // the block on the page (that may be a button or a thumbnail): it gets
      // the plain loader, which the dialog restyles as a spinner.
      el.innerHTML = svpSkelHtml(
        el.hasAttribute("data-svp-inline") ||
          el.hasAttribute("data-svp-banner-media")
          ? ""
          : svpSkelKey(el, svpSafeId(el.getAttribute("data-id"))),
      );
      svpFillWidth(parent);
    });

    Array.from(videoPlyrElement).map((item) => {
      const id = svpSafeId(item.getAttribute("data-id"));
      ids.push(id);
    });

    // Cached per id (see svpFetchSettings), so a popup opening the same
    // player again doesn't refetch.
    svpFetchSettings(ids)
      .then((datas) => {
        if (datas?.data?.length > 0) {
          Array.from(videoPlyrElement).map((item, __svpLocal) => {
            // Unique across refreshes — see svpOffset above.
            const index = __svpLocal + svpOffset;

            const id = svpSafeId(item.getAttribute("data-id"));
            ids.push(id);

            // Cleaned once here; everything below reads the cleaned copy.
            // Then the merchant's text is swapped for the shopper's language.
            const data = svpUnlockedRecord(
              svpLocalizeVideo(
                svpCleanVideo(datas?.data?.find((item) => item.id == id)),
              ),
            );

            // Do this BEFORE any provider detection below — those checks look for
            // "https://player.vimeo.com/video", so a plain vimeo.com link would
            // otherwise be treated as an HTML5 file and never play.
            // The URL as saved: the popup needs to see "/shorts/" before
            // normalising rewrites it.
            const svpOrigUrl = data?.url || "";
            // Remember this block's shape so its next loader matches it.
            svpSkelRemember(item, data, svpOrigUrl, svpSkelKey(item, id));
            if (data?.url) {
              data.url = svpNormalizeYouTubeUrl(svpNormalizeVimeoUrl(data.url));
            }

            // Popup & Lightbox: either render a trigger here instead of the
            // player, or (inside the dialog) reshape the record to fill it.
            // Video banner: the banner is drawn here, and its own video
            // element (inside it) is reshaped into the background.
            if (data && item.hasAttribute("data-svp-banner-media")) {
              svpBannerPrepareInline(data);
            } else if (data && item.hasAttribute("data-svp-inline")) {
              svpPopupPrepareInline(data, item);
            } else if (data && svpBannerMount(item, data)) {
              return;
            } else if (data && svpPopupMount(item, data, svpOrigUrl)) {
              return;
            }

            // Instagram imports play in Instagram's own embed; none of the
            // Plyr setup below applies. (A password-protected player arrives
            // without a url, so it still shows the password screen first.) A
            // popup's inline player falls through to here after being reshaped.
            // One item of a multiple player opened in the popup is a single video.
            const oneVideo =
              !data?.data?.items?.length || item.hasAttribute("data-svp-item");
            if (data && oneVideo && svpRenderInstagram(item, data, id)) {
              return;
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
                /youtube\.com|youtu\.be|vimeo\.com|tiktok\.com/i.test(data?.url || "");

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
                // Stories normally open in the story viewer (svpPopupMount).
                // Where it can't — the iframe embed, the hero background —
                // the videos play inline as a grid.
                const viewMode =
                  !gridSettings?.viewMode || gridSettings.viewMode === "stories"
                    ? "grid"
                    : gridSettings.viewMode;
                const columnsDesktop = gridSettings?.columns?.desktop || 3;
                const columnsTablet = gridSettings?.columns?.tablet || 2;
                const columnsMobile = gridSettings?.columns?.mobile || 1;
                const gap = gridSettings?.gap || 16;
                // Grid view only: standard, masonry, featured or mosaic.
                const gridLayout =
                  viewMode === "grid" &&
                  ["masonry", "featured", "mosaic"].includes(
                    gridSettings?.gridLayout,
                  )
                    ? gridSettings.gridLayout
                    : "standard";
                // Carousel view only: standard, peek, center or coverflow.
                const carouselStyle =
                  viewMode === "carousel" &&
                  SVP_CAROUSEL_STYLES.includes(gridSettings?.carouselStyle)
                    ? gridSettings.carouselStyle
                    : "standard";
                const carouselCentred = svpCarouselCentred(carouselStyle);
                // How carousel videos start, and when their shoppable
                // products show (app/utils/popupSettings.js CAROUSEL_PLAY).
                // Grid, carousel and slider: click, the active video, hover,
                // or every video in view ("all").
                const carouselPlay = ["active", "hover", "all"].includes(
                  gridSettings?.carouselPlay,
                )
                  ? gridSettings.carouselPlay
                  : "click";
                // Carousel / slider motion: slide (eased at the chosen
                // speed), auto scroll (marquee) or fade.
                const rowView =
                  viewMode === "carousel" || viewMode === "slider";
                const slideEffect =
                  rowView &&
                  ["marquee", "fade"].includes(gridSettings?.slideEffect)
                    ? gridSettings.slideEffect
                    : "slide";
                const slideSpeed = ["slow", "fast"].includes(
                  gridSettings?.slideSpeed,
                )
                  ? gridSettings.slideSpeed
                  : "normal";
                const marquee = slideEffect === "marquee";
                const carouselProducts =
                  gridSettings?.carouselProducts === "always"
                    ? "always"
                    : "playing";
                // Infinite loop (carousel only): needs enough videos to keep
                // tiles on both sides of the ones in view.
                const carouselLoopWanted =
                  viewMode === "carousel" &&
                  gridSettings?.carouselLoop === true &&
                  !marquee;
                // Arrows and dots of a carousel / slider (svpNavConfig).
                const navCfg = svpNavConfig(gridSettings?.nav);
                // Old players keep the tile sizing and arrows/dots they went
                // live with — until the merchant picks a non-standard layout
                // or changes a nav option (both need the new CSS).
                const svpNewPlayer = svpIsNewPlayer(data);
                const legacyTiles =
                  !svpNewPlayer &&
                  gridLayout === "standard" &&
                  carouselStyle === "standard";
                const legacyNav =
                  !svpNewPlayer &&
                  JSON.stringify(navCfg) === JSON.stringify(svpNavConfig({}));
                // Auto scroll moves by itself: no page-at-a-time autoplay.
                const autoplay = (gridSettings?.autoplay || false) && !marquee;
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
            /* Carousel "products with the playing video": the other tiles'
               product cards / hotspots fade out. */
            .multi-player-item-${id} .svp-shop { transition: opacity .25s ease, visibility .25s ease; }
            .multi-player-item-${id}.svp-cp-off .svp-shop { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; }
            .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsDesktop}% - ${((columnsDesktop - 1) * gap) / columnsDesktop}px); }
            @media (min-width: 768px) and (max-width: 1023px) {
               .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsTablet}% - ${((columnsTablet - 1) * gap) / columnsTablet}px); }
            }
            @media (max-width: 767px) {
               .multi-player-track-${id}.carousel-view > .multi-player-item-${id} { flex: 0 0 calc(${100 / columnsMobile}% - ${((columnsMobile - 1) * gap) / columnsMobile}px); }
            }
            .multi-player-track-${id}.slider-view > .multi-player-item-${id} { flex: 0 0 100%; }
            
            /* Arrows and dots: gridSettings.nav (svpNavCss). Auto scroll has none. */
            ${viewMode === "carousel" || viewMode === "slider" ? svpNavCss(".multi-player-wrapper-" + id, navCfg, style?.brandColor) + (legacyNav ? svpNavLegacyCss(".multi-player-wrapper-" + id, style?.brandColor) : "") : ""}
            ${marquee ? `.multi-player-wrapper-${id} .svp-nav-arrow,.multi-player-wrapper-${id} .svp-nav-dots{display:none!important}` : ""}
            
            ${
              legacyTiles
                ? `
            .multi-item-plyr-wrap-${id} {
               --plyr-color-main: ${style?.brandColor} !important;
               border-radius: ${data?.styles?.borderRadius?.devices?.desktop ? formatSpacingSize(style?.borderRadius, "desktop") : style?.borderRadius || "0px"};
               overflow: hidden; width: 100%;
               aspect-ratio: ${svpRatio(data, "desktop")};
               height: 100%; box-sizing: border-box;
            }
            .multi-item-plyr-wrap-${id} > .plyr { height: 100%; border-radius: inherit; }
            `
                : `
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
            /* Every control the merchant turned on (Controls by device)
               shows, as in the customizer preview: a narrow tile tightens
               the bar instead of dropping controls. */
            @container (max-width: 480px) {
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) :is(.plyr, .svp-ig-cover) { --plyr-control-spacing: 5px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__controls .plyr__control { padding: 5px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__controls .plyr__control svg { width: 16px; height: 16px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__volume input[type="range"] { min-width: 40px; max-width: 60px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__progress__container { min-width: 40px; }
            }
            @container (max-width: 340px) {
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) :is(.plyr, .svp-ig-cover) { --plyr-control-spacing: 3px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__controls .plyr__control { padding: 4px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__controls .plyr__control svg { width: 14px; height: 14px; }
              .multi-item-plyr-wrap-${id}:not(.svp-is-fs) .plyr__time { font-size: 11px; }
            }
            .multi-item-plyr-wrap-${id} .plyr__controls .plyr__control { flex-shrink: 0; }
            `
            }
            ${svpGridLayoutCss(id, gridLayout, gap, columnsDesktop, columnsTablet, columnsMobile)}
            ${viewMode === "carousel" && carouselStyle !== "standard" ? svpCarouselCss(id, carouselStyle, gap, columnsDesktop, columnsTablet, columnsMobile) : ""}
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
                  let tkId = svpTikTokId(vSource);

                  itemsHtml += `<div class="multi-player-item-${id}">
                  <div class="multi-item-plyr-wrap-${id}" id="multi-wrap-${id}-${index}-${mIdx}">`;

                  if (svpInstagramCode(vSource)) {
                    // Instagram's embed is added below (svpInstagramTile).
                  } else if (pType === "html5") {
                    let isFirstAutoPlay =
                      mIdx === 0 && data?.autoPlay ? "autoplay muted" : "";
                    // An item with no url would render src="" — which the browser
                    // resolves to the page itself and rejects, tripping the decode
                    // reporter. No source at all is the honest representation.
                    itemsHtml += `<video id="player-${id}-${index}-${mIdx}" playsinline ${isFirstAutoPlay} ${tkId ? `data-svp-tiktok="${tkId}"` : ""} data-poster="${mItem?.poster || ""}">
                     ${vSource && !tkId ? `<source src="${vSource}" />` : ``}
                  </video>`;
                  } else {
                    itemsHtml += `<div id="player-${id}-${index}-${mIdx}" data-plyr-provider="${pType}" data-plyr-embed-id="${emId}"></div>`;
                  }
                  itemsHtml += `</div></div>`;
                });

                let wrapperHtml = `<style>${containerStyles}</style>
              <div id="audioPlayerContainer-${id}">
                <div class="multi-player-wrapper-${id}" style="position: relative;">
                   <div id="multi-track-${id}-${index}" class="multi-player-track-${id} ${viewMode}-view svp-gl-${gridLayout} svp-cs-${carouselStyle} svp-nav-track">
                      ${itemsHtml}
                   </div>
                   ${
                     viewMode === "carousel" || viewMode === "slider"
                       ? `
                       <button id="multi-prev-${id}-${index}" class="nav-arrow-${id} prev svp-nav-arrow svp-nav-prev" type="button" aria-label="${svpEsc(svpT("previous"))}">${legacyNav ? SVP_NAV_LEGACY_PREV : svpNavIcon(navCfg.arrowIcon, -1)}</button>
                       <button id="multi-next-${id}-${index}" class="nav-arrow-${id} next svp-nav-arrow svp-nav-next" type="button" aria-label="${svpEsc(svpT("next"))}">${legacyNav ? SVP_NAV_LEGACY_NEXT : svpNavIcon(navCfg.arrowIcon, 1)}</button>
                       <div id="multi-dots-container-${id}-${index}" class="multi-dots-${id} svp-nav-dots">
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
                  // Full width: edge to edge across the page.
                  if (multiPlayerWrapper && gridSettings?.fullWidth === true)
                    svpFullBleed(multiPlayerWrapper);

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
                    // Slide speed / fade for every arrow, dot and autoplay step.
                    if (!marquee)
                      svpTrackMotion(track, slideEffect, slideSpeed);

                    const getCols = () => {
                      if (window.innerWidth >= 1024) return columnsDesktop;
                      if (window.innerWidth >= 768) return columnsTablet;
                      return columnsMobile;
                    };
                    // One arrow press: a page — or, for Peek, the visible
                    // whole tiles; for centred styles a single tile.
                    const getShift = () => {
                      if (
                        viewMode !== "carousel" ||
                        (carouselStyle === "standard" && !carouselLoopWanted)
                      )
                        return track.offsetWidth;
                      const first = track.firstElementChild;
                      if (!first) return track.offsetWidth;
                      const tile =
                        first.offsetWidth +
                        (parseFloat(getComputedStyle(track).columnGap) || 0);
                      return carouselCentred ? tile : tile * getCols();
                    };
                    // Infinite loop, when there are enough videos for the
                    // widest breakpoint to keep tiles on both sides.
                    const carouselLoop =
                      carouselLoopWanted &&
                      track &&
                      multiItems.length >=
                        Math.ceil(
                          svpCarouselInView(
                            carouselStyle,
                            Math.max(
                              columnsDesktop,
                              columnsTablet,
                              columnsMobile,
                            ),
                          ),
                        ) +
                          2
                        ? svpCarouselLoop(track, carouselStyle)
                        : null;
                    if (carouselLoop) {
                      ignoreScrollUntil = Date.now() + 400;
                      carouselLoop.init(getCols());
                    }
                    // The lit dot: a video (centred styles) or a page.
                    const loopDot = () => {
                      const item = svpCarouselActiveIndex(track, carouselStyle);
                      return carouselCentred
                        ? item
                        : Math.floor(item / getCols());
                    };
                    // Scroll so dot `i` is in view.
                    const goToDot = (i) => {
                      if (carouselLoop) {
                        track.scrollTo({
                          left: carouselLoop.leftOf(
                            carouselCentred ? i : i * getCols(),
                          ),
                          behavior: "smooth",
                        });
                        return;
                      }
                      if (carouselCentred) {
                        const el = track.children[i];
                        if (!el) return;
                        const box = track.getBoundingClientRect();
                        const r = el.getBoundingClientRect();
                        track.scrollBy({
                          left:
                            r.left + r.width / 2 - (box.left + box.width / 2),
                          behavior: "smooth",
                        });
                        return;
                      }
                      track.scrollTo({
                        left: getShift() * i,
                        behavior: "smooth",
                      });
                    };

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

                      if (carouselLoop) {
                        activeIndex = loopDot();
                      } else if (carouselCentred) {
                        activeIndex = svpCarouselCenterIndex(track);
                      } else if (
                        Math.ceil(track.scrollLeft + track.clientWidth) >=
                        track.scrollWidth - 10
                      ) {
                        activeIndex = dotsNodes.length - 1;
                      }
                      svpNavMark(dotsContainer, activeIndex);
                    };

                    const renderDots = () => {
                      if (!dotsContainer || !track) return;
                      const cols =
                        viewMode === "carousel" && !carouselCentred
                          ? getCols()
                          : 1;
                      const newDotsCount = Math.ceil(multiItems.length / cols);

                      if (currentDotsCount !== newDotsCount) {
                        let newDotsHtml = "";
                        const activeIndex = carouselLoop
                          ? loopDot()
                          : carouselCentred
                            ? svpCarouselCenterIndex(track)
                            : getShift() > 0
                              ? Math.round(track.scrollLeft / getShift())
                              : 0;
                        for (let i = 0; i < newDotsCount; i++) {
                          newDotsHtml += `<button type="button" class="multi-dot-${id} svp-nav-dot" data-idx="${i}" aria-label="${svpEsc(svpT("gallery_count", { n: i + 1, total: newDotsCount }))}"></button>`;
                        }
                        // The "2 / 5" count (the Numbers dot style).
                        newDotsHtml += `<span class="svp-nav-count" aria-hidden="true"></span>`;
                        dotsContainer.innerHTML = newDotsHtml;
                        svpNavMark(dotsContainer, activeIndex);
                        currentDotsCount = newDotsCount;
                        dotsNodes = dotsContainer.querySelectorAll(
                          `.multi-dot-${id}`,
                        );

                        dotsNodes.forEach((dot, dIdx) => {
                          dot.addEventListener("click", () => {
                            pauseAllPlayers(); // ← pause all on dot click
                            goToDot(dIdx);
                          });
                        });
                      }
                    };

                    renderDots();
                    svpCarouselMark(track, carouselStyle);
                    window.addEventListener("resize", () => {
                      clearTimeout(window._resTimer_multiPlay);
                      window._resTimer_multiPlay = setTimeout(renderDots, 150);
                      svpCarouselMark(track, carouselStyle);
                      // The tile width changed: line the active video up again.
                      if (carouselLoop) {
                        clearTimeout(track._svpLoopResize);
                        track._svpLoopResize = setTimeout(() => {
                          ignoreScrollUntil = Date.now() + 300;
                          carouselLoop.snapTo(
                            svpCarouselActiveIndex(track, carouselStyle),
                          );
                        }, 160);
                      }
                    });

                    if (track && prevBtn && nextBtn) {
                      // ── Debounced scroll listener pauses all players ──
                      let _scrollPauseTimer = null;
                      let _loopTimer = null;
                      track.addEventListener("scroll", () => {
                        updateDots();
                        svpCarouselMark(track, carouselStyle);
                        // Once the scroll settles, re-centre the loop around
                        // the video in view (invisible: no jump on screen).
                        if (carouselLoop) {
                          clearTimeout(_loopTimer);
                          _loopTimer = setTimeout(() => {
                            ignoreScrollUntil = Date.now() + 150;
                            carouselLoop.recenter(
                              svpCarouselActiveIndex(track, carouselStyle),
                              getCols(),
                            );
                          }, 140);
                        }
                        if (
                          fsPlayers.size > 0 ||
                          Date.now() < ignoreScrollUntil
                        )
                          return;
                        // Auto scroll never stops moving, and "all" keeps
                        // every video in view playing: no pause on scroll.
                        if (marquee || carouselPlay === "all") return;
                        // Only videos the scroll took out of view. Pausing
                        // all of them stopped the one the shopper had just
                        // started: Firefox keeps an arrow's scroll creeping
                        // for ~1s (it snaps a second time after reaching the
                        // target), so a play clicked meanwhile was paused
                        // 150ms later — "sometimes the video doesn't play".
                        clearTimeout(_scrollPauseTimer);
                        _scrollPauseTimer = setTimeout(() => {
                          const tr = track.getBoundingClientRect();
                          allPlyrInstances.forEach((p) => {
                            try {
                              if (
                                !p ||
                                !p.playing ||
                                pipPlayers.has(p) ||
                                fsPlayers.has(p)
                              )
                                return;
                              const c = p.elements && p.elements.container;
                              const r = c && c.getBoundingClientRect();
                              if (!r || !(r.width > 0)) return;
                              const seen =
                                Math.max(
                                  0,
                                  Math.min(r.right, tr.right) -
                                    Math.max(r.left, tr.left),
                                ) / r.width;
                              if (seen < 0.5) p.pause();
                            } catch (e) {
                              /* ignore destroyed players */
                            }
                          });
                        }, 150);
                      });

                      prevBtn.addEventListener("click", () => {
                        pauseAllPlayers(); // ← pause all on prev click
                        if (carouselLoop) {
                          carouselLoop.move(
                            svpCarouselActiveIndex(track, carouselStyle),
                            -1,
                            getCols(),
                          );
                        } else if (track.scrollLeft <= 0) {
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
                        if (carouselLoop) {
                          carouselLoop.move(
                            svpCarouselActiveIndex(track, carouselStyle),
                            1,
                            getCols(),
                          );
                        } else if (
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
                          // Wait while a popup / lightbox is open over it.
                          if (window.__svpPopupOpenCtx) return;
                          pauseAllPlayers(); // ← pause all on auto-scroll
                          if (carouselLoop) {
                            carouselLoop.move(
                              svpCarouselActiveIndex(track, carouselStyle),
                              1,
                              getCols(),
                            );
                          } else if (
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

                  // The group's players by item index, for the previous /
                  // next arrows in full screen (svpFsNav).
                  const fsNavList = [];
                  multiItems.forEach((mItem, mIdx) => {
                    const igCode = svpInstagramCode(mItem?.video);
                    const igWrap =
                      igCode &&
                      document.getElementById(`multi-wrap-${id}-${index}-${mIdx}`);
                    if (igWrap) {
                      const tile = svpInstagramTile(igWrap, igCode, {
                        title: mItem?.label,
                        poster: mItem?.poster,
                        show: (() => {
                          const on = (c) => (optionsBase.controls || []).includes(c);
                          // A tile that opens the popup shows no bar.
                          const bar = !item.__svpPopupGrid;
                          return {
                            button: on("play-large"),
                            play: bar && on("play"),
                            progress: bar && on("progress"),
                            currentTime: bar && on("current-time"),
                            duration: bar && on("duration"),
                            fullscreen: bar && on("fullscreen"),
                          };
                        })(),
                      });
                      allPlyrInstances.push(tile); // same index as the item
                      const itemKey = id + "::" + mIdx;
                      tile.on("play", () => {
                        pauseAllPlayers(tile);
                        if (window.__svpTrackPlay) window.__svpTrackPlay(id, itemKey);
                      });
                      if (window.__svpRegisterWatch)
                        window.__svpRegisterWatch(id, tile, itemKey);
                      if (item.__svpPopupGrid) {
                        svpPopupGridOpener(
                          item.__svpPopupGrid,
                          tile,
                          igWrap,
                          mIdx,
                          pauseAllPlayers,
                        );
                      }
                      return;
                    }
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
                      mItem?.video?.includes("vimeo") ||
                      !!svpTikTokId(mItem?.video);
                    if (isYouTubeOrVimeo && options.controls) {
                      options.controls = options.controls.filter(
                        (c) => c !== "pip" && c !== "download",
                      );
                    }
                    if (isYouTubeOrVimeo)
                      options.fullscreen = window.svpFullscreenConfig(true);
                    // Size the player to the merchant's ratio, not the source's
                    // (Vimeo otherwise reports e.g. 9:16 and the tile breaks).
                    // Old players never had a Plyr ratio on grid items.
                    if (svpIsNewPlayer(data)) {
                      options.ratio = svpRatio(
                        data,
                        window.innerWidth >= 1024
                          ? "desktop"
                          : window.innerWidth >= 768
                            ? "tablet"
                            : "mobile",
                        ":",
                      );
                    }

                    let plyrItem = svpTagPlayer(
                      svpNewPlyr(`#player-${id}-${index}-${mIdx}`, options),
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

                    // Previous / next arrows while this tile is full screen.
                    fsNavList[mIdx] = plyrItem;
                    svpFsNav(plyrItem, fsNavList, mIdx);

                    // Self-playing and popup-opener tiles hide the control
                    // bar, so their Share button floats instead.
                    svpShareAttach(
                      plyrItem,
                      carouselPlay !== "click" || item.__svpPopupGrid
                        ? svpShareFloat(parsedOptions)
                        : parsedOptions,
                      mItem?.poster,
                      id,
                      mIdx,
                    );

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
                        // Old players: the view mode exactly as it was read
                        // before (only data.gridSettings, no "grid" default).
                        const overlayView = svpIsNewPlayer(data)
                          ? viewMode
                          : data?.data?.gridSettings?.viewMode;
                        let isSmallOverlay =
                          getColsActive() > 1 && overlayView === "carousel";
                        if (
                          (overlayView === "grid" && getColsActive() > 1) ||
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
                      // "All videos play": they play side by side.
                      if (carouselPlay !== "all") pauseAllPlayers(plyrItem);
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
                      window.__svpSyncFullscreenPip(
                        plyrItem,
                        svpIsNewPlayer(data),
                      );
                    // Shoppable: this item's product tags.
                    svpShopAttach(plyrItem, data, String(mItem?._id || ""));
                    // Videos that play by themselves get corner controls.
                    if (carouselPlay !== "click") svpTileCtrls(plyrItem);
                    // Popup / lightbox mode: the tile opens the popup.
                    if (item.__svpPopupGrid) {
                      svpPopupGridOpener(
                        item.__svpPopupGrid,
                        plyrItem,
                        plyrWrapper,
                        mIdx,
                        pauseAllPlayers,
                      );
                    }
                  });

                  // ── Playback (grid, carousel, slider): the active video
                  // plays by itself, a video plays while hovered, or every
                  // video in view plays. Muted, so the browser allows it.
                  // Touch screens have no hover: there "hover" stays
                  // click-to-play and every video shows its products.
                  const cpTrack = document.getElementById(
                    `multi-track-${id}-${index}`,
                  );
                  const cpItems = cpTrack ? Array.from(cpTrack.children) : [];
                  // Also held while a popup / lightbox is open over the page
                  // (a tile opened it), so the row waits behind the dialog.
                  const held = () =>
                    fsPlayers.size > 0 ||
                    pipPlayers.size > 0 ||
                    !!window.__svpPopupOpenCtx;
                  const anyPlaying = () =>
                    allPlyrInstances.some((p) => {
                      try {
                        return p && p.playing;
                      } catch (e) {
                        return false;
                      }
                    });

                  // ── Auto scroll (marquee): holds still while a shopper
                  // watches a video they started, in fullscreen and PiP.
                  if (marquee && cpTrack) {
                    svpMarquee(
                      cpTrack,
                      slideSpeed,
                      () =>
                        held() || (carouselPlay === "click" && anyPlaying()),
                    );
                  }

                  if (carouselPlay !== "click" && cpTrack) {
                    const canHover =
                      !!window.matchMedia &&
                      window.matchMedia("(hover: hover) and (pointer: fine)")
                        .matches;
                    const cpMode =
                      carouselPlay === "hover" && !canHover
                        ? "click"
                        : carouselPlay;
                    const followProducts =
                      carouselProducts === "playing" &&
                      (cpMode === "active" || cpMode === "hover");
                    const showProductsOn = (idx) => {
                      if (!followProducts) return;
                      cpItems.forEach((el, i) =>
                        el.classList.toggle("svp-cp-off", i !== idx),
                      );
                    };
                    const playMuted = (p) => {
                      // A video the shopper paused stays paused.
                      if (!p || p.__svpUserPaused) return;
                      try {
                        p.muted = true;
                        const r = p.play();
                        if (r && typeof r.catch === "function")
                          r.catch(() => {});
                      } catch (e) {}
                    };
                    const pauseOne = (p) => {
                      try {
                        if (
                          p &&
                          p.playing &&
                          !fsPlayers.has(p) &&
                          !pipPlayers.has(p)
                        )
                          p.pause();
                      } catch (e) {}
                    };
                    showProductsOn(-1);

                    // How much of each tile is on screen (grid "active", "all").
                    const ratios = cpItems.map(() => 0);
                    const watchTiles = (onChange) => {
                      if (typeof IntersectionObserver !== "function") {
                        cpItems.forEach((el, i) => (ratios[i] = 1));
                        setTimeout(onChange, 800);
                        return;
                      }
                      const io = new IntersectionObserver(
                        (entries) => {
                          entries.forEach((en) => {
                            const i = cpItems.indexOf(en.target);
                            if (i > -1)
                              ratios[i] = en.isIntersecting
                                ? en.intersectionRatio
                                : 0;
                          });
                          onChange();
                        },
                        { threshold: [0, 0.25, 0.4, 0.6, 0.8, 1] },
                      );
                      cpItems.forEach((el) => io.observe(el));
                    };

                    if (cpMode === "active") {
                      let inView = false;
                      let settleTimer = null;
                      // Which video is "active": a carousel / slider's by its
                      // place in the row; a grid's, the one most in view.
                      const activeIdx = () => {
                        if (viewMode === "grid") {
                          let best = -1;
                          let bestR = 0.5;
                          ratios.forEach((r, i) => {
                            if (r > bestR) {
                              bestR = r;
                              best = i;
                            }
                          });
                          return best;
                        }
                        return svpCarouselActiveIndex(cpTrack, carouselStyle);
                      };
                      // Play the active video and pause the rest. Runs after
                      // the scroll listener's own pause-all (150ms).
                      const settle = () => {
                        if (held() || (viewMode !== "grid" && !inView)) return;
                        const i = activeIdx();
                        showProductsOn(i);
                        const p = i > -1 ? allPlyrInstances[i] : null;
                        pauseAllPlayers(p);
                        if (p && !p.playing) playMuted(p);
                      };
                      const later = (ms) => {
                        clearTimeout(settleTimer);
                        settleTimer = setTimeout(settle, ms);
                      };
                      if (viewMode === "grid") {
                        watchTiles(() => later(200));
                      } else {
                        cpTrack.addEventListener("scroll", () => {
                          if (
                            marquee ||
                            held() ||
                            Date.now() < ignoreScrollUntil
                          )
                            return;
                          later(260);
                        });
                        // Auto scroll never settles: hand over as it moves.
                        if (marquee)
                          setInterval(() => inView && settle(), 1200);
                        if (typeof IntersectionObserver === "function") {
                          new IntersectionObserver(
                            (entries) => {
                              entries.forEach((entry) => {
                                inView = entry.isIntersecting;
                                if (inView) later(300);
                                else if (!held()) pauseAllPlayers();
                              });
                            },
                            { threshold: 0.4 },
                          ).observe(cpTrack);
                        } else {
                          inView = true;
                          later(800);
                        }
                      }
                      // YouTube / Vimeo players get ready later than the
                      // first settle: try again as each one does.
                      allPlyrInstances.forEach((p) => {
                        try {
                          p.on("ready", () => later(100));
                        } catch (e) {}
                      });
                    }

                    if (cpMode === "all") {
                      // Every video at least 40% on screen plays; the rest
                      // pause, so a long page isn't playing out of sight.
                      const sync = () => {
                        if (held()) return;
                        ratios.forEach((r, i) => {
                          const p = allPlyrInstances[i];
                          if (r >= 0.4) {
                            if (p && !p.playing) playMuted(p);
                          } else pauseOne(p);
                        });
                      };
                      watchTiles(sync);
                      allPlyrInstances.forEach((p) => {
                        try {
                          p.on("ready", () => setTimeout(sync, 100));
                        } catch (e) {}
                      });
                    }

                    if (cpMode === "hover") {
                      cpItems.forEach((el, i) => {
                        el.addEventListener("mouseenter", () => {
                          if (held()) return;
                          const p = allPlyrInstances[i];
                          showProductsOn(i);
                          pauseAllPlayers(p);
                          playMuted(p);
                        });
                        el.addEventListener("mouseleave", () => {
                          const p = allPlyrInstances[i];
                          if (p && (fsPlayers.has(p) || pipPlayers.has(p)))
                            return;
                          // An open product panel belongs to this video: keep
                          // its cards until the shopper hovers another.
                          if (!window.__svpShopSheet) showProductsOn(-1);
                          pauseOne(p);
                        });
                      });
                    }
                  }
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
              ${svpTikTokId(data?.url) ? `data-svp-tiktok="${svpTikTokId(data.url)}"` : ""}
              data-poster="${data?.poster || ""}"
            >
              ${
                /* A password-protected video reaches the storefront with url
                    and poster stripped. An unquoted `src=${data?.url}` wrote
                    the literal string "null", which the browser resolved
                    against the shop domain and fetched as /null (404), so the
                    locked placeholder looked like a broken video. */ ""
              }
              ${data?.url && !svpTikTokId(data.url) ? `<source src="${data.url}" />` : ``}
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
                data?.url?.includes("vimeo") ||
                !!svpTikTokId(data?.url);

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

              const player = svpTagPlayer(
                svpNewPlyr(`#player-${id}-${index}`, options),
              );

              const plyrWrapper = document.getElementById(
                `starVideoPlayer-${id}-${index}`,
              );

              // Lightbox mode: the player stays as it is and a click on it
              // opens the video in the lightbox (svpPopupMount). A video
              // behind a password keeps its form here, so it can be unlocked.
              if (
                item.__svpPopupGrid &&
                !(data?.data?.passwordProtected?.enabled && !data?.url)
              ) {
                svpPopupGridOpener(
                  item.__svpPopupGrid,
                  player,
                  plyrWrapper,
                  null,
                  () => {
                    try {
                      player.pause();
                    } catch (e) {}
                  },
                );
              }

              if (isYouTubeOrVimeo && parsedOptions?.hideEmbedUi) {
                svpApplyHideEmbedUi(player, plyrWrapper);
              }

              // Not on a locked password placeholder: the unlocked player
              // below gets its own.
              if (!(data?.data?.passwordProtected?.enabled && !data?.url)) {
                svpShareAttach(player, parsedOptions, data?.data?.poster, id);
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

              const svpPw = svpPasswordColors(data, style?.brandColor);
              // A locked video still gets its poster (only the url is
              // withheld). It is painted on the lock overlay ITSELF, under a
              // light dim, rather than left to Plyr: Plyr only shows its poster
              // layer on .plyr--stopped.plyr__poster-enabled, which a sourceless
              // placeholder does not reliably reach — and the overlay's blur
              // hid it anyway. With no poster the original blurred scrim stays.
              // The url goes into CSS url("…"), so quotes, parens, backslashes
              // and whitespace are percent-encoded to keep it from breaking out.
              const svpPwPoster = data?.poster
                ? String(data.poster).replace(
                    /["'()\\\s]/g,
                    (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"),
                  )
                : "";
              const svpPwScrim = svpPwPoster
                ? `background: linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0.35)), url(&quot;${svpPwPoster}&quot;) center / cover no-repeat, #000;`
                : "background: rgba(0,0,0,0.5); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);";
              const passwordOverlayHtml = `<div id="videoPasswordWrapper-${id}-${index}" style="position: absolute; top:0; left:0; right:0; bottom:0; ${svpPwScrim} z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px; box-sizing: border-box; overflow: hidden; container-type: size; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; animation: vpFadeIn 0.4s ease-out forwards;">
              <style>
                #starVideoPlayer-${id}-${index} .plyr__control--overlaid {
                  display: none !important;
                }
                /* Locked: there is nothing to play yet, and the controls bar
                   sat on top of the card's button in short players (lightbox
                   on a phone). Goes away with this overlay on unlock. */
                #starVideoPlayer-${id}-${index} .plyr__controls {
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
                  background: ${svpPw.tint};
                  border-radius: 50%;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  margin: 0 auto 10px auto;
                  color: ${svpPw.icon};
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
                #videoPasswordWrapper-${id}-${index} input::placeholder {
                  color: #6b7280 !important; opacity: 1 !important; -webkit-text-fill-color: #6b7280 !important;
                }
                #videoPasswordWrapper-${id}-${index} input:focus {
                  border-color: ${svpPw.accent}; background: #ffffff; box-shadow: 0 0 0 2.5px ${svpPw.ring};
                }
                #videoPasswordWrapper-${id}-${index} button {
                  width: 100%; padding: 8px 16px; font-size: 13px; font-weight: 600; background: ${svpPw.accent}; color: ${svpPw.text}; border: none; border-radius: 8px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); box-shadow: 0 4px 6px -1px ${svpPw.shadow};
                }
                #videoPasswordWrapper-${id}-${index} button:hover {
                  background: ${svpPw.hover}; transform: translateY(-1px); box-shadow: 0 6px 10px -3px ${svpPw.shadowHover};
                }
                #videoPasswordWrapper-${id}-${index} button:active {
                  transform: translateY(0); box-shadow: 0 2px 4px -1px ${svpPw.shadow};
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
                /* The overlay is a size container, so the card fits the
                   PLAYER's height rather than the screen's: a 16:9 player in
                   a phone lightbox is ~230px tall and the full card overflowed
                   it top and bottom. Short players drop the icon, very short
                   ones the subtitle too; the card never outgrows the player. */
                #videoPasswordWrapper-${id}-${index} .password-card {
                  max-height: 100%; overflow: auto; box-sizing: border-box;
                }
                @container (max-height: 320px) {
                  #videoPasswordWrapper-${id}-${index} .lock-icon { display: none; }
                  #videoPasswordWrapper-${id}-${index} .password-card { padding: 12px 14px; }
                  #videoPasswordWrapper-${id}-${index} .password-card h2 { font-size: 15px; }
                  #videoPasswordWrapper-${id}-${index} .password-card p.subtitle { margin-bottom: 8px; }
                }
                @container (max-height: 210px) {
                  #videoPasswordWrapper-${id}-${index} .password-card p.subtitle { display: none; }
                  #videoPasswordWrapper-${id}-${index} .password-card { padding: 10px 12px; }
                  #videoPasswordWrapper-${id}-${index} .password-card h2 { margin-bottom: 8px; }
                }
                ${svpPasswordButtonCss(`#videoPasswordWrapper-${id}-${index}`, data?.data?.passwordProtected)}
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
              const svpOuterPopup = data?.__svpPopup || null;
              // The record itself, for the shoppable tags after an unlock.
              const svpOuterRecord = data;
              // A grid item opened in the popup carries its item id.
              const svpShopItem = data?.__svpShopItem || "";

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
                window.__svpSyncFullscreenPip(player, svpIsNewPlayer(data));
              if (window.__svpKeepCaptionChoice)
                window.__svpKeepCaptionChoice(player);
              // Shoppable: product tags over the video (after the unlock for
              // a password-protected one — see below).
              if (!svpIsLocked) svpShopAttach(player, data, svpShopItem);
              player.on("ready", () => {
                // Autoplaying a sourceless placeholder only produced a console
                // error and a phantom "play" event; the real autoplay happens
                // in the unlock handler once the video url arrives.
                if (data?.autoPlay && !svpIsLocked && data.__svpPopup) {
                  svpPopupStartPlayback(player, data.__svpPopup.sound);
                } else if (data?.autoPlay && !svpIsLocked) {
                  // force autoplay-safe state
                  player.muted = true;
                  player.volume = 0;

                  // The player can be gone by then (a popup closed or a
                  // story moved on), and Plyr then throws instead of rejecting.
                  setTimeout(() => {
                    try {
                      const r = player.play();
                      if (r && r.catch) r.catch(() => {});
                    } catch (e) {}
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
                          // Remember the unlock (url as saved, before the
                          // normalising below) so the lightbox and any other
                          // render of this video don't ask for it again.
                          svpRememberUnlock(id, data.data);
                          const svpUnlockRec = {
                            url: data?.data?.url || "",
                            poster: data?.data?.poster || "",
                            videoType: data?.data?.videoType || "",
                          };
                          // This response is fetched separately from the main one,
                          // so it needs the same Vimeo normalisation.
                          if (data?.data?.url) {
                            data.data.url = svpNormalizeYouTubeUrl(
                              svpNormalizeVimeoUrl(data.data.url),
                            );
                          }
                          // Unlocked an Instagram video: swap in Instagram's embed.
                          if (svpRenderInstagram(item, data.data, id)) return;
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
                            svpShopAttach(player, svpOuterRecord, svpShopItem);
                            svpShareAttach(
                              player,
                              parsedOptions,
                              data?.data?.poster,
                              id,
                            );
                            // Lightbox mode: a click now opens the lightbox.
                            if (item.__svpPopupGrid) {
                              svpPopupAfterUnlock(
                                item.__svpPopupGrid,
                                player,
                                videoParentElement,
                                svpUnlockRec,
                              );
                            }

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
                            const tkId = svpTikTokId(data?.data?.url);
                            videoParentElement.innerHTML = tkId
                              ? `<video playsinline id="player-${id}-${index}" data-svp-tiktok="${tkId}" data-poster="${data?.data?.poster || ""}"></video>`
                              : ` <div style="display: none;" id="player-${id}-${index}" data-plyr-provider="${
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
                            const newPlayer = svpTagPlayer(
                              svpNewPlyr(`#player-${id}-${index}`, options),
                            );

                            svpShareAttach(
                              newPlayer,
                              parsedOptions,
                              data?.data?.poster,
                              id,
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
                            svpShopAttach(
                              newPlayer,
                              svpOuterRecord,
                              svpShopItem,
                            );
                            if (window.__svpSyncFullscreenPip)
                              window.__svpSyncFullscreenPip(
                                newPlayer,
                                svpIsNewPlayer(svpOuterRecord),
                              );
                            if (window.__svpKeepCaptionChoice)
                              window.__svpKeepCaptionChoice(newPlayer);
                            // Lightbox mode: a click now opens the lightbox.
                            if (item.__svpPopupGrid) {
                              svpPopupAfterUnlock(
                                item.__svpPopupGrid,
                                newPlayer,
                                videoParentElement,
                                svpUnlockRec,
                              );
                            }
                            newPlayer.on("ready", () => {
                              // `data` here is the unlock response, whose loader
                              // never selects autoPlay — so this was always
                              // undefined and autoplay-after-unlock never fired.
                              if (svpOuterAutoPlay && svpOuterPopup) {
                                svpPopupStartPlayback(
                                  newPlayer,
                                  svpOuterPopup.sound,
                                );
                              } else if (
                                svpOuterAutoPlay &&
                                !item.__svpPopupGrid
                              ) {
                                // force autoplay-safe state (not behind the
                                // lightbox, which plays the video itself)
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
