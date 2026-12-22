// Where the storefront's Share links should point, through the app proxy:
//   GET /apps/svp-player/share-origin  →  { "origin": "https://<app host>" }
//
// The storefront script can't know the app's address (it is the dev tunnel
// under `shopify app dev`, the live server in production), and links on the
// store's own domain don't work for stores with a storefront password:
// social crawlers get the /password page instead of the video's preview.
import { appPublicOrigin } from "../utils/sharePage.server";

export const loader = ({ request }) => {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop") || "";
  return new Response(JSON.stringify({ origin: appPublicOrigin(request, shop) }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, max-age=300",
    },
  });
};
