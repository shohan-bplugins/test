import { RemixBrowser } from "@remix-run/react";
import { startTransition, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { keepDevStyles } from "./utils/keepDevStyles.client";
import { plyrFullscreenClass } from "./utils/plyrFullscreenClass.client";

// Dev only: keeps component styles that Vite added before React's first
// render, which replaces <html> (see utils/keepDevStyles.client.js).
if (import.meta.env.DEV) keepDevStyles();

// Plyr players get .plyr--fullscreen-active in full screen, so a corner
// popup shows the merchant's full control bar there.
plyrFullscreenClass();

startTransition(() => {
  createRoot(document).render(
    <StrictMode>
      <RemixBrowser
        future={{
          v7_fetcherPersist: true,
          v7_normalizeFormMethod: true,
          v7_partialHydration: true,
          v7_relativeSplatPath: true,
        }}
      />
    </StrictMode>,
  );
});
