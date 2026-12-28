import prisma from "../db.server";
import {
  decryptToken,
  encryptToken,
  signState,
  verifyState,
} from "./tokenCrypto.server";

// Connected accounts: the OAuth authorization-code flow for Google Drive,
// Dropbox, TikTok and Instagram, token storage (encrypted) and refresh.
//
// Flow: the embedded app asks /app/api/cloud for an authorize URL (signed
// `state` = shop + provider), opens it in a popup, the provider redirects to
// /cloud/callback/<provider>, which exchanges the code and stores the tokens
// against the shop from the verified state.

// Google: `drive.file` only. The merchant chooses videos in the Google Picker
// (Google's own window), and this token can then reach just those files: read
// them, share them as "Anyone with the link" and stream them. It never sees
// the rest of the Drive. drive.file is a non-sensitive scope, so the OAuth app
// needs brand verification only, no CASA assessment. Keep the scope configured
// in Google Cloud Console identical to this one.
//
// No include_granted_scopes: a merchant who once granted the old full `drive`
// scope must not get it folded back into new tokens.
export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const LEGACY_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

// Connections made before the switch hold the full `drive` scope. They are
// revoked and dropped, so the merchant reconnects with drive.file.
const isLegacyDriveConnection = (row) =>
  row?.provider === "gdrive" &&
  String(row.scope || "").split(/\s+/).includes(LEGACY_DRIVE_SCOPE);

const PROVIDERS = {
  gdrive: {
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: GOOGLE_DRIVE_SCOPE,
    clientId: () => process.env.GOOGLE_CLIENT_ID,
    clientSecret: () => process.env.GOOGLE_CLIENT_SECRET,
    extraParams: {
      access_type: "offline",
      prompt: "consent", // always return a refresh token
    },
  },
  dropbox: {
    authorizeUrl: "https://www.dropbox.com/oauth2/authorize",
    tokenUrl: "https://api.dropboxapi.com/oauth2/token",
    scope: null, // the scopes configured on the Dropbox app
    clientId: () => process.env.DROPBOX_APP_KEY,
    clientSecret: () => process.env.DROPBOX_APP_SECRET,
    extraParams: { token_access_type: "offline" },
  },
  // TikTok Login Kit for Web. `video.list` lets the media modal list the
  // merchant's own public videos (Display API); they play through TikTok's
  // official embed player, so nothing is downloaded. TikTok calls the client
  // id `client_key` and separates scopes with commas.
  tiktok: {
    authorizeUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    scope: "user.info.basic,video.list",
    clientIdParam: "client_key",
    clientId: () => process.env.TIKTOK_CLIENT_KEY,
    clientSecret: () => process.env.TIKTOK_CLIENT_SECRET,
    extraParams: {},
  },
  // Instagram API with Instagram Login (Business and Creator accounts; Meta
  // retired API access for personal accounts in Dec 2024). Lists the
  // merchant's own media; videos play in Instagram's official embed. The
  // code exchange returns a 1-hour token, swapped right away for a 60-day
  // one that is refreshed before it expires (Instagram has no refresh token).
  instagram: {
    authorizeUrl: "https://www.instagram.com/oauth/authorize",
    tokenUrl: "https://api.instagram.com/oauth/access_token",
    scope: "instagram_business_basic",
    clientId: () => process.env.INSTAGRAM_APP_ID,
    clientSecret: () => process.env.INSTAGRAM_APP_SECRET,
    extraParams: { enable_fb_login: "0" },
  },
};

export const CLOUD_PROVIDERS = Object.keys(PROVIDERS);

/**
 * TikTok "From a profile" reads TikTok's public profile widget, which is not
 * a documented API. Off in production unless TIKTOK_PROFILE_IMPORT=on.
 */
export function tiktokProfileImport() {
  const flag = process.env.TIKTOK_PROFILE_IMPORT;
  return flag ? flag === "on" : process.env.NODE_ENV !== "production";
}

export function isConfigured(provider) {
  const p = PROVIDERS[provider];
  return !!(p && p.clientId() && p.clientSecret() && process.env.SHOPIFY_APP_URL);
}

export function redirectUri(provider) {
  const base = String(process.env.SHOPIFY_APP_URL || "").replace(/\/+$/, "");
  return `${base}/cloud/callback/${provider}`;
}

export function authorizeUrl(shop, provider) {
  const p = PROVIDERS[provider];
  const url = new URL(p.authorizeUrl);
  url.searchParams.set(p.clientIdParam || "client_id", p.clientId());
  url.searchParams.set("redirect_uri", redirectUri(provider));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", signState({ shop, provider }));
  if (p.scope) url.searchParams.set("scope", p.scope);
  for (const [k, v] of Object.entries(p.extraParams)) url.searchParams.set(k, v);
  return url.toString();
}

