import { useEffect, useState } from "react";

const RETRY_MS = 3000;
const MAX_TRIES = 5;

/**
 * A component whose code is split out of the page and fetched after it starts.
 *
 * Used instead of React.lazy for two reasons:
 *
 *  1. React.lazy starts the download while the page is still hydrating. React
 *     may rebuild the document's <head> then, which throws away the stylesheet
 *     link Vite has just added for the panel. Vite waits for that link for
 *     ever, so the panel never appears and nothing reports an error. Here the
 *     download starts in an effect, which only runs once hydration is done.
 *  2. Once the code is here the panel renders straight away. React.lazy always
 *     shows its fallback for a moment on first use, which would leave a
 *     just-opened settings section empty exactly when the settings search
 *     looks inside it for the match.
 *
 * Renders nothing on the server and until the code has arrived. Import the
 * panel's CSS in the route if anything else on the page is styled by it.
 *
 * @param {() => Promise<React.ComponentType>} load resolves to the component,
 *   e.g. () => import("./Panel").then((m) => m.default)
 */
export function lazyPanel(load) {
  let Loaded = null;
  let pending = null;
  const fetchPanel = () => {
    pending ??= load().then(
      (Component) => {
        Loaded = Component;
        return Component;
      },
      (error) => {
        pending = null; // so the next attempt really tries again
        throw error;
      },
    );
    return pending;
  };

  function LazyPanel(props) {
    const [Panel, setPanel] = useState(() => Loaded);

    useEffect(() => {
      if (Panel) return undefined;
      let timer;
      let gone = false;
      const attempt = (tries) => {
        fetchPanel().then(
          (Component) => {
            if (!gone) setPanel(() => Component);
          },
          (error) => {
            if (gone) return;
            if (tries < MAX_TRIES) {
              timer = setTimeout(() => attempt(tries + 1), RETRY_MS);
            } else {
              console.error("Could not load part of this page:", error);
            }
          },
        );
      };
      attempt(1);
      return () => {
        gone = true;
        clearTimeout(timer);
      };
    }, [Panel]);

    return Panel ? <Panel {...props} /> : null;
  }

  /**
   * Fetch the code now, so the panel is ready before it is first shown. Call
   * it from an effect (see above). Never rejects.
   */
  LazyPanel.preload = () => fetchPanel().then(() => {}, () => {});
  return LazyPanel;
}
