import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Icon,
  InlineStack,
  Spinner,
  Text,
  TextField,
} from "@shopify/polaris";
import {
  ClockIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from "@shopify/polaris-icons";
import MediaCard from "../MediaCard/MediaCard";
import { appFetch, openDrivePicker } from "./cloudPickers";
import { libraryItemToEdge } from "./VideoFolders";
import { useT, useLocale } from "../../i18n";

/**
 * A connected Google Drive or Dropbox inside the media modal.
 *
 * Google Drive (drive.file scope): the list shows only the videos the
 * merchant has chosen for this app. "Choose from Google Drive" opens the
 * Google Picker; each chosen video is shared publicly, added to the library,
 * and the first one is selected. The app never lists the rest of the Drive.
 *
 * Dropbox: shows every video in the account (newest first), re-fetched while
 * on screen — every SYNC_INTERVAL, when the tab becomes visible again, and on
 * Refresh — so new uploads appear without reconnecting.
 *
 * Clicking a video shares it, adds it to the library and selects it, so
 * "Insert selected" works like any other file.
 */

const ENDPOINTS = {
  gdrive: "/app/api/cloud/drive",
  dropbox: "/app/api/cloud/dropbox",
};
const SYNC_INTERVAL = 30_000;

// The two APIs page differently; normalize to { folders, videos, next }.
function normalize(provider, res) {
  return provider === "gdrive"
    ? {
        folders: res.folders || [],
        videos: res.videos || [],
        next: res.nextPageToken || null,
      }
    : { folders: [], videos: res.videos || [], next: res.cursor || null };
}

export default function CloudBrowser({
  provider,
  isGridView,
  // True while the preview panel is open beside the list (Always-on preview):
  // cards use the same compact columns as the Shopify library then.
  compact = false,
  // Preview button: called with a playable node (or null on failure). The
  // link comes from /app/api/cloud/preview and doesn't share the file.
  onPreview,
  previewId,
  selectedFiles,
  toggleFileSelection,
  onReconnect,
  refreshKey,
  account,
  onDisconnect,
  // Public Google config (API key, project number) for the Picker.
  config,
}) {
  const t = useT("media");
  const locale = useLocale();
  const endpoint = ENDPOINTS[provider];
  const isDrive = provider === "gdrive";

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState(null);
  const [error, setError] = useState(null);
  const [preparing, setPreparing] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [picking, setPicking] = useState(false);
  const requestId = useRef(0);
  const rootRef = useRef(null);

  // The header gets its shadow only once videos scroll under it.
  const sentinelRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = sentinelRef.current;
    const IO = el?.ownerDocument?.defaultView?.IntersectionObserver;
    if (!el || !IO) return undefined;
    const io = new IO(([entry]) => setStuck(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const urlFor = useCallback(
    (page) => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (page) params.set(isDrive ? "pageToken" : "cursor", page);
      return `${endpoint}?${params}`;
    },
    [endpoint, isDrive, query],
  );

  const handleFailure = useCallback(
    (err) => {
      if (err.code === "reconnect") onReconnect?.();
      else setError(t(isDrive ? "drive.loadFailed" : "dropbox.loadFailed"));
    },
    [onReconnect, isDrive, t],
  );

  // Full load (first page, or the next page appended).
  const load = useCallback(
    async (page) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const res = normalize(provider, await appFetch(urlFor(page)));
        if (id !== requestId.current) return; // superseded
        setData((prev) =>
          page && prev
            ? {
                ...res,
                folders: [...prev.folders, ...res.folders],
                videos: [...prev.videos, ...res.videos],
              }
            : res,
        );
        if (!page) setSyncedAt(new Date());
      } catch (err) {
        if (id === requestId.current) handleFailure(err);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [provider, urlFor, handleFailure],
  );

  // Background sync: fetch the first page again and add videos that are not
  // in the list yet, keeping any pages already loaded and the scroll position.
  const sync = useCallback(async () => {
    const id = requestId.current;
    setSyncing(true);
    try {
      const res = normalize(provider, await appFetch(urlFor()));
      if (id !== requestId.current) return; // the view changed meanwhile
      setData((prev) => {
        if (!prev) return res;
        const known = new Set(prev.videos.map((v) => v.id));
        const fresh = res.videos.filter((v) => !known.has(v.id));
        const knownFolders = new Set(prev.folders.map((f) => f.id));
        const freshFolders = res.folders.filter((f) => !knownFolders.has(f.id));
        if (!fresh.length && !freshFolders.length) return prev;
        return {
          ...prev,
          folders: [...freshFolders, ...prev.folders],
          videos: [...fresh, ...prev.videos],
        };
      });
      setSyncedAt(new Date());
    } catch (err) {
      if (err.code === "reconnect") onReconnect?.();
      // Other background failures stay quiet; the next tick retries.
    } finally {
      setSyncing(false);
    }
  }, [provider, urlFor, onReconnect]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  // Debounce typing into the search box.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Dropbox: poll while visible, and catch up as soon as the merchant comes
  // back (e.g. after uploading in another tab). Not for Drive: with
  // drive.file, new videos only arrive through the Picker, which reloads.
  useEffect(() => {
    if (isDrive) return undefined;
    const doc = rootRef.current?.ownerDocument || document;
    const win = doc.defaultView || window;
    const visible = () => doc.visibilityState !== "hidden";
    const timer = win.setInterval(() => {
      if (visible()) sync();
    }, SYNC_INTERVAL);
    const onVisible = () => {
      if (visible()) sync();
    };
    doc.addEventListener("visibilitychange", onVisible);
    win.addEventListener("focus", onVisible);
    return () => {
      win.clearInterval(timer);
      doc.removeEventListener("visibilitychange", onVisible);
      win.removeEventListener("focus", onVisible);
    };
  }, [sync, isDrive]);

  // Share the video and add it to the library; returns its library row.
  const prepare = (video) =>
    appFetch(endpoint, isDrive ? { fileId: video.id } : { id: video.id });

  // Same id as the browsing card, so the card shows as selected.
  const select = (video, item) =>
    toggleFileSelection(libraryItemToEdge(item, `${provider}:${video.id}`).node);

  const choose = async (video) => {
    if (preparing) return;
    setPreparing(video.id);
    setError(null);
    try {
      select(video, (await prepare(video)).item);
    } catch (err) {
      if (err.code === "reconnect") onReconnect?.();
      else if (err.code === "share") {
        setError(
          t(isDrive ? "drive.shareFailed" : "dropbox.shareFailed", {
            name: video.name,
          }),
        );
      } else setError(t("drive.prepareFailed"));
    } finally {
      setPreparing(null);
    }
  };

  const preview = async (video) => {
    if (!onPreview || previewing) return;
    setPreviewing(video.id);
    setError(null);
    try {
      const params = new URLSearchParams({ provider, id: video.id });
      const res = await appFetch(`/app/api/cloud/preview?${params}`);
      onPreview({
        id: `${provider}:${video.id}`,
        url: res.url,
        filename: res.name || video.name,
        alt: res.name || video.name,
        mimeType: res.mimeType || video.mimeType || "video/mp4",
        preview: video.thumbnail ? { image: { url: video.thumbnail } } : null,
      });
    } catch (err) {
      if (err.code === "reconnect") onReconnect?.();
      else setError(t("preview.cloudFailed", { name: video.name }));
    } finally {
      setPreviewing(null);
    }
  };

  // Google Drive: open the Google Picker with the connection's short-lived
  // token, then share and add every chosen video (the server does both) and
  // select the first one.
  const chooseFromDrive = async () => {
    if (picking) return;
    setPicking(true);
    setError(null);
    try {
      const { token } = await appFetch("/app/api/cloud", {
        intent: "pickerToken",
        provider: "gdrive",
      });
      const win = rootRef.current?.ownerDocument?.defaultView || window;
      const picked = await openDrivePicker(win, {
        apiKey: config?.googleApiKey,
        appId: config?.googleAppId,
        accessToken: token,
      });
      if (!picked.length) return;
      const failed = [];
      let first = null;
      for (const video of picked) {
        try {
          const { item } = await prepare(video);
          if (!first) first = { video, item };
        } catch (err) {
          if (err.code === "reconnect") throw err;
          failed.push(video.name);
        }
      }
      if (first) select(first.video, first.item);
      if (failed.length) {
        setError(t("cloud.shareFailed", { names: failed.join(", ") }));
      }
      setSearch("");
      setQuery("");
      load();
    } catch (err) {
      if (err.code === "reconnect") onReconnect?.();
      else setError(t("cloud.openFailed"));
    } finally {
      setPicking(false);
    }
  };

  const time = syncedAt
    ? new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
      }).format(syncedAt)
    : null;
  const who = account?.email || account?.name;
  const initial = String(who || t(`folder.${provider}`))
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div ref={rootRef}>
      {/* Marks the top of the list: once it scrolls out of view the header
          below is "stuck" and gets its shadow. */}
      <div ref={sentinelRef} className="vm-cloud-sentinel" aria-hidden />
      {/* Account, toolbar and section title: their own band, pinned to the
          top of the list while the videos scroll underneath (.vm-cloud-head). */}
      <div className={`vm-cloud-head${stuck ? " is-stuck" : ""}`}>
        {/* Who is connected, and the live sync status (the list keeps
            syncing on its own; the dot pulses while it does). */}
        <div className="vm-cloud-account">
          <span className={`vm-cloud-avatar is-${provider}`} aria-hidden>
            {initial}
          </span>
          <div className="vm-cloud-who">
            <InlineStack gap="150" blockAlign="center" wrap={false}>
              <span className="vm-cloud-name">
                <Text as="span" fontWeight="semibold" truncate>
                  {who || t(`folder.${provider}`)}
                </Text>
              </span>
              <Badge tone="success" size="small">
                {t("account.connected")}
              </Badge>
            </InlineStack>
            <span className="vm-cloud-sync">
              <span
                className={`vm-sync-dot${loading || syncing ? " is-busy" : ""}`}
              />
              <Text as="span" variant="bodySm" tone="subdued">
                {time ? t("sync.syncedAt", { time }) : t("loadingFiles")}
              </Text>
            </span>
          </div>
          <InlineStack gap="100" blockAlign="center" wrap={false}>
            <Button
              icon={RefreshIcon}
              variant="tertiary"
              onClick={() => load()}
              loading={loading || syncing}
              accessibilityLabel={t("sync.refresh")}
            />
            {onDisconnect ? (
              <Button
                variant="tertiary"
                tone="critical"
                size="slim"
                loading={disconnecting}
                onClick={async () => {
                  setDisconnecting(true);
                  await onDisconnect();
                }}
              >
                {t("account.disconnect")}
              </Button>
            ) : null}
          </InlineStack>
        </div>

        {/* Choose from Google Drive (Drive only) and search. */}
        <InlineStack gap="200" blockAlign="center" wrap={false}>
          {isDrive ? (
            <Button
              variant="primary"
              icon={PlusIcon}
              loading={picking}
              onClick={chooseFromDrive}
            >
              {t("drive.choose")}
            </Button>
          ) : null}
          <div style={{ flex: 1, minWidth: 0 }}>
            <TextField
              label={t(isDrive ? "drive.searchChosen" : "dropbox.search")}
              labelHidden
              prefix={<Icon source={SearchIcon} tone="subdued" />}
              placeholder={t(isDrive ? "drive.searchChosen" : "dropbox.search")}
              value={search}
              onChange={setSearch}
              clearButton
              onClearButtonClick={() => setSearch("")}
              autoComplete="off"
            />
          </div>
        </InlineStack>

        {/* Section title: what is listed below, and how many. */}
        <div className="vm-cloud-title">
          {query ? (
            <Text as="span" fontWeight="semibold" truncate>
              {t("drive.searchResults", { query })}
            </Text>
          ) : (
            // Say how the list is ordered.
            <InlineStack gap="100" blockAlign="center" wrap={false}>
              <Icon source={ClockIcon} tone="subdued" />
              <Text as="span" tone="subdued">
                {t("browse.newest")}
              </Text>
            </InlineStack>
          )}
          {data ? (
            <span className="vm-cloud-count">
              {t(data.next ? "browse.countMore" : "browse.count", {
                count: data.videos.length,
              })}
            </span>
          ) : null}
        </div>
      </div>

      <Box padding="300">
        <BlockStack gap="300">
          {error ? (
            <Banner tone="critical" onDismiss={() => setError(null)}>
              {error}
            </Banner>
          ) : null}

          {!data && loading ? (
            <Box padding="800">
              <InlineStack align="center">
                <Spinner accessibilityLabel={t("loadingFiles")} size="large" />
              </InlineStack>
            </Box>
          ) : null}

          {data && !data.videos.length && !loading ? (
            <Box padding="600">
              {isDrive && !query ? (
                // Nothing chosen yet: explain the Picker and offer it.
                <BlockStack gap="300" inlineAlign="center">
                  <Box maxWidth="420px">
                    <Text as="p" alignment="center" tone="subdued">
                      {t("drive.empty")}
                    </Text>
                  </Box>
                  <Button
                    icon={PlusIcon}
                    loading={picking}
                    onClick={chooseFromDrive}
                  >
                    {t("drive.choose")}
                  </Button>
                </BlockStack>
              ) : (
                <Text as="p" alignment="center" tone="subdued">
                  {query ? t("drive.noResults") : t("folder.empty")}
                </Text>
              )}
            </Box>
          ) : null}

          {data?.videos?.length ? (
            // Grid: at most 5 cards per row (.vm-card-grid in VideoModal.css).
            <div
              className={
                isGridView === "grid_view" ? "vm-card-grid" : "vm-card-list"
              }
            >
              {data.videos.map((v, index) => (
                <div key={v.id}>
                  <div
                    style={{
                      position: "relative",
                      opacity:
                        preparing === v.id || previewing === v.id ? 0.5 : 1,
                    }}
                  >
                    <MediaCard
                      index={index}
                      item={{
                        node: {
                          id: `${provider}:${v.id}`,
                          alt: v.name,
                          // `url` only marks the card as ready; the real
                          // stream URL arrives when the video is chosen.
                          url: v.thumbnail || provider,
                          preview: v.thumbnail
                            ? { image: { url: v.thumbnail } }
                            : null,
                        },
                      }}
                      isGridView={isGridView}
                      selected={selectedFiles}
                      previewIndex={
                        previewId === `${provider}:${v.id}` ? index + 1 : 0
                      }
                      onPreview={onPreview ? () => preview(v) : undefined}
                      // A second click unselects; only a new pick is prepared.
                      onSelect={(next) =>
                        Array.isArray(next)
                          ? toggleFileSelection([])
                          : choose(v)
                      }
                    />
                    {preparing === v.id || previewing === v.id ? (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Spinner
                          size="small"
                          accessibilityLabel={t("drive.preparing")}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {data?.next ? (
            <InlineStack align="center">
              <Button loading={loading} onClick={() => load(data.next)}>
                {t("drive.loadMore")}
              </Button>
            </InlineStack>
          ) : null}
        </BlockStack>
      </Box>
    </div>
  );
}
