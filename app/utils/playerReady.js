/**
 * Whether a saved player can be put on a storefront — i.e. whether copying its
 * ID, embed code or iframe is allowed.
 *   - single player: needs a video (a poster is optional — YouTube/Vimeo
 *     imports and players saved before the poster rule have none, and they
 *     play fine on the storefront)
 *   - grid player:   needs at least one item with a video (older grids can
 *     hold an empty default item; the storefront just skips it)
 *
 * Kept deliberately looser than Save on the customize page so players that
 * already work on live stores are never blocked from being copied.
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
    return items.some((item) => filled(item?.video));
  }

  return filled(player.url);
}
