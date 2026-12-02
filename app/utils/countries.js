// ISO 3166-1: alpha-2 code -> { name, num } where `num` is the numeric code
// used as the feature id in the world-atlas TopoJSON (countries-110m).
export const COUNTRIES = {
  AF: { name: "Afghanistan", num: "004" },
  AL: { name: "Albania", num: "008" },
  DZ: { name: "Algeria", num: "012" },
  AO: { name: "Angola", num: "024" },
  AR: { name: "Argentina", num: "032" },
  AM: { name: "Armenia", num: "051" },
  AU: { name: "Australia", num: "036" },
  AT: { name: "Austria", num: "040" },
  AZ: { name: "Azerbaijan", num: "031" },
  BD: { name: "Bangladesh", num: "050" },
  BY: { name: "Belarus", num: "112" },
  BE: { name: "Belgium", num: "056" },
  BO: { name: "Bolivia", num: "068" },
  BA: { name: "Bosnia and Herz.", num: "070" },
  BR: { name: "Brazil", num: "076" },
  BG: { name: "Bulgaria", num: "100" },
  KH: { name: "Cambodia", num: "116" },
  CM: { name: "Cameroon", num: "120" },
  CA: { name: "Canada", num: "124" },
  CL: { name: "Chile", num: "152" },
  CN: { name: "China", num: "156" },
  CO: { name: "Colombia", num: "170" },
  CR: { name: "Costa Rica", num: "188" },
  HR: { name: "Croatia", num: "191" },
  CU: { name: "Cuba", num: "192" },
  CY: { name: "Cyprus", num: "196" },
  CZ: { name: "Czechia", num: "203" },
  DK: { name: "Denmark", num: "208" },
  DO: { name: "Dominican Rep.", num: "214" },
  EC: { name: "Ecuador", num: "218" },
  EG: { name: "Egypt", num: "818" },
  SV: { name: "El Salvador", num: "222" },
  EE: { name: "Estonia", num: "233" },
  ET: { name: "Ethiopia", num: "231" },
  FI: { name: "Finland", num: "246" },
  FR: { name: "France", num: "250" },
  GE: { name: "Georgia", num: "268" },
  DE: { name: "Germany", num: "276" },
  GH: { name: "Ghana", num: "288" },
  GR: { name: "Greece", num: "300" },
  GT: { name: "Guatemala", num: "320" },
  HN: { name: "Honduras", num: "340" },
  HK: { name: "Hong Kong", num: "344" },
  HU: { name: "Hungary", num: "348" },
  IS: { name: "Iceland", num: "352" },
  IN: { name: "India", num: "356" },
  ID: { name: "Indonesia", num: "360" },
  IR: { name: "Iran", num: "364" },
  IQ: { name: "Iraq", num: "368" },
  IE: { name: "Ireland", num: "372" },
  IL: { name: "Israel", num: "376" },
  IT: { name: "Italy", num: "380" },
  JM: { name: "Jamaica", num: "388" },
  JP: { name: "Japan", num: "392" },
  JO: { name: "Jordan", num: "400" },
  KZ: { name: "Kazakhstan", num: "398" },
  KE: { name: "Kenya", num: "404" },
  KR: { name: "South Korea", num: "410" },
  KW: { name: "Kuwait", num: "414" },
  KG: { name: "Kyrgyzstan", num: "417" },
  LA: { name: "Laos", num: "418" },
  LV: { name: "Latvia", num: "428" },
  LB: { name: "Lebanon", num: "422" },
  LY: { name: "Libya", num: "434" },
  LT: { name: "Lithuania", num: "440" },
  LU: { name: "Luxembourg", num: "442" },
  MY: { name: "Malaysia", num: "458" },
  MX: { name: "Mexico", num: "484" },
  MD: { name: "Moldova", num: "498" },
  MN: { name: "Mongolia", num: "496" },
  MA: { name: "Morocco", num: "504" },
  MM: { name: "Myanmar", num: "104" },
  NP: { name: "Nepal", num: "524" },
  NL: { name: "Netherlands", num: "528" },
  NZ: { name: "New Zealand", num: "554" },
  NI: { name: "Nicaragua", num: "558" },
  NG: { name: "Nigeria", num: "566" },
  NO: { name: "Norway", num: "578" },
  OM: { name: "Oman", num: "512" },
  PK: { name: "Pakistan", num: "586" },
  PA: { name: "Panama", num: "591" },
  PY: { name: "Paraguay", num: "600" },
  PE: { name: "Peru", num: "604" },
  PH: { name: "Philippines", num: "608" },
  PL: { name: "Poland", num: "616" },
  PT: { name: "Portugal", num: "620" },
  QA: { name: "Qatar", num: "634" },
  RO: { name: "Romania", num: "642" },
  RU: { name: "Russia", num: "643" },
  SA: { name: "Saudi Arabia", num: "682" },
  RS: { name: "Serbia", num: "688" },
  SG: { name: "Singapore", num: "702" },
  SK: { name: "Slovakia", num: "703" },
  SI: { name: "Slovenia", num: "705" },
  ZA: { name: "South Africa", num: "710" },
  ES: { name: "Spain", num: "724" },
  LK: { name: "Sri Lanka", num: "144" },
  SE: { name: "Sweden", num: "752" },
  CH: { name: "Switzerland", num: "756" },
  SY: { name: "Syria", num: "760" },
  TW: { name: "Taiwan", num: "158" },
  TZ: { name: "Tanzania", num: "834" },
  TH: { name: "Thailand", num: "764" },
  TN: { name: "Tunisia", num: "788" },
  TR: { name: "Turkey", num: "792" },
  UG: { name: "Uganda", num: "800" },
  UA: { name: "Ukraine", num: "804" },
  AE: { name: "United Arab Emirates", num: "784" },
  GB: { name: "United Kingdom", num: "826" },
  US: { name: "United States", num: "840" },
  UY: { name: "Uruguay", num: "858" },
  UZ: { name: "Uzbekistan", num: "860" },
  VE: { name: "Venezuela", num: "862" },
  VN: { name: "Vietnam", num: "704" },
  YE: { name: "Yemen", num: "887" },
  ZM: { name: "Zambia", num: "894" },
  ZW: { name: "Zimbabwe", num: "716" },
};

// numeric id (as found in TopoJSON, possibly without leading zeros) -> alpha-2
export const NUM_TO_ALPHA2 = Object.entries(COUNTRIES).reduce((acc, [a2, v]) => {
  acc[v.num] = a2;
  acc[String(Number(v.num))] = a2; // also index without leading zeros
  return acc;
}, {});

const displayNamesCache = new Map();
function regionNames(locale) {
  if (!displayNamesCache.has(locale)) {
    let dn = null;
    try {
      dn = new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      dn = null;
    }
    displayNamesCache.set(locale, dn);
  }
  return displayNamesCache.get(locale);
}

/**
 * A country's display name. With `locale`, the name comes from
 * Intl.DisplayNames in that language; the English table above is the fallback.
 * `unknownLabel` is shown for a missing code (translate it at the call site).
 */
export function countryName(code, locale, unknownLabel = "Unknown") {
  if (!code) return unknownLabel;
  if (locale) {
    try {
      const name = regionNames(locale)?.of(String(code).toUpperCase());
      if (name && name !== String(code).toUpperCase()) return name;
    } catch {
      /* invalid code for Intl — fall back to the table */
    }
  }
  return COUNTRIES[code]?.name || code;
}

export function flagEmoji(code) {
  if (!code || code.length !== 2 || !/^[A-Za-z]{2}$/.test(code)) return "🏳️";
  const cc = code.toUpperCase();
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
