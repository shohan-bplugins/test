import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { useEffect, useState } from "react";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import {
  Page,
  Layout,
  Card,
  ActionList,
  BlockStack,
  InlineStack,
  Button,
  Text,
  Badge,
  Select,
  TextField,
  List,
  Link,
  Banner,
  Box,
  InlineGrid,
} from "@shopify/polaris";
import {
  ClipboardIcon,
  CheckIcon,
  PlayCircleIcon,
} from "@shopify/polaris-icons";
import { authenticate } from "../shopify.server";
import { useGo, CustomBox, CustomButton } from "../utils/polarisWebComponents";
import prisma from "../db.server";
import { publicOrigin } from "../utils/publicOrigin";
import PageHeader from "../components/PageHeader/PageHeader";
import LanguagePicker from "../components/LanguagePicker/LanguagePicker";
import { useT } from "../i18n";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { showToast } from "../utils/toast";
import { isPlayerReady } from "../utils/playerReady";
import "../components/PageHeader/PageHeader.css";
import "../styles/styles.css";
import "../styles/setup.css";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // Snippets must show THIS deployment's host, so a merchant can copy them
  // without editing anything — and must be https, since they get pasted onto
  // https storefronts where an http:// URL is blocked as mixed content.
  const origin = publicOrigin(request);

  const rows = await prisma.video.findMany({
    where: { shop },
    select: { id: true, title: true, data: true, url: true, poster: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  // A grid player's height depends on how many rows of videos it has, so its
  // iframe can't use a fixed aspect ratio the way a single video can.
  const videos = rows.map((v) => ({
    id: v.id,
    title: v.title,
    isGrid: v?.data?.playerType === "multiple",
    ready: isPlayerReady(v),
  }));

  // ?tab=embed etc. opens that method directly — the dashboard's
  // "theme doesn't support app blocks" notice links straight to it.
  const requested = new URL(request.url).searchParams.get("tab");
  const initialTab = TAB_IDS.includes(requested) ? requested : "iframe";

  return json({
    shop,
    origin,
    apiKey: process.env.SHOPIFY_API_KEY,
    initialTab,
    videos,
    sampleId: videos[0]?.id || "YOUR_PLAYER_ID",
  });
};

const TAB_IDS = ["iframe", "embed", "block", "product", "headless", "id"];

// Walkthrough videos, one per setup method. Keyed by tab id so a tab either
// has one or it doesn't — the two developer-facing tabs have none.
//
// These play in a modal on this page rather than linking out: sending a
// merchant to youtube.com mid-setup means losing the tab they were working in,
// and the app embed / theme editor state they were part-way through.
// `titleKey` is a message in the "setup" namespace.
const TUTORIALS = {
  iframe: { youtubeId: "HtX-yxDJFV8", titleKey: "tabs.iframe" },
  embed: { youtubeId: "p4CB0Xy7EcQ", titleKey: "tabs.embed" },
  block: { youtubeId: "FfHZpb4EdmM", titleKey: "tabs.block" },
  product: { youtubeId: "s5snBCnWK6k", titleKey: "tabs.product" },
};

// The tutorial dialog is an App Bridge <ui-modal>, shown and hidden by id —
// the same idiom as ModernDeleteModal, rather than Polaris React's <Modal>
// (which is not on the POLARIS_REACT_ESCAPE_HATCH list).
const TUTORIAL_MODAL_ID = "setup-tutorial-modal";

// Panel headings, hoisted out of the individual tab bodies so the title, its
// badge and the tutorial button always render at the very top of the card —
// they used to sit *below* the "choose a video" picker on the four tabs that
// show it. Titles and badges are message keys in the "setup" namespace.
const HEADINGS = {
  iframe: {
    title: "tabs.iframe",
    badge: "badges.iframe",
    tone: "success",
  },
  embed: { title: "tabs.embed", badge: "badges.embed", tone: "info" },
  block: {
    title: "tabs.block",
    badge: "badges.block",
    tone: "info",
  },
  product: {
    title: "tabs.product",
    badge: "badges.product",
    tone: "info",
  },
  headless: {
    title: "tabs.headless",
    badge: "badges.headless",
    tone: "info",
  },
  id: { title: "tabs.id" },
};

/** "Watch tutorial" trigger, shown beside a panel heading when one exists. */
function TutorialButton({ tab, onOpen }) {
  const t = useT("setup");
  const tutorial = TUTORIALS[tab];
  if (!tutorial) return null;
  return (
    <Button icon={PlayCircleIcon} onClick={() => onOpen(tab)}>
      {t("watchTutorial")}
    </Button>
  );
}

/** Code block with a copy button. */
// `notReady`: the snippet carries the ID of a player that has no video or
// poster yet, so copying is refused with a toast instead.
function Snippet({ code, label, notReady = false }) {
  const tc = useT("common");
  const [copied, setCopied] = useState(false);
  return (
    <Card background="bg-surface-secondary" padding="400">
      <BlockStack gap="200">
        <InlineStack align="space-between" blockAlign="center">
          <Text tone="subdued" as="span">
            {label}
          </Text>
          <Button
            icon={copied ? CheckIcon : ClipboardIcon}
            onClick={() => {
              if (notReady) {
                showToast(tc("playerNotReady"), { isError: true });
                return;
              }
              navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? tc("copied") : tc("copy")}
          </Button>
        </InlineStack>
        <Box
          padding="400"
          background="bg-surface-inverse"
          borderWidth="025"
          borderColor="border"
          borderRadius="100"
        >
          <pre
            style={{
              margin: 0,
              whiteSpace: "pre-wrap",
              wordBreak: "break-all",
              fontFamily: "monospace",
              color: "white",
              fontSize: "var(--p-font-size-100)",
            }}
          >
            {code}
          </pre>
        </Box>
      </BlockStack>
    </Card>
  );
}

export default function Setup() {
  const { shop, origin, apiKey, initialTab, videos, sampleId } =
    useLoaderData();

  const [tab, setTab] = useState(initialTab);
  // Follow ?tab= when it changes while this page is already mounted.
  useEffect(() => setTab(initialTab), [initialTab]);
  // Which tutorial is playing, as a tab id. null = modal closed.
  const [playing, setPlaying] = useState(null);
  const [videoId, setVideoId] = useState(sampleId);
  const go = useGo();
  const t = useT("setup");
  const tNav = useT("nav");
  const tc = useT("common");
  const tShared = useT("shared");
  const tHome = useT("home");

  // Opens the theme editor on the live theme with the app embed staged, the
  // same deep link the dashboard's App embed card uses ("current" = the
  // published theme, so this page doesn't need the theme lookup).
  const openAppEmbed = () =>
    window.open(
      `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${apiKey}/video_player_by_bplugins_script`,
      "_blank",
    );
  // Renderers for the <b>, <code> tags in rich messages.
  const b = (c) => (
    <Text fontWeight="bold" as="span">
      {c}
    </Text>
  );
  const code = (c) => <code>{c}</code>;

  // `playing` stays the source of truth; the dialog is driven from it.
  useEffect(() => {
    if (playing) shopify.modal.show(TUTORIAL_MODAL_ID);
    else shopify.modal.hide(TUTORIAL_MODAL_ID);
  }, [playing]);

  // Esc and the dialog's own close button never route through setPlaying, so
  // without this `playing` would stay set and the same tutorial couldn't
  // reopen.
  useEffect(() => {
    const el = document.getElementById(TUTORIAL_MODAL_ID);
    if (!el) return;
    const onHide = () => setPlaying(null);
    el.addEventListener("hide", onHide);
    return () => el.removeEventListener("hide", onHide);
  }, []);

  const chosen = (videoId || "").trim() || "YOUR_PLAYER_ID";
  const looksValid = /^[a-f\d]{24}$/i.test(chosen);

  // ── snippets ────────────────────────────────────────────────────────────
  const chosenIsGrid = videos.some((v) => v.id === chosen && v.isGrid);
  // Only a known player can be checked; the YOUR_PLAYER_ID placeholder or an
  // ID typed by hand that isn't in the list is left alone.
  const chosenNotReady = videos.some((v) => v.id === chosen && !v.ready);
  // Single video -> a 16:9 ratio box. Grid player -> a plain fixed height,
  // because a grid's height is driven by its rows, not by one video's shape.
  const iframeTag = chosenIsGrid
    ? `<iframe src="${origin}/embed/${chosen}"
  style="width:100%;height:640px;border:0"
  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
  allowfullscreen title="Videos"></iframe>`
    : `<iframe src="${origin}/embed/${chosen}"
  style="width:100%;aspect-ratio:16/9;min-height:220px;border:0;display:block"
  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
  allowfullscreen title="Video"></iframe>`;
  const embedTag = `<s-box class="video-plyr-by-bplugins" data-id="${chosen}"></s-box>`;
  const loaderTag = `<script src="${origin}/svp/loader.js"\n        data-shop="${shop}"></script>`;
  const productLiquid = `{%- assign pv = product.metafields.bplugins.product_video -%}
{%- if pv != blank -%}
  {%- if pv.type contains 'list' -%}
    {%- for vid in pv.value -%}
      <s-box class="video-plyr-by-bplugins" data-id="{{ vid }}"></s-box>
    {%- endfor -%}
  {%- else -%}
    <s-box class="video-plyr-by-bplugins" data-id="{{ pv.value | default: pv }}"></s-box>
  {%- endif -%}
{%- endif -%}`;
  const reactExample = `import { useEffect } from "react";

export default function VideoPlayer({ playerId }) {
  useEffect(() => { window.svpRefresh?.(); }, [playerId]);
  return <s-box class="video-plyr-by-bplugins" data-id={playerId}  />;
}`;

  const TABS = [
    { id: "iframe", label: t("tabs.iframe"), note: t("tabs.easiest") },
    { id: "embed", label: t("tabs.embed") },
    { id: "block", label: t("tabs.block") },
    { id: "product", label: t("tabs.product") },
    { id: "headless", label: t("tabs.headless") },
    { id: "id", label: t("tabs.id") },
  ];

  // Whether the chosen video is needed by the visible tab.
  const needsId = ["iframe", "embed", "product", "headless"].includes(tab);

  return (
    <Page>
      <AppTitleBar title={tNav("setup")} />
      <PageHeader title={tNav("setup")} subtitle={t("subtitle")} />

      <Layout>
        <Layout.Section variant="oneThird">
          <Card padding="0">
            <ActionList
              actionRole="menuitem"
              items={TABS.map((item) => ({
                content: item.label,
                helpText: item.note ? (
                  <s-badge tone="success">{item.note}</s-badge>
                ) : null,
                active: tab === item.id,
                onAction: () => setTab(item.id),
              }))}
            />
          </Card>
          {/* Dashboard language, also offered on Home. */}
          <Box paddingBlockStart="400">
            <Card padding="400">
              <BlockStack gap="200">
                <Text variant="headingSm" as="h2">
                  {tShared("language")}
                </Text>
                <LanguagePicker compact />
                <Text tone="subdued" as="p">
                  {tShared("languageHelp")}
                </Text>
              </BlockStack>
            </Card>
          </Box>
        </Layout.Section>

        <Layout.Section>
          <Card padding="400">
            <BlockStack gap="400">
              <InlineStack
                align="space-between"
                blockAlign="center"
                wrap={false}
              >
                <InlineStack gap="300" blockAlign="center">
                  <Text variant="headingLg" as="h2">
                    {t(HEADINGS[tab].title)}
                  </Text>
                  {HEADINGS[tab].badge && (
                    <Badge tone={HEADINGS[tab].tone}>
                      {t(HEADINGS[tab].badge)}
                    </Badge>
                  )}
                </InlineStack>
                <TutorialButton tab={tab} onOpen={setPlaying} />
              </InlineStack>

              {/* Shared picker */}
              {needsId && (
                <Box paddingBlockEnd="400">
                  <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
                    <Select
                      label={t("picker.label")}
                      value={videos.some((v) => v.id === chosen) ? chosen : ""}
                      onChange={(value) => setVideoId(value)}
                      options={[
                        ...(videos.length === 0
                          ? [{ label: t("picker.noPlayers"), value: "" }]
                          : []),
                        ...(!videos.some((v) => v.id === chosen)
                          ? [{ label: t("picker.customId"), value: "" }]
                          : []),
                        ...videos.map((v) => ({
                          label: v.title || t("untitledPlayer"),
                          value: v.id,
                        })),
                      ]}
                    />
                    <TextField
                      label={t("picker.pasteLabel")}
                      placeholder={t("picker.placeholder", {
                        id: "6a79606b4b7ac0d3f979ccb4",
                      })}
                      autoComplete="off"
                      value={videoId}
                      onChange={(value) => setVideoId(value)}
                    />
                  </InlineGrid>
                  {!looksValid && (
                    <Box paddingBlockStart="200">
                      <Text tone="critical" as="p">
                        {t.rich("picker.invalid", { b }, { title: t("tabs.id") })}
                      </Text>
                    </Box>
                  )}
                </Box>
              )}

              {/* The tabs content blocks */}
              {tab === "iframe" && (
                <BlockStack gap="400">
                  <Text as="p">{t.rich("iframe.intro", { b })}</Text>
                  <Snippet
                    label={t("iframe.snippetLabel")}
                    code={iframeTag}
                    notReady={chosenNotReady}
                  />
                  <List type="bullet">
                    <List.Item>
                      {t.rich("iframe.perVideo", { b }, { videos: tNav("videos") })}
                    </List.Item>
                    {chosenIsGrid ? (
                      <List.Item>{t.rich("iframe.grid", { b, code })}</List.Item>
                    ) : (
                      <List.Item>{t.rich("iframe.ratio", { code })}</List.Item>
                    )}
                    <List.Item>{t.rich("iframe.extras", { code })}</List.Item>
                    <List.Item>{t("iframe.features")}</List.Item>
                  </List>
                </BlockStack>
              )}

              {tab === "embed" && (
                <BlockStack gap="400">
                  <Text as="p">{t("embed.intro")}</Text>
                  <List type="number">
                    <List.Item>
                      <BlockStack gap="200">
                        <span>
                          {t.rich("embed.step1", { b }, { home: tNav("home") })}
                        </span>
                        <InlineStack>
                          <Button variant="primary" onClick={openAppEmbed}>
                            {tHome("appEmbed.enable")}
                          </Button>
                        </InlineStack>
                      </BlockStack>
                    </List.Item>
                    <List.Item>{t("embed.step2")}</List.Item>
                  </List>
                  <Snippet
                    label="HTML"
                    code={embedTag}
                    notReady={chosenNotReady}
                  />
                  <List type="bullet">
                    <List.Item>
                      {t.rich("embed.where", { b, code }, { htmlView: "</>" })}
                    </List.Item>
                    <List.Item>{t.rich("embed.vintage", { b })}</List.Item>
                    <List.Item>
                      {t.rich("embed.productNote", {
                        b,
                        link: (c) => (
                          <Link onClick={() => setTab("product")}>{c}</Link>
                        ),
                      })}
                    </List.Item>
                  </List>
                </BlockStack>
              )}

              {tab === "block" && (
                <BlockStack gap="400">
                  <Text as="p">{t("block.intro")}</Text>
                  <List type="number">
                    <List.Item>{t.rich("block.step1", { b })}</List.Item>
                    <List.Item>{t.rich("block.step2", { b })}</List.Item>
                    <List.Item>
                      {t.rich(
                        "block.step3",
                        { b },
                        { app: "Video Player by bPlugins" },
                      )}
                    </List.Item>
                    <List.Item>{t.rich("block.step4", { b })}</List.Item>
                  </List>
                  <Banner tone="info">
                    <Text as="p">
                      {t.rich(
                        "block.notSeeing",
                        {
                          b,
                          link: (c) => (
                            <Link url="/app" onClick={go("/app")}>
                              {c}
                            </Link>
                          ),
                        },
                        { iframe: t("tabs.iframe"), embed: t("tabs.embed") },
                      )}
                    </Text>
                  </Banner>
                </BlockStack>
              )}

              {tab === "product" && (
                <BlockStack gap="400">
                  <Text as="p">{t("product.intro")}</Text>
                  <List type="number">
                    <List.Item>
                      {t.rich(
                        "product.step1",
                        {
                          link: (c) => (
                            <Link
                              url="/app/product-video"
                              onClick={go("/app/product-video")}
                            >
                              {c}
                            </Link>
                          ),
                        },
                        { productVideo: tNav("productVideo") },
                      )}
                    </List.Item>
                    <List.Item>{t("product.step2")}</List.Item>
                    <List.Item>
                      {t.rich(
                        "product.step3",
                        { b },
                        { productVideo: tNav("productVideo") },
                      )}
                    </List.Item>
                  </List>
                  <Box paddingBlockStart="200">
                    <Text as="p">{t.rich("product.custom", { b })}</Text>
                  </Box>
                  <Snippet
                    label={t("product.snippetLabel")}
                    code={productLiquid}
                  />
                  <List type="bullet">
                    <List.Item>{t.rich("product.headless", { code })}</List.Item>
                  </List>
                </BlockStack>
              )}

              {tab === "headless" && (
                <BlockStack gap="400">
                  <Text as="p">
                    {t.rich("headless.intro", { b }, { iframe: t("tabs.iframe") })}
                  </Text>
                  <List type="number">
                    <List.Item>{t("headless.step1")}</List.Item>
                    <List.Item>{t("headless.step2")}</List.Item>
                  </List>
                  <Snippet
                    label={t("headless.snippet1", { headTag: "<head>" })}
                    code={loaderTag}
                  />
                  <Snippet
                    label={t("headless.snippet2")}
                    code={embedTag}
                    notReady={chosenNotReady}
                  />
                  <Box paddingBlockStart="200">
                    <Text as="p">{t.rich("headless.refresh", { code })}</Text>
                  </Box>
                  <Snippet
                    label="React / Next.js / Hydrogen"
                    code={reactExample}
                  />
                  <Banner tone="info">
                    <Text as="p">
                      {t.rich(
                        "headless.support",
                        { b },
                        { email: "support@bplugins.com" },
                      )}
                    </Text>
                  </Banner>
                </BlockStack>
              )}

              {tab === "id" && (
                <BlockStack gap="400">
                  <Text as="p">{t("id.intro")}</Text>
                  <List type="number">
                    <List.Item>
                      {t.rich(
                        "id.step1",
                        {
                          link: (c) => (
                            <Link url="/app/videos" onClick={go("/app/videos")}>
                              {c}
                            </Link>
                          ),
                        },
                        { videos: tNav("videos") },
                      )}
                    </List.Item>
                    <List.Item>{t.rich("id.step2", { b })}</List.Item>
                  </List>
                  <Banner tone="info">
                    <Text as="p">{t.rich("id.tip", { b })}</Text>
                  </Banner>
                  {videos.length > 0 && (
                    <>
                      <Box paddingBlockStart="200">
                        <Text as="p">{t("id.yourPlayers")}</Text>
                      </Box>
                      <Snippet
                        label={t("id.snippetLabel")}
                        notReady={!videos.some((v) => v.ready)}
                        // Only players with their video and poster in place.
                        code={videos
                          .filter((v) => v.ready)
                          .slice(0, 25)
                          .map(
                            (v) => `${v.id}   ${v.title || t("untitledPlayer")}`,
                          )
                          .join("\n")}
                      />
                    </>
                  )}
                </BlockStack>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>

      {/* Kept on this page deliberately. A merchant part-way through enabling
          the app embed or editing their theme shouldn't have to leave the app
          — and a youtu.be link would take the whole tab with it. */}
      <Modal id={TUTORIAL_MODAL_ID} variant="large">
        <TitleBar
          title={
            playing
              ? t("tutorialTitle", { title: t(TUTORIALS[playing].titleKey) })
              : t("tutorialTitleGeneric")
          }
        >
          {/* App Bridge takes plain <CustomButton>s as a modal's actions — they are
              its own API, not markup we get to choose. */}
          <CustomButton onClick={() => setPlaying(null)}>
            {tc("close")}
          </CustomButton>
        </TitleBar>

        {/* The iframe is mounted only while a tutorial is open, so closing the
            dialog tears down the player instead of leaving it loaded. */}
        {playing && (
          <Box padding="400">
            <CustomBox className="su-video">
              <iframe
                /* nocookie host: no YouTube tracking cookie unless the merchant
                   actually plays it. rel=0 keeps end-cards to this channel and
                   modestbranding trims the YouTube chrome, so there is less to
                   click that leads off-site. */
                src={`https://www.youtube-nocookie.com/embed/${TUTORIALS[playing].youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                title={t("tutorialTitle", {
                  title: t(TUTORIALS[playing].titleKey),
                })}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </CustomBox>
          </Box>
        )}
      </Modal>
    </Page>
  );
}
