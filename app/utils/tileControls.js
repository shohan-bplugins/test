/**
 * Corner controls (sound on / off, then pause / play, stacked in the
 * top-right corner) for grid, carousel and
 * slider videos that play by themselves (hover / active / all playback), for
 * the customizer preview. A copy of svpTileCtrls in
 * extensions/star-video-player/assets/svp-player.js: keep the two in step.
 * `labels` = { mute, unmute, play, pause }.
 */
/* eslint-disable no-var */
var TC_ICON = {
  muted:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5 6.5 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.5L11 19V5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  sound:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5 6.5 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.5L11 19V5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.4 6.2a8.2 8.2 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor"/></svg>',
  play:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 6.2v11.6a1 1 0 0 0 1.5.86l9.4-5.8a1 1 0 0 0 0-1.72L10 5.34a1 1 0 0 0-1.5.86z" fill="currentColor"/></svg>',
};
// Plyr (".plyr button { width: auto }") and many themes restyle buttons and
// SVGs, so every rule here is scoped under .plyr and the sizes are pinned.
function tileCtrlsCss() {
  if (document.getElementById("svp-tc-css")) return;
  var live = ".plyr.svp-tc-live:not(.plyr--fullscreen-active):not(.plyr--fullscreen-fallback)";
  var B = ".plyr .svp-tc .svp-tc-btn";
  var st = document.createElement("style");
  st.id = "svp-tc-css";
  st.textContent =
    // Two separate light circles stacked in the top-right corner: sound,
    // then pause / play under it.
    ".plyr .svp-tc{position:absolute!important;right:12px;left:auto;bottom:auto;z-index:6;display:none;margin:0;padding:0;border-radius:50%;line-height:0}" +
    ".plyr .svp-tc-top{top:calc(12px + var(--svp-tc-off,0px))}" +
    ".plyr .svp-tc-bottom{top:calc(56px + var(--svp-tc-off,0px))}" +
    live + " .svp-tc{display:flex}" +
    live + " .plyr__controls," + live + " .plyr__control--overlaid{display:none!important}" +
    B + "{all:unset;box-sizing:border-box!important;display:flex!important;align-items:center;justify-content:center;flex:0 0 auto;width:36px!important;height:36px!important;min-width:36px!important;min-height:0!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:rgba(255,255,255,.82)!important;color:#111!important;box-shadow:0 1px 6px rgba(0,0,0,.18)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s ease,transform .15s ease}" +
    B + ":hover{background:#fff!important}" +
    B + ":active{transform:scale(.92)}" +
    B + ":focus-visible{outline:2px solid #111;outline-offset:2px}" +
    B + " svg{display:block!important;width:18px!important;height:18px!important;min-width:0;max-width:none;margin:0!important;padding:0;pointer-events:none;overflow:visible}" +
    // Small tiles (the tile is a size container): smaller circles.
    "@container (max-width:260px){.plyr .svp-tc{right:8px}.plyr .svp-tc-top{top:calc(8px + var(--svp-tc-off,0px))}.plyr .svp-tc-bottom{top:calc(44px + var(--svp-tc-off,0px))}" + B + "{width:30px!important;height:30px!important;min-width:30px!important}" + B + " svg{width:15px!important;height:15px!important}}" +
    // Products at the top right move below the two circles.
    live + " .svp-shop-bag," + live + " .svp-shop-pos-top-right .svp-shop-cards{top:calc(var(--svp-shop-t,12px) + 88px + var(--svp-tc-off,0px))}";
  document.head.appendChild(st);
}
export function tileCtrls(player, labels) {
  var L = labels || {};
  var c = player && player.elements && player.elements.container;
  if (!c || c.querySelector(".svp-tc")) return;
  tileCtrlsCss();
  var pill = function (where, cls) {
    var el = document.createElement("div");
    el.className = "svp-tc svp-tc-" + where;
    el.innerHTML = '<button type="button" class="svp-tc-btn ' + cls + '"></button>';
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
    mute.innerHTML = muted ? TC_ICON.muted : TC_ICON.sound;
    mute.setAttribute("aria-label", (muted ? L.unmute : L.mute) || "");
    play.innerHTML = playing ? TC_ICON.pause : TC_ICON.play;
    play.setAttribute("aria-label", (playing ? L.pause : L.play) || "");
    c.classList.toggle("svp-tc-live", playing || !!player.__svpUserPaused);
  };
  // Our buttons sit on the video (and over the popup opener): keep their
  // taps from toggling play underneath or opening anything.
  [top, bottom].forEach(function (box) {
    ["click", "pointerdown", "mousedown", "touchstart", "dblclick"].forEach(function (ev) {
      box.addEventListener(ev, function (e) {
        e.stopPropagation();
      }, ev === "touchstart" ? { passive: true } : false);
    });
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
  ["play", "playing", "pause", "ended", "volumechange", "ready"].forEach(function (ev) {
    try {
      player.on(ev, sync);
    } catch (e) {}
  });
  c.appendChild(top);
  c.appendChild(bottom);
  sync();
}

