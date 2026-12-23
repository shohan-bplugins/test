/**
 * Social share in the customize page's preview: the same Share button and
 * menu the storefront adds (svpShareAttach in svp-player.js), drawn on the
 * preview's Plyr player. The menu opens and closes like the real one, but its
 * targets don't share anything: there is no store page behind the preview.
 */
import {
  SHARE_BRAND,
  SHARE_CSS,
  SHARE_ICONS,
  shareHost,
  sharePlace,
} from "./shareAssets";

const STYLE_ID = "svp-share-css";

/**
 * @param {object}   player  the preview's Plyr instance
 * @param {object}   share   normalised options.share
 * @param {Function} label   (network | "share") => the text to show
 * @param {object}   [own]   for a viewer without a Plyr control bar (the
 *   story viewer), as svpShareAttach's `own` on the storefront:
 *   { container, button, onOpen, onClose }. Its button opens the menu, which
 *   sits in `container`, below the button. `player` is then unused.
 * @returns {Function} removes everything it added
 */
export function attachSharePreview(player, share, label, own) {
  const container = own ? own.container : player?.elements?.container;
  if (!container || !share?.enabled || !share.networks?.length) return () => {};
  if (!document.getElementById(STYLE_ID)) {
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = SHARE_CSS;
    document.head.appendChild(el);
  }

  let bar =
    !own &&
    share.placement === "controls" &&
    container.querySelector(".plyr__controls");
  // Plyr builds an empty bar when every control is off: that counts as none.
  if (bar && !bar.querySelector(".plyr__controls__item")) bar = null;
  // A YouTube / Vimeo player builds its bar once ready: wait for it, as the
  // storefront does (svpShareAttach), rather than float the button.
  if (!own && share.placement === "controls" && !bar && !player.ready) {
    let undo = null;
    let gone = false;
    const onReady = () => {
      if (!gone && !undo) undo = attachSharePreview(player, share, label);
    };
    player.on("ready", onReady);
    return () => {
      gone = true;
      try {
        player.off("ready", onReady);
      } catch {
        // destroyed already
      }
      undo?.();
    };
  }
  const inBar = !!bar;

  const btn = own ? own.button : document.createElement("button");
  if (!own) {
    btn.type = "button";
    btn.className = inBar
      ? "plyr__controls__item plyr__control svp-share-btn svp-share-ctl"
      : `svp-share-btn svp-share-ov svp-share-at-${share.placement}`;
  }
  btn.setAttribute("aria-label", label("share"));
  btn.setAttribute("aria-haspopup", "true");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = SHARE_ICONS.share;
  const tip = document.createElement("span");
  tip.className = "plyr__tooltip";
  tip.textContent = label("share");
  if (inBar) btn.appendChild(tip);
  else btn.title = label("share");
  if (own) btn.hidden = false;

  const menu = document.createElement("ul");
  menu.className = "svp-share-menu";
  menu.hidden = true;
  const status = document.createElement("li");
  status.className = "svp-share-status";
  let copiedTimer = 0;
  for (const network of share.networks) {
    const li = document.createElement("li");
    const item = document.createElement("button");
    item.type = "button";
    item.className = "svp-share-item";
    const ico = document.createElement("span");
    ico.className = "svp-share-ico";
    ico.style.background = SHARE_BRAND[network][0];
    ico.innerHTML = SHARE_ICONS[network];
    const text = document.createElement("span");
    text.className = "svp-share-label";
    text.textContent = label(network);
    item.title = label(network);
    item.append(ico, text);
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      if (network !== "copy") return toggle(false);
      // Show what shoppers see after copying; there is no page to copy here.
      clearTimeout(copiedTimer);
      item.classList.add("svp-share-done");
      ico.innerHTML = SHARE_ICONS.check;
      status.textContent = label("copied");
      sharePlace(container, btn, menu, inBar);
      copiedTimer = setTimeout(() => {
        item.classList.remove("svp-share-done");
        ico.innerHTML = SHARE_ICONS.copy;
        status.textContent = "";
        if (!menu.hidden) sharePlace(container, btn, menu, inBar);
      }, 2000);
    });
    li.appendChild(item);
    menu.appendChild(li);
  }
  menu.appendChild(status);

  // The popup is in a shadow root: the event's path says where the click was.
  const onDocDown = (e) => {
    const path = e.composedPath();
    if (!path.includes(menu) && !path.includes(btn)) toggle(false);
  };
  function toggle(open) {
    if (open) document.addEventListener("pointerdown", onDocDown, true);
    else document.removeEventListener("pointerdown", onDocDown, true);
    status.textContent = "";
    menu.hidden = !open;
    if (open) sharePlace(container, btn, menu, inBar);
    const was = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(open));
    container.classList.toggle("svp-share-open", open);
    if (own && open !== was) (open ? own.onOpen : own.onClose)?.();
  }
  const onBtn = (e) => {
    e.stopPropagation();
    toggle(menu.hidden);
  };
  btn.addEventListener("click", onBtn);
  menu.addEventListener("click", (e) => e.stopPropagation());
  menu.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      toggle(false);
      btn.focus();
    }
  });

  // Drawn in a shadow root over the player, as on the storefront.
  const root = shareHost(container);
  if (own) {
    // The viewer's own button is already in place.
  } else if (inBar) {
    bar.insertBefore(btn, bar.querySelector('[data-plyr="fullscreen"]'));
  } else root.appendChild(btn);
  root.appendChild(menu);

  return () => {
    clearTimeout(copiedTimer);
    document.removeEventListener("pointerdown", onDocDown, true);
    container.classList.remove("svp-share-open");
    btn.removeEventListener("click", onBtn);
    if (own) {
      // The button belongs to the viewer: leave it, empty and hidden.
      btn.innerHTML = "";
      btn.removeAttribute("title");
      btn.hidden = true;
    } else btn.remove();
    root.host?.remove();
  };
}
