import { useNavigation, useSearchParams } from "@remix-run/react";
import "./StatusCards.css";
import SupportTicketModal from "../SupportTicketModal/SupportTicketModal";
import { useState } from "react";
import { flag, useGo } from "../../utils/polarisWebComponents";
import { useT } from "../../i18n";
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
          <BlockStack gap="400">
            <InlineStack align="space-between" blockAlign="center" gap="400">
              <Text as="h2" variant="headingMd" fontWeight="bold">
                {title}
              </Text>
              {badge}
            </InlineStack>

            <Box paddingBlockStart="200">{children}</Box>
          </BlockStack>
        </div>

        <div className="vp-status-card-footer">
          <InlineStack gap="300" blockAlign="center">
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

// ── Card 1 · App embed ──────────────────────────────────────────────────────
const AppEmbedCard = ({ appEmbed, shop, themeId, apiKey, pending = false }) => {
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
              icon={ICONS.external}
              onClick={openThemeEditor}
            >
              {status === "disabled"
                ? t("appEmbed.enable")
                : t("appEmbed.manage")}
            </Button>
            <Button
              variant="tertiary"
              icon={ICONS.refresh}
              loading={flag(checking || pending)}
              onClick={recheck}
            >
              {t("appEmbed.recheck")}
            </Button>
          </>
        }
      >
        {status === "pending" && <SkeletonBodyText lines={3} />}
        {status === "enabled" && (
          <Banner tone="success" title={t("appEmbed.enabledTitle")}>
            <Text as="p">{t("appEmbed.enabledBody")}</Text>
          </Banner>
        )}
        {status === "disabled" && (
          <Banner tone="critical" title={t("appEmbed.actionRequired")}>
            <Text as="p">{t("appEmbed.disabledBody")}</Text>
          </Banner>
        )}
        {status === "unknown" && (
          <Banner tone="warning" title={t("appEmbed.unknownTitle")}>
            <BlockStack gap="300">
              <Text as="p">{t("appEmbed.unknownBody")}</Text>
              <InlineStack>
                <Button
                  icon={ICONS.support}
                  size="micro"
                  onClick={() => openTicketModal("support", "")}
                >
                  {t("help.contactSupport")}
                </Button>
              </InlineStack>
            </BlockStack>
          </Banner>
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

// ── Card 2 · Recent players ─────────────────────────────────────────────────
const RecentPlayersCard = ({
  videos = [],
  copiedEmbed,
  copiedId,
  onCopyEmbed,
  onCopyId,
}) => {
  const t = useT("home");
  const go = useGo();
  const recent = videos.slice(0, 3);

  return (
    <CardShell
      label={t("recent.label")}
      title={t("recent.title")}
      badge={
        <Badge tone="info">
          {t("recent.count", { count: videos.length })}
        </Badge>
      }
      footer={
        <>
          <Button
            variant="secondary"
            icon={ICONS.list}
            url="/app/videos"
            onClick={go("/app/videos")}
          >
            {t("recent.all")}
          </Button>
          <Button
            variant="primary"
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
        <BlockStack gap="200">
          {recent.map((video) => {
            const title =
              video?.title?.length > 16
                ? `${video.title.slice(0, 13)}...`
                : video?.title || t("recent.untitled");
            const to = `/app/customize/${video.id}`;
            return (
              <Box
                key={video.id}
                padding="200"
                borderRadius="200"
                background="bg-surface-secondary"
              >
                <InlineStack
                  align="space-between"
                  blockAlign="center"
                  gap="200"
                  wrap={false}
                >
                  <Box>
                    <PolarisLink url={to} onClick={go(to)} removeUnderline>
                      <Text fontWeight="bold" as="span">
                        {title}
                      </Text>
                    </PolarisLink>
                  </Box>
                  <InlineStack gap="200" wrap={false}>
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
                  </InlineStack>
                </InlineStack>
              </Box>
            );
          })}
        </BlockStack>
      )}
    </CardShell>
  );
};

// Bold run inside a translated sentence (t.rich's <b>…</b>).
const bold = (c) => (
  <Text fontWeight="bold" as="span">
    {c}
  </Text>
);

// ── Card 3 · Plan ───────────────────────────────────────────────────────────
const PlanCard = ({ planName, used = 0, max = 0, unlimited = false }) => {
  const t = useT("home");
  const go = useGo();
  const over = !unlimited && max > 0 && used > max;
  const percent =
    unlimited || !max ? 0 : Math.min(100, Math.round((used / max) * 100));

  return (
    <CardShell
      label={t("plan.label")}
      title={t("plan.title")}
      badge={<Badge tone="info">{planName}</Badge>}
      footer={
        <Button
          variant={over ? "primary" : "secondary"}
          icon={over ? ICONS.upgrade : ICONS.plan}
          url="/app/pricing"
          onClick={go("/app/pricing")}
        >
          {over ? t("plan.upgrade") : t("plan.manage")}
        </Button>
      }
    >
      <BlockStack gap="300">
        <Text as="p">
          {unlimited
            ? t.rich("plan.usageUnlimited", { b: bold }, { used })
            : t.rich("plan.usage", { b: bold }, { used, count: max })}
        </Text>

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
          </BlockStack>
        )}

        {over && (
          <Banner tone="warning" title={t("plan.overTitle")}>
            <Text as="p">{t("plan.overBody", { used, max })}</Text>
          </Banner>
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

export const AppBlocksCard = ({ appBlockUsage, onAddBlock, pending = false }) => {
  const t = useT("home");
  return (
    <Box as="section" aria-label={t("blocks.title")}>
      <BlockStack gap="400">
        <BlockStack gap="200">
          <Text as="h2" variant="headingMd" fontWeight="bold">
            {t("blocks.title")}
          </Text>
          <Text as="p" tone="subdued">
            {t("blocks.subtitle")}
          </Text>
        </BlockStack>

        <InlineGrid columns={{ xs: 1, md: 3 }} gap="400">
          {BLOCKS.map((block) => {
            const count = appBlockUsage?.[block.key] || 0;
            const added = count > 0;
            return (
              <Card key={block.key} roundedAbove="sm">
                <BlockStack gap="300">
                  <InlineStack
                    align="space-between"
                    blockAlign="center"
                    gap="200"
                    wrap={false}
                  >
                    <InlineStack gap="200" blockAlign="center" wrap={false}>
                      <Icon
                        source={added ? ICONS.enabled : ICONS.notAdded}
                        tone={added ? "success" : "base"}
                      />
                      <Text fontWeight="bold" as="span">
                        {t(block.label)}
                      </Text>
                    </InlineStack>

                    {pending ? (
                      <Box minWidth="56px">
                        <SkeletonBodyText lines={1} />
                      </Box>
                    ) : added ? (
                      <Badge tone="success">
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

                  <Text as="p" tone="subdued">
                    {t(block.desc)}
                  </Text>
                </BlockStack>
              </Card>
            );
          })}
        </InlineGrid>
      </BlockStack>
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
  themePending = false,
}) => (
  <InlineGrid columns={{ xs: 1, lg: 3 }} gap="400">
    <AppEmbedCard
      appEmbed={loaderData?.appEmbed}
      shop={loaderData?.shop}
      themeId={loaderData?.themeId}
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
    />
  </InlineGrid>
);

export default StatusCards;
