import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Bulk upload + auto-sync for the "Shopify uploads" folder of the video
 * picker. Self-contained — it talks to /app/api/media directly — so it works
 * the same on every page that opens the picker.
 *
 * Flow: files are added as "ready" (invalid ones as "error" with the reason),
 * the merchant reviews the list — removing files or all of them — and starts
 * the batch. Then, per file (2 at a time):
 *   1. POST {name,type,size}        → staged upload target
 *   2. POST the bytes to the target (Shopify's storage)
 *   3. PUT  {name,type,resourceUrl} → fileCreate → file id
 *   4. PUT  {ids}                   → poll until READY / FAILED
 * Every step sends `light=1` so the server skips its file-list queries (a
 * batch would otherwise exhaust Shopify's API rate limit), and a failed poll
 * is retried — only Shopify reporting FAILED, or repeated errors, fails a
 * file. Failed files keep their bytes so they can be retried.
 *
 * Auto-sync: the first page of the Shopify video library is re-fetched
 * every SYNC_INTERVAL while the folder is open, and after each upload
 * finishes. The caller merges `syncedFiles` into its list.
 */

const ENDPOINT = "/app/api/media";
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB, as the server enforces
const CONCURRENCY = 2;
const POLL_MS = 3000;
const POLL_LIMIT = 200; // ≈10 min of processing before giving up
const MAX_POLL_ERRORS = 6; // consecutive failed status checks
const SYNC_INTERVAL = 30_000;

const WORKING = new Set(["queued", "starting", "uploading", "processing"]);

let nextId = 0;

async function sessionHeaders() {
  const token = await (typeof window !== "undefined" ? window.shopify : null)?.idToken?.();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// The media action reads form data, not JSON.
async function formRequest(method, fields) {
  const res = await fetch(ENDPOINT, {
    method,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(await sessionHeaders()),
    },
    body: new URLSearchParams({ ...fields, light: "1" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

// One retry with a short pause for the steps that aren't polled.
async function withRetry(fn) {
  try {
    return await fn();
  } catch {
    await wait(1500);
    return fn();
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function validateVideo(file) {
  if (!VIDEO_TYPES.includes(file.type)) return "type";
  if (file.size > MAX_VIDEO_BYTES) return "size";
  return null;
}

/**
 * Upload one video to the store's Shopify files (steps 1–4 above) and wait
 * until Shopify has processed it. Resolves with the file's node, whose
 * `sources` hold the MP4s Shopify made.
 *
 * `onStage({ status, progress })` reports "uploading" / "processing" with a
 * 0–100 progress; `onCreated(fileId)` fires once the file exists in Shopify.
 */
export async function uploadVideoToShopify(file, { onStage, onCreated } = {}) {
  const stage = (status, progress) => onStage?.({ status, progress });
  stage("uploading", 8);
  const staged = await withRetry(() =>
    formRequest("POST", { name: file.name, type: file.type, size: String(file.size) }),
  );
  const target = staged?.stagedUpload;
  if (!target?.url) throw new Error(staged?.error || "staging failed");

  const body = new FormData();
  for (const { name, value } of target.parameters || []) body.append(name, value);
  body.append("file", file);
  stage("uploading", 25);
  // no-cors: Shopify's storage doesn't send CORS headers; the upload
  // still lands, and fileCreate below fails loudly if it didn't.
  await fetch(target.url, { method: "POST", mode: "no-cors", body });

  stage("processing", 65);
  const created = await withRetry(() =>
    formRequest("PUT", { name: file.name, type: file.type, resourceUrl: target.resourceUrl }),
  );
  const fileId = created?.createFileResult?.id;
  if (!fileId) throw new Error("fileCreate failed");
  onCreated?.(fileId);

  let pollErrors = 0;
  for (let i = 0; i < POLL_LIMIT; i += 1) {
    await wait(POLL_MS);
    let node;
    try {
      const res = await formRequest("PUT", { ids: fileId });
      node = res?.status?.[0];
      pollErrors = 0;
    } catch (err) {
      // A busy or rate-limited status check isn't a failed upload.
      pollErrors += 1;
      if (pollErrors >= MAX_POLL_ERRORS) throw err;
      continue;
    }
    if (node?.fileStatus === "FAILED" || node?.fileErrors?.length) {
      throw new Error(node?.fileErrors?.[0]?.code || "processing failed");
    }
    if (node?.fileStatus === "READY") return { fileId, node };
    stage("processing", Math.min(95, 65 + i * 2));
  }
  throw new Error("timeout");
}

export default function useShopifyUploads({ enabled, onUploaded }) {
  const [queue, setQueue] = useState([]); // { id, name, size, status, progress, error }
  const [syncedFiles, setSyncedFiles] = useState(null);
  const filesRef = useRef(new Map()); // queue id → File (kept out of state)
  const runningRef = useRef(0);
  const onUploadedRef = useRef(onUploaded);
  onUploadedRef.current = onUploaded;

  const patch = useCallback((id, changes) => {
    setQueue((q) => q.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }, []);

  // ---- auto-sync ---------------------------------------------------------
  const sync = useCallback(async () => {
    try {
      const res = await fetch(ENDPOINT, { headers: await sessionHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.videoFiles)) setSyncedFiles(data.videoFiles);
    } catch {
      /* quiet; the next tick retries */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    sync();
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") sync();
    }, SYNC_INTERVAL);
    return () => clearInterval(timer);
  }, [enabled, sync]);

  // ---- upload pipeline ---------------------------------------------------
  const uploadOne = useCallback(
    async (item) => {
      const file = filesRef.current.get(item.id);
      if (!file) {
        patch(item.id, { status: "error", error: "failed" });
        return;
      }
      try {
        patch(item.id, { error: null });
        const { fileId } = await uploadVideoToShopify(file, {
          onStage: ({ status, progress }) => patch(item.id, { status, progress }),
          onCreated: () => sync(), // show the "Processing" tile in the grid right away
        });
        patch(item.id, { status: "done", progress: 100, fileId });
        filesRef.current.delete(item.id);
        onUploadedRef.current?.(fileId);
        sync();
      } catch (err) {
        console.error("[bulk upload]", file?.name, err);
        // The File stays in filesRef so "Retry" can send it again.
        patch(item.id, { status: "error", error: "failed" });
      }
    },
    [patch, sync],
  );

  // Start queued items while fewer than CONCURRENCY are running.
  useEffect(() => {
    const waiting = queue.filter((q) => q.status === "queued");
    while (runningRef.current < CONCURRENCY && waiting.length) {
      const item = waiting.shift();
      runningRef.current += 1;
      patch(item.id, { status: "starting" });
      uploadOne(item).finally(() => {
        runningRef.current -= 1;
        setQueue((q) => [...q]); // re-run this effect to start the next one
      });
    }
  }, [queue, patch, uploadOne]);

  /** Add files for review; nothing uploads until start(). */
  const addFiles = useCallback((files) => {
    const items = Array.from(files || []).map((file) => {
      const id = `u${(nextId += 1)}`;
      const problem = validateVideo(file);
      if (!problem) filesRef.current.set(id, file);
      return {
        id,
        name: file.name,
        size: file.size,
        status: problem ? "invalid" : "ready",
        progress: 0,
        error: problem,
      };
    });
    if (items.length) setQueue((q) => [...q, ...items]);
  }, []);

  const start = useCallback(() => {
    setQueue((q) => q.map((item) => (item.status === "ready" ? { ...item, status: "queued" } : item)));
  }, []);

  const retry = useCallback((id) => {
    if (!filesRef.current.has(id)) return;
    patch(id, { status: "queued", progress: 0, error: null });
  }, [patch]);

  const retryFailed = useCallback(() => {
    setQueue((q) =>
      q.map((item) =>
        item.status === "error" && filesRef.current.has(item.id)
          ? { ...item, status: "queued", progress: 0, error: null }
          : item,
      ),
    );
  }, []);

  const removeItems = useCallback((predicate) => {
    setQueue((q) =>
      q.filter((item) => {
        if (!predicate(item)) return true;
        filesRef.current.delete(item.id);
        return false;
      }),
    );
  }, []);

  /** Remove one file (not while it is uploading). */
  const dismiss = useCallback(
    (id) => removeItems((item) => item.id === id && !WORKING.has(item.status)),
    [removeItems],
  );
  /** Remove every file that isn't uploading right now. */
  const removeAll = useCallback(
    () => removeItems((item) => !WORKING.has(item.status)),
    [removeItems],
  );
  /** Stop files that haven't started yet. */
  const cancelWaiting = useCallback(() => {
    setQueue((q) => q.map((item) => (item.status === "queued" ? { ...item, status: "ready" } : item)));
  }, []);

  return {
    queue,
    addFiles,
    start,
    retry,
    retryFailed,
    dismiss,
    removeAll,
    cancelWaiting,
    syncedFiles,
    sync,
  };
}
