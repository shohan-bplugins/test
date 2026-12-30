import { vitePlugin as remix } from "@remix-run/dev";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { PLAYER_SRC, writePlayer } from "./scripts/min-player.mjs";

// Related: https://github.com/remix-run/remix/issues/2835#issuecomment-1144102176
// Replace the HOST env var with SHOPIFY_APP_URL so that it doesn't break the remix server. The CLI will eventually
// stop passing in HOST, so we can remove this workaround after the next major release.
if (
  process.env.HOST &&
  (!process.env.SHOPIFY_APP_URL ||
    process.env.SHOPIFY_APP_URL === process.env.HOST)
) {
  process.env.SHOPIFY_APP_URL = process.env.HOST;
  delete process.env.HOST;
}

const host = new URL(process.env.SHOPIFY_APP_URL || "http://localhost")
  .hostname;
let hmrConfig;

if (host === "localhost") {
  hmrConfig = {
    protocol: "ws",
    host: "localhost",
    port: 8080,
    clientPort: 8080,
  };
} else {
  hmrConfig = {
    protocol: "wss",
    host: host,
    port: parseInt(process.env.FRONTEND_PORT) || 8080,
    clientPort: 443,
  };
}

// Keeps the storefront player's minified copy in step with its source: on
// start, on build, and on every save while the dev server runs.
const minifyStorefrontPlayer = () => ({
  name: "minify-storefront-player",
  async buildStart() {
    await writePlayer();
  },
  configureServer(server) {
    server.watcher.add(PLAYER_SRC);
    server.watcher.on("change", (file) => {
      if (file !== PLAYER_SRC) return;
      writePlayer().catch((e) =>
        server.config.logger.error(`svp-player.js: ${e.message}`),
      );
    });
  },
});

export default defineConfig({
  server: {
    port: Number(process.env.PORT || 8080),
    hmr: hmrConfig,
    fs: {
      // See https://vitejs.dev/config/server-options.html#server-fs-allow
      // "." (the project root) matters: anything Vite is asked for outside the
      // allow list is answered with a 403 whose body is TEXT, and a module the
      // browser imported then dies as "Failed to fetch dynamically imported
      // module" with no clue as to why.
      allow: [".", "app", "node_modules"],
    },
    watch: {
      // Polling is deliberate (it survives editors and mounted volumes that
      // don't emit fs events), but it must not include node_modules: polling
      // ~100k files pegs a core, and a stalled dev server answers a module
      // request slowly enough for the tunnel to give up — which surfaces as a
      // failed dynamic import and Remix's "reloading page..." loop.
      usePolling: true,
      interval: 300,
      ignored: ["**/node_modules/**", "**/build/**", "**/.git/**"],
    },
  },
  plugins: [
    minifyStorefrontPlayer(),
    remix({
      ignoredRouteFiles: ["**/.*"],
      future: {
        // Remix v2 maps this to React Router's v7_relativeSplatPath.
        v3_relativeSplatPath: true,
      },
    }),
    tsconfigPaths(),
  ],
  // Pinned so the optimizer runs ONCE at startup. When Vite discovers a new
  // dependency mid-session it re-optimizes and answers in-flight requests with
  // a 504 "Outdated Optimize Dep" — the browser reports that as a failed
  // dynamic import, Remix reloads, and the reload trips the same race again.
  // These are every bare dependency the browser graph actually reaches.
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@remix-run/react",
      "@shopify/polaris",
      "@shopify/polaris-icons",
      "@shopify/app-bridge-react",
      "@shopify/shopify-app-remix/react",
      "@shopify/shopify-app-remix/server",
      "remix-utils/client-only",
      "react-simple-maps",
      "axios",
    ],
  },
  build: {
    assetsInlineLimit: 0,
  },
});
