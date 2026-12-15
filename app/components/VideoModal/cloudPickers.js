// Google Drive Picker and Dropbox Chooser for the video media modal.
//
// Why everything takes a `win`: the App Bridge <Modal> portals its content
// into a separate iframe. Scripts loaded into the app's own window would draw
// the picker BEHIND the modal, and their sign-in popups would be blocked (the
// click happened in the modal's frame, not the app's). So the SDKs are loaded
// into the modal frame's window — pass `element.ownerDocument.defaultView`.

const GOOGLE_API_SRC = "https://apis.google.com/js/api.js";
const GOOGLE_GSI_SRC = "https://accounts.google.com/gsi/client";
const DROPBOX_SRC = "https://www.dropbox.com/static/api/2/dropins.js";

// drive.file only grants access to files the merchant picks in the Picker. It
// is a non-sensitive scope, so the Google OAuth app needs no security review.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
// Same formats the server accepts (app.api.cloud.drive.jsx).
const VIDEO_MIME_TYPES = "video/mp4,video/x-m4v,video/quicktime,video/webm";

function loadScript(win, src, attrs = {}) {
  const doc = win.document;
  const existing = doc.querySelector(`script[src="${src}"]`);
  if (existing?.dataset.loaded === "1") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = existing || doc.createElement("script");
    script.addEventListener("load", () => {
      script.dataset.loaded = "1";
      resolve();
    });
    script.addEventListener("error", () =>
      reject(new Error(`Could not load ${src}`)),
    );
    if (!existing) {
      for (const [k, v] of Object.entries(attrs)) script.setAttribute(k, v);
      script.src = src;
      script.async = true;
      doc.head.appendChild(script);
    }
  });
}

// ── Google Drive ──────────────────────────────────────────────────────────

// One access token per modal window, reused until shortly before it expires
// so the merchant is not asked to sign in on every pick.
const tokens = new WeakMap();

function getDriveToken(win, clientId) {
  const cached = tokens.get(win);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return Promise.resolve(cached.token);
  }
  return new Promise((resolve, reject) => {
    const client = win.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (res) => {
        if (res?.error || !res?.access_token) {
          reject(new Error(res?.error_description || res?.error || "auth"));
          return;
        }
        tokens.set(win, {
          token: res.access_token,
          expiresAt: Date.now() + Number(res.expires_in || 3600) * 1000,
        });
        resolve(res.access_token);
      },
      error_callback: (err) => reject(new Error(err?.type || "auth")),
    });
    client.requestAccessToken({ prompt: cached ? "" : "consent" });
  });
}

// The Picker must know the origin of the TOP page when it runs in an iframe,
// which here is the Shopify admin.
function topOrigin(win) {
  const ancestors = win.location?.ancestorOrigins;
  if (ancestors && ancestors.length) return ancestors[ancestors.length - 1];
  return "https://admin.shopify.com";
}