export { verifyState };

async function tokenRequest(provider, params) {
  const p = PROVIDERS[provider];
  const res = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      [p.clientIdParam || "client_id"]: p.clientId(),
      client_secret: p.clientSecret(),
      ...params,
    }),
  });
  const raw = await res.json().catch(() => ({}));
  // Instagram wraps the result in `data: [ … ]`.
  const body = Array.isArray(raw?.data) ? raw.data[0] || {} : raw;
  if (!res.ok || !body.access_token) {
    const err = new Error(
      raw.error_description || raw.error_message || raw.error?.message || raw.error || `token ${res.status}`,
    );
    err.code = typeof raw.error === "string" ? raw.error : raw.error_type;
    throw err;
  }
  return body;
}

const IG_GRAPH = "https://graph.instagram.com";

/** Instagram: a 1-hour token → a 60-day token. */
async function instagramLongLived(shortToken) {
  const url = new URL(`${IG_GRAPH}/access_token`);
  url.searchParams.set("grant_type", "ig_exchange_token");
  url.searchParams.set("client_secret", process.env.INSTAGRAM_APP_SECRET || "");
  url.searchParams.set("access_token", shortToken);
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(body.error?.message || `instagram exchange ${res.status}`);
  }
  return body; // { access_token, token_type, expires_in }
}

