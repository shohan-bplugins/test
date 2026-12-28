import { isTikTokVideoId } from "./tiktok";

/**
 * What TikTok's public profile widget (tiktok.com/embed/@user) shows: the
 * profile and its latest ten or so videos, as { profile, videos }. TikTok has no API for another account's videos
 * and doesn't document this data, so it may change without notice: null means
 * "not in the shape we know", and the UI falls back to pasting links.
 */
export function parseProfile(html, username) {
  const m = String(html || "").match(
    /<script[^>]*id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (!m) return null;
  let pages;
  try {
    pages = JSON.parse(m[1])?.source?.data;
  } catch {
    return null;
  }
  const page = Object.values(pages || {}).find((p) => Array.isArray(p?.videoList));
  if (!page) return null;
  const user = page.userInfo || {};
  const https = (url) => (/^https:\/\//.test(url) ? url : null);
  const profile = {
    name: String(user.nickname || username).trim(),
    avatar: https(user.avatarThumbUrl),
    verified: user.verified === true,
    followers: Number(user.followerCount) || 0,
  };
  const videos = page.videoList
    .filter((v) => isTikTokVideoId(String(v?.id)) && !v.privateItem)
    .map((v) => ({
      id: String(v.id),
      title: String(v.desc || "").trim(),
      thumbnail: https(v.coverUrl),
      plays: Number(v.playCount) || 0,
      author: v.authorUniqueId || username,
    }));
  return { profile, videos };
}
