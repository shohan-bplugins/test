import { useEffect } from "react";
import {
  useLocation,
  useNavigate,
  useNavigationType,
} from "@remix-run/react";

/**
 * In-app back navigation.
 *
 * This used to decide "is there somewhere to go back to?" from
 * `window.history.state.idx`. Inside the Shopify admin that value is not
 * reliable: App Bridge syncs the iframe's history with the admin URL, and when
 * `idx` is missing every back button fell through to the dashboard. It also
 * stepped back only one entry, so on pages that push a history entry per
 * filter change (Analytics' date range) "back" just undid the last filter.
 *
 * Instead, the app layout records its own history from the router itself
 * (location keys + navigation type, which App Bridge never touches), and
 * goBack jumps to the nearest earlier entry on a *different* page.
 */

// Module state: lives as long as the app frame does. A full reload of the
// frame starts a fresh history, and back then uses the fallback.
const stack = []; // [{ key, pathname }]
let current = -1;

function record(location, type) {
  const entry = { key: location.key, pathname: location.pathname };
  if (current >= 0 && stack[current]?.key === entry.key) return; // re-render / StrictMode

  if (type === "POP") {
    const found = stack.findIndex((e) => e.key === entry.key);
    if (found !== -1) {
      current = found;
      return;
    }
    // Unknown entry (first render, or a back/forward past what we saw):
    // start over from here.
    stack.length = 0;
    stack.push(entry);
    current = 0;
    return;
  }

  if (type === "REPLACE" && current >= 0) {
    stack[current] = entry;
    return;
  }

  // PUSH: drop any forward entries, then add this one.
  stack.length = current + 1;
  stack.push(entry);
  current = stack.length - 1;
}

/** Call once in the app layout (routes/app.jsx) so goBack knows the history. */
export function useTrackNavHistory() {
  const location = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    record(location, type);
  }, [location, type]);
}

/**
 * Returns a back handler that goes to the previous page the merchant was on,
 * and falls back to a destination (the dashboard by default) when this page
 * was opened directly.
 *
 * @param {string} fallback  where to go when there's no earlier page.
 */
export function useGoBack(fallback = "/app") {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    for (let i = current - 1; i >= 0; i--) {
      if (stack[i].pathname !== location.pathname) {
        navigate(i - current);
        return;
      }
    }
    navigate(fallback);
  };
}
