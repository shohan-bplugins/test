import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFetcher } from "@remix-run/react";
import {
  Banner,
  BlockStack,
  Box,
  Button,
  ButtonGroup,
  Text,
} from "@shopify/polaris";
import {
  appFetch,
  connectAccount,
  pickFromDropbox,
  preloadDropbox,
} from "./cloudPickers";
import { useT } from "../../i18n";

const LIBRARY_URL = "/app/api/library";
const CLOUD_URL = "/app/api/cloud";

// Google Drive uses a connected account with the drive.file scope + Google
// Picker (the merchant chooses videos; the app sees only those). Dropbox uses
// only the Dropbox Chooser: no OAuth, so the Dropbox app needs no production
// approval and has no user limit. TikTok and Instagram use their own importer
// (SocialImporter). Picked videos are saved to the library.
export const FOLDERS = ["shopify", "youtube", "vimeo", "tiktok", "instagram", "gdrive", "dropbox"];
// Folders with a connected account (OAuth + CloudBrowser).
const CLOUD = new Set(["gdrive"]);
// TikTok and Instagram: connected accounts too, but with SocialImporter
// instead of the cloud Connect/Browse panels.
const SOCIAL = new Set(["tiktok", "instagram"]);
// Folders whose videos come from our own library (LibraryVideo rows) rather
// than Shopify Files.
const LIBRARY = new Set(["gdrive", "dropbox", ...SOCIAL]);

// Which folder a Shopify file node belongs in. YouTube/Vimeo links added in
// the picker are stored by Shopify as ExternalVideo files with a `host`.
function shopifyFolderOf(node) {
  const host = String(node?.host || "").toUpperCase();
  if (host === "YOUTUBE") return "youtube";
  if (host === "VIMEO") return "vimeo";
  const origin = String(node?.originUrl || node?.embedUrl || "");
  if (/youtu\.?be/i.test(origin)) return "youtube";
  if (/vimeo\.com/i.test(origin)) return "vimeo";
  return "shopify";
}

// A library row in the same `{ node }` shape as a Shopify file, so the grid,
// list, preview and every page's "selected file → url" logic work unchanged:
// they all fall back to `node.url` for anything that is not a Shopify Video.
export function libraryItemToEdge(row, id = `library:${row.id}`) {
  return {
    node: {
      id,
      libraryId: row.id,
      provider: row.provider,
      url: row.url,
      alt: row.name,
      filename: row.name,
      mimeType: row.mimeType || "video/mp4",
      // TikTok/Instagram videos play in the platform's official embed (iframe),
      // except Instagram videos the app has a plain file for.
      embedUrl:
        SOCIAL.has(row.provider) && /^https:\/\/www\.(instagram|tiktok)\.com\//.test(row.url) ? row.url : undefined,
      preview: row.thumbnail ? { image: { url: row.thumbnail } } : null,
    },
  };
}

/**
 * Folder state for the video modal: the active folder, the files to show in
 * it, the library (Drive, Dropbox, TikTok, Instagram), and the connected
 * accounts (loaded the first time one of those folders is opened).
 */
