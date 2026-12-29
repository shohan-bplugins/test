import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Banner,
  BlockStack,
  Box,
  Button,
  ButtonGroup,
  Icon,
  InlineStack,
  Spinner,
  Text,
  TextField,
} from "@shopify/polaris";
import { CheckIcon, QuestionCircleIcon, RefreshIcon, SearchIcon, XIcon } from "@shopify/polaris-icons";
import { appFetch, connectAccount } from "./cloudPickers";
import { normalizeTikTokUsername, tiktokEmbedUrl } from "../../utils/tiktok";
import { normalizeInstagramUsername } from "../../utils/instagram";
import { useLocale, useT } from "../../i18n";
import "./SocialImporter.css";

/**
 * The top of the media modal's TikTok and Instagram folders (one component,
 * configured per platform in PLATFORMS). The videos themselves are the
 * library grid below it (VideoModal); this panel is how they get there:
 *
 *   • My videos     — connect the account once. With auto-sync (the default) every
 *                     public video of the account is listed below and kept in
 *                     step: new posts are added and deleted ones removed — on
 *                     open, every minute while open, on focus and "Sync now".
 *                     With auto-sync off, the merchant picks videos instead.
 *   • Add by link   — paste links to public videos / reels.
 *   • From a profile — tick videos among the public profile's latest ones,
 *                     in a dialog (ProfileDialog). If the list can't be
 *                     read, the platform's own profile embed is shown: a
 *                     video opens on the platform and its link is pasted
 *                     right below.
 *
 * TikTok videos play in TikTok's official embed. Instagram videos whose file
 * Meta shares play as a plain file (utils/instagramPlayback.server.js).
 */

const MODES = ["account", "link", "user"];

// Per-platform settings. Strings come from the `${provider}.*` i18n keys.
const PLATFORMS = {
  tiktok: {
    api: "/app/api/tiktok",
    syncEvery: 60_000,
    normalizeUsername: normalizeTikTokUsername,
    profileUrl: (u) => `https://www.tiktok.com/@${u}`,
    profileEmbed: (u) => `https://www.tiktok.com/embed/@${u}`,
    profilePicker: true,
    previewUrl: (id) => `${tiktokEmbedUrl(id)}&autoplay=1`,
  },
  instagram: {
    api: "/app/api/instagram",
    // Instagram allows ~200 API calls per account per hour.
    syncEvery: 120_000,
    normalizeUsername: normalizeInstagramUsername,
    profileUrl: (u) => `https://www.instagram.com/${u}/`,
    profileEmbed: (u) => `https://www.instagram.com/${u}/embed/`,
    profilePicker: true,
    // Only videos Meta gives a file for can be imported from a profile.
    needsFile: true,
    // Its embed lists only the latest few posts, so "none" is common.
    noVideosKey: "user.noVideos",
    // Only Business/Creator accounts can connect, so "My videos" offers
    // personal accounts another way (AccountChoice).
    accountChoice: true,
  },
};

function errorKey(err) {
  const known = [
    "badLink",
    "notPublic",
    "badUsername",
    "profileNotFound",
    "rateLimited",
    "reconnect",
  ];
  return `error.${known.includes(err?.code) ? err.code : "generic"}`;
}

/** "Synced 3 minutes ago", in the admin's language. */
function useSyncedLabel(syncedAt, tp, locale) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);
  if (!syncedAt) return tp("sync.never");
  const seconds = Math.round((new Date(syncedAt).getTime() - now) / 1000);
  if (seconds > -45) return tp("sync.justNow");
  let rtf;
  try {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  const time =
    seconds > -3600
      ? rtf.format(Math.round(seconds / 60), "minute")
      : seconds > -86400
        ? rtf.format(Math.round(seconds / 3600), "hour")
        : rtf.format(Math.round(seconds / 86400), "day");
  return tp("sync.syncedAgo", { time });
}

/**
 * Auto-sync loop for the connected account. Runs while the folder is
 * open: once on open, every SYNC_EVERY while the modal is visible, and when
 * its window regains focus (the merchant may have just posted).
 * The server throttles, so these triggers never stack up.
 */
