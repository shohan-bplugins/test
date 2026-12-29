import crypto from "node:crypto";

// Instagram API with Unified Login: Meta's setup for new apps (they no longer
// get "Instagram Login"). The merchant logs in with Instagram or Facebook, and
// one token covers every Instagram account they shared with the app. Calls go
// to graph.facebook.com, where /me is not the Instagram account, so the
// account's id is looked up first.

export const META_VERSION = "v27.0";
const GRAPH = `https://graph.facebook.com/${META_VERSION}`;

/** Graph API address for a call made with a merchant's token. */
export function instagramGraphUrl(path, token, params = {}) {
  const url = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  // Proves the call comes from our server; Meta can be set to require it.
  url.searchParams.set(
    "appsecret_proof",
    crypto
      .createHmac("sha256", process.env.INSTAGRAM_APP_SECRET || "")
      .update(token)
      .digest("hex"),
  );
  return url;
}

const accountIds = new Map(); // token → Instagram account id

/**
 * The Instagram account behind a token (the first one the merchant shared),
 * or null when they shared none. `read(path, params)` makes the call and
 * throws on an API error, so a failed call is never taken for "none".
 */
export async function instagramAccountId(token, read) {
  if (accountIds.has(token)) return accountIds.get(token);
  const body = await read("me/assigned_instagram_accounts", { fields: "id,username" });
  const id = body?.data?.[0]?.id;
  if (!id) return null;
  if (accountIds.size >= 500) accountIds.clear();
  accountIds.set(token, String(id));
  return String(id);
}
