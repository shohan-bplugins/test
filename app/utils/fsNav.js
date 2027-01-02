/**
 * Previous / next arrows on a multiple-player tile, or on the popup /
 * lightbox gallery's player, in full screen, for the customizer preview.
 * A copy of svpFsNav / svpPopupFsNav / svpPopupFsCarry in
 * extensions/star-video-player/assets/svp-player.js: keep the two in step.
 *
 * The arrows sit in the player's container (the element shown full screen),
 * show only in full screen and fade with Plyr's controls. One moves full
 * screen to the neighbouring video and plays it. `getList` returns the
 * group's players in display order, read on each use, since tiles come and
 * go in the preview. `labels` = { prev, next }.
 */
/* eslint-disable no-var */
var FSNAV_CSS =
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

function chevron(dir) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (dir < 0 ? "M15 18l-6-6 6-6" : "M9 6l6 6-6 6") +
    '"/></svg>'
  );
}

function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isNativeFs() {
  return !!fsElement();
}

// Enters full screen on `next` once the page has left it. A page can't hand
// native full screen from one element to another (the first comes back when
// the second exits), so it waits for the exit, then enters, still inside
// the click's user activation. Plyr's own (fallback) full screen has no
// exit to wait for: it enters at once.
function fsEnterWhenOut(next) {
  var enter = function () {
    try {
      next.fullscreen.enter();
      var p = next.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {
      /* destroyed */
    }
  };
  if (!isNativeFs()) {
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
    if (done || isNativeFs()) return;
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

// Pauses `cur` and takes it out of full screen.
function leave(cur) {
  try {
    cur.pause();
  } catch (e) {
    /* destroyed */
  }
  try {
    cur.fullscreen.exit();
  } catch (e) {
    /* destroyed */
  }
}

// The element Plyr puts in full screen for `p`.
function fsTarget(p) {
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
var chain = { cur: null, left: [] };
var chainWatched = false;
function chainReset() {
  for (var i = 0; i < chain.left.length; i++) {
    chain.left[i].classList.remove("svp-fs-left");
  }
  chain.left = [];
  chain.cur = null;
}
function chainWatch() {
  if (chainWatched) return;
  chainWatched = true;
  var st = document.createElement("style");
  st.textContent =
    ".plyr.svp-fs-left{background:#000!important}" +
    ".plyr.svp-fs-left>*{visibility:hidden!important}";
  document.head.appendChild(st);
  var onChange = function () {
    if (!chain.cur) return;
    var el = document.fullscreenElement || document.webkitFullscreenElement;
    if (!el) {
      chainReset();
      return;
    }
    if (el !== chain.cur) {
      try {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (e) {
        /* not in full screen */
      }
    }
  };
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
}

// Moves full screen from `cur` to `next` and plays it.
function move(cur, next) {
  var from = fsTarget(cur);
  var to = fsTarget(next);
  var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (
    !from ||
    !to ||
    fsEl !== from ||
    !(to.requestFullscreen || to.webkitRequestFullscreen)
  ) {
    leave(cur);
    fsEnterWhenOut(next);
    return;
  }
  try {
    cur.pause();
  } catch (e) {
    /* destroyed */
  }
  chainWatch();
  if (chain.left.indexOf(from) === -1) chain.left.push(from);
  from.classList.add("svp-fs-left");
  var i = chain.left.indexOf(to);
  if (i !== -1) chain.left.splice(i, 1);
  to.classList.remove("svp-fs-left");
  chain.cur = to;
  // The browser refused the hand-over: fall back to exit, then enter.
  var offErr = function () {
    document.removeEventListener("fullscreenerror", onErr);
    document.removeEventListener("webkitfullscreenerror", onErr);
  };
  var onErr = function () {
    offErr();
    if (chain.cur !== to) return;
    chain.cur = null;
    from.classList.remove("svp-fs-left");
    leave(cur);
    fsEnterWhenOut(next);
  };
  document.addEventListener("fullscreenerror", onErr);
  document.addEventListener("webkitfullscreenerror", onErr);
  setTimeout(offErr, 2000);
  try {
    next.fullscreen.enter();
    var p = next.play();
    if (p && typeof p.catch === "function") p.catch(function () {});
  } catch (e) {
    /* destroyed */
  }
}

// The arrow buttons in `player`'s container. `go(dir)` moves to the
// previous (-1) / next (1) video; `has(dir)` says whether there is one.
// Returns a function that removes them.
function addButtons(player, go, has, labels) {
  var c = player && player.elements && player.elements.container;
  if (!c || c.querySelector(".svp-fsnav")) return function () {};
  if (!document.getElementById("svp-fsnav-css")) {
    var st = document.createElement("style");
    st.id = "svp-fsnav-css";
    st.textContent = FSNAV_CSS;
    document.head.appendChild(st);
  }
  var make = function (dir) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "svp-fsnav svp-fsnav-" + (dir < 0 ? "prev" : "next");
    b.setAttribute(
      "aria-label",
      (labels && (dir < 0 ? labels.prev : labels.next)) ||
        (dir < 0 ? "Previous" : "Next"),
    );
    b.innerHTML = chevron(dir);
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (has(dir)) go(dir);
    });
    // Keep a tap on an arrow from also reaching the video under it.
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
  return function () {
    try {
      player.off("enterfullscreen", sync);
    } catch (e) {
      /* destroyed */
    }
    prev.remove();
    next.remove();
  };
}

/** Adds the arrows to `player`; returns a function that removes them. */
export function fsNav(player, getList, labels) {
  var neighbour = function (dir) {
    var list = getList();
    var i = list.indexOf(player);
    return i === -1 ? null : list[i + dir] || null;
  };
  return addButtons(
    player,
    function (dir) {
      var next = neighbour(dir);
      if (next && next !== player) move(player, next);
    },
    function (dir) {
      return !!neighbour(dir);
    },
    labels,
  );
}

/**
 * The same arrows on the popup / lightbox preview's player (svpPopupFsNav in
 * svp-player.js). The gallery builds a new player for each video, so full
 * screen goes to the popup's `frame`, which stays while the videos inside it
 * change. `go(dir)` moves the gallery, `has(dir)` says whether it can.
 */
export function fsNavGallery(player, frame, go, has, labels) {
  var c = player && player.elements && player.elements.container;
  var native = !!(
    document.fullscreenEnabled || document.webkitFullscreenEnabled
  );
  if (frame && c && native && fsElement() !== c) {
    player.elements.fullscreen = frame;
    // Already in full screen from the video before: tell this player, now
    // and once an embed has built its controls.
    var sync = function () {
      try {
        if (fsElement() === frame) player.fullscreen.onChange();
      } catch (e) {
        /* destroyed */
      }
    };
    player.on("ready", sync);
    sync();
  }
  return addButtons(player, go, has, labels);
}

/**
 * Before the gallery swaps videos (svpPopupFsCarry): a player that is itself
 * full screen, as in Plyr's fallback where the admin frame blocks the
 * browser's, takes full screen with it, and the frame covers the page until
 * the next one takes over. Returns true when fsGalleryResume should put the
 * next player in full screen.
 */
export function fsGalleryCarry(player, frame) {
  var c = player && player.elements && player.elements.container;
  if (!c || !frame) return false;
  var fallback = c.classList.contains("plyr--fullscreen-fallback");
  if (!fallback && fsElement() !== c) return false;
  try {
    player.fullscreen.exit();
  } catch (e) {
    /* destroyed */
  }
  // After the exit: this player uncovers the frame on it (fsGalleryResume).
  if (fallback) frame.classList.add("svp-pp-fshold");
  return true;
}

export function fsGalleryResume(player, frame, carried) {
  if (carried) fsEnterWhenOut(player);
  if (!frame || !frame.classList.contains("svp-pp-fshold")) return;
  // Uncover the page once the new player is drawn, without its loader
  // (.wrapper); at once when full screen is left.
  var until = Date.now() + 4000;
  var release = function () {
    clearInterval(timer);
    frame.classList.remove("svp-pp-fshold");
  };
  var timer = setInterval(function () {
    // Another video since: that one's player uncovers it.
    if (!player.elements || !frame.contains(player.elements.container)) {
      clearInterval(timer);
      return;
    }
    if (!frame.querySelector(".wrapper") || Date.now() > until) release();
  }, 50);
  player.on("exitfullscreen", release);
}

/** Out of full screen, for a video with no player of ours (svpPopupFsDrop). */
export function fsGalleryDrop(frame) {
  if (!frame) return;
  frame.classList.remove("svp-pp-fshold");
  if (fsElement() !== frame) return;
  var r = (document.exitFullscreen || document.webkitExitFullscreen).call(
    document,
  );
  if (r && r.catch) r.catch(function () {});
}
