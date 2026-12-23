// Plyr only marks its fallback full screen (.plyr--fullscreen-fallback); in
// the browser's own full screen the player gets no class at all. The popup
// preview (POPUP_CSS: corner popup controls) and tile corner controls trim
// the control bar with .plyr:not(.plyr--fullscreen-active), so set that class
// from Plyr's enter / exit events, which bubble from the player's container.
// Same as the storefront's svp-player.js.
export function plyrFullscreenClass() {
  if (typeof document === "undefined" || window.__svpFsClass) return;
  window.__svpFsClass = true;
  const mark = (e) => {
    const plyr = e.target?.closest?.(".plyr");
    if (plyr) {
      plyr.classList.toggle(
        "plyr--fullscreen-active",
        e.type === "enterfullscreen",
      );
    }
  };
  document.addEventListener("enterfullscreen", mark, true);
  document.addEventListener("exitfullscreen", mark, true);
}
