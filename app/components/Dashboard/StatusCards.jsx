import { useNavigation, useSearchParams } from "@remix-run/react";
import "./StatusCards.css";
import SupportTicketModal from "../SupportTicketModal/SupportTicketModal";
import { useState } from "react";
import { flag, useGo } from "../../utils/polarisWebComponents";
import { useLocale, useT } from "../../i18n";
import {
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Box,
  Button,
  Banner,
  Icon,
  InlineGrid,
  Link as PolarisLink,
  ProgressBar,
  SkeletonBodyText,
  Tooltip,
} from "@shopify/polaris";
import {
  CheckCircleIcon,
  AlertTriangleIcon,
  AlertCircleIcon,
  MinusIcon,
  CheckIcon,
  PlusIcon,
  ExternalIcon,
  RefreshIcon,
  CodeIcon,
  ClipboardIcon,
  ListBulletedIcon,
  CreditCardIcon,
  ArrowUpIcon,
  ChartVerticalIcon,
  EmailIcon,
  QuestionCircleIcon,
  NoteIcon,
  StarIcon,
  ChatIcon,
  PlayCircleIcon,
  ThemeIcon,
  LockIcon,
} from "@shopify/polaris-icons";

// Icon names mapped to Polaris-React components
export const ICONS = {
  enabled: CheckCircleIcon,
  disabled: AlertTriangleIcon,
  unknown: AlertCircleIcon,
  notAdded: MinusIcon,
  copied: CheckIcon,
  add: PlusIcon,
  external: ExternalIcon,
  refresh: RefreshIcon,
  embed: CodeIcon,
  copy: ClipboardIcon,
  list: ListBulletedIcon,
  plan: CreditCardIcon,
  upgrade: ArrowUpIcon,
  report: ChartVerticalIcon,
  email: EmailIcon,
  support: QuestionCircleIcon,
  docs: NoteIcon,
  review: StarIcon,
  feature: ChatIcon,
  tutorials: PlayCircleIcon,
  player: PlayCircleIcon,
  theme: ThemeIcon,
  locked: LockIcon,
};

export { flag, useGo };

// The three status cards sit in one InlineGrid, so they all stretch to the
// tallest. .vp-status-card makes that height flow down through Polaris' Card
// internals (ShadowBevel > Box) so the footer row can be pinned to the bottom
// instead of floating mid-card on the shorter two.
const CardShell = ({ label, title, badge, children, footer }) => (
  <div className="vp-status-card">
    <Card roundedAbove="sm">
      <div className="vp-status-card-inner">
        <div className="vp-status-card-body">
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center" gap="200">
              <Text as="h2" variant="headingSm">
                {title}
              </Text>
              {badge}
            </InlineStack>
            {children}
          </BlockStack>
        </div>

        <div className="vp-status-card-footer">
          <InlineStack gap="200" blockAlign="center">
            {footer}
          </InlineStack>
        </div>
      </div>
    </Card>
  </div>
);

