// The share page's preview picture: the video's poster with a play button.
//   GET /share-image/<PLAYER_ID>[?item=<grid index>]  →  1200×630 JPEG
// See renderShareImage in utils/sharePage.server.js.
import { renderShareImage } from "../utils/sharePage.server";

export const loader = (args) => renderShareImage(args);
