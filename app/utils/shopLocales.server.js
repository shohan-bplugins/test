/**
 * The languages the shop sells in, primary first: what the player customizer
 * offers text translations for. Needs the read_locales scope.
 *
 * Never throws. A shop that hasn't re-approved the app since the scope was
 * added (or any other failure) gets an empty list, and the customizer simply
 * offers every bundled language instead — players keep working in one
 * language.
 *
 * @returns {Promise<{ locale: string, name: string, primary: boolean }[]>}
 *   `locale` is the code the storefront's request.locale uses ("fr", "pt-BR");
 *   `name` is in the merchant's admin language.
 */
export async function fetchShopLocales(admin) {
  try {
    const res = await admin.graphql(
      `#graphql
        query ShopLocales {
          shopLocales(published: true) { locale name primary }
        }`,
    );
    const body = await res.json();
    const rows = body?.data?.shopLocales ?? [];
    return rows
      .filter((r) => typeof r?.locale === "string")
      .map((r) => ({
        locale: String(r.locale),
        name: String(r.name ?? r.locale),
        primary: !!r.primary,
      }))
      .sort((a, b) => Number(b.primary) - Number(a.primary));
  } catch {
    return [];
  }
}