// "Recheck": reloads the page data with ?recheck=… so the loader skips its
// theme cache and reads the live theme again. The rest of the query string
// (shop, host, …) is kept.
export function useThemeRecheck() {
  const [, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const recheck = () =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("recheck", String(Date.now()));
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  const checking =
    navigation.state !== "idle" &&
    Boolean(navigation.location?.search?.includes("recheck="));
  return { recheck, checking };
}

// Status tone -> Polaris tokens for the icon tile and title.
const STATUS_TONE = {
  enabled: "success",
  disabled: "critical",
  unknown: "caution",
};

// Icon tile + title + one line of explanation. Lighter than a filled Banner:
// the badge in the card header already carries the colour, so the body only
// needs to say what it means and what to do.
// Tinted with Polaris' own surface tokens (bg-surface-success / -critical /
// -caution), so it matches Banner colours in light and dark admin themes.
const StatusPanel = ({ tone, icon, title, body, meta }) => (
  <Box
    background={`bg-surface-${tone}`}
    borderColor={`border-${tone}`}
    borderWidth="025"
    borderRadius="200"
    padding="300"
  >
    <InlineStack gap="200" blockAlign="start" wrap={false}>
      <Box
        background={`bg-fill-${tone}-secondary`}
        padding="100"
        borderRadius="150"
      >
        <Icon source={icon} tone={tone} />
      </Box>
      {/* min-width: 0 lets the text column shrink inside the no-wrap row;
          without it a long theme name pushes the text out of the panel. */}
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <BlockStack gap="050">
          <Text as="p" fontWeight="semibold" tone={tone} breakWord>
            {title}
          </Text>
          <Text as="p" variant="bodySm" tone="subdued" breakWord>
            {body}
          </Text>
          {meta && (
            <Text as="p" variant="bodySm" tone="subdued" breakWord>
              {meta}
            </Text>
          )}
        </BlockStack>
      </div>
    </InlineStack>
  </Box>
);

// ── Card 1 · App embed ──────────────────────────────────────────────────────
const AppEmbedCard = ({
  appEmbed,
  shop,
  themeId,
  themeName,
  apiKey,
  pending = false,
}) => {
  const t = useT("home");
  const tc = useT("common");
  const { recheck, checking } = useThemeRecheck();
  // `intent` is "support" or "feature"; the heading is translated at render.
  const [ticketIntent, setTicketIntent] = useState({
    intent: "support",
    subject: "",
  });

  // The loader sends true (on), false (off or never added) or null (the theme
  // check failed).
  const status = pending
    ? "pending"
    : appEmbed == null
      ? "unknown"
      : appEmbed
        ? "enabled"
        : "disabled";

  const openThemeEditor = () => {
    if (!shop || !themeId) return;
    window.open(
      `https://${shop}/admin/themes/${themeId}/editor?context=apps&activateAppId=${apiKey}/video_player_by_bplugins_script`,
      "_blank",
      "noopener",
    );
  };

  const openTicketModal = (intent, subject) => {
    setTicketIntent({ intent, subject });
    shopify.modal.show("supportTicketModal");
  };

  const badge = {
    enabled: (
      <Badge tone="success" icon={ICONS.enabled}>
        {tc("enabled")}
      </Badge>
    ),
    disabled: (
      <Badge tone="critical" icon={ICONS.disabled}>
        {tc("disabled")}
      </Badge>
    ),
    unknown: (
      <Badge tone="warning" icon={ICONS.unknown}>
        {t("appEmbed.unknown")}
      </Badge>
    ),
    pending: <Badge>{tc("loading")}</Badge>,
  }[status];

  return (
    <>
      <CardShell
        label={t("appEmbed.label")}
        title={t("appEmbed.title")}
        badge={badge}
        footer={
          <>
            <Button
              variant={status === "disabled" ? "primary" : "secondary"}
              size="slim"
              icon={ICONS.external}
              onClick={openThemeEditor}
            >
              {status === "disabled"
                ? t("appEmbed.enable")
                : t("appEmbed.manage")}
            </Button>
            <Button
              variant="tertiary"
              size="slim"
              icon={ICONS.refresh}
              loading={flag(checking || pending)}
              onClick={recheck}
            >
              {t("appEmbed.recheck")}
            </Button>
          </>
        }
      >
        {status === "pending" ? (
          <SkeletonBodyText lines={3} />
        ) : (
          <BlockStack gap="200">
            <StatusPanel
              tone={STATUS_TONE[status]}
              icon={ICONS[status]}
              title={
                {
                  enabled: t("appEmbed.enabledTitle"),
                  disabled: t("appEmbed.actionRequired"),
                  unknown: t("appEmbed.unknownTitle"),
                }[status]
              }
              body={
                {
                  enabled: t("appEmbed.enabledBody"),
                  disabled: t("appEmbed.disabledBody"),
                  unknown: t("appEmbed.unknownBody"),
                }[status]
              }
              meta={
                themeName ? t("appEmbed.theme", { theme: themeName }) : null
              }
            />
            {status === "unknown" && (
              <InlineStack>
                <Button
                  icon={ICONS.support}
                  size="micro"
                  onClick={() => openTicketModal("support", "")}
                >
                  {t("help.contactSupport")}
                </Button>
              </InlineStack>
            )}
          </BlockStack>
        )}
      </CardShell>
      <SupportTicketModal
        id="supportTicketModal"
        heading={
          ticketIntent.intent === "feature"
            ? t("help.requestFeature")
            : t("help.contactSupport")
        }
        defaultSubject={ticketIntent.subject}
      />
    </>
  );
};

// "3 days ago" in the dashboard's language, straight from Intl so it needs
// no message keys. Returns "" for a missing or unparseable date.
const RELATIVE_STEPS = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];
function relativeTime(date, locale) {
  const then = date ? new Date(date).getTime() : NaN;
  if (Number.isNaN(then)) return "";
  const seconds = Math.round((then - Date.now()) / 1000);
  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    for (const [unit, size] of RELATIVE_STEPS) {
      if (Math.abs(seconds) >= size) {
        return rtf.format(Math.round(seconds / size), unit);
      }
    }
    return rtf.format(0, "minute");
  } catch {
    return "";
  }
}

