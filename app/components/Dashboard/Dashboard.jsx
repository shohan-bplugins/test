import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CustomBox } from "../../utils/polarisWebComponents";
import {
  BlockStack,
  Box,
  Text,
  Button,
  InlineStack,
  Banner,
  List,
  Link,
} from "@shopify/polaris";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { Await, useNavigate } from "@remix-run/react";
import { ClientOnly } from "remix-utils/client-only";
import SupportTicketModal from "../SupportTicketModal/SupportTicketModal";
import StatusCards, {
  AppBlocksCard,
  ICONS,
  flag,
  useGo,
  useThemeRecheck,
} from "./StatusCards";
import AnalyticsOverview, {
  AnalyticsSkeleton,
  AnalyticsError,
  TopPlayerStrip,
} from "./AnalyticsOverview";
import HelpResources from "./HelpResources";
import PlanFeatures from "./PlanFeatures";
import FaqSection from "./FaqSection";
import { normalizePlans, resolvePlan, planUsage } from "../../utils/planLimits";
import { useT } from "../../i18n";
import "./Dashboard.css";
// Lazy: Onboarding drags in the whole media-picker tree (MediaImg, Mediaaa,
// MultipleVideoItems, GridSettings, ColorController, TextInput, ToggleControl)
// plus styles.css and MultipleVideoItems.css — ~1,400 lines of CSS. None of it
// belongs in the dashboard's initial download, since the wizard only shows to
// merchants who have no players yet.
const Onboarding = lazy(() => import("../Onboarding/Onboarding"));

// Video modal on App Bridge's <ui-modal> — the same primitive
// SupportTicketModal already uses — rather than Polaris React's Modal. Beyond
// consistency, it removes the raw
// `.Polaris-Modal-Dialog__Modal { max-width: 1100px !important }` block the
// guide modal used to inject into the document, and takes the last Polaris
// React component off the dashboard.
//
// The dialog element stays mounted, because App Bridge resolves
// `shopify.modal.show` by id and the element has to exist to be found. The
// <iframe> inside it is rendered only while open: both sources carry
// `?autoplay=1`, so an always-mounted iframe would start playing audio behind
// a closed dialog.
const VideoModal = ({ id, title, src, open, onClose }) => {
  useEffect(() => {
    if (open) shopify.modal.show(id);
  }, [id, open]);

  // The dialog is also dismissable by its own close button and by Esc, neither
  // of which routes through our handler. Listening for the element's `hide`
  // event is what keeps React state in sync — without it `open` would stay
  // true after a manual close and the modal could never be reopened.
  //
  // Only the show side is driven programmatically above; closing is left to
  // App Bridge and observed here, so there is no show/hide feedback loop.
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("hide", onClose);
    return () => el.removeEventListener("hide", onClose);
  }, [id, onClose]);

  return (
    <Modal id={id} variant="large">
      <TitleBar title={title} />
      {open && (
        <CustomBox className="vp-video-frame">
          <iframe
            width="100%"
            height="100%"
            src={src}
            title={title}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          ></iframe>
        </CustomBox>
      )}
    </Modal>
  );
};

// Bold run inside a translated sentence (t.rich's <b>…</b>).
const bold = (c) => (
  <Text fontWeight="bold" as="span">
    {c}
  </Text>
);

// Theme status as the loader sends it: a plain object on a cache hit, or a
// streamed promise on a miss (see app._index.jsx). Returns null until it
// resolves; a failed check reads as "unknown", never as a false status.
const THEME_UNKNOWN = {
  themeId: null,
  appEmbed: null,
  themeName: null,
  themeSupportsAppBlocks: true,
  appBlockUsage: null,
};
function useThemeConfig(source) {
  const isPromise = typeof source?.then === "function";
  // Starts null for a promise on both server and client, so hydration matches.
  const [config, setConfig] = useState(isPromise ? null : source);
  useEffect(() => {
    if (!isPromise) {
      setConfig(source ?? THEME_UNKNOWN);
      return undefined;
    }
    // A new check is in flight (first load on a cache miss, or Recheck): show
    // the placeholders until it lands, so the merchant sees it re-checking.
    setConfig(null);
    let live = true;
    source.then(
      (value) => live && setConfig(value ?? THEME_UNKNOWN),
      () => live && setConfig(THEME_UNKNOWN),
    );
    return () => {
      live = false;
    };
  }, [source, isPromise]);
  return config;
}

