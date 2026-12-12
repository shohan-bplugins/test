/**
 * GraphQL replacements for the legacy REST calls this app used to make
 * (`/shop.json` and `/recurring_application_charges/:id.json`).
 *
 * Why: Shopify App Store requirement 2.2.4 — "As of April 1, 2025 all new
 * public apps must be built exclusively with the GraphQL Admin API" — and the
 * raw access-token header fetches bypassed the library's client, so under
 * expiring offline tokens they failed with 401 whenever the stored token had
 * lapsed. `admin.graphql` goes through the authenticated client instead.
 *
 * Both helpers return the SAME field names the REST payloads had, so every
 * consumer (SwipeOne payloads, resolvePlan, the pricing and billing pages)
 * keeps working unchanged. Neither ever throws: callers treat this data as
 * best-effort, exactly as they did with the REST responses.
 */

const SHOP_PROFILE_QUERY = `#graphql
  query ShopProfile {
    shop {
      id
      name
      email
      contactEmail
      shopOwnerName
      myshopifyDomain
      createdAt
      primaryDomain { host }
      shopAddress { address1 address2 phone country }
      plan { publicDisplayName partnerDevelopment }
    }
  }`;

const SUBSCRIPTION_QUERY = `#graphql
  query AppSubscriptionById($id: ID!) {
    node(id: $id) {
      ... on AppSubscription {
        id
        name
        status
        test
        trialDays
        createdAt
        currentPeriodEnd
        lineItems {
          plan {
            pricingDetails {
              ... on AppRecurringPricing {
                interval
                price { amount currencyCode }
              }
            }
          }
        }
      }
    }
  }`;

/** "gid://shopify/Shop/123" -> "123"; anything else unchanged. */
export function numericId(gid) {
  if (gid == null) return null;
  const m = String(gid).match(/\/(\d+)$/);
  return m ? m[1] : String(gid);
}

/** Map a GraphQL Shop to the field names REST /shop.json used. */
export function toRestShop(shop) {
  if (!shop) return null;
  return {
    id: numericId(shop.id),
    name: shop.name ?? "",
    shop_owner: shop.shopOwnerName ?? "",
    email: shop.email || shop.contactEmail || "",
    country_name: shop.shopAddress?.country ?? "",
    address1: shop.shopAddress?.address1 ?? "",
    address2: shop.shopAddress?.address2 ?? "",
    phone: shop.shopAddress?.phone ?? null,
    created_at: shop.createdAt ?? "",
    domain: shop.primaryDomain?.host ?? shop.myshopifyDomain ?? "",
    myshopify_domain: shop.myshopifyDomain ?? "",
    plan_display_name: shop.plan?.publicDisplayName ?? "",
    partner_development: Boolean(shop.plan?.partnerDevelopment),
  };
}

/** Map a GraphQL AppSubscription to the REST recurring_application_charge shape. */
export function toRestCharge(sub) {
  if (!sub || !sub.id) return null;
  const recurring = (sub.lineItems || [])
    .map((li) => li?.plan?.pricingDetails)
    .find((d) => d && d.price);
  return {
    id: numericId(sub.id),
    name: sub.name ?? "",
    // REST used lower-case statuses ("active"); every consumer compares to those.
    status: String(sub.status || "").toLowerCase(),
    price: recurring?.price?.amount != null ? String(recurring.price.amount) : "0",
    currency: recurring?.price?.currencyCode ?? "USD",
    interval: recurring?.interval ?? null,
    test: Boolean(sub.test),
    trial_days: sub.trialDays ?? 0,
    created_at: sub.createdAt ?? null,
    activated_on: sub.createdAt ?? null,
    billing_on: sub.currentPeriodEnd ?? null,
    updated_at: null,
  };
}

/**
 * The shop's profile (owner, contact email, address, plan), REST-shaped.
 * @param {object} admin the `admin` client from authenticate.admin / .webhook
 * @returns {Promise<object|null>}
 */
export async function fetchShopProfile(admin) {
  if (!admin?.graphql) return null;
  try {
    const response = await admin.graphql(SHOP_PROFILE_QUERY);
    const body = await response.json();
    return toRestShop(body?.data?.shop);
  } catch (error) {
    console.error("[shopInfo] shop profile lookup failed:", error?.message || error);
    return null;
  }
}

/**
 * One app subscription by its numeric charge id (or gid), REST-shaped.
 * @param {object} admin
 * @param {string|number} chargeId
 * @returns {Promise<object|null>}
 */
export async function fetchAppSubscription(admin, chargeId) {
  if (!admin?.graphql || chargeId == null || chargeId === "") return null;
  const id = String(chargeId).startsWith("gid://")
    ? String(chargeId)
    : `gid://shopify/AppSubscription/${chargeId}`;
  try {
    const response = await admin.graphql(SUBSCRIPTION_QUERY, {
      variables: { id },
    });
    const body = await response.json();
    return toRestCharge(body?.data?.node);
  } catch (error) {
    console.error("[shopInfo] subscription lookup failed:", error?.message || error);
    return null;
  }
}

/**
 * Should appSubscriptionCreate create a test charge?
 *
 * The flag used to be hard-coded to `true`, which made EVERY production charge
 * a test charge: merchants "subscribed" and were never billed. Now:
 *   - SHOPIFY_BILLING_TEST=true|false in the environment wins, when set;
 *   - otherwise a Partner development store gets a test charge (it cannot be
 *     billed for real), and every other store gets a real one;
 *   - if the shop profile could not be read, only non-production servers
 *     fall back to a test charge.
 *
 * @param {{partner_development?: boolean}|null} shopProfile from fetchShopProfile
 * @param {Record<string,string|undefined>} [env]
 */
export function isTestCharge(shopProfile, env = process.env) {
  const override = String(env.SHOPIFY_BILLING_TEST ?? "").trim().toLowerCase();
  if (override === "true" || override === "1") return true;
  if (override === "false" || override === "0") return false;
  // Profile lookup failed: only a non-production server falls back to test.
  if (!shopProfile) return env.NODE_ENV !== "production";
  return Boolean(shopProfile.partner_development);
}