// ── Card 2 · Recent players ─────────────────────────────────────────────────
const RecentPlayersCard = ({
  videos = [],
  copiedEmbed,
  copiedId,
  onCopyEmbed,
  onCopyId,
}) => {
  const t = useT("home");
  const locale = useLocale();
  const go = useGo();
  const recent = videos.slice(0, 3);

  return (
    <CardShell
      label={t("recent.label")}
      title={t("recent.title")}
      badge={
        <Badge tone="info">{t("recent.count", { count: videos.length })}</Badge>
      }
      footer={
        <>
          <Button
            variant="secondary"
            size="slim"
            icon={ICONS.list}
            url="/app/videos"
            onClick={go("/app/videos")}
          >
            {t("recent.all")}
          </Button>
          <Button
            variant="primary"
            size="slim"
            icon={ICONS.add}
            url="/app/videos?action=new"
            onClick={go("/app/videos?action=new")}
          >
            {t("recent.add")}
          </Button>
        </>
      }
    >
      {recent.length === 0 ? (
        <Box padding="400" borderRadius="200" background="bg-surface-secondary">
          <BlockStack gap="300" inlineAlign="center">
            <Text as="p">{t("recent.empty")}</Text>
            <Button
              variant="primary"
              icon={ICONS.add}
              url="/app/videos?action=new"
              onClick={go("/app/videos?action=new")}
            >
              {t("recent.createFirst")}
            </Button>
          </BlockStack>
        </Box>
      ) : (
        <BlockStack gap="100">
          {recent.map((video) => {
            const title = video?.title || t("recent.untitled");
            const to = `/app/customize/${video.id}`;
            const added = relativeTime(video?.createdAt, locale);
            return (
              <div key={video.id} className="vp-player-row">
                <InlineStack
                  align="space-between"
                  blockAlign="center"
                  gap="200"
                  wrap={false}
                >
                  <div className="vp-player-row-text">
                    <PolarisLink url={to} onClick={go(to)} removeUnderline>
                      <Text fontWeight="semibold" as="span" truncate>
                        {title}
                      </Text>
                    </PolarisLink>
                    {added && (
                      <Text as="span" variant="bodySm" tone="subdued" truncate>
                        {added}
                      </Text>
                    )}
                  </div>
                  {/* Never shrinks or wraps — the title/date give way instead. */}
                  <div className="vp-player-row-actions">
                    <Button
                      variant="tertiary"
                      size="micro"
                      icon={
                        copiedEmbed === video.id ? ICONS.copied : ICONS.embed
                      }
                      accessibilityLabel={t("recent.copyEmbedFor", { title })}
                      onClick={(e) => onCopyEmbed(e, video.id)}
                    >
                      {copiedEmbed === video.id
                        ? t("recent.copied")
                        : t("recent.embed")}
                    </Button>
                    <Button
                      variant="tertiary"
                      size="micro"
                      icon={copiedId === video.id ? ICONS.copied : ICONS.copy}
                      accessibilityLabel={t("recent.copyIdFor", { title })}
                      onClick={(e) => onCopyId(e, video.id)}
                    >
                      {copiedId === video.id
                        ? t("recent.copied")
                        : t("recent.copyId")}
                    </Button>
                  </div>
                </InlineStack>
              </div>
            );
          })}
        </BlockStack>
      )}
    </CardShell>
  );
};

