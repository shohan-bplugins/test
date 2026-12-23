// Dev only. In `npm run dev`, Vite adds each component stylesheet as a
// <style data-vite-dev-id> tag in <head>. entry.client.jsx renders the app with
// createRoot(document), and on its first render React 18 removes the whole
// <html> element and builds a new one. Any Vite style tag added before that
// moment is thrown away with the old <head>, so, depending on timing, some
// panels show up unstyled. The production build loads CSS with <link> tags that
// React renders itself, so only dev is affected.
// This moves Vite's style tags from the old <head> into the new one when React
// replaces it (the same nodes, so CSS hot reload keeps working).
export function keepDevStyles() {
  if (typeof document === "undefined" || window.__keepDevStyles) return;
  window.__keepDevStyles = true;
  let head = document.head;
  const rescue = () => {
    const now = document.head;
    if (!now || now === head) return;
    for (const st of head.querySelectorAll("style[data-vite-dev-id]")) {
      const id = st.getAttribute("data-vite-dev-id");
      if (!now.querySelector(`style[data-vite-dev-id="${CSS.escape(id)}"]`)) now.appendChild(st);
    }
    head = now;
  };
  new MutationObserver(rescue).observe(document, { childList: true, subtree: true });
}
