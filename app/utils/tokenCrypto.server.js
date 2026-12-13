import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

// Encryption for stored OAuth tokens (connected Google Drive / Dropbox
// accounts) and signing for the OAuth `state` parameter.
//
// Key: CLOUD_TOKEN_KEY (any long random string) when set, otherwise derived
// from SHOPIFY_API_SECRET. Changing either makes existing connections
// undecryptable; merchants then simply reconnect.

function secret() {
  const raw = process.env.CLOUD_TOKEN_KEY || process.env.SHOPIFY_API_SECRET;
  if (!raw) throw new Error("CLOUD_TOKEN_KEY or SHOPIFY_API_SECRET must be set");
  return raw;
}

const encKey = () =>
  createHash("sha256").update(`svp-cloud-token:${secret()}`).digest();
const signKey = () =>
  createHash("sha256").update(`svp-cloud-state:${secret()}`).digest();

/** AES-256-GCM; output is "v1.<iv>.<tag>.<ciphertext>" (base64url parts). */
export function encryptToken(plain) {
  if (plain == null || plain === "") return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey(), iv);
  const data = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv, tag, data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decryptToken(value) {
  if (!value) return null;
  const [version, iv, tag, data] = String(value).split(".");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", encKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null; // wrong key or tampered
  }
}

/** A signed, expiring token carrying `payload` (used as OAuth state). */
export function signState(payload, ttlSeconds = 600) {
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
      n: randomBytes(8).toString("hex"),
    }),
  ).toString("base64url");
  const sig = createHmac("sha256", signKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

const tagKey = () =>
  createHash("sha256").update(`svp-cloud-tag:${secret()}`).digest();

/**
 * A short, NON-expiring signature of `value`, for URLs that are saved into
 * player settings and must keep working (e.g. the storefront Drive stream).
 * Its own key, so a tag can never pass as a signed state or vice versa.
 */
export function signTag(value) {
  return createHmac("sha256", tagKey())
    .update(String(value))
    .digest("base64url")
    .slice(0, 32);
}

export function verifyTag(value, tag) {
  const expected = Buffer.from(signTag(value));
  const given = Buffer.from(String(tag || ""));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The payload of a valid, unexpired state, or null. */
export function verifyState(state) {
  const [body, sig] = String(state || "").split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", signKey()).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
