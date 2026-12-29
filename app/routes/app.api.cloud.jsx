import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import {
  CLOUD_PROVIDERS,
  accountAvatar,
  authorizeUrl,
  connectionStatus,
  disconnect,
  getAccessToken,
  isConfigured,
  profileImport,
} from "../utils/cloudAccounts.server";
import { readProfile } from "../utils/instagram.server";

// Connected Google Drive / Dropbox accounts for the media modal.
//   GET                                   → status per provider (no tokens)
//   GET ?avatar=<provider>                → { url } of the account's photo, or null
//   POST {intent:"connect", provider}     → { url } to open in the popup
//   POST {intent:"pickerToken", provider:"gdrive"} → short-lived token for the Picker
//   POST {intent:"disconnect", provider}  → revokes and forgets the account

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const avatarOf = new URL(request.url).searchParams.get("avatar");
  if (avatarOf) {
    // Decoration only: on any failure the panel shows the account's initial.
    let url = await accountAvatar(session.shop, avatarOf).catch(() => null);
    // Meta's API sometimes leaves the photo out though the public page has it.
    if (!url && avatarOf === "instagram" && profileImport("instagram")) {
      const { name } = (await connectionStatus(session.shop)).instagram;
      if (name?.startsWith("@")) {
        url = (await readProfile(name.slice(1)).catch(() => null))?.profile.avatar || null;
      }
    }
    return json({ url });
  }
  return json({ connections: await connectionStatus(session.shop) });
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const body = await request.json().catch(() => ({}));
  const provider = body?.provider;

  if (!CLOUD_PROVIDERS.includes(provider)) {
    return json({ error: "unknown provider" }, { status: 400 });
  }

  if (body?.intent === "connect") {
    if (!isConfigured(provider)) {
      return json({ error: "not configured" }, { status: 503 });
    }
    return json({ url: authorizeUrl(shop, provider) });
  }

  // The connected Drive account's access token, for the Google Picker's
  // "Upload" view in the merchant's own browser. Short-lived (≈1h); the
  // refresh token never leaves the server.
  if (body?.intent === "pickerToken" && provider === "gdrive") {
    const token = await getAccessToken(shop, provider);
    if (!token) return json({ error: "reconnect" }, { status: 401 });
    return json({ token });
  }

  if (body?.intent === "disconnect") {
    await disconnect(shop, provider);
    return json({ connections: await connectionStatus(shop) });
  }

  return json({ error: "unknown intent" }, { status: 400 });
};