export function useVideoFolders(filteredFiles) {
  const [folder, setFolderState] = useState("shopify");
  // Search within a library folder (the TikTok folder shows a search box).
  const [search, setSearch] = useState("");
  const setFolder = useCallback((next) => {
    setFolderState(next);
    setSearch("");
  }, []);
  const list = useFetcher({ key: "video-library" });
  const cloud = useFetcher({ key: "cloud-connections" });
  const mutate = useFetcher();
  const isCloud = CLOUD.has(folder);
  const isLibrary = LIBRARY.has(folder);
  // Every folder with a connected account needs the connection status.
  const needsConnections = isCloud || SOCIAL.has(folder);

  useEffect(() => {
    // Also for "Shopify uploads", which leaves out the library's copies.
    if (list.state === "idle" && !list.data) list.load(LIBRARY_URL);
    if (!isLibrary) return;
    if (needsConnections && cloud.state === "idle" && !cloud.data) cloud.load(CLOUD_URL);
  }, [isLibrary, needsConnections, list, cloud]);

  // Refresh the library after an add or remove completes.
  const lastMutation = useRef(null);
  useEffect(() => {
    if (mutate.state === "idle" && mutate.data && mutate.data !== lastMutation.current) {
      lastMutation.current = mutate.data;
      list.load(LIBRARY_URL);
    }
  }, [mutate.state, mutate.data, list]);

  // This folder's library rows, before the search filter.
  const libraryItems = useMemo(
    () =>
      isLibrary
        ? (list.data?.items || []).filter((row) => row.provider === folder)
        : [],
    [isLibrary, folder, list.data],
  );

  // Instagram and Drive videos are copied into Shopify Files to play from
  // there. They already have their own folder, so the copy isn't listed again.
  const copies = useMemo(
    () => new Set((list.data?.items || []).map((row) => row.shopifyFileId).filter(Boolean)),
    [list.data],
  );

  const visibleFiles = useMemo(() => {
    if (isLibrary) {
      const q = search.trim().toLowerCase();
      return libraryItems
        .filter((row) => !q || String(row.name || "").toLowerCase().includes(q))
        .map((row) => libraryItemToEdge(row));
    }
    return (filteredFiles || []).filter(
      (edge) => shopifyFolderOf(edge?.node) === folder && !copies.has(edge?.node?.id),
    );
  }, [isLibrary, folder, filteredFiles, libraryItems, search, copies]);

  const addToLibrary = useCallback(
    (provider, files) =>
      mutate.submit(
        { provider, files },
        { method: "POST", action: LIBRARY_URL, encType: "application/json" },
      ),
    [mutate],
  );

  const removeFromLibrary = useCallback(
    (libraryId) =>
      mutate.submit(
        { id: libraryId },
        { method: "DELETE", action: LIBRARY_URL, encType: "application/json" },
      ),
    [mutate],
  );

  const reloadConnections = useCallback(() => cloud.load(CLOUD_URL), [cloud]);

  // Keep the last known connection status while it reloads, so the folder
  // doesn't flash back to a spinner (and re-create its panel) on every check.
  const lastConnections = useRef(null);
  if (cloud.data?.connections) lastConnections.current = cloud.data.connections;
  const connections = lastConnections.current;

  const disconnectCloud = useCallback(
    async (provider) => {
      try {
        await appFetch(CLOUD_URL, { intent: "disconnect", provider });
      } catch (err) {
        console.error(`[cloud] disconnect ${provider} failed:`, err);
      } finally {
        cloud.load(CLOUD_URL);
      }
    },
    [cloud],
  );
  const reloadLibrary = useCallback(() => list.load(LIBRARY_URL), [list]);

  return {
    folder,
    setFolder,
    isCloud,
    isLibrary,
    visibleFiles,
    libraryItems,
    search,
    setSearch,
    config: list.data?.config,
    connections,
    disconnectCloud,
    reloadConnections,
    reloadLibrary,
    libraryLoading: isLibrary && (!list.data || (isCloud && !connections)),
    saving: mutate.state !== "idle",
    addToLibrary,
    removeFromLibrary,
  };
}

/**
 * Folder switcher. A segmented button group rather than Polaris Tabs: Tabs
 * measures its width on mount, and inside the App Bridge modal iframe that
 * measurement runs before the modal is visible, so every tab but one was
 * pushed into a "More views" menu. All five sources now stay visible, and the
 * row scrolls sideways on narrow screens instead of hiding any.
 */
