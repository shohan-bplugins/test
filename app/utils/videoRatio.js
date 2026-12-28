// The "Original" video ratio (Customize → Advanced → Video ratio): reads a
// video's real shape from the video itself. Runs in the merchant's browser.
import { isInstagramUrl } from "./instagram";
import { youTubeId } from "./popupSettings";
import { isTikTokUrl } from "./tiktok";

const COMMON = [
  [16, 9], [9, 16], [1, 1], [4, 3], [3, 4], [4, 5], [5, 4], [3, 2], [2, 3], [21, 9],
];

/** Pixel size → a ratio in whole numbers: 1920×1080 → [16, 9]. */
export function simplifyRatio(width, height) {
  const w = Math.round(Number(width));
  const h = Math.round(Number(height));
  if (!(w > 0 && h > 0)) return null;
  // Encoders and thumbnails round: 200×113 and 1920×1088 are both 16:9.
  const near = COMMON.find(([a, b]) => Math.abs(w / h / (a / b) - 1) < 0.01);
  if (near) return [...near];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(w, h);
  return [w / d, h / d];
}

async function oembedRatio(endpoint, videoUrl) {
  const res = await fetch(`${endpoint}${encodeURIComponent(videoUrl)}`);
  if (!res.ok) return null;
  const body = await res.json();
  return simplifyRatio(body.width, body.height);
}

function fileRatio(url) {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    let timer = null;
    const done = (ratio) => {
      clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      resolve(ratio);
    };
    timer = setTimeout(() => done(null), 15_000);
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => done(simplifyRatio(video.videoWidth, video.videoHeight));
    video.onerror = () => done(null);
    video.src = url;
  });
}

/** The video's own ratio as [width, height], or null when it can't be read. */
export async function detectVideoRatio(url) {
  if (!url) return null;
  try {
    // Their official players are always a 9:16 frame.
    if (isTikTokUrl(url) || isInstagramUrl(url)) return [9, 16];
    if (/youtu\.?be/i.test(url)) {
      // Asked with the /shorts/ address, YouTube answers with the real shape
      // for Shorts and ordinary videos alike.
      const id = youTubeId(url);
      return id
        ? await oembedRatio(
            "https://www.youtube.com/oembed?format=json&url=",
            `https://www.youtube.com/shorts/${id}`,
          )
        : null;
    }
    if (/vimeo\.com/i.test(url)) {
      return await oembedRatio("https://vimeo.com/api/oembed.json?url=", url);
    }
    return await fileRatio(url);
  } catch {
    return null;
  }
}