function useAutoSync({ api, every, enabled, win, initialSyncedAt, onChanged, onReconnect }) {
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState(initialSyncedAt || null);
  const [lastAdded, setLastAdded] = useState(0);
  const [total, setTotal] = useState(null);
  const [error, setError] = useState(null);
  const running = useRef(false);
  const cb = useRef({ onChanged, onReconnect });
  cb.current = { onChanged, onReconnect };

  const run = useCallback(async (force = false) => {
    if (running.current) return;
    running.current = true;
    setSyncing(true);
    try {
      const res = await appFetch(api, { intent: "sync", force });
      setError(null);
      if (res.syncedAt) setSyncedAt(res.syncedAt);
      if (typeof res.total === "number") setTotal(res.total);
      if (res.added || res.removed) {
        setLastAdded(res.added || 0);
        cb.current.onChanged?.();
      } else if (!res.skipped) {
        setLastAdded(0);
      }
    } catch (err) {
      if (err.code === "reconnect") cb.current.onReconnect?.();
      else setError(err);
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, [api]);

  useEffect(() => {
    if (!enabled) return undefined;
    run(false);
    const target = win || (typeof window !== "undefined" ? window : null);
    const visible = () => target?.document?.visibilityState !== "hidden";
    const timer = setInterval(() => visible() && run(false), every);
    const onFocus = () => run(false);
    target?.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      target?.removeEventListener("focus", onFocus);
    };
  }, [enabled, win, run, every]);

  return { syncing, syncedAt, setSyncedAt, lastAdded, total, error, setError, run };
}

// ── Picker (a profile, or the account with auto-sync off) ───────────────────────────────────────

function compactNumber(value, locale) {
  try {
    return new Intl.NumberFormat(locale, { notation: "compact" }).format(value);
  } catch {
    return String(value);
  }
}

const PlayGlyph = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M6 3.8v12.4c0 .6.7 1 1.2.6l9.2-6.2c.5-.3.5-1 0-1.3L7.2 3.2C6.7 2.9 6 3.2 6 3.8z" />
  </svg>
);

