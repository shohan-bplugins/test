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

const Tile = ({ icon, label, total, product, loading = false }) => {
  const t = useT("home");
  const locale = useLocale();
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
          <BlockStack gap="100">
            <Text variant="headingLg" fontWeight="bold">
              {loading ? "—" : total.toLocaleString(locale)}
            </Text>
            <Text tone="subdued" as="span">{t("analytics.allPlayers")}</Text>
          </BlockStack>
          <BlockStack gap="100">
            <Text variant="headingLg" fontWeight="bold">
              {loading ? "—" : product.toLocaleString(locale)}
            </Text>
            <Text tone="subdued" as="span">{t("analytics.productPage")}</Text>
          </BlockStack>
        </InlineGrid>
      </BlockStack>
    </Card>
  );
};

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
  const split = (w) => ({
    total: (w?.player || 0) + (w?.product || 0),
    product: w?.product || 0,
  });

  return (
    <Shell>
      <BlockStack gap="400">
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
