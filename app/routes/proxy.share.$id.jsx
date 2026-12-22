// The video share page through the Shopify app proxy:
//   https://<store>/apps/svp-player/share/<id>  →  Shopify  →  /proxy/share/<id>
//
// The link shoppers share is on the store's own domain, and it reaches
// whichever server the app runs on (the dev tunnel under `shopify app dev`,
// the live server in production). See routes/share.$id.jsx.
import { renderSharePage } from "../utils/sharePage.server";

export const loader = (args) => renderSharePage(args, { proxy: true });
