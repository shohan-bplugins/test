import { redirect } from "@remix-run/node";
import { authenticate } from "../shopify.server";

/**
 * Player Settings moved under Videos (/app/videos/:id) so the admin nav
 * highlights "Videos" while a player is open. This keeps old links and
 * bookmarks to /app/customize/:id working.
 */
export const loader = async ({ params, request }) => {
  await authenticate.admin(request);
  const url = new URL(request.url);
  return redirect(`/app/videos/${params.id}${url.search}`);
};
