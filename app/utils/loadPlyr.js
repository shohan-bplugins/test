// Plyr (the admin's preview player) used to be a <script> in root.jsx, so every
// admin page downloaded and parsed it, including pages that never show a
// player. Pages that do now call loadPlyr(), which injects the script once and
// resolves with window.Plyr. Its CSS ships with those routes (styles/plyr.css).

export const PLYR_SRC = "https://cdn.plyr.io/3.7.8/plyr.js";

// For a route's `links` export: starts the download alongside the page's own
// assets on a full page load, before React mounts and calls loadPlyr().
export const plyrPreloadLinks = [
  // No crossOrigin on either: the script is fetched in no-cors mode, and the
  // preload must use the same mode or the browser downloads it twice.
  { rel: "preconnect", href: "https://cdn.plyr.io/" },
  { rel: "preload", as: "script", href: PLYR_SRC },
];

let pending = null;

export function loadPlyr() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.Plyr) return Promise.resolve(window.Plyr);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PLYR_SRC;
      script.async = true;
      script.onload = () => resolve(window.Plyr);
      script.onerror = () => {
        pending = null; // let a later call retry
        script.remove();
        reject(new Error("Plyr failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return pending;
}
