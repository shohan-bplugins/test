/**
 * App-wide toast that shows at the TOP of the app.
 *
 * App Bridge's `shopify.toast.show()` is drawn by the Shopify admin itself,
 * always at the bottom, with no position option. So every toast in the app
 * goes through `showToast()` instead, which hands it to <TopToastHost>
 * (mounted once in routes/app.jsx) to render at the top of the app frame.
 *
 * Same options as App Bridge: { isError, duration }.
 *
 * Fallback to App Bridge (bottom) only when the top host can't be seen:
 * - no host mounted (e.g. a page outside the admin layout), or
 * - an App Bridge <ui-modal> is open — the admin draws that modal over the
 *   whole app frame, so a toast inside the frame would sit under it.
 */

const listeners = new Set();
let nextId = 1;

export function subscribeToasts(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isHostModalOpen() {
  if (typeof document === "undefined") return false;
  return Array.from(document.querySelectorAll("ui-modal")).some((m) => {
    try {
      // contentWindow is only available while the modal is open.
      return Boolean(m.contentWindow);
    } catch {
      return false;
    }
  });
}

export function showToast(message, options = {}) {
  if (typeof window === "undefined" || !message) return;

  if (!listeners.size || isHostModalOpen()) {
    window.shopify?.toast?.show(message, options);
    return;
  }

  const toast = {
    id: nextId++,
    message: String(message),
    isError: Boolean(options.isError),
    duration: options.duration ?? 5000,
  };
  listeners.forEach((listener) => listener(toast));
}
