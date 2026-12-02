import { ICONS, useGo } from "./StatusCards";
import { useLocale, useT } from "../../i18n";
import {
  Box,
  Text,
  Badge,
  Button,
  BlockStack,
  InlineStack,
  DataTable,
  Icon,
} from "@shopify/polaris";
import {
  CheckCircleIcon,
  XIcon,
  StarIcon,
  ArrowDownIcon,
} from "@shopify/polaris-icons";

const PlanFeatures = ({
  plans = [],
  features = [],
  currentPlan,
  planLabel = (title) => title,
}) => {
  const t = useT("home");
  const tc = useT("common");
  const locale = useLocale();
  const go = useGo();
  // Catalogue prices are USD; whole amounts print without cents ("$10").
  const formatPrice = (price) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    }).format(price);
  const currentId = currentPlan?.id || null;
  const currentPrice = currentPlan?.price || 0;

  const headings = [
    t("plans.feature"),
    ...plans.map((plan) => (
      <BlockStack gap="100" key={plan.id}>
        <Text as="span" variant="headingSm">
          {planLabel(plan.title)}
        </Text>
        <Text as="span" tone="subdued">
          {t.rich(
            "plans.perMonth",
            {
              b: (c) => (
                <Text as="span" fontWeight="bold">
                  {c}
                </Text>
              ),
            },
            {
              price:
                plan.price > 0 ? formatPrice(plan.price) : t("plans.free"),
            },
          )}
        </Text>
        {plan.name === "Pro Plus" && (
          <Box paddingBlockStart="100">
            <Badge tone="success" icon={StarIcon}>
              {t("plans.mostPopular")}
            </Badge>
          </Box>
        )}
      </BlockStack>
    )),
  ];

  const rows = features.map((feature) => {
    const row = [
      <InlineStack gap="200" blockAlign="center" wrap={false} key="label">
        <Text as="span" variant="bodyMd">
          {feature.label}
        </Text>
        {feature.isCore && <Badge>{t("plans.core")}</Badge>}
      </InlineStack>,
    ];

    plans.forEach((plan) => {
      if (feature.key === "video_limit") {
        row.push(
          <Text as="span" variant="bodyMd" fontWeight="bold" key={plan.id}>
            {plan.unlimited
              ? tc("unlimited")
              : t("plans.videoCount", { count: plan.credits })}
          </Text>,
        );
      } else {
        const included = plan.includedFeatures?.includes(feature.key);
        row.push(
          included ? (
            <Icon source={CheckCircleIcon} tone="success" key={plan.id} />
          ) : (
            <Icon source={XIcon} tone="subdued" key={plan.id} />
          ),
        );
      }
    });

    return row;
  });

  // CTA Row
  const ctaRow = [
    "", // Empty first column
    ...plans.map((plan) => {
      const isCurrent = plan.id === currentId;
      const isUpgrade = plan.price > currentPrice;

      if (isCurrent) {
        return (
          <Badge tone="info" icon={CheckCircleIcon} key={plan.id}>
            {t("plans.current")}
          </Badge>
        );
      }

      return (
        <Button
          key={plan.id}
          variant={isUpgrade ? "primary" : "secondary"}
          icon={isUpgrade ? ICONS.upgrade : ArrowDownIcon}
          accessibilityLabel={t(
            isUpgrade ? "plans.upgradeTo" : "plans.downgradeTo",
            { plan: planLabel(plan.title) },
          )}
          url="/app/pricing"
          onClick={go("/app/pricing")}
        >
          {isUpgrade
            ? currentPrice === 0
              ? t("plans.getStarted")
              : t("plans.upgrade")
            : t("plans.downgrade")}
        </Button>
      );
    }),
  ];

  rows.push(ctaRow);

  return (
    <Box as="section" aria-label={t("plans.sectionLabel")}>
      <BlockStack gap="400">
        <BlockStack gap="200">
          <Text as="h2" variant="headingMd" fontWeight="bold">
            {t("plans.title")}
          </Text>
          <Text tone="subdued" as="p">
            {t("plans.subtitle")}
          </Text>
        </BlockStack>

        <Box background="bg-surface" borderRadius="300" shadow="100">
          <div className="vp-plan-compare">
            <DataTable
              columnContentTypes={["text", "text", "text", "text"]}
              headings={headings}
              rows={rows}
              hasZebraStripingOnData
            />
          </div>
        </Box>
      </BlockStack>
    </Box>
  );
};

export default PlanFeatures;
