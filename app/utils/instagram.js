// Instagram post/reel links and embed URLs. Client-safe (no server imports):
// the media modal, the player customizer and the API route share it, and the
// storefront player (svp-player.js, svpInstagramCode) mirrors
// instagramShortcode — keep the two in step.
//
// Imported Instagram videos are never downloaded or re-hosted: they play in
// Instagram's official embed (https://www.instagram.com/p/<code>/embed/).

const SHORTCODE = /^[A-Za-z0-9_-]{5,40}$/;
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);

export function isInstagramShortcode(code) {
  return typeof code === "string" && SHORTCODE.test(code);
}

/** Parse a string as an Instagram URL; null for anything else. */
export function parseInstagramUrl(value) {
  let raw = String(value || "").trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  u.protocol = "https:";
  return u;
}

/**
 * The shortcode in a post / reel / IGTV link:
 *   instagram.com/p/<code>/, /reel/<code>/, /reels/<code>/, /tv/<code>/,
 *   instagram.com/<user>/reel/<code>/, and the …/embed/ forms.
 */
export function instagramShortcode(value) {
  const u = parseInstagramUrl(value);
  if (!u) return null;
  const m = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})(?:\/|$)/);
  return m ? m[1] : null;
}

export function isInstagramUrl(value) {
  return !!instagramShortcode(value);
}

/** Instagram's official embed for a post or reel. */
export function instagramEmbedUrl(code) {
  return `https://www.instagram.com/p/${code}/embed/`;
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
 * Mirrored by svpInstagramProbe / svpInstagramCrop in svp-player.js.
 */
export function instagramProbe(update) {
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
export function instagramCrop(boxW, boxH, width, area, real) {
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

/**
 * What lies over the poster until the video plays: our large play button and
 * control bar, with only the controls that work on an embed we can't drive.
 * `show` says which the merchant turned on. Taps go through to the embed,
 * except on the full-screen button.
 */
export function instagramCoverHtml(show) {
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
 * starts it. Same shape as instagramCrop's result.
 */
export function instagramUnderCover(boxW, boxH, width, area) {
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

// How long after the first tap the embed moves into place: moving it while
// the button is still pressed would lose the click.
export const INSTAGRAM_START_MS = 400;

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
export function instagramPlayBar(box, opts) {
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
export function instagramTaps(frame) {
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

/** 70 → "01:10", as in the other players' control bars. */
export function clockTime(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const two = (n) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ""}${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

/** Where to ask for a video's length, next to its cover, or null. */
export const instagramLengthUrl = (cover, code) =>
  isInstagramCover(cover) ? String(cover).replace(/\/thumb\/\d+$/, `/length/${code}`) : null;

/** Covers served by our own route are the video's, in its real shape. */
export const isInstagramCover = (url) => /\/instagram\/thumb\/\d+$/.test(String(url || ""));

/** The height in a message from Instagram's embed in `frame`, else 0. */
export function instagramEmbedHeight(event, frame) {
  if (!frame || event.source !== frame.contentWindow) return 0;
  if (event.origin !== "https://www.instagram.com") return 0;
  let msg = event.data;
  try {
    if (typeof msg === "string") msg = JSON.parse(msg);
  } catch {
    return 0;
  }
  const h = msg?.type === "MEASURE" ? Number(msg.details?.height) : 0;
  return h > 100 && h < 3000 ? h : 0;
}

export function instagramPostUrl(code) {
  return `https://www.instagram.com/p/${code}/`;
}

/** "@shop.name" / "shop.name" / a profile URL → "shop.name", else null. */
export function normalizeInstagramUsername(value) {
  let v = String(value || "").trim();
  const u = parseInstagramUrl(v);
  if (u) v = u.pathname.split("/").filter(Boolean)[0] || "";
  v = v.replace(/^@/, "");
  if (["p", "reel", "reels", "tv", "explore", "stories"].includes(v.toLowerCase())) return null;
  return USERNAME.test(v) ? v : null;
}
