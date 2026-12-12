/**
 * Carousel / slider motion: slide speed, the fade effect and auto scroll
 * (gridSettings.slideEffect / slideSpeed), for the customizer preview.
 * extensions/star-video-player/assets/svp-player.js carries the same code
 * (svpTrackMotion / svpMarquee): keep the two in step.
 */
/* eslint-disable no-var */
// How long one slide takes (0 = the browser's own smooth scroll), the fade's
// whole out-and-in, and the auto scroll's pace in pixels per second.
// "normal" animated here too: see SVP_SLIDE_MS in svp-player.js.
var SLIDE_MS = { slow: 900, normal: 450, fast: 260 };
var FADE_MS = { slow: 800, normal: 500, fast: 260 };
var MARQUEE_PX = { slow: 28, normal: 55, fast: 110 };

function trackRtl(track) {
  return getComputedStyle(track).direction === "rtl";
}

// Slide speed and the fade effect for a carousel / slider track. Every
// smooth scrollTo / scrollBy on the track (arrows, dots, autoplay, the
// infinite loop) is taken over: an eased slide of the chosen length, or a
// fade out, jump and fade in. A shopper's own swipe stays native.
// Returns a function that puts the track back.
export function trackMotion(track, effect, speed) {
  var fade = effect === "fade";
  var ms = fade ? FADE_MS[speed] || 500 : SLIDE_MS[speed] || 0;
  if (!track || !ms || track.__svpMotion) return function () {};
  var raf = 0;
  var timer = 0;
  var saved = null;
  var hold = function () {
    if (saved) return;
    saved = { snap: track.style.scrollSnapType, behavior: track.style.scrollBehavior };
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
    return trackRtl(track) ? Math.min(0, Math.max(-max, left)) : Math.max(0, Math.min(max, left));
  };
  var go = function (target) {
    target = clamp(target);
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (fade) {
      track.style.transition = "opacity " + Math.round(ms / 2) + "ms ease";
      track.style.opacity = "0";
      timer = setTimeout(function () {
        hold();
        track.scrollLeft = target;
        release();
        track.style.opacity = "1";
      }, Math.round(ms / 2));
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
    return a && typeof a === "object" && a.behavior === "smooth" && typeof a.left === "number";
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
export function trackMarquee(track, speed, isHeld) {
  var pxs = MARQUEE_PX[speed] || 55;
  var none = { destroy: function () {} };
  if (!track || track.children.length < 2) return none;
  var k = 0;
  var mod = function (v, n) {
    return ((v % n) + n) % n;
  };
  var apply = function () {
    var n = track.children.length;
    for (var i = 0; i < n; i++) track.children[i].style.order = String(1 + mod(i - k, n));
  };
  var saved = { snap: track.style.scrollSnapType, behavior: track.style.scrollBehavior };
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
    var dir = trackRtl(track) ? -1 : 1;
    if (paused()) {
      pos = Math.abs(track.scrollLeft);
      return;
    }
    var n = track.children.length;
    var first = null;
    for (var i = 0; i < n; i++) if (track.children[i].style.order === "1") first = track.children[i];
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
  var mo = typeof MutationObserver === "function" ? new MutationObserver(apply) : null;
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
      for (var i = 0; i < track.children.length; i++) track.children[i].style.order = "";
      track.style.scrollSnapType = saved.snap;
      track.style.scrollBehavior = saved.behavior;
    },
  };
}