const Dashboard = ({ loaderData: routeData, apiKey }) => {
  const t = useT("home");
  const themeConfig = useThemeConfig(routeData?.themeConfig);
  const themePending = themeConfig == null;
  // Theme fields merged back in, so everything below (and Onboarding) reads
  // loaderData.themeId / appEmbed / … as before.
  const loaderData = useMemo(
    () => ({ ...routeData, ...(themeConfig || {}) }),
    [routeData, themeConfig],
  );
  const { recheck, checking } = useThemeRecheck();
  const navigate = useNavigate();
  const go = useGo();
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [guideVideoOpen, setGuideVideoOpen] = useState(false);
  // Stable identities: VideoModal subscribes to its dialog's `hide` event
  // keyed on this handler, so a new function each render would tear the
  // listener down and re-add it on every parent render.
  const closeVideoModal = useCallback(() => setIsVideoModalOpen(false), []);
  const closeGuideVideo = useCallback(() => setGuideVideoOpen(false), []);
  // "Contact support" and "Request a feature" raise the same ticket form and
  // differ only in the heading and the subject it opens with. `intent` is
  // "support" or "feature"; the heading is translated at render.
  const [ticketIntent, setTicketIntent] = useState({
    intent: "support",
    subject: "",
  });

  const openTicketModal = (intent, subject) => {
    setTicketIntent({ intent, subject });
    shopify.modal.show("supportTicketModal");
  };
  const [copiedEmbed, setCopiedEmbed] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // ── Master feature list (single source of truth, no duplicates) ────────────
  const ALL_FEATURES = [
    { key: "video_limit", labelKey: "feature.videoLimit", isCore: true },
    { key: "multiple_videos", labelKey: "feature.multipleVideos", isCore: true },
    { key: "embeds", labelKey: "feature.embeds", isCore: true },
    { key: "basic_custom", labelKey: "feature.basicCustom", isCore: true },
    { key: "std_support", labelKey: "feature.stdSupport", isCore: true },
    { key: "no_watermark", labelKey: "feature.noWatermark", isCore: false },
    { key: "adv_custom", labelKey: "feature.advCustom", isCore: false },
    { key: "priority_sup", labelKey: "feature.prioritySupport", isCore: false },
  ].map((f) => ({ ...f, label: t(f.labelKey) }));

  // ── Feature matrix, keyed by the catalogue's plan NAME ────────────────────
  // Only the feature checkmarks live here. Price, credits and the video-limit
  // label all come from the Plans catalogue in Mongo via `normalizePlans`, so
  // the dashboard cannot disagree with what the app actually enforces. It used
  // to hold a full hardcoded plan list that said Pro = 50 players while the
  // catalogue said 10.
  const PLAN_FEATURES = {
    Free: [
      "video_limit",
      "multiple_videos",
      "embeds",
      "basic_custom",
      "std_support",
    ],
    Pro: [
      "video_limit",
      "multiple_videos",
      "embeds",
      "basic_custom",
      "std_support",
      "no_watermark",
      "adv_custom",
      "priority_sup",
    ],
    "Pro Plus": [
      "video_limit",
      "multiple_videos",
      "embeds",
      "basic_custom",
      "std_support",
      "no_watermark",
      "adv_custom",
      "priority_sup",
    ],
  };

  // The Plans catalogue, straight from the loader, with the feature matrix
  // merged in by name. `normalizePlans` also coerces the stored string price to
  // a number — PlanFeatures compares prices, and "10.00" > "9.99" is false as
  // strings.
  const plans = normalizePlans(loaderData?.allPlans || []).map((plan) => ({
    ...plan,
    includedFeatures: PLAN_FEATURES[plan.name] || [],
  }));

  // Shared resolver: live Shopify subscription first, then the stored planId,
  // then stored credits, then Free. Every other page asks the same question the
  // same way.
  const currentPlan = resolvePlan({
    plans: loaderData?.allPlans || [],
    user: loaderData?.user,
    subscription: loaderData?.subscription,
  });

  const activeVideosCount = loaderData?.videos?.length || 0;

  // Onboarding creates the first player at step 3, which revalidates the
  // loader and bumps the count to 1. Latch it open so that doesn't unmount it
  // mid-flow; it closes only when the merchant finishes or skips.
  const [showOnboarding, setShowOnboarding] = useState(activeVideosCount === 0);
  useEffect(() => {
    if (activeVideosCount === 0) setShowOnboarding(true);
  }, [activeVideosCount]);
  const usage = planUsage(activeVideosCount, currentPlan);

  const maxCredits = usage.max;
  const isUnlimitedPlan = usage.unlimited;
  // Plan titles come from the catalogue; only the generic "Free" / "Paid"
  // labels are translated for display (the raw title still drives logic).
  const planLabel = (title) =>
    title === "Free"
      ? t("plan.freeName")
      : title === "Paid"
        ? t("plan.paidName")
        : title;
  const planName = planLabel(currentPlan?.title || "Free");
  const usedCredits = usage.used;

  const handleEnableAppEmbed = () => {
    const themeEditorUrl = `https://${loaderData?.shop}/admin/themes/${loaderData?.themeId}/editor?context=apps&activateAppId=${apiKey}/video_player_by_bplugins_script`;
    window.open(themeEditorUrl, "_blank");
  };

  // Deep-link into the theme editor with a specific app block pre-staged for
  // insertion (Shopify's documented `addAppBlockId` param) — the merchant
  // still clicks Save, but the block is already picked and placed for them,
  // so "Add" is a real one-click action rather than just a link to go find
  // it themselves. `target: "mainSection"` drops it into a template's main
  // section (used for the product-scoped blocks); `target: "newAppsSection"`
  // creates/uses a generic Apps section (used for the anywhere-goes single
  // video embed, since it has no one natural home template).
  const handleAddAppBlock = (
    blockHandle,
    { template = "index", target = "newAppsSection" } = {},
  ) => {
    if (!loaderData?.shop || !loaderData?.themeId) return;
    const params = new URLSearchParams({
      template,
      addAppBlockId: `${apiKey}/${blockHandle}`,
      target,
    });
    window.open(
      `https://${loaderData.shop}/admin/themes/${loaderData.themeId}/editor?${params.toString()}`,
      "_blank",
    );
  };

  // Liquid snippet that renders the player(s) assigned on the Product Video
  // page. It reads the same product metafield the product_video app block
  // uses, so it works on themes without app-block support via a Custom
  // Liquid section (or pasted into the product template's code).
  const productVideoLiquid = [
    "{%- assign pv = product.metafields.bplugins.product_video -%}",
    "{%- if pv != blank -%}",
    "  {%- if pv.type contains 'list' -%}",
    "    {%- for vid in pv.value -%}",
    '      <s-box class="video-plyr-by-bplugins" data-id="{{ vid }}"></s-box>',
    "    {%- endfor -%}",
    "  {%- else -%}",
    '    <s-box class="video-plyr-by-bplugins" data-id="{{ pv.value | default: pv }}"></s-box>',
    "  {%- endif -%}",
    "{%- endif -%}",
  ].join("\n");

  const [copiedLiquid, setCopiedLiquid] = useState(false);
  // Only confirms once the browser has actually written the clipboard; a
  // refusal (permissions, insecure context) shows an error toast instead.
  const copyText = async (text, successMessage, onCopied) => {
    try {
      await navigator.clipboard.writeText(text);
      shopify.toast.show(successMessage);
      onCopied();
    } catch {
      shopify.toast.show(t("toast.copyFailed"), { isError: true });
    }
  };

  const handleCopyProductVideoLiquid = () =>
    copyText(productVideoLiquid, t("toast.liquidCopied"), () => {
      setCopiedLiquid(true);
      setTimeout(() => setCopiedLiquid(false), 2000);
    });

  const handleCopyEmbed = (e, videoId) => {
    e.preventDefault();
    e.stopPropagation();
    const embedCode = `<s-box class="video-plyr-by-bplugins" data-id="${videoId}"></s-box>`;
    copyText(embedCode, t("toast.embedCopied"), () => {
      setCopiedEmbed(videoId);
      setTimeout(() => setCopiedEmbed(null), 2000);
    });
  };

  const handleCopyId = (e, videoId) => {
    e.preventDefault();
    e.stopPropagation();
    copyText(videoId, t("toast.idCopied"), () => {
      setCopiedId(videoId);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <Box paddingBlockEnd="500">
      {/* One gapped column for every dashboard section. The modals below
          sit outside it: SupportTicketModal renders a <ui-modal> inline, and
          a hidden one must not count as a gapped sibling. */}
      <BlockStack gap="500">
        {/* Setup Guide.
          Client-only because Onboarding calls useAppBridge(), which throws when
          window.shopify is undefined — i.e. during SSR. Isolating it here (rather
          than wrapping the whole dashboard) lets everything above server-render,
          so the LCP element paints at TTFB instead of after hydration. It costs
          nothing visually: `dismissed` starts true, so this renders null on the
          first pass either way. */}
        {showOnboarding && (
          <ClientOnly fallback={null}>
            {() => (
              <Suspense fallback={null}>
                <Onboarding
                  loaderData={loaderData}
                  apiKey={apiKey}
                  onComplete={() => setShowOnboarding(false)}
                />
              </Suspense>
            )}
          </ClientOnly>
        )}

        {/* Vintage-theme guide: the theme can't use app blocks, but players
          still work everywhere via the app embed + pasted embed code. */}
        {loaderData?.themeSupportsAppBlocks === false && (
          <Box as="section" aria-label={t("vintage.sectionLabel")}>
            <BlockStack gap="500">
              <Banner
                tone="warning"
                title={
                  loaderData?.themeName
                    ? t("vintage.bannerTitleNamed", {
                        theme: loaderData.themeName,
                      })
                    : t("vintage.bannerTitle")
                }
              >
                <BlockStack gap="300">
                  <Text as="p">{t("vintage.intro")}</Text>
                  <InlineStack gap="300">
                    <Button
                      icon={ICONS.tutorials}
                      onClick={() => setGuideVideoOpen(true)}
                    >
                      {t("vintage.watchGuide")}
                    </Button>
                    <Button
                      icon={ICONS.refresh}
                      onClick={recheck}
                      loading={flag(checking || themePending)}
                    >
                      {t("vintage.reloadStatus")}
                    </Button>
                  </InlineStack>
                </BlockStack>
              </Banner>

              <List type="number">
                <List.Item>
                  <BlockStack gap="300">
                    <Text fontWeight="bold" as="span">
                      {t("vintage.step1Title")}
                    </Text>
                    <Text as="p">{t.rich("vintage.step1Body", { b: bold })}</Text>
                    <InlineStack gap="300">
                      <Button variant="primary" onClick={handleEnableAppEmbed}>
                        {t("appEmbed.enable")}
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </List.Item>

                <List.Item>
                  <BlockStack gap="300">
                    <Text fontWeight="bold" as="span">
                      {t("vintage.step2Title")}
                    </Text>
                    <Text as="p">
                      {t.rich("vintage.step2Body", {
                        b: bold,
                        link: (c) => (
                          <Link url="/app/videos" onClick={go("/app/videos")}>
                            {c}
                          </Link>
                        ),
                      })}
                    </Text>
                    <Box
                      padding="200"
                      borderRadius="200"
                      background="bg-surface-secondary"
                    >
                      <code className="vp-vintage-code vp-vintage-code--inline">
                        {`<s-box class="video-plyr-by-bplugins" data-id="${
                          loaderData?.videos?.[0]?.id || "YOUR_PLAYER_ID"
                        }"></s-box>`}
                      </code>
                    </Box>
                    <InlineStack gap="300">
                      <Button
                        onClick={(e) =>
                          loaderData?.videos?.[0]?.id
                            ? handleCopyEmbed(e, loaderData.videos[0].id)
                            : navigate("/app/videos")
                        }
                      >
                        {loaderData?.videos?.[0]?.id
                          ? copiedEmbed === loaderData.videos[0].id
                            ? t("vintage.copied")
                            : t("vintage.copyEmbed")
                          : t("vintage.createPlayer")}
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </List.Item>

                <List.Item>
                  <BlockStack gap="300">
                    <Text fontWeight="bold" as="span">
                      {t("vintage.step3Title")}
                    </Text>
                    <Text as="p">
                      {t.rich("vintage.step3Body", {
                        b: bold,
                        code: (c) => <code>{c}</code>,
                      })}
                    </Text>
                  </BlockStack>
                </List.Item>
              </List>

              <Box
                padding="400"
                borderRadius="300"
                background="bg-surface-secondary"
              >
                <BlockStack gap="300">
                  <InlineStack
                    gap="300"
                    align="space-between"
                    blockAlign="center"
                  >
                    <Text fontWeight="bold" as="span">
                      {t("vintage.productVideoTitle")}
                    </Text>
                    <InlineStack gap="300">
                      <Button onClick={handleCopyProductVideoLiquid}>
                        {copiedLiquid
                          ? t("vintage.copied")
                          : t("vintage.copyLiquid")}
                      </Button>
                    </InlineStack>
                  </InlineStack>
                  <Text as="p">
                    {t.rich("vintage.productVideoBody", {
                      b: bold,
                      link: (c) => (
                        <Link
                          url="/app/product-video"
                          onClick={go("/app/product-video")}
                        >
                          {c}
                        </Link>
                      ),
                    })}
                  </Text>
                  <code className="vp-vintage-code">{productVideoLiquid}</code>
                </BlockStack>
              </Box>
            </BlockStack>
          </Box>
        )}

        <StatusCards
          loaderData={loaderData}
          apiKey={apiKey}
          copiedEmbed={copiedEmbed}
          copiedId={copiedId}
          onCopyEmbed={handleCopyEmbed}
          onCopyId={handleCopyId}
          themePending={themePending}
          planName={planName}
          usedCredits={usedCredits}
          maxCredits={maxCredits}
          unlimited={isUnlimitedPlan}
        />

        {/* App blocks — full width below the three-up grid, so a long list never
          stretches the shorter cards. Only relevant on Online Store 2.0 themes,
          and only once we actually have usage data. */}
        {/* While the theme check streams in, the same card renders with
          placeholders so the sections below don't jump when it lands. */}
        {(themePending ||
          (loaderData?.themeSupportsAppBlocks !== false &&
            loaderData?.appBlockUsage)) && (
          <AppBlocksCard
            pending={themePending}
            appBlockUsage={loaderData.appBlockUsage}
            onAddBlock={handleAddAppBlock}
          />
        )}

        {/* Analytics Overview — total play counts */}
        {/* Streamed from the loader via defer(): the play counts require a
          catalog walk and full scans of VideoPlay, none of which the page
          needs in order to paint. Rendering them behind Suspense keeps that
          work off TTFB, so LCP no longer scales with play volume. */}
        <Suspense fallback={<AnalyticsSkeleton />}>
          <Await
            resolve={loaderData?.analytics}
            errorElement={<AnalyticsError />}
          >
            {(analytics) => (
              <AnalyticsOverview
                analytics={analytics || {}}
                topPlayerSlot={
                  <Suspense fallback={null}>
                    <Await resolve={loaderData?.topPlayer} errorElement={null}>
                      {(tp) => <TopPlayerStrip topPlayer={tp} />}
                    </Await>
                  </Suspense>
                }
              />
            )}
          </Await>
        </Suspense>

        {/* Help first, then the plan comparison, for every plan: the home
          page leads with setup and support rather than upsell. */}
        <BlockStack gap="500">
          <HelpResources
            onOpenTicket={openTicketModal}
            onOpenVideo={() => setIsVideoModalOpen(true)}
          />

          <PlanFeatures
            plans={plans}
            features={ALL_FEATURES}
            currentPlan={currentPlan}
            planLabel={planLabel}
          />
        </BlockStack>

        <FaqSection />
      </BlockStack>

      <VideoModal
        id="dashboardOverviewVideo"
        title={t("video.tutorialTitle")}
        src="https://www.youtube.com/embed/9tYK6ZgsDVk?autoplay=1&mute=1"
        open={isVideoModalOpen}
        onClose={closeVideoModal}
      />

      <VideoModal
        id="dashboardGuideVideo"
        title={t("video.guideTitle")}
        src="https://www.youtube.com/embed/M6LnkdpX5vM?autoplay=1&mute=1"
        open={guideVideoOpen}
        onClose={closeGuideVideo}
      />

      {/* Always mounted; raised via shopify.modal.show("supportTicketModal"). */}
      <SupportTicketModal
        id="supportTicketModal"
        heading={
          ticketIntent.intent === "feature"
            ? t("help.requestFeature")
            : t("help.contactSupport")
        }
        defaultSubject={ticketIntent.subject}
      />
    </Box>
  );
};

export default Dashboard;
