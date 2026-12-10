/**
 * Turn a WebM whose video is H.264 into an MP4, in the merchant's browser.
 *
 * Why: screen recorders built on Chrome (and Chrome's own MediaRecorder) save
 * H.264 video inside a WebM file. Chrome and Firefox play that; Safari and
 * every iPhone refuse it, because WebM in Safari means VP8/VP9/AV1 only. The
 * video itself is fine, it is only in the wrong box. So the video track is
 * copied into an MP4 untouched (no re-encode: fast, no quality loss) and only
 * the audio is converted, from Opus to AAC, which every browser plays in MP4.
 *
 * Runs in the browser so the app's server does no video work. The converter
 * (mediabunny) is loaded only when a conversion actually starts, so it adds
 * nothing to the admin's normal page weight.
 */
import { repairWebm } from "./webmRepair.client";

let aacReady = null;

// Chrome and Safari encode AAC natively; Firefox does not, so it gets a small
// WebAssembly encoder, loaded only then.
function ensureAac(mb) {
  if (!aacReady) {
    aacReady = (async () => {
      if (await mb.canEncodeAudio("aac")) return;
      const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
      registerAacEncoder();
    })();
  }
  return aacReady;
}

async function convert(mb, blob, onProgress) {
  const input = new mb.Input({
    formats: mb.ALL_FORMATS,
    source: new mb.BlobSource(blob),
  });
  const output = new mb.Output({
    // Index at the front, so the storefront can start playing before the
    // whole file has downloaded.
    format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new mb.BufferTarget(),
  });
  const conversion = await mb.Conversion.init({
    input,
    output,
    video: { forceTranscode: false },
    audio: { codec: "aac" },
  });
  if (!conversion.isValid) {
    const reasons = conversion.discardedTracks.map((d) => d.reason).join(", ");
    throw new Error(`cannot convert (${reasons || "no usable tracks"})`);
  }
  if (onProgress) conversion.onProgress = (p) => onProgress(p);
  await conversion.execute();
  return output.target.buffer;
}

/**
 * @param {Blob} blob  the WebM file
 * @param {{ name?: string, onProgress?: (fraction: number) => void }} [opts]
 * @returns {Promise<File>} the MP4
 */
export async function convertWebmToMp4(blob, { name = "video.webm", onProgress } = {}) {
  const mb = await import("mediabunny");
  await ensureAac(mb);
  let buffer;
  try {
    buffer = await convert(mb, blob, onProgress);
  } catch (err) {
    // Files written while recording often carry "unknown size" markers the
    // converter won't read. Size them properly and try once more.
    const repaired = repairWebm(new Uint8Array(await blob.arrayBuffer()));
    if (!repaired) throw err;
    buffer = await convert(mb, new Blob([repaired]), onProgress);
  }
  const mp4Name = `${String(name).replace(/\.(webm|mkv)$/i, "") || "video"}.mp4`;
  return new File([buffer], mp4Name, { type: "video/mp4" });
}
