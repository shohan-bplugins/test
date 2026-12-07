import {
  Box,
  Text,
  Button,
  InlineStack,
  BlockStack,
  InlineGrid,
  Badge,
  Card,
} from "@shopify/polaris";
import { useLocale, useT } from "../../i18n";
import { ICONS, useGo } from "./StatusCards";
import { formatMoney } from "../../utils/formatMoney";
// Note: AnalyticsOverview.css is no longer needed since we use Polaris tokens
// import "./AnalyticsOverview.css";

const kpiStroke = {
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  fill: "none",
};
const KpiSvg = ({ children }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" style={{ display: 'block' }}>
    {children}
  </svg>
);
const IconPlays = (
  <KpiSvg>
    <circle cx="10" cy="10" r="7.5" {...kpiStroke} />
    <path d="M8.3 7.2 13 10l-4.7 2.8V7.2Z" {...kpiStroke} />
  </KpiSvg>
);
const IconToday = (
  <KpiSvg>
    <circle cx="10" cy="10" r="7.5" {...kpiStroke} />
    <path d="M10 5.8V10l2.8 1.8" {...kpiStroke} />
  </KpiSvg>
);
const IconWeek = (
  <KpiSvg>
    <rect x="3" y="4.5" width="14" height="12.5" rx="2" {...kpiStroke} />
    <path d="M3 8.2h14M7 3v3M13 3v3" {...kpiStroke} />
  </KpiSvg>
);
const IconMonth = (
  <KpiSvg>
    <path d="M4 16V9.5M9 16V4.5M14 16v-4" {...kpiStroke} />
    <path d="M2.7 16.5h14.6" {...kpiStroke} />
  </KpiSvg>
);

const IconRevenue = (
  <KpiSvg>
    <circle cx="10" cy="10" r="7.5" {...kpiStroke} />
    <path d="M12.4 7.6c-.4-.7-1.3-1.1-2.4-1.1-1.4 0-2.4.7-2.4 1.7 0 2.4 4.9 1.2 4.9 3.6 0 1-1 1.7-2.5 1.7-1.1 0-2-.4-2.5-1.1M10 5v1.5M10 13.5V15" {...kpiStroke} />
  </KpiSvg>
);
const IconCart = (
  <KpiSvg>
    <path d="M2.5 3.5h2l1.8 9h8.9l1.6-6.5H5.4" {...kpiStroke} />
    <circle cx="7.5" cy="16" r="1.1" {...kpiStroke} />
    <circle cx="14" cy="16" r="1.1" {...kpiStroke} />
  </KpiSvg>
);
const IconClick = (
  <KpiSvg>
    <path d="m8 7 8.5 3.4-3.6 1.3-1.3 3.6L8 7Z" {...kpiStroke} />
    <path d="M5.3 2.8 6 4.6M2.8 5.3l1.8.7M3.4 9.3l1.5-1" {...kpiStroke} />
  </KpiSvg>
);

// Shoppable tiles, Revenue first. Each shows all time and the last 30 days.
const SHOP_TILES = [
  { key: "viewerRevenue", labelKey: "analytics.revenue", icon: IconRevenue, money: true },
  { key: "addToCarts", labelKey: "analytics.addToCarts", icon: IconCart },
  { key: "productClicks", labelKey: "analytics.productClicks", icon: IconClick },
];

// Labels are message keys in the "home" namespace, translated at render.
const WINDOWS = [
  { key: "total", labelKey: "analytics.total", icon: IconPlays },
  { key: "today", labelKey: "analytics.today", icon: IconToday },
  { key: "week", labelKey: "analytics.week", icon: IconWeek },
  { key: "month", labelKey: "analytics.month", icon: IconMonth },
];

// "1h 5m" / "12m 3s" / "40s", the same steps as utils/topPlayerScore's
// formatWatchSeconds, with the unit letters translated.
function formatWatchTime(total, t) {
  const s = Math.max(0, Math.round(total || 0));
  if (s < 60) return t("duration.seconds", { s });
  const m = Math.floor(s / 60);
  if (m < 60) return t("duration.minutes", { m, s: s % 60 });
  const h = Math.floor(m / 60);
  return t("duration.hours", { h, m: m % 60 });
}

const Head = () => {
  const t = useT("home");
  const go = useGo();
  return (
    <InlineStack align="space-between" blockAlign="center">
      <Text as="h2" variant="headingMd" fontWeight="bold">
        {t("analytics.title")}
      </Text>
      <Button icon={ICONS.external} onClick={go("/app/analytics")}>
        {t("analytics.viewReport")}
      </Button>
    </InlineStack>
  );
};

const TileGrid = ({ children }) => (
  <InlineGrid columns={{ xs: 2, lg: 4 }} gap="400">
    {children}
  </InlineGrid>
);

// One number of a tile: never wider than its column (cut with "…"), with the
// exact value on hover when it is shortened.
const TileValue = ({ value, title, label, loading }) => (
  <BlockStack gap="100">
    <div title={!loading && title ? title : undefined} style={{ minWidth: 0 }}>
      <Text variant="headingLg" fontWeight="bold" truncate>
        {loading ? "—" : value}
      </Text>
    </div>
    <Text tone="subdued" as="span" truncate>
      {label}
    </Text>
  </BlockStack>
);

