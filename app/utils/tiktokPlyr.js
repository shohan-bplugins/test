// Plyr has no TikTok provider. This gives Plyr a <video> element whose play,
// pause, seek, mute, time and events are wired to TikTok's official player
// (postMessage API, https://developers.tiktok.com/doc/embed-player), shown in
// an iframe over it. Plyr then runs it like any upload: the merchant's
// controls, colours, popup, stories, products and analytics all apply.
//
// The storefront has the same function in svp-player.js; keep the two
// identical (tests/unit/tiktokPlyr.test.mjs checks).
export function svpTikTokPlyr(PlyrClass, video, options, id) {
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