function VideoTiles({ cfg, videos, picked, imported, onToggle, t, tp }) {
  const locale = useLocale();
  // The video playing in its tile; one at a time.
  const [playing, setPlaying] = useState(null);
  return (
    <div className="tt-grid" role="list">
      {videos.map((v) => {
        const done = imported.has(v.id);
        const noFile = cfg.needsFile && v.file === false;
        const on = picked.has(v.id);
        const live = playing === v.id;
        const name = v.title || tp("untitled");
        return (
          <div role="listitem" key={v.id} className="tt-item">
            <button
              type="button"
              className={`tt-tile${on ? " is-on" : ""}${done || noFile ? " is-done" : ""}`}
              aria-pressed={on}
              disabled={done || noFile}
              onClick={() => onToggle(v.id)}
              title={v.title || ""}
            >
              <span className="tt-thumb">
                {v.thumbnail ? <img src={v.thumbnail} alt="" loading="lazy" /> : null}
                {live ? (
                  <iframe src={cfg.previewUrl(v.id)} title={name} allow="autoplay" tabIndex={-1} />
                ) : null}
                {v.plays && !live ? (
                  <span className="tt-plays">
                    <PlayGlyph />
                    {compactNumber(v.plays, locale)}
                  </span>
                ) : null}
                {done ? (
                  <span className="tt-badge">{tp("imported")}</span>
                ) : noFile ? (
                  <span className="tt-badge">{tp("user.noFile")}</span>
                ) : (
                  <span className="tt-check" aria-hidden="true" />
                )}
              </span>
              <span className="tt-title">{name}</span>
            </button>
            {/* Beside the tile's button, not in it: buttons can't nest. */}
            {cfg.previewUrl ? (
              <button
                type="button"
                className={`tt-play${live ? " is-live" : ""}`}
                aria-label={`${t(live ? "social.stopPreview" : "social.preview")}: ${name}`}
                onClick={() => setPlaying(live ? null : v.id)}
              >
                {live ? (
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M5 5h10v10H5z" />
                  </svg>
                ) : (
                  <PlayGlyph />
                )}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// With `profile` ({ username, videos, … }) it picks from that public profile's
// videos, already loaded, and is laid out for ProfileDialog.
function VideoPicker({ cfg, profile, imported, onImported, onReconnect, onCancel, t, tp }) {
  const [videos, setVideos] = useState(profile?.videos || []);
  const [cursor, setCursor] = useState(profile?.cursor || null);
  const [loading, setLoading] = useState(!profile);
  const [importing, setImporting] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const [error, setError] = useState(null);

  const username = profile?.username;
  const load = useCallback(
    async (next) => {
      setLoading(true);
      setError(null);
      try {
        const res = await appFetch(
          `${cfg.api}?${new URLSearchParams({
            ...(username ? { source: "user", username } : { source: "account" }),
            ...(next ? { cursor: next } : {}),
          })}`,
        );
        setVideos((prev) => {
          const list = next ? [...prev, ...(res.videos || [])] : res.videos || [];
          const seen = new Set();
          return list.filter((v) => !seen.has(v.id) && seen.add(v.id));
        });
        setCursor(res.cursor || null);
      } catch (err) {
        if (err.code === "reconnect") onReconnect?.();
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [onReconnect, cfg.api, username],
  );

  useEffect(() => {
    if (!profile) load(null);
  }, [load, profile]);

  const toggle = (id) =>
    setPicked((prev) => {
      const out = new Set(prev);
      if (out.has(id)) out.delete(id);
      else if (out.size < 20) out.add(id);
      return out;
    });

  const selectableIds = videos
    .filter((v) => !imported.has(v.id) && !(cfg.needsFile && v.file === false))
    .map((v) => v.id);

  const run = async () => {
    setImporting(true);
    setError(null);
    try {
      // Send each video's import reference (Instagram: its media id).
      const refs = videos.filter((v) => picked.has(v.id)).map((v) => v.ref || v.id);
      const res = await appFetch(cfg.api, {
        intent: "import",
        ...(profile
          ? { source: "user", username: profile.username }
          : { source: "account" }),
        ids: refs,
      });
      setPicked(new Set());
      onImported(res.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setImporting(false);
    }
  };

  const list = (
    <BlockStack gap="300">
      {error ? (
        <Banner tone="critical" onDismiss={() => setError(null)}>
          {tp(errorKey(error))}
        </Banner>
      ) : null}
      {!loading && !videos.length && !error ? (
        <Text as="p" tone="subdued">
          {tp("noVideos")}
        </Text>
      ) : null}
      {videos.length ? (
        <VideoTiles
          cfg={cfg}
          videos={videos}
          picked={picked}
          imported={imported}
          onToggle={toggle}
          t={t}
          tp={tp}
        />
      ) : null}
      {loading ? (
        <InlineStack align="center">
          <Spinner size="small" accessibilityLabel={t("loadingFiles")} />
        </InlineStack>
      ) : null}
    </BlockStack>
  );
  const actions = (
    <InlineStack align="space-between" blockAlign="center" gap="200">
      <InlineStack gap="300" blockAlign="center">
        {picked.size ? (
          <Text as="span" fontWeight="semibold">
            <span aria-live="polite">{t("social.selected", { count: picked.size })}</span>
          </Text>
        ) : null}
        {picked.size ? (
          <Button variant="plain" onClick={() => setPicked(new Set())}>
            {t("social.clear")}
          </Button>
        ) : null}
        {selectableIds.length && picked.size < Math.min(selectableIds.length, 20) ? (
          <Button
            variant="plain"
            onClick={() => setPicked(new Set(selectableIds.slice(0, 20)))}
          >
            {tp("selectAll")}
          </Button>
        ) : null}
        {cursor && !loading ? (
          <Button variant="plain" onClick={() => load(cursor)}>
            {tp("loadMore")}
          </Button>
        ) : null}
      </InlineStack>
      <InlineStack gap="200">
        {onCancel ? <Button onClick={onCancel}>{tp("disconnect.cancel")}</Button> : null}
        <Button variant="primary" disabled={!picked.size} loading={importing} onClick={run}>
          {tp("importSelected", { count: picked.size })}
        </Button>
      </InlineStack>
    </InlineStack>
  );

  return profile ? (
    <>
      <div className="tt-dialog-body">
        <BlockStack gap="300">
          <Text as="p" tone="subdued">
            {tp("user.latest", { username: profile.username })}
          </Text>
          {cfg.needsFile && videos.some((v) => v.file === false) ? (
            <Banner tone="info">{tp("user.noFileHelp")}</Banner>
          ) : null}
          {list}
        </BlockStack>
      </div>
      <div className="tt-dialog-foot">{actions}</div>
    </>
  ) : (
    <BlockStack gap="300">
      {list}
      {actions}
    </BlockStack>
  );
}

/**
 * A public profile's videos in a dialog over the media modal. A native
 * <dialog>: it opens on top inside the App Bridge modal's own iframe (where a
 * Polaris Modal would land behind it) and brings focus trapping and Escape.
 */
function ProfileDialog({ profile, onClose, t, tp, ...picker }) {
  const ref = useRef(null);
  const panel = useRef(null);
  const locale = useLocale();

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) {
      el.showModal();
      // Not the close button, which showModal() would focus and outline.
      panel.current?.focus();
    }
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="tt-dialog"
      aria-label={`@${profile.username}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Escape closes this dialog only, not the media modal under it.
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      // The dialog has no padding, so only the backdrop hits it directly.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="tt-dialog-panel" ref={panel} tabIndex={-1}>
        <div className="tt-dialog-head">
          <div className="tt-profile">
            {profile.avatar ? (
              <img className="tt-avatar" src={profile.avatar} alt="" />
            ) : (
              <span className="tt-avatar" aria-hidden="true" />
            )}
            <div className="tt-profile-text">
              <Text as="h2" variant="headingMd" truncate>
                {profile.name || `@${profile.username}`}
              </Text>
              <Text as="p" variant="bodySm" tone="subdued" truncate>
                {`@${profile.username}`}
                {profile.followers
                  ? ` · ${t("social.followers", { count: compactNumber(profile.followers, locale) })}`
                  : ""}
              </Text>
            </div>
          </div>
          <Button
            variant="tertiary"
            icon={XIcon}
            onClick={onClose}
            accessibilityLabel={tp("disconnect.cancel")}
          />
        </div>
        <VideoPicker profile={profile} onCancel={onClose} t={t} tp={tp} {...picker} />
      </div>
    </dialog>
  );
}

// ── My videos ───────────────────────────────────────────────────────────

function ConnectCard({ connection, onConnect, busy, error, setError, tp }) {
  return (
    <BlockStack gap="300" inlineAlign="start">
      <BlockStack gap="150">
        {["benefit1", "benefit2", "benefit3"].map((k) => (
          <InlineStack key={k} gap="150" blockAlign="center" wrap={false}>
            <span style={{ flex: "none" }}>
              <Icon source={CheckIcon} tone="success" />
            </span>
            <Text as="span">{tp(`account.${k}`)}</Text>
          </InlineStack>
        ))}
      </BlockStack>
      {!connection.configured ? (
        <Banner tone="warning">{tp("account.notConfigured")}</Banner>
      ) : null}
      {error ? (
        <Banner tone="critical" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      ) : null}
      <Button
        variant="primary"
        size="large"
        onClick={onConnect}
        loading={busy}
        disabled={!connection.configured}
      >
        {tp("account.connect")}
      </Button>
    </BlockStack>
  );
}

/** A "?" that shows its text on hover, focus or tap (drawn in the CSS). */
function Help({ text }) {
  return (
    <span className="sa-help" role="img" tabIndex={0} aria-label={text} data-tip={text}>
      <Icon source={QuestionCircleIcon} tone="subdued" />
    </span>
  );
}

/** The account's profile photo; its initial until that loads, or without one. */
function AccountAvatar({ provider, name }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    appFetch(`/app/api/cloud?avatar=${provider}`)
      .then((res) => live && setUrl(res.url || null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [provider]);
  return (
    <span className="sa-avatar" aria-hidden="true">
      {url ? (
        <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setUrl(null)} />
      ) : (
        [...name.replace(/^@/, "")][0]?.toUpperCase()
      )}
    </span>
  );
}

/**
 * Instagram, not connected: one way in for each kind of account. A personal
 * account can't be connected (Meta allows no app to), so it uses its username,
 * or links where profiles can't be read.
 */
function AccountChoice({ connection, onConnect, busy, error, setError, onMode, tp }) {
  const byName = !!connection.profileImport;
  return (
    <BlockStack gap="200">
      <div className="sa-choices">
        <div className="sa-card sa-choice">
          <Text as="h4" variant="headingSm">
            {tp("choice.personal")}
          </Text>
          <Text as="p" variant="bodySm" tone="subdued">
            {tp(byName ? "choice.personalHelp" : "choice.personalLinkHelp")}
          </Text>
          <div>
            <Button variant="primary" onClick={() => onMode(byName ? "user" : "link")}>
              {tp(byName ? "choice.personalAction" : "mode.link")}
            </Button>
          </div>
        </div>
        {connection.configured ? (
          <div className="sa-card sa-choice">
            <Text as="h4" variant="headingSm">
              {tp("choice.business")}
            </Text>
            <Text as="p" variant="bodySm" tone="subdued">
              {tp("choice.businessHelp")}
            </Text>
            <div>
              <Button onClick={onConnect} loading={busy}>
                {tp("account.connect")}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      {error ? (
        <Banner tone="critical" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      ) : null}
    </BlockStack>
  );
}

function AccountPanel({ provider, cfg, connection, reloadConnections, onDisconnect, imported, onImported, onSynced, onMode, libraryCount, t, tp, locale }) {
  const anchor = useRef(null);
  const [win, setWin] = useState(null);
  const [busy, setBusy] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [autoSync, setAutoSyncState] = useState(connection?.autoSync !== false);
  const [savingSetting, setSavingSetting] = useState(false);
  const connected = !!connection?.connected;

  useEffect(() => setAutoSyncState(connection?.autoSync !== false), [connection?.autoSync]);
  // The modal content lives in its own iframe: popups and focus events
  // belong to that window, not the admin page's.
  useEffect(() => {
    setWin(anchor.current?.ownerDocument?.defaultView || null);
  }, [connection, connected]);

  const sync = useAutoSync({
    api: cfg.api,
    every: cfg.syncEvery,
    enabled: connected && autoSync,
    win,
    initialSyncedAt: connection?.syncedAt,
    onChanged: onSynced,
    onReconnect: reloadConnections,
  });
  const syncedLabel = useSyncedLabel(sync.syncedAt, tp, locale);

  const connect = async () => {
    setBusy(true);
    setConnectError(null);
    try {
      await connectAccount(anchor.current?.ownerDocument?.defaultView || window, provider);
    } catch (err) {
      setConnectError(
        t(err.message === "popup-blocked" ? "cloud.openFailed" : "account.connectFailed"),
      );
    } finally {
      setBusy(false);
      reloadConnections();
    }
  };

  const toggleAutoSync = async (on) => {
    setAutoSyncState(on);
    setSavingSetting(true);
    try {
      const res = await appFetch(cfg.api, { intent: "settings", autoSync: on });
      if (res.syncedAt) sync.setSyncedAt(res.syncedAt);
      if (res.added || res.removed) onSynced();
    } catch (err) {
      setAutoSyncState(!on);
      sync.setError(err);
    } finally {
      setSavingSetting(false);
      reloadConnections();
    }
  };

  if (!connection) {
    return (
      <InlineStack align="center">
        <Spinner size="small" accessibilityLabel={t("loadingFiles")} />
      </InlineStack>
    );
  }

  if (!connected) {
    const Connect = cfg.accountChoice ? AccountChoice : ConnectCard;
    return (
      <div ref={anchor}>
        <Connect
          connection={connection}
          onConnect={connect}
          busy={busy}
          error={connectError}
          setError={setConnectError}
          onMode={onMode}
          tp={tp}
        />
      </div>
    );
  }

  const firstSync = autoSync && !sync.syncedAt;
  const accountName = connection.name || tp("name");
  let status = t("account.connected");
  if (autoSync) {
    if (firstSync || (sync.syncing && !libraryCount)) status = tp("sync.firstSync");
    else if (sync.syncing) status = tp("sync.syncing");
    else if (sync.total === 0 && !libraryCount) status = tp("noVideos");
    else if (sync.lastAdded) {
      status = `${syncedLabel} · ${tp("sync.added", { count: sync.lastAdded })}`;
    } else status = syncedLabel;
  }

  return (
    <div ref={anchor}>
      <BlockStack gap="300">
        <div className="sa-card">
          <div className="sa-row">
            <div className="sa-who">
              <AccountAvatar key={`${provider}:${accountName}`} provider={provider} name={accountName} />
              <div className="sa-text">
                <Text as="p" variant="headingSm" truncate>
                  {accountName}
                </Text>
                <Text as="p" variant="bodySm" tone="subdued">
                  <span role="status">{status}</span>
                </Text>
              </div>
            </div>
            <div className="sa-actions">
              <label className="sa-setting">
                <input
                  type="checkbox"
                  role="switch"
                  className="sa-switch"
                  checked={autoSync}
                  disabled={savingSetting}
                  onChange={(e) => toggleAutoSync(e.target.checked)}
                />
                {tp("sync.auto")}
              </label>
              <Help text={tp("sync.autoHelp")} />
              {autoSync ? (
                <Button
                  size="slim"
                  icon={RefreshIcon}
                  onClick={() => sync.run(true)}
                  loading={sync.syncing}
                >
                  {tp("sync.now")}
                </Button>
              ) : null}
              <Button
                size="slim"
                variant="tertiary"
                disabled={confirming}
                onClick={() => setConfirming(true)}
              >
                {t("account.disconnect")}
              </Button>
            </div>
          </div>

          {confirming ? (
            <div className="sa-row sa-confirm" role="alert">
              <Text as="p">{tp("disconnect.confirm")}</Text>
              <div className="sa-actions">
                <Button size="slim" onClick={() => setConfirming(false)}>
                  {tp("disconnect.cancel")}
                </Button>
                <Button
                  size="slim"
                  variant="primary"
                  tone="critical"
                  onClick={() => {
                    setConfirming(false);
                    onDisconnect();
                  }}
                >
                  {t("account.disconnect")}
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {sync.error ? (
          <Banner tone="critical" onDismiss={() => sync.setError(null)}>
            {tp(errorKey(sync.error))}
          </Banner>
        ) : null}

        {autoSync ? null : (
          <BlockStack gap="200">
            <Text as="p" variant="bodySm" tone="subdued">
              {tp("sync.manualHelp")}
            </Text>
            <VideoPicker
              cfg={cfg}
              imported={imported}
              onImported={onImported}
              onReconnect={reloadConnections}
              t={t}
              tp={tp}
            />
          </BlockStack>
        )}
      </BlockStack>
    </div>
  );
}

// ── Add by link / From a profile ────────────────────────────────────────

function LinkImport({ cfg, onImported, tp }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [failed, setFailed] = useState([]);
  const [done, setDone] = useState(0);

  const run = async () => {
    const links = value
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (!links.length) return;
    setBusy(true);
    setError(null);
    setFailed([]);
    setDone(0);
    const rows = [];
    const bad = [];
    let lastError = null;
    for (const url of links) {
      try {
        const res = await appFetch(cfg.api, { intent: "link", url });
        rows.push(...(res.items || []));
      } catch (err) {
        bad.push(url);
        lastError = err;
      }
    }
    setBusy(false);
    setValue(bad.join("\n"));
    setFailed(bad);
    setDone(rows.length);
    if (lastError) setError(lastError);
    if (rows.length) onImported(rows);
  };

  return (
    <div className="sa-card">
      <div className="sa-row sa-form">
        <div className="sa-field">
          <TextField
            label={tp("link.label")}
            labelHidden
            value={value}
            onChange={(v) => {
              setValue(v);
              setDone(0);
              setError(null);
            }}
            multiline
            maxHeight={140}
            autoComplete="off"
            placeholder={tp("link.help")}
            error={
              error
                ? failed.length > 1
                  ? tp("link.someFailed", { count: failed.length })
                  : tp(errorKey(error))
                : undefined
            }
          />
        </div>
        <Button variant="primary" onClick={run} loading={busy} disabled={!value.trim()}>
          {tp("link.import")}
        </Button>
      </div>
      {done ? (
        <div className="sa-row sa-done" role="status">
          <span className="sa-who">
            <span>
              <Icon source={CheckIcon} tone="success" />
            </span>
            <Text as="span" variant="bodySm">
              {tp("link.added", { count: done })}
            </Text>
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** The platform's own profile embed, as tall as it reports itself to be. */
function ProfileEmbed({ src, title }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(480);

  useEffect(() => {
    // The modal content is its own iframe, so messages arrive at its window.
    const win = ref.current?.ownerDocument?.defaultView;
    if (!win) return undefined;
    const onMessage = (e) => {
      if (e.source !== ref.current?.contentWindow || e.origin !== new URL(src).origin) return;
      let msg = e.data;
      try {
        if (typeof msg === "string") msg = JSON.parse(msg);
      } catch {
        return;
      }
      // TikTok: { height }. Instagram: { type: "MEASURE", details: { height } }.
      const h = Number(msg?.height ?? msg?.details?.height);
      if (h > 100 && h < 2000) setHeight(Math.ceil(h));
    };
    win.addEventListener("message", onMessage);
    return () => win.removeEventListener("message", onMessage);
  }, [src]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      style={{ display: "block", width: "100%", height, border: 0 }}
    />
  );
}

function UserImport({ cfg, imported, onImported, t, tp }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // The profile open in the dialog: { username, name, avatar, followers, videos }.
  const [profile, setProfile] = useState(null);
  // The profile shown as the platform's own embed, with a box for links:
  // always on Instagram, on TikTok only when its list can't be read.
  const [embedded, setEmbedded] = useState(null);

  const show = async () => {
    if (busy) return;
    const username = cfg.normalizeUsername(value);
    setError(username ? null : { code: "badUsername" });
    setEmbedded(null);
    if (!username) return;
    if (!cfg.profilePicker) {
      setEmbedded(username);
      return;
    }
    setBusy(true);
    try {
      const res = await appFetch(
        `${cfg.api}?${new URLSearchParams({ source: "user", username })}`,
      );
      if (res.videos?.length) setProfile({ ...res.profile, username, videos: res.videos, cursor: res.cursor });
      else setError({ code: "noVideos" });
    } catch (err) {
      setError(err);
      if (!["profileNotFound", "badUsername", "rateLimited"].includes(err.code)) {
        setEmbedded(username);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <BlockStack gap="300">
      <div className="sa-card">
        <div className="sa-row sa-form">
          <div className="sa-field" onKeyDown={(e) => e.key === "Enter" && show()}>
            <TextField
              label={tp("user.label")}
              labelHidden
              value={value}
              onChange={(v) => {
                setValue(v);
                setError(null);
              }}
              prefix="@"
              autoComplete="off"
              placeholder={tp("user.label")}
              error={
                error
                  ? tp(error.code === "noVideos" ? cfg.noVideosKey || "noVideos" : errorKey(error))
                  : undefined
              }
            />
          </div>
          <Button variant="primary" onClick={show} loading={busy} disabled={!value.trim()}>
            {tp("user.search")}
          </Button>
        </div>
      </div>
      {profile ? (
        <ProfileDialog
          profile={profile}
          onClose={() => setProfile(null)}
          cfg={cfg}
          imported={imported}
          onImported={(rows) => {
            setProfile(null);
            onImported(rows);
          }}
          t={t}
          tp={tp}
        />
      ) : null}
      {embedded ? (
        <>
          <ProfileEmbed
            key={embedded}
            src={cfg.profileEmbed(embedded)}
            title={`@${embedded}`}
          />
          <InlineStack align="space-between" blockAlign="center" gap="200">
            <Text as="p" tone="subdued">
              {tp("user.howTo")}
            </Text>
            <Button variant="plain" url={cfg.profileUrl(embedded)} external>
              {tp("user.openProfile", { username: embedded })}
            </Button>
          </InlineStack>
          <LinkImport cfg={cfg} onImported={onImported} tp={tp} />
        </>
      ) : null}
    </BlockStack>
  );
}

// ── Panel ───────────────────────────────────────────────────────────────

export default function SocialImporter({
  provider = "tiktok",
  connection,
  reloadConnections,
  onDisconnect,
  libraryItems,
  onImported,
  onSynced,
  search,
  setSearch,
}) {
  const t = useT("media");
  const tp = useCallback((key, vars) => t(`${provider}.${key}`, vars), [t, provider]);
  const cfg = PLATFORMS[provider];
  const locale = useLocale();
  // Connected merchants land on their own videos; others on "Add by link",
  // which works without any setup.
  const [mode, setMode] = useState(null);
  // The server decides whether public profiles can be read (profileImport).
  const modes = MODES.filter(
    (m) => m !== "user" || !cfg.profilePicker || connection?.profileImport,
  );
  const activeMode =
    mode || (connection?.connected || cfg.accountChoice ? "account" : "link");

  const imported = useMemo(
    () => new Set(
        (libraryItems || [])
          // One added before without its file can be imported again with it.
          .filter((r) => !(cfg.needsFile && r.url?.startsWith("https://www.instagram.com/")))
          .map((r) => r.externalId)
          .filter(Boolean),
      ),
    [libraryItems, cfg.needsFile],
  );
  const libraryCount = libraryItems?.length || 0;

  return (
    <Box padding="300" paddingBlockEnd="200">
      <BlockStack gap="300">
        <Box
          padding="300"
          background="bg-surface-secondary"
          borderWidth="025"
          borderColor="border"
          borderRadius="300"
        >
          <BlockStack gap="300">
            <div className="sa-top">
              <div className="sa-title">
                <Text as="h3" variant="headingSm">
                  {tp("title")}
                </Text>
                <Help text={tp("help")} />
              </div>
              <div style={{ overflowX: "auto", maxWidth: "100%" }}>
                <ButtonGroup variant="segmented" noWrap>
                  {modes.map((m) => (
                    <Button
                      key={m}
                      size="slim"
                      pressed={activeMode === m}
                      onClick={() => setMode(m)}
                    >
                      {tp(`mode.${m}`)}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </div>
            {activeMode === "account" ? (
              <AccountPanel
                provider={provider}
                cfg={cfg}
                connection={connection}
                reloadConnections={reloadConnections}
                onDisconnect={onDisconnect}
                imported={imported}
                onImported={onImported}
                onSynced={onSynced}
                onMode={setMode}
                libraryCount={libraryCount}
                t={t}
                tp={tp}
                locale={locale}
              />
            ) : null}
            {activeMode === "link" ? <LinkImport cfg={cfg} onImported={onImported} tp={tp} /> : null}
            {activeMode === "user" ? (
              <UserImport cfg={cfg} imported={imported} onImported={onImported} t={t} tp={tp} />
            ) : null}
          </BlockStack>
        </Box>

        {libraryCount ? (
          <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
            <Text as="h3" variant="headingSm">
              {tp("library.title", { count: libraryCount })}
            </Text>
            {libraryCount > 6 ? (
              <div style={{ minWidth: 0, width: 260 }}>
                <TextField
                  label={tp("library.search")}
                  labelHidden
                  value={search}
                  onChange={setSearch}
                  prefix={<Icon source={SearchIcon} tone="subdued" />}
                  placeholder={tp("library.search")}
                  clearButton
                  onClearButtonClick={() => setSearch("")}
                  autoComplete="off"
                />
              </div>
            ) : null}
          </InlineStack>
        ) : null}
      </BlockStack>
    </Box>
  );
}