/** Instagram: extend a 60-day token (allowed once it is 24h old). */
async function instagramRefresh(token) {
  const url = new URL(`${IG_GRAPH}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(body.error?.message || `instagram refresh ${res.status}`);
  }
  return body;
}

async function fetchAccount(provider, accessToken) {
  try {
    if (provider === "gdrive") {
      const res = await fetch(
        "https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const body = await res.json();
      return { name: body?.user?.displayName, email: body?.user?.emailAddress };
    }
    if (provider === "instagram") {
      const res = await fetch(
        `${IG_GRAPH}/me?fields=user_id,username,name,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`,
      );
      const body = await res.json();
      return {
        name: body?.username ? `@${body.username}` : body?.name,
        avatar: body?.profile_picture_url,
      };
    }
    if (provider === "tiktok") {
      const res = await fetch(
        "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const body = await res.json();
      // TikTok shares no email address; the display name identifies the account.
      return {
        name: body?.data?.user?.display_name,
        avatar: body?.data?.user?.avatar_url,
      };
    }
    const res = await fetch("https://api.dropboxapi.com/2/users/get_current_account", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const body = await res.json();
    return { name: body?.name?.display_name, email: body?.email };
  } catch {
    return {};
  }
}

const expiry = (seconds) =>
  seconds ? new Date(Date.now() + Number(seconds) * 1000) : null;

/** Finish the OAuth flow: exchange the code and store the connection. */
export async function completeConnection(shop, provider, code) {
  let tokens = await tokenRequest(provider, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(provider),
  });
  if (provider === "instagram") tokens = await instagramLongLived(tokens.access_token);
  const account = await fetchAccount(provider, tokens.access_token);
  const data = {
    accountName: account.name?.slice(0, 200) || null,
    accountEmail: account.email?.slice(0, 200) || null,
    accessToken: encryptToken(tokens.access_token),
    expiresAt: expiry(tokens.expires_in),
    scope: tokens.scope || null,
  };
  // A re-consent without a new refresh token keeps the one already stored.
  if (tokens.refresh_token) data.refreshToken = encryptToken(tokens.refresh_token);
  await prisma.cloudConnection.upsert({
    where: { shop_provider: { shop, provider } },
    create: { shop, provider, ...data },
    update: data,
  });
  return account;
}

/**
 * A usable access token for the shop's connection, refreshed when it is about
 * to expire. Returns null when not connected, or when the merchant revoked
 * access (the dead connection is removed so the UI offers to reconnect).
 */
export async function getAccessToken(shop, provider) {
  const conn = await prisma.cloudConnection.findUnique({
    where: { shop_provider: { shop, provider } },
  });
  if (!conn) return null;
  if (isLegacyDriveConnection(conn)) {
    await disconnect(shop, provider);
    return null;
  }

  const access = decryptToken(conn.accessToken);

  // Instagram: no refresh token — the long-lived token extends itself.
  // Refresh when under a week is left (and it is a day old, as required).
  if (provider === "instagram") {
    const left = conn.expiresAt ? conn.expiresAt.getTime() - Date.now() : Infinity;
    if (!access || left <= 0) {
      await prisma.cloudConnection.deleteMany({ where: { id: conn.id } });
      return null;
    }
    const dayOld = Date.now() - conn.updatedAt.getTime() > 24 * 3600_000;
    if (left < 7 * 24 * 3600_000 && dayOld) {
      try {
        const fresh = await instagramRefresh(access);
        await prisma.cloudConnection.update({
          where: { id: conn.id },
          data: {
            accessToken: encryptToken(fresh.access_token),
            expiresAt: expiry(fresh.expires_in),
          },
        });
        return fresh.access_token;
      } catch (err) {
        console.error("[cloud] instagram token refresh failed:", err.message);
      }
    }
    return access;
  }

  if (access && (!conn.expiresAt || conn.expiresAt.getTime() > Date.now() + 60_000)) {
    return access;
  }

  const refresh = decryptToken(conn.refreshToken);
  if (!refresh) {
    await prisma.cloudConnection.deleteMany({ where: { id: conn.id } });
    return null;
  }
  try {
    const tokens = await tokenRequest(provider, {
      grant_type: "refresh_token",
      refresh_token: refresh,
    });
    await prisma.cloudConnection.update({
      where: { id: conn.id },
      data: {
        accessToken: encryptToken(tokens.access_token),
        expiresAt: expiry(tokens.expires_in),
        ...(tokens.refresh_token
          ? { refreshToken: encryptToken(tokens.refresh_token) }
          : {}),
      },
    });
    return tokens.access_token;
  } catch (err) {
    if (err.code === "invalid_grant") {
      await prisma.cloudConnection.deleteMany({ where: { id: conn.id } });
      return null;
    }
    throw err;
  }
}

// Profile photos by access token, so another account never gets an old photo.
const avatars = new Map();
const AVATAR_TTL = 10 * 60_000;

/**
 * The connected TikTok / Instagram account's profile photo, or null. Read
 * fresh rather than stored: both platforms' photo links expire.
 */
export async function accountAvatar(shop, provider) {
  if (provider !== "tiktok" && provider !== "instagram") return null;
  const token = await getAccessToken(shop, provider);
  if (!token) return null;
  const hit = avatars.get(token);
  if (hit && hit.until > Date.now()) return hit.url;
  const { avatar } = await fetchAccount(provider, token);
  const url = /^https:\/\//.test(avatar || "") ? avatar : null;
  // A failed read is not kept, so the next open tries again.
  if (url) {
    if (avatars.size >= 500) avatars.clear();
    avatars.set(token, { url, until: Date.now() + AVATAR_TTL });
  }
  return url;
}

/** Connection status per provider, for the media modal. Never exposes tokens. */
export async function connectionStatus(shop) {
  const rows = await prisma.cloudConnection.findMany({
    where: { shop },
    select: {
      provider: true,
      accountName: true,
      accountEmail: true,
      scope: true,
      autoSync: true,
      syncedAt: true,
    },
  });
  const out = {};
  for (const provider of CLOUD_PROVIDERS) {
    let row = rows.find((r) => r.provider === provider);
    if (isLegacyDriveConnection(row)) {
      await disconnect(shop, provider).catch(() => {});
      row = null;
    }
    out[provider] = {
      configured: isConfigured(provider),
      connected: !!row,
      name: row?.accountName || null,
      email: row?.accountEmail || null,
      // TikTok auto-sync (null = on).
      autoSync: row ? row.autoSync !== false : null,
      syncedAt: row?.syncedAt || null,
      ...(provider === "tiktok" ? { profileImport: tiktokProfileImport() } : {}),
    };
  }
  return out;
}

/** Revoke at the provider (best effort) and forget the connection. */
export async function disconnect(shop, provider) {
  const conn = await prisma.cloudConnection.findUnique({
    where: { shop_provider: { shop, provider } },
  });
  if (!conn) return;
  const token = decryptToken(conn.refreshToken) || decryptToken(conn.accessToken);
  try {
    if (token && provider === "gdrive") {
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
        { method: "POST" },
      );
    } else if (provider === "tiktok") {
      const access = decryptToken(conn.accessToken);
      if (access) {
        await fetch("https://open.tiktokapis.com/v2/oauth/revoke/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_key: process.env.TIKTOK_CLIENT_KEY || "",
            client_secret: process.env.TIKTOK_CLIENT_SECRET || "",
            token: access,
          }),
        });
      }
    } else if (token && provider === "dropbox") {
      const access = await getAccessToken(shop, provider).catch(() => null);
      if (access) {
        await fetch("https://api.dropboxapi.com/2/auth/token/revoke", {
          method: "POST",
          headers: { Authorization: `Bearer ${access}` },
        });
      }
    }
  } catch {
    /* the local record is removed regardless */
  }
  await prisma.cloudConnection.deleteMany({ where: { shop, provider } });
}
