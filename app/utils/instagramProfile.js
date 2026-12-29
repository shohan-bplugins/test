import { isInstagramShortcode } from "./instagram";

/**
 * What Instagram's public profile and post embeds contain. Instagram has no
 * login-free API and doesn't document this data, so it may change without
 * notice: null means "not in the shape we know", and the UI falls back to
 * the profile embed with a box for links.
 */
function embedData(html) {
  const m = String(html || "").match(/"contextJSON":("(?:[^"\\]|\\.)*")/);
  if (!m) return null;
  try {
    return JSON.parse(JSON.parse(m[1]));
  } catch {
    return null;
  }
}

const https = (url) => (/^https:\/\//.test(url) ? url : null);

const fromPost = (m, author) => ({
  id: m.shortcode,
  mediaId: String(m.id || ""),
  title: String(m.edge_media_to_caption?.edges?.[0]?.node?.text || "")
    .split("\n")[0]
    .slice(0, 200),
  thumbnail: https(m.display_url),
  author: author || null,
  seconds: Number(m.video_duration) || null,
});

/** Instagram's own "this link may be broken" page: private or no such profile. */
export const isBrokenEmbed = (html) => /EmbedIsBroken/.test(String(html || ""));

/** instagram.com/<user>/embed/ → { profile, videos } (the videos among its latest posts). */
export function parseProfile(html, username) {
  const c = embedData(html)?.context;
  if (!c || !Array.isArray(c.graphql_media)) return null;
  const profile = {
    name: String(c.full_name || c.username || username).trim(),
    avatar: https(c.profile_pic_url),
    verified: c.is_verified === true,
    followers: Number(c.followers_count) || 0,
  };
  const videos = c.graphql_media
    .map((x) => x?.shortcode_media)
    .filter((m) => m?.is_video === true && isInstagramShortcode(m.shortcode))
    .map((m) => fromPost(m, c.username || username));
  return { profile, videos };
}

/** instagram.com/p/<code>/embed/ → the post (title, current cover, author), or null. */
export function parsePost(html) {
  const m = embedData(html)?.gql_data?.shortcode_media;
  return m && isInstagramShortcode(m.shortcode) ? fromPost(m, m.owner?.username) : null;
}