export function FolderTabs({ folder, setFolder }) {
  const t = useT("media");
  return (
    <div
      role="group"
      aria-label={t("folder.label")}
      style={{ overflowX: "auto", maxWidth: "100%" }}
    >
      <ButtonGroup variant="segmented" noWrap>
        {FOLDERS.map((id) => (
          <Button
            key={id}
            pressed={folder === id}
            onClick={() => setFolder(id)}
          >
            {t(`folder.${id}`)}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
}

/**
 * The top of the Google Drive folder, kept deliberately simple:
 *
 *   • not connected → one card with a single "Connect" button. Connecting is
 *     a one-time step. Afterwards CloudBrowser lists the account's videos:
 *     only the ones chosen in the Google Picker (drive.file).
 *   • connected     → nothing here; CloudBrowser shows the account and
 *                     Disconnect in its own header (a single, stable bar).
 *
 * When the server has no OAuth client secret for the provider, connecting
 * can't work; a warning says so instead of falling back to the old picker.
 */
export function CloudFolderPanel({ provider, connection, reloadConnections }) {
  const t = useT("media");
  const anchor = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const configured = !!connection?.configured;
  // The modal content lives in its own iframe; popups must open from it.
  const frame = () => anchor.current?.ownerDocument?.defaultView || window;

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await connectAccount(frame(), provider);
    } catch (err) {
      console.error(`[cloud] connect ${provider} failed:`, err);
      setError(t(err.message === "popup-blocked" ? "cloud.openFailed" : "account.connectFailed"));
    } finally {
      setBusy(false);
      reloadConnections();
    }
  };

  return (
    <div ref={anchor}>
      <Box padding="300">
        <Box
          paddingBlock="1000"
          paddingInline="600"
          background="bg-surface-secondary"
          borderWidth="025"
          borderColor="border"
          borderRadius="300"
        >
          <BlockStack gap="400" inlineAlign="center">
            <BlockStack gap="200" inlineAlign="center">
              <Text as="h3" variant="headingMd" alignment="center">
                {t(`account.${provider}.connectTitle`)}
              </Text>
              <Box maxWidth="420px">
                <Text as="p" tone="subdued" alignment="center">
                  {t(
                    provider === "gdrive"
                      ? "account.gdrive.connectHelp"
                      : "account.connectHelp",
                  )}
                </Text>
              </Box>
            </BlockStack>

            {!configured ? (
              <Banner tone="warning">{t(`cloud.${provider}.notConfigured`)}</Banner>
            ) : null}
            {error ? (
              <Banner tone="critical" onDismiss={() => setError(null)}>
                {error}
              </Banner>
            ) : null}

            <Button
              variant="primary"
              size="large"
              onClick={connect}
              loading={busy}
              disabled={!configured}
            >
              {t(`account.${provider}.connect`)}
            </Button>
          </BlockStack>
        </Box>
      </Box>
    </div>
  );
}

/**
 * The top of the Dropbox folder: a "Choose from Dropbox" button that opens
 * the Dropbox Chooser. Picked videos get permanent shared links, which the
 * server rewrites to stream URLs and saves to the library (listed below).
 * The Chooser needs only the app key and the app's domains listed under
 * "Chooser / Saver / Embedder domains" in the Dropbox App Console.
 */
export function DropboxChooserPanel({ config, saving, addToLibrary }) {
  const t = useT("media");
  const anchor = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const appKey = config?.dropboxAppKey || "";
  // The modal content lives in its own iframe; the Chooser must open from it.
  const frame = () => anchor.current?.ownerDocument?.defaultView || window;

  // Load dropins.js ahead of the click, so the Chooser's popup opens inside
  // the click's user activation and isn't blocked.
  useEffect(() => {
    if (appKey) preloadDropbox(frame(), appKey);
  }, [appKey]);

  const choose = async () => {
    setBusy(true);
    setError(null);
    try {
      const picked = await pickFromDropbox(frame(), { appKey });
      if (picked.length) addToLibrary("dropbox", picked);
    } catch (err) {
      console.error("[cloud] Dropbox Chooser failed:", err);
      setError(t("cloud.openFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={anchor}>
      <Box padding="300">
        <Box
          padding="500"
          background="bg-surface-secondary"
          borderWidth="025"
          borderColor="border"
          borderRadius="300"
        >
          <BlockStack gap="300" inlineAlign="center">
            <Box maxWidth="460px">
              <BlockStack gap="100" inlineAlign="center">
                <Text as="p" alignment="center">
                  {t("cloud.dropbox.help")}
                </Text>
                <Text as="p" tone="subdued" variant="bodySm" alignment="center">
                  {t("cloud.dropbox.shareNote")}
                </Text>
              </BlockStack>
            </Box>

            {!appKey ? (
              <Banner tone="warning">{t("cloud.dropbox.notConfigured")}</Banner>
            ) : null}
            {error ? (
              <Banner tone="critical" onDismiss={() => setError(null)}>
                {error}
              </Banner>
            ) : null}

            <Button
              variant="primary"
              onClick={choose}
              loading={busy || saving}
              disabled={!appKey}
            >
              {t("cloud.dropbox.add")}
            </Button>
          </BlockStack>
        </Box>
      </Box>
    </div>
  );
}