// The number inside plan.usage ("<b>3</b> of 10 players used"), shown large.
const stat = (c) => <span className="vp-plan-stat">{c}</span>;

// ── Card 3 · Plan ───────────────────────────────────────────────────────────
const PlanCard = ({
  planName,
  used = 0,
  max = 0,
  unlimited = false,
  price = 0,
  perks = [],
}) => {
  const t = useT("home");
  const locale = useLocale();
  const go = useGo();
  const over = !unlimited && max > 0 && used > max;
  const percent =
    unlimited || !max ? 0 : Math.min(100, Math.round((used / max) * 100));
  const left = Math.max(0, max - used);
  // Any premium feature missing means there is something to upgrade for.
  const canUpgrade = over || perks.some((p) => !p.included);
  const allIncluded = perks.length > 0 && perks.every((p) => p.included);

  // Catalogue prices are USD; whole amounts print without cents ("$10").
  const formatPrice = (value) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);

  return (
    <CardShell
      label={t("plan.label")}
      title={t("plan.title")}
      badge={<Badge tone="info">{planName}</Badge>}
      footer={
        <Button
          variant={canUpgrade ? "primary" : "secondary"}
          size="slim"
          icon={canUpgrade ? ICONS.upgrade : ICONS.plan}
          url="/app/pricing"
          onClick={go("/app/pricing")}
        >
          {canUpgrade ? t("plan.upgrade") : t("plan.manage")}
        </Button>
      }
    >
      <BlockStack gap="300">
        <BlockStack gap="150">
          <InlineStack
            align="space-between"
            blockAlign="baseline"
            gap="200"
            wrap={false}
          >
            {/* The used count is the headline; the rest of the sentence
                reads as its caption. */}
            <p className="vp-plan-usage">
              {unlimited
                ? t.rich("plan.usageUnlimited", { b: stat }, { used })
                : t.rich("plan.usage", { b: stat }, { used, count: max })}
            </p>
            {price > 0 && (
              <Text as="span" variant="bodySm" tone="subdued">
                {t.rich(
                  "plans.perMonth",
                  {
                    b: (c) => (
                      <Text as="span" fontWeight="semibold" tone="base">
                        {c}
                      </Text>
                    ),
                  },
                  { price: formatPrice(price) },
                )}
              </Text>
            )}
          </InlineStack>

          {!unlimited && max > 0 && (
            <BlockStack gap="100">
              <Text as="span" visuallyHidden id="vp-plan-meter-label">
                {t("plan.meterLabel")}:{" "}
                {t("plan.meterValue", { used, count: max })}
              </Text>
              <ProgressBar
                progress={percent}
                size="small"
                tone={over ? "critical" : "success"}
                ariaLabelledBy="vp-plan-meter-label"
              />
              {!over && (
                <Text as="span" variant="bodySm" tone="subdued">
                  {t("plan.left", { count: left })}
                </Text>
              )}
            </BlockStack>
          )}
        </BlockStack>

        {over && (
          <Banner tone="warning" title={t("plan.overTitle")}>
            <Text as="p">{t("plan.overBody", { used, max })}</Text>
          </Banner>
        )}

        {/* What the plan gives you — or, on Free, what an upgrade unlocks. */}
        {perks.length > 0 && (
          <BlockStack gap="100">
            <Text as="p" variant="bodySm" tone="subdued" fontWeight="medium">
              {allIncluded ? t("plan.included") : t("plan.unlock")}
            </Text>
            {perks.map((perk) => (
              <InlineStack
                key={perk.key}
                gap="150"
                blockAlign="center"
                wrap={false}
              >
                <Box>
                  <Icon
                    source={perk.included ? ICONS.copied : ICONS.locked}
                    tone={perk.included ? "success" : "subdued"}
                  />
                </Box>
                <Text
                  as="span"
                  variant="bodySm"
                  tone={perk.included ? "base" : "subdued"}
                >
                  {perk.label}
                </Text>
              </InlineStack>
            ))}
          </BlockStack>
        )}
      </BlockStack>
    </CardShell>
  );
};

