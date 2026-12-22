/**
 * Social share: the icons, brand colours and CSS of the storefront's Share
 * button and menu, for the customize page's preview. A copy of the same
 * constants in extensions/star-video-player/assets/svp-player.js
 * (SVP_SHARE_BRAND / SVP_SHARE_ICONS / SVP_SHARE_CSS / SVP_SHARE_POP_CSS /
 * svpSharePlace / svpShareHost), since app code cannot
 * import from extensions/: keep the two in step.
 */
export const SHARE_BRAND = {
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
const SVP_SHARE_STROKE =
  'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
export const SHARE_ICONS = {
  share:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  copy:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  check:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>',
  facebook:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M9.5 22v-8.5H7v-3h2.5V8.3c0-2.4 1.5-3.8 3.7-3.8 1 0 2 .1 2.3.2v2.7h-1.6c-1.2 0-1.5.6-1.5 1.5v1.6h3l-.4 3h-2.6V22z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>',
  whatsapp:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 20.5l1.3-4.6A8.5 8.5 0 1 1 8.2 19.3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path fill="currentColor" d="M9 7.8c.3-.3.7-.3.9 0l1 1.6c.2.3.1.6-.1.9l-.5.5c.6 1.2 1.6 2.2 2.8 2.8l.5-.5c.3-.2.6-.3.9-.1l1.6 1c.3.2.3.6 0 .9l-.7.7c-.6.6-1.6.7-2.4.3A10 10 0 0 1 8.1 11c-.4-.8-.3-1.8.3-2.4z"/></svg>',
  pinterest:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><path d="M9.5 21l2.2-9"/><path d="M10.4 15.2c.6.9 1.6 1.3 2.7 1.3 3 0 4.9-2.7 4.9-5.8 0-3.3-2.6-5.7-6-5.7-3.9 0-6.2 2.8-6.2 5.6 0 1.3.5 2.6 1.4 3.1"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M4.5 8.5h3V20h-3zM6 3.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM10 8.5h2.9v1.6h.04c.4-.76 1.38-1.56 2.85-1.56 3.05 0 3.61 2 3.61 4.6V20h-3v-6.1c0-1.45-.03-3.3-2.02-3.3-2.02 0-2.33 1.58-2.33 3.2V20H10z"/></svg>',
  telegram:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M21.9 4.3 18.7 19.4c-.24 1.06-.87 1.32-1.76.82l-4.86-3.58-2.34 2.25c-.26.26-.48.48-.98.48l.35-4.94 9-8.13c.39-.35-.09-.54-.6-.2L6.4 13.1 1.6 11.6c-1.04-.33-1.06-1.04.22-1.54L20.6 2.8c.87-.32 1.63.2 1.3 1.5z"/></svg>',
  email:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/></svg>',
  reddit:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg>',
  threads:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"/></svg>',
  bluesky:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"/></svg>',
  tumblr:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M14.563 24c-5.093 0-7.031-3.756-7.031-6.411V9.747H5.116V6.648c3.63-1.313 4.512-4.596 4.71-6.469C9.84.051 9.941 0 9.999 0h3.517v6.114h4.801v3.633h-4.82v7.47c.016 1.001.375 2.371 2.207 2.371h.09c.631-.02 1.486-.205 1.936-.419l1.156 3.425c-.436.636-2.4 1.374-4.156 1.404h-.178l.011.002z"/></svg>',
  line:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path transform="translate(3 3) scale(.75)" d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>',
  sms:
    "<svg viewBox=\"0 0 24 24\" " + SVP_SHARE_STROKE + ' aria-hidden="true" focusable="false"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>',
};

// Page CSS for the parts that live in the player's own markup. The popup and
// the floating button are drawn inside a shadow root (svpShareHost), where
// the theme's CSS can't reach them, so they look the same on every theme.
export const SHARE_CSS =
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
export const SHARE_POP_CSS =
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
export function shareHost(container) {
  var host = document.createElement("div");
  host.className = "svp-share-host";
  var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
  var style = document.createElement("style");
  style.textContent = SHARE_POP_CSS;
  root.appendChild(style);
  container.appendChild(host);
  return root;
}

// Puts the popup next to its button: above a control-bar button, below a
// floating one, kept inside the player, with its arrow on the button.
export function sharePlace(container, btn, menu, above) {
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
