// Money in the store's currency for the merchant's locale; a plain number when
// the currency is unknown or not one Intl accepts. `compact` shortens large
// amounts to fit a KPI card (10,247.05 -> ৳10.2K, then M, B), in the merchant's
// language. The narrow symbol (৳, $, €) is used over the code ("BDT") for width.
export function formatMoney(amount, currency, locale, compact = false) {
  const n = Number(amount) || 0;
  const short = compact && Math.abs(n) >= 1000;
  const opts = short
    ? { notation: "compact", maximumFractionDigits: 1 }
    : { minimumFractionDigits: 0, maximumFractionDigits: 2 };
  if (currency) {
    for (const currencyDisplay of ["narrowSymbol", "symbol"]) {
      try {
        return new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          currencyDisplay,
          ...opts,
        }).format(n);
      } catch (e) {
        // narrowSymbol unsupported (older browsers) -> symbol -> plain number
      }
    }
  }
  try {
    return new Intl.NumberFormat(locale, opts).format(n);
  } catch (e) {
    return n.toLocaleString(locale, { maximumFractionDigits: 2 });
  }
}