async function driveApi(token, path, init = {}) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body?.error?.message || `Drive API ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/**
 * Open the Google Drive Picker: Google's own window, drawn over the modal,
 * where the merchant browses their Drive (videos only) or uploads new videos.
 * The app sees nothing until the merchant clicks Select; then it gets the
 * chosen files, and with the drive.file scope its token can reach only those.
 * Resolves with [{ id, name, mimeType, size }], or [] if cancelled.
 *
 * `appId` (the Cloud project number) is what grants the chosen files to the
 * app's OAuth client, so the server's token can share and stream them.
 */
export async function openDrivePicker(win, { apiKey, appId, accessToken }) {
  await loadScript(win, GOOGLE_API_SRC);
  await new Promise((resolve, reject) =>
    win.gapi.load("picker", { callback: resolve, onerror: reject }),
  );
  const { google } = win;

  const docs = await new Promise((resolve) => {
    const browse = new google.picker.DocsView(google.picker.ViewId.DOCS_VIDEOS)
      .setMimeTypes(VIDEO_MIME_TYPES)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(false)
      .setMode(google.picker.DocsViewMode.GRID);
    const upload = new google.picker.DocsUploadView().setIncludeFolders(true);

    const builder = new google.picker.PickerBuilder()
      .addView(browse)
      .addView(upload)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .enableFeature(google.picker.Feature.SUPPORT_DRIVES)
      .setOAuthToken(accessToken)
      .setDeveloperKey(apiKey)
      .setOrigin(topOrigin(win))
      .setSize(
        Math.min(1051, win.innerWidth - 20),
        Math.min(650, win.innerHeight - 20),
      )
      .setCallback((data) => {
        const action = data?.[google.picker.Response.ACTION];
        if (action === google.picker.Action.PICKED) {
          resolve(data[google.picker.Response.DOCUMENTS] || []);
        } else if (action === google.picker.Action.CANCEL) {
          resolve([]);
        }
      });
    if (appId) builder.setAppId(appId);
    builder.build().setVisible(true);
  });

  return docs.map((doc) => ({
    id: doc[google.picker.Document.ID],
    name: doc[google.picker.Document.NAME],
    mimeType: doc[google.picker.Document.MIME_TYPE],
    size: doc.sizeBytes,
  }));
}

/**
 * Picker without a connected account: signs in in the browser (drive.file),
 * opens the Picker and shares the picked files from the browser.
 * Resolves with { files, failed }.
 */
export async function pickFromGoogleDrive(
  win,
  { apiKey, clientId, appId, accessToken },
) {
  if (!accessToken) await loadScript(win, GOOGLE_GSI_SRC);
  const token = accessToken || (await getDriveToken(win, clientId));
  const docs = await openDrivePicker(win, { apiKey, appId, accessToken: token });

  const files = [];
  const failed = [];
  for (const { id, name, mimeType, size } of docs) {
    try {
      // A <video> on the storefront has no Google login, so the file has to
      // be readable by anyone holding the link.
      await driveApi(
        token,
        `files/${encodeURIComponent(id)}/permissions?supportsAllDrives=true`,
        { method: "POST", body: JSON.stringify({ role: "reader", type: "anyone" }) },
      );
      files.push({ id, name, mimeType, size });
    } catch (err) {
      failed.push({ name, message: err.message });
    }
  }
  return { files, failed };
}

// ── Dropbox ───────────────────────────────────────────────────────────────

/**
 * Open the Dropbox Chooser. Resolves with the picked videos ([] on cancel).
 * "preview" links are permanent shared links; the server rewrites them to the
 * raw-content host for streaming. ("direct" links expire after four hours.)
 */
function loadDropbox(win, appKey) {
  return loadScript(win, DROPBOX_SRC, {
    id: "dropboxjs",
    "data-app-key": appKey,
  });
}

/** Load dropins.js early, so the Chooser opens straight from the click. */
export function preloadDropbox(win, appKey) {
  loadDropbox(win, appKey).catch(() => {});
}

export async function pickFromDropbox(win, { appKey }) {
  await loadDropbox(win, appKey);
  return new Promise((resolve) => {
    win.Dropbox.choose({
      linkType: "preview",
      multiselect: true,
      extensions: ["video"],
      success: (picked) =>
        resolve(
          picked.map((f) => ({
            id: f.id,
            name: f.name,
            link: f.link,
            size: f.bytes,
          })),
        ),
      cancel: () => resolve([]),
    });
  });
}

// ── Connecting an account (server-side OAuth) ────────────────────────────

async function appFetch(path, body) {
  // The session token App Bridge issues; the /app/api routes require it.
  const idToken = await (typeof window !== "undefined" ? window.shopify : null)?.idToken?.();
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `HTTP ${res.status}`);
    err.code = data?.error;
    err.status = res.status;
    throw err;
  }
  return data;
}

export { appFetch };

/**
 * Connect a Google Drive / Dropbox account: opens the provider's consent page
 * in a popup and resolves once the popup closes (the callback page closes it
 * after storing the tokens). The popup is opened synchronously, inside the
 * click, so popup blockers allow it; its address is filled in afterwards.
 */
export async function connectAccount(win, provider) {
  const popup = win.open(
    "about:blank",
    `svp-connect-${provider}`,
    "width=520,height=700,menubar=no,toolbar=no",
  );
  if (!popup) throw new Error("popup-blocked");
  try {
    const { url } = await appFetch("/app/api/cloud", {
      intent: "connect",
      provider,
    });
    popup.location.href = url;
  } catch (err) {
    popup.close();
    throw err;
  }
  await new Promise((resolve) => {
    const timer = win.setInterval(() => {
      if (popup.closed) {
        win.clearInterval(timer);
        resolve();
      }
    }, 500);
  });
}