// ── App blocks on your theme ────────────────────────────────────────────────
// label / desc are message keys in the "home" namespace.
const BLOCKS = [
  {
    key: "product_video",
    label: "blocks.productVideo",
    desc: "blocks.productVideoDesc",
    addTarget: { template: "product", target: "mainSection" },
  },
  {
    key: "video_player_by_bplugins",
    label: "blocks.single",
    desc: "blocks.singleDesc",
    addTarget: { template: "index", target: "newAppsSection" },
  },
  {
    key: "video_player_block",
    label: "blocks.old",
    desc: "blocks.oldDesc",
    addTarget: { template: "product", target: "mainSection" },
  },
];

export const AppBlocksCard = ({
  appBlockUsage,
  onAddBlock,
  pending = false,
}) => {
  const t = useT("home");
  // Compact: a single row. The title, then one chip per block (icon, name,
  // status or Add button). The subtitle and each block's description are
  // tooltips, so the section stays one line tall on desktop.
  return (
    <Box as="section" aria-label={t("blocks.title")}>
      <Card roundedAbove="sm" padding="300">
        <InlineStack gap="300" blockAlign="center" wrap>
          <Tooltip content={t("blocks.subtitle")}>
            <Text as="h2" variant="headingSm" fontWeight="bold">
              {t("blocks.title")}
            </Text>
          </Tooltip>

          {BLOCKS.map((block) => {
            const count = appBlockUsage?.[block.key] || 0;
            const added = count > 0;
            return (
              <Box
                key={block.key}
                background="bg-surface-secondary"
                borderRadius="200"
                paddingBlock="100"
                paddingInlineStart="200"
                paddingInlineEnd="100"
              >
                <InlineStack gap="200" blockAlign="center" wrap={false}>
                  <Tooltip content={t(block.desc)}>
                    <InlineStack gap="100" blockAlign="center" wrap={false}>
                      <Icon
                        source={added ? ICONS.enabled : ICONS.notAdded}
                        tone={added ? "success" : "base"}
                      />
                      <Text fontWeight="medium" as="span" variant="bodySm">
                        {t(block.label)}
                      </Text>
                    </InlineStack>
                  </Tooltip>

                  {pending ? (
                    <Box minWidth="48px">
                      <SkeletonBodyText lines={1} />
                    </Box>
                  ) : added ? (
                    <Badge tone="success" size="small">
                      {t("blocks.added", { count })}
                    </Badge>
                  ) : (
                    <Button
                      size="micro"
                      icon={ICONS.add}
                      accessibilityLabel={t("blocks.addLabel", {
                        block: t(block.label),
                      })}
                      onClick={() => onAddBlock(block.key, block.addTarget)}
                    >
                      {t("blocks.add")}
                    </Button>
                  )}
                </InlineStack>
              </Box>
            );
          })}
        </InlineStack>
      </Card>
    </Box>
  );
};

// ── Grid ────────────────────────────────────────────────────────────────────
const StatusCards = ({
  loaderData,
  apiKey,
  copiedEmbed,
  copiedId,
  onCopyEmbed,
  onCopyId,
  planName,
  usedCredits,
  maxCredits,
  unlimited,
  planPrice = 0,
  planPerks = [],
  themePending = false,
}) => (
  <InlineGrid columns={{ xs: 1, lg: 3 }} gap="400">
    <AppEmbedCard
      appEmbed={loaderData?.appEmbed}
      shop={loaderData?.shop}
      themeId={loaderData?.themeId}
      themeName={loaderData?.themeName}
      apiKey={apiKey}
      pending={themePending}
    />
    <RecentPlayersCard
      videos={loaderData?.videos || []}
      copiedEmbed={copiedEmbed}
      copiedId={copiedId}
      onCopyEmbed={onCopyEmbed}
      onCopyId={onCopyId}
    />
    <PlanCard
      planName={planName}
      used={usedCredits}
      max={maxCredits}
      unlimited={unlimited}
      price={planPrice}
      perks={planPerks}
    />
  </InlineGrid>
);

export default StatusCards;
