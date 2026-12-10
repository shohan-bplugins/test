/**
 * "Convert to MP4" for a video that Safari and iPhones can't play (a WebM
 * with H.264 inside — see videoCodec.client.js). Everything runs in the
 * merchant's browser; the app's server only does the usual Shopify upload
 * calls:
 *
 *   1. download the file from wherever it is linked (Google Drive, Dropbox,
 *      any URL that allows it)
 *   2. copy its video into an MP4 and convert the audio to AAC
 *      (videoConvert.client.js; no re-encode of the video)
 *   3. upload the MP4 to the store's Shopify files, as the media picker does,
 *      and wait for Shopify to process it
 *
 * Resolves with the URL of the MP4 Shopify serves, which then replaces the
 * old link. Shopify hosts and streams it, so it loads fast and costs the app
 * nothing.
 */
import { convertWebmToMp4 } from "./videoConvert.client";
import { uploadVideoToShopify } from "../components/VideoModal/useShopifyUploads";

async function download(url, onProgress, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body || !total) return res.blob();
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  return new Blob(chunks);
}

/**
 * @param {string} url   the current video link
 * @param {{ name?: string, onProgress?: (percent: number) => void, signal?: AbortSignal }} [opts]
 * @returns {Promise<string>} the MP4 URL on Shopify
 */
export async function makeSafariFriendly(url, { name, onProgress, signal } = {}) {
  const report = (from, to) => (f) =>
    onProgress?.(Math.round((from + (to - from) * f) * 100));

  // Download 0–30%, convert 30–45%, upload and Shopify processing 45–100%.
  report(0, 0)(0);
  const blob = await download(url, report(0, 0.3), signal);
  const base = String(name || "video").trim().replace(/[\\/:*?"<>|]+/g, "-");
  const mp4 = await convertWebmToMp4(blob, {
    name: `${base || "video"}.webm`,
    onProgress: report(0.3, 0.45),
  });
  const { node } = await uploadVideoToShopify(mp4, {
    onStage: ({ progress }) => report(0.45, 1)(progress / 100),
  });
  const sources = node?.sources || [];
  const src =
    sources.find((s) => String(s?.format).toLowerCase() === "mp4")?.url ||
    sources[0]?.url;
  if (!src) throw new Error("Shopify returned no video URL");
  return src;
}