const Tile = ({
  icon,
  label,
  total,
  product,
  loading = false,
  // Optional overrides for tiles that aren't play counts.
  left,
  right,
}) => {
  const t = useT("home");
  const locale = useLocale();
  const l = left || {
    value: (total ?? 0).toLocaleString(locale),
    label: t("analytics.allPlayers"),
  };
  const r = right || {
    value: (product ?? 0).toLocaleString(locale),
    label: t("analytics.productPage"),
  };
  return (
    <Card roundedAbove="sm">
      <BlockStack gap="400">
        <InlineStack gap="200" blockAlign="center" wrap={false}>
          <Box color="text-secondary">{icon}</Box>
          <Text fontWeight="medium" as="span">
            {label}
          </Text>
        </InlineStack>
        <InlineGrid columns={2} gap="200">
          <TileValue {...l} loading={loading} />
          <TileValue {...r} loading={loading} />
        </InlineGrid>
      </BlockStack>
    </Card>
  );
};

const ShopGrid = ({ children }) => (
  <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
    {children}
  </InlineGrid>
);

// The shoppable row: values for one tile's two columns.
function shopTileSides(tile, shop, locale, t) {
  const side = (bucket, labelKey) => {
    const n = Number(shop?.[bucket]?.[tile.key]) || 0;
    return tile.money
      ? {
          value: formatMoney(n, shop?.currencyCode, locale, true),
          title: formatMoney(n, shop?.currencyCode, locale),
          label: t(labelKey),
        }
      : { value: n.toLocaleString(locale), label: t(labelKey) };
  };
  return {
    left: side("all", "analytics.allTime"),
    right: side("month", "analytics.month"),
  };
}

const Shell = ({ children }) => {
  const t = useT("home");
  return (
    <Box as="section" aria-label={t("analytics.sectionLabel")}>
      <BlockStack gap="400">
        <Head />
        {children}
      </BlockStack>
    </Box>
  );
};

export const AnalyticsSkeleton = () => {
  const t = useT("home");
  return (
    <Shell>
      <ShopGrid>
        {SHOP_TILES.map((w) => (
          <Tile
            key={w.key}
            icon={w.icon}
            label={t(w.labelKey)}
            left={{ label: t("analytics.allTime") }}
            right={{ label: t("analytics.month") }}
            loading
          />
        ))}
      </ShopGrid>
      <TileGrid>
        {WINDOWS.map((w) => (
          <Tile key={w.key} icon={w.icon} label={t(w.labelKey)} loading />
        ))}
      </TileGrid>
    </Shell>
  );
};

export const AnalyticsError = () => {
  const t = useT("home");
  return (
    <Shell>
      <Text tone="subdued" as="p">
        {t("analytics.error")}
      </Text>
    </Shell>
  );
};

export const TopPlayerStrip = ({ topPlayer: tp }) => {
  const t = useT("home");
  const go = useGo();
  if (!tp || !(tp.plays > 0)) return null;
  const to = `/app/analytics?video=${tp.videoId}`;
  return (
    <Card roundedAbove="sm">
      <InlineStack align="start" blockAlign="center" gap="300">
        <Badge tone="success">{t("analytics.topPlayer")}</Badge>
        <Box maxWidth="250px">
          <Text fontWeight="bold" as="span" truncate>
            {tp.title}
          </Text>
        </Box>
        <Box minWidth="0">
          <Text tone="subdued" as="span" truncate>
            {t("analytics.statsLine", {
              viewers: t("analytics.viewers", { count: tp.unique ?? 0 }),
              watched: t("analytics.watched", {
                time: formatWatchTime(tp.watchSeconds, t),
              }),
              plays: t("analytics.plays", { count: tp.plays }),
            })}
          </Text>
        </Box>
        <Button variant="plain" onClick={go(to)}>
          {t("analytics.viewDetails")}
        </Button>
      </InlineStack>
    </Card>
  );
};

const AnalyticsOverview = ({ analytics = {}, topPlayerSlot = null }) => {
  const t = useT("home");
  const locale = useLocale();
  const split = (w) => ({
    total: (w?.player || 0) + (w?.product || 0),
    product: w?.product || 0,
  });

  return (
    <Shell>
      <BlockStack gap="400">
        {/* Shoppable results first: revenue, add to carts, product clicks. */}
        <ShopGrid>
          {SHOP_TILES.map((w) => (
            <Tile
              key={w.key}
              icon={w.icon}
              label={t(w.labelKey)}
              {...shopTileSides(w, analytics.shop, locale, t)}
            />
          ))}
        </ShopGrid>
        {topPlayerSlot}
        <TileGrid>
          {WINDOWS.map((w) => {
            const { total, product } = split(analytics[w.key]);
            return (
              <Tile
                key={w.key}
                icon={w.icon}
                label={t(w.labelKey)}
                total={total}
                product={product}
              />
            );
          })}
        </TileGrid>
      </BlockStack>
    </Shell>
  );
};

export default AnalyticsOverview;
