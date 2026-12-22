/**
 * Public video share page:
 *
 *   https://<app-host>/share/<PLAYER_ID>?to=<store page>[&item=<grid index>]
 *
 * The storefront's Share button sends this link to Facebook, WhatsApp, X…
 * Their crawlers read its Open Graph tags, so the preview card shows the
 * video (its poster, its title and, where the site supports it, the video
 * itself) instead of the store page's own picture. A click opens this page,
 * which plays the video with the merchant's player settings, and a "Shop now"
 * button takes the viewer back to the store page it was shared from.
 */
import { renderSharePage } from "../utils/sharePage.server";

export const loader = (args) => renderSharePage(args, { proxy: false });
