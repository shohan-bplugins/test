/**
 * Whether a saved player can be put on a storefront — i.e. whether copying its
 * ID, embed code or iframe is allowed. Same rules as Save on the customize
 * page:
 *   - single player: needs a video AND a poster
 *   - grid player:   needs at least one item, and a video in every item
 *
 * Takes a player record ({ url, poster, data }) or the equivalent fields.
 * Shared by server loaders and client code, so no server-only imports here.
 */
const filled = (v) => typeof v === "string" && v.trim() !== "";

export function isPlayerReady(player) {
  if (!player) return false;
  const data = player.data && typeof player.data === "object" ? player.data : {};

  if (data.playerType === "multiple") {
    const items = Array.isArray(data.items) ? data.items : [];
    return items.length > 0 && items.every((item) => filled(item?.video));
  }

  return filled(player.url) && filled(player.poster);
}
