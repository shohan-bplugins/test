import { json } from "@remix-run/node";
import { CustomButton, CustomBox } from "../utils/polarisWebComponents";
import {
  useLoaderData,
  useNavigate,
  useNavigation,
  useActionData,
  useSubmit,
} from "@remix-run/react";
import { useEffect, useState } from "react";
import { resolvePlan, planUsage } from "../utils/planLimits";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Button,
  ButtonGroup,
  Icon,
  Banner,
  Thumbnail,
  Grid,
  List,
  Box,
  TextField,
  Checkbox,
} from "@shopify/polaris";
import {
  DragHandleIcon,
  DeleteIcon,
  EditIcon,
  PlayCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  PlayIcon,
  AppsIcon,
  ExternalIcon,
  AlertTriangleIcon,
} from "@shopify/polaris-icons";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { lazyPanel } from "../utils/lazyPanel";
// The styles of the "create player" dialog below, loaded with the page.
import "../styles/inlinePlayerCreator.css";
import "../styles/mediaUpload.css";
import "../components/VideoModal/VideoModal.css";
import "../components/VideoModal/imageModal.css";
import "../components/VideoModal/SocialImporter.css";
import "../styles/product-video.css";
import "../styles/styles.css";
import { withVerifiedPlan } from "../utils/planSync.server";
import { requestReviewAfterTask } from "../utils/reviewPrompt.client";
import { useT } from "../i18n";
import { useGoBack } from "../utils/useGoBack";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { getServerT } from "../i18n/i18n.server";

const NS = "bplugins";
const KEY = "product_video";

// Message keys in the productVideo namespace; translated at render.
const HOW_IT_WORKS_STEPS = [
  { titleKey: "assign.step1.title", bodyKey: "assign.step1.body" },
  { titleKey: "assign.step2.title", bodyKey: "assign.step2.body" },
  { titleKey: "assign.step3.title", bodyKey: "assign.step3.body" },
  { titleKey: "assign.step4.title", bodyKey: "assign.step4.body" },
  { titleKey: "assign.step5.title", bodyKey: "assign.step5.body" },
];
const LIST_TYPE = "list.single_line_text_field";

const parseVideoIds = (mf) => {
  if (!mf?.value) return [];
  if (mf.type && mf.type.startsWith("list.")) {
    try {
      const arr = JSON.parse(mf.value);
      return Array.isArray(arr) ? arr.filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [mf.value];
};

const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><rect width='80' height='80' rx='8' fill='#f1f2f3'/><path d='M24 54l12-14 9 9 7-9 8 14z' fill='#c9ccd0'/><circle cx='30' cy='30' r='5' fill='#c9ccd0'/></svg>`,
  );

function getYoutubeId(url) {
  if (!url) return null;
  if (url.includes("youtu.be/")) {
    return url.split("youtu.be/")[1].split("?")[0];
  }
  if (url.includes("youtube.com/watch")) {
    return new URL(url).searchParams.get("v");
  }
  return null;
}

const PLAYER_TYPES = [
  {
    id: "single",
    titleKey: "assign.typeSingleTitle",
    descKey: "assign.typeSingleDesc",
  },
  {
    id: "multiple",
    titleKey: "assign.typeMultipleTitle",
    descKey: "assign.typeMultipleDesc",
  },
];

// Dialog with the file pickers in it: a large part of this page's code that is
// only needed after a click, so it loads once the page is up.
const InlinePlayerCreatorModal = lazyPanel(() =>
  import("../components/InlinePlayerCreatorModal").then((m) => m.default),
);

export const loader = async ({ request, params }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const productId = `gid://shopify/Product/${params.id}`;

  const productPromise = admin.graphql(
    `#graphql
    query ProductForVideo($id: ID!) {
      product(id: $id) {
        id
        title
        handle
        onlineStoreUrl
        featuredImage { url altText }
        metafield(namespace: "${NS}", key: "${KEY}") { value type }
      }
    }`,
    { variables: { id: productId } },
  );

  const [response, videos, user, allPlans] = await Promise.all([
    productPromise,
    prisma.Video.findMany({
      where: { shop },
      select: {
        id: true,
        title: true,
        videoType: true,
        poster: true,
        data: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    // This page tells the merchant how many players they have left, so it needs
    // the real plan. It used to print "Unlimited" for every shop, including
    // Free ones capped at 5. The stored plan is confirmed against Shopify
    // billing before it is read.
    withVerifiedPlan(admin, shop, () =>
      prisma.users.findFirst({ where: { shop } }),
    ).then((r) => r.user),
    prisma.plans.findMany({ orderBy: { price: "asc" } }),
  ]);
  const result = await response.json();
  const product = result?.data?.product;

  if (!product) {
    const t = getServerT(request, "productVideo");
    throw new Response(t("assign.errorProductNotFound"), { status: 404 });
  }

  return json({
    product: {
      id: product.id,
      numericId: params.id,
      title: product.title,
      handle: product.handle || null,
      image: product.featuredImage?.url || null,
      onlineStoreUrl: product.onlineStoreUrl || null,
      assignedVideoIds: parseVideoIds(product.metafield),
    },
    shop,
    videos,
    user: user || {},
    allPlans: allPlans || [],
    youtubeVideoLink:
      process.env.YOUTUBE_VIDEO_LINK || "https://youtu.be/X29IJ5UvBKw",
  });
};

export const action = async ({ request, params }) => {
  const { admin, session } = await authenticate.admin(request);
  const t = getServerT(request, "productVideo");
  // Product ids are numeric; reject anything else outright.
  if (!/^\d+$/.test(String(params.id || ""))) {
    return json(
      { ok: false, error: t("assign.errorInvalidProduct") },
      { status: 400 },
    );
  }
  const productId = `gid://shopify/Product/${params.id}`;
  const form = await request.formData();
  const intent = form.get("intent");

  if (intent === "assign") {
    let videoIds = [];
    try {
      videoIds = JSON.parse(form.get("videoIds") || "[]");
    } catch {
      videoIds = [];
    }
    // Only well-formed player ids that belong to this shop are stored; the
    // list is rendered into the storefront by the product_video block.
    videoIds = (Array.isArray(videoIds) ? videoIds : [])
      .filter((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))
      .slice(0, 50);
    if (videoIds.length > 0) {
      const owned = await prisma.video.findMany({
        where: { id: { in: videoIds }, shop: session.shop },
        select: { id: true },
      });
      const ownedIds = new Set(owned.map((v) => v.id));
      videoIds = videoIds.filter((id) => ownedIds.has(id));
    }

    if (videoIds.length === 0) {
      await admin.graphql(
        `#graphql
        mutation DeleteProductVideo($metafields: [MetafieldIdentifierInput!]!) {
          metafieldsDelete(metafields: $metafields) {
            deletedMetafields { key }
            userErrors { field message }
          }
        }`,
        {
          variables: {
            metafields: [{ ownerId: productId, namespace: NS, key: KEY }],
          },
        },
      );
      return json({ ok: true, assignedVideoIds: [] });
    }

    const res = await admin.graphql(
      `#graphql
      mutation SetProductVideo($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { id }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          metafields: [
            {
              ownerId: productId,
              namespace: NS,
              key: KEY,
              type: LIST_TYPE,
              value: JSON.stringify(videoIds),
            },
          ],
        },
      },
    );
    const data = await res.json();
    const errors = data?.data?.metafieldsSet?.userErrors || [];
    if (errors.length) {
      return json({
        ok: false,
        error: errors.map((e) => e.message).join(", "),
      });
    }
    return json({ ok: true, assignedVideoIds: videoIds });
  }

  if (intent === "unassign") {
    await admin.graphql(
      `#graphql
      mutation DeleteProductVideo($metafields: [MetafieldIdentifierInput!]!) {
        metafieldsDelete(metafields: $metafields) {
          deletedMetafields { key }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          metafields: [{ ownerId: productId, namespace: NS, key: KEY }],
        },
      },
    );
    return json({ ok: true, assignedVideoIds: [] });
  }

  return json({ ok: false, error: t("assign.errorUnknownAction") });
};

function RowIcon({ video, boxed, missing }) {
  const kind = (video?.videoType || "").toLowerCase();
  const multi = /multi|grid|playlist|list|carousel/.test(kind);
  return (
    <Box
      padding={boxed ? "100" : "0"}
      borderRadius="100"
      background={boxed ? "bg-surface-secondary" : "transparent"}
    >
      <Icon
        source={missing ? AlertTriangleIcon : multi ? AppsIcon : PlayIcon}
        tone={missing ? "critical" : undefined}
      />
    </Box>
  );
}

function AssignedRow({
  index,
  video,
  missing,
  dragging,
  isOver,
  dropPos,
  onEdit,
  onEmbed,
  onRemove,
  dnd,
}) {
  const t = useT("productVideo");
  const tc = useT("common");
  return (
    <CustomBox
      className={`pv-arow${dragging ? " pv-arow--placeholder" : ""}${
        isOver ? ` pv-arow--over pv-arow--${dropPos}` : ""
      }`}
      onDragOver={(e) => dnd.over(e, index)}
      onDrop={(e) => dnd.drop(e, index)}
      onDragEnd={dnd.end}
      style={{
        padding: "12px",
        border: "1px solid var(--p-color-border)",
        borderRadius: "8px",
        background: "white",
        marginBottom: "8px",
      }}
    >
      <InlineStack blockAlign="center" align="space-between" wrap={false}>
        <InlineStack gap="300" blockAlign="center" wrap={false}>
          <CustomBox
            className="pv-arow-handle"
            draggable="true"
            onDragStart={(e) => dnd.start(e, index)}
            style={{
              cursor: "grab",
              padding: "4px",
              touchAction: "none",
              userSelect: "none",
              WebkitUserDrag: "element",
            }}
            aria-label={t("assign.dragToReorder")}
          >
            <CustomBox style={{ pointerEvents: "none" }}>
              <Icon source={DragHandleIcon} />
            </CustomBox>
          </CustomBox>
          <Text fontWeight="bold" as="span">
            {index + 1}
          </Text>
          <InlineStack gap="300" blockAlign="center" wrap={false}>
            <RowIcon video={video} missing={missing} />
            <BlockStack gap="0">
              <Text
                fontWeight="bold"
                as="span"
                tone={missing ? "critical" : undefined}
              >
                {missing
                  ? t("assign.deletedPlayer")
                  : video?.title || t("assign.untitledPlayer")}
              </Text>
              {missing ? (
                <Badge tone="critical">{t("assign.deleted")}</Badge>
              ) : (
                <Badge tone="success">
                  {video?.data?.playerType === "multiple"
                    ? t("assign.multipleVideos")
                    : t("assign.singleVideo")}
                </Badge>
              )}
            </BlockStack>
          </InlineStack>
        </InlineStack>

        <InlineStack gap="300" wrap={false}>
          {/* Nothing to customize — /app/videos/:id would 404 on an id that
              is no longer in the shop's video list. */}
          <Button icon={EditIcon} onClick={onEdit} disabled={missing}>
            {t("assign.customize")}
          </Button>
          <Button icon={DeleteIcon} tone="critical" onClick={onRemove}>
            {tc("remove")}
          </Button>
        </InlineStack>
      </InlineStack>
    </CustomBox>
  );
}

function ExistingRow({ video, checked, assigned, onToggle }) {
  const t = useT("productVideo");
  return (
    <Box paddingBlockEnd="200">
      <Card padding="300">
        <InlineStack blockAlign="center" gap="300" wrap={false}>
          <Checkbox
            checked={assigned || checked}
            disabled={assigned}
            onChange={() => onToggle(video.id)}
          />
          <RowIcon video={video} boxed />
          <CustomBox style={{ flexGrow: 1 }}>
            <BlockStack gap="0">
              <Text fontWeight="bold" as="span">
                {video.title || t("assign.untitledPlayer")}
              </Text>
              <Text tone="subdued" as="span">
                {video?.data?.playerType == "single"
                  ? t("assign.singleVideo")
                  : t("assign.multipleVideos")}
              </Text>
            </BlockStack>
          </CustomBox>
          {assigned && <Badge tone="success">{t("assign.assigned")}</Badge>}
        </InlineStack>
      </Card>
    </Box>
  );
}

function TypeCard({ type, selected, onSelect }) {
  const t = useT("productVideo");
  return (
    <CustomBox
      onClick={() => onSelect(type.id)}
      style={{ cursor: "pointer", height: "100%" }}
    >
      <Card
        padding="400"
        background={selected ? "bg-surface-active" : "bg-surface"}
      >
        <BlockStack gap="200" inlineAlign="center">
          <Icon source={type.id === "single" ? PlayIcon : AppsIcon} />
          <BlockStack gap="100" inlineAlign="center">
            <Text fontWeight="bold" as="span">
              {t(type.titleKey)}
            </Text>
            <Text tone="subdued" as="p" alignment="center">
              {t(type.descKey)}
            </Text>
          </BlockStack>
        </BlockStack>
      </Card>
    </CustomBox>
  );
}

export default function ProductVideoAssign() {
  const { product, shop, videos, user, allPlans, youtubeVideoLink } =
    useLoaderData();
  const t = useT("productVideo");
  const tc = useT("common");

  // Same plan resolution as the dashboard and the players list.
  const usage = planUsage(
    videos.length,
    resolvePlan({ plans: allPlans, user }),
  );
  const previewUrl =
    product.onlineStoreUrl ||
    (product.handle ? `https://${shop}/products/${product.handle}` : null);
  const actionData = useActionData();
  const usageVars = { used: usage.used, max: usage.max };

  // Assigning videos to a product is a completed task — maybe ask for a review.
  useEffect(() => {
    if (actionData?.ok && actionData?.assignedVideoIds?.length) {
      requestReviewAfterTask();
    }
  }, [actionData]);
  const navigate = useNavigate();
  // Previous page; the product list when this page was opened directly.
  const goBack = useGoBack("/app/product-video");
  const navigation = useNavigation();
  const submit = useSubmit();

  const assignedVideoIds =
    actionData && "assignedVideoIds" in actionData
      ? actionData.assignedVideoIds
      : product.assignedVideoIds;

  const [selectedIds, setSelectedIds] = useState(assignedVideoIds || []);
  const [tab, setTab] = useState(0);
  const [playerType, setPlayerType] = useState("single");
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const [dropPos, setDropPos] = useState(null);
  const [embedFor, setEmbedFor] = useState(null);
  const [existingChecked, setExistingChecked] = useState([]);
  const [existingSearch, setExistingSearch] = useState("");
  const [existingPage, setExistingPage] = useState(1);
  const EXISTING_PER_PAGE = 10;
  const [watchVideoOpen, setWatchVideoOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  useEffect(() => {
    if (watchVideoOpen) shopify.modal.show("pv-watch-video");
    else shopify.modal.hide("pv-watch-video");
  }, [watchVideoOpen]);

  useEffect(() => {
    if (removeTarget != null) shopify.modal.show("pv-remove-player");
    else shopify.modal.hide("pv-remove-player");
  }, [removeTarget]);

  useEffect(() => {
    const pairs = [
      ["pv-watch-video", () => setWatchVideoOpen(false)],
      ["pv-remove-player", () => setRemoveTarget(null)],
    ];
    const bound = pairs
      .map(([id, fn]) => [document.getElementById(id), fn])
      .filter(([el]) => el);
    bound.forEach(([el, fn]) => el.addEventListener("hide", fn));
    return () =>
      bound.forEach(([el, fn]) => el.removeEventListener("hide", fn));
  }, []);

  const youtubeId = getYoutubeId(youtubeVideoLink);

  useEffect(() => {
    setSelectedIds(assignedVideoIds || []);
  }, [JSON.stringify(assignedVideoIds)]);

  const busy = navigation.state === "submitting";
  const byId = Object.fromEntries(videos.map((v) => [v.id, v]));

  // The assignment lives in the product metafield, the player lives in Mongo —
  // deleting a player from the Videos page leaves its id behind here. Those
  // rows used to render as a normal "Untitled player" with a working Customize
  // button; they are called out as deleted instead.
  const missingIds = selectedIds.filter((id) => !byId[id]);
  const dropMissing = () => commit(selectedIds.filter((id) => byId[id]));

  const commit = (ids) => {
    setSelectedIds(ids);
    submit(
      { intent: "assign", videoIds: JSON.stringify(ids) },
      { method: "POST" },
    );
  };

  const removeRow = (id) => commit(selectedIds.filter((x) => x !== id));

  const confirmRemove = () => {
    if (removeTarget != null) removeRow(removeTarget);
    setRemoveTarget(null);
  };

  const toggleExisting = (id) =>
    setExistingChecked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const assignExisting = () => {
    const toAdd = existingChecked.filter((id) => !selectedIds.includes(id));
    if (toAdd.length === 0) return;
    commit([...selectedIds, ...toAdd]);
    setExistingChecked([]);
  };

  const filteredExisting = videos.filter((v) =>
    (v.title || "").toLowerCase().includes(existingSearch.trim().toLowerCase()),
  );

  const existingPageCount = Math.max(
    1,
    Math.ceil(filteredExisting.length / EXISTING_PER_PAGE),
  );
  const existingCurrentPage = Math.min(existingPage, existingPageCount);
  const pagedExisting = filteredExisting.slice(
    (existingCurrentPage - 1) * EXISTING_PER_PAGE,
    existingCurrentPage * EXISTING_PER_PAGE,
  );

  useEffect(() => {
    setExistingPage(1);
  }, [existingSearch]);

  const dnd = {
    start: (e, i) => {
      const row = e.currentTarget.closest(".pv-arow");
      if (row) {
        const rect = row.getBoundingClientRect();
        try {
          e.dataTransfer.setDragImage(
            row,
            e.clientX - rect.left,
            e.clientY - rect.top,
          );
        } catch {}
      }
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(i));
      } catch {}
      setTimeout(() => setDragIndex(i), 0);
    },
    over: (e, i) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const rect = e.currentTarget.getBoundingClientRect();
      const pos = e.clientY - rect.top > rect.height / 2 ? "after" : "before";
      if (i !== overIndex || pos !== dropPos) {
        setOverIndex(i);
        setDropPos(pos);
      }
    },
    drop: (e, i) => {
      e.preventDefault();
      if (dragIndex != null && dragIndex !== i) {
        const rect = e.currentTarget.getBoundingClientRect();
        const after = e.clientY - rect.top > rect.height / 2;
        let target = after ? i + 1 : i;
        const next = [...selectedIds];
        const [moved] = next.splice(dragIndex, 1);
        if (dragIndex < target) target -= 1;
        next.splice(target, 0, moved);
        if (next.some((id, idx) => id !== selectedIds[idx])) commit(next);
      }
      setDragIndex(null);
      setOverIndex(null);
      setDropPos(null);
    },
    end: () => {
      setDragIndex(null);
      setOverIndex(null);
      setDropPos(null);
    },
  };

  return (
    <Page
      title={t("assign.pageTitle")}
      backAction={{
        content: tc("back"),
        onAction: goBack,
      }}
      primaryAction={
        previewUrl
          ? {
              content: tc("preview"),
              icon: ExternalIcon,
              url: previewUrl,
              target: "_blank",
            }
          : undefined
      }
      secondaryActions={
        product.onlineStoreUrl
          ? [
              {
                content: t("assign.viewOnStore"),
                icon: ExternalIcon,
                url: product.onlineStoreUrl,
                target: "_blank",
              },
            ]
          : undefined
      }
    >
      <AppTitleBar title={t("assign.pageTitle")} />
      <Layout>
        {actionData?.ok === false && actionData?.error && (
          <Layout.Section>
            <Banner tone="critical">
              <Text as="p">{actionData.error}</Text>
            </Banner>
          </Layout.Section>
        )}

        <Layout.Section>
          <InlineStack align="space-between" blockAlign="center">
            <InlineStack gap="400" blockAlign="center">
              <Thumbnail
                source={product.image || FALLBACK_IMG}
                alt={product.title || t("assign.noImage")}
                size="large"
              />
              <BlockStack gap="100">
                <Text variant="headingLg" as="h1">
                  {product.title}
                </Text>
                <InlineStack gap="300" blockAlign="center">
                  {product.handle && (
                    <Text tone="subdued" as="span">
                      /{product.handle}
                    </Text>
                  )}
                  {assignedVideoIds.length > 0 ? (
                    <Badge tone="success" icon={CheckCircleIcon}>
                      {t("assign.playersAssigned", {
                        count: assignedVideoIds.length,
                      })}
                    </Badge>
                  ) : (
                    <Badge>{t("assign.noPlayersAssigned")}</Badge>
                  )}
                </InlineStack>
              </BlockStack>
            </InlineStack>
          </InlineStack>
        </Layout.Section>

        <Layout.Section>
          <BlockStack gap="400">
            <BlockStack gap="200">
              <Text
                variant="headingMd"
                as="h2"
              >
                {t("assign.assignedHeading", { count: selectedIds.length })}
              </Text>
              <Text tone="subdued" as="p">
                {t("assign.assignedHelp")}
              </Text>
            </BlockStack>

            {missingIds.length > 0 && (
              <Banner
                tone="warning"
                title={t("assign.missingTitle", { count: missingIds.length })}
                action={{
                  content: t("assign.missingRemove", {
                    count: missingIds.length,
                  }),
                  onAction: dropMissing,
                  loading: busy,
                }}
              >
                <Text as="p">
                  {t("assign.missingBody", { count: missingIds.length })}
                </Text>
              </Banner>
            )}

            {selectedIds.length === 0 ? (
              <Banner tone="info">
                {t("assign.noPlayersYet")}
              </Banner>
            ) : (
              <CustomBox
                className={`pv-alist${dragIndex !== null ? " pv-alist--dragging" : ""}`}
              >
                {selectedIds.map((id, i) => (
                  <AssignedRow
                    key={id}
                    index={i}
                    video={byId[id]}
                    missing={!byId[id]}
                    dragging={dragIndex === i}
                    isOver={overIndex === i && dragIndex !== i}
                    dropPos={dropPos}
                    onEdit={() => navigate(`/app/videos/${id}`)}
                    onRemove={() => setRemoveTarget(id)}
                    dnd={dnd}
                  />
                ))}
              </CustomBox>
            )}
          </BlockStack>
        </Layout.Section>

        <Layout.Section>
          <Grid>
            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 8, xl: 8 }}>
              <Card>
                <BlockStack gap="500">
                  <BlockStack gap="200">
                    <Text variant="headingMd" as="h2">
                      {t("assign.addAnotherHeading")}
                    </Text>
                    <Text tone="subdued" as="p">
                      {t("assign.addAnotherHelp")}
                    </Text>
                  </BlockStack>

                  <InlineStack align="space-between" blockAlign="center">
                    <ButtonGroup variant="segmented">
                      <Button pressed={tab === 0} onClick={() => setTab(0)}>
                        {t("assign.createNew")}
                      </Button>
                      <Button
                        pressed={tab === 1}
                        onClick={() => setTab(1)}
                      >
                        {t("assign.useExisting", { count: videos.length })}
                      </Button>
                    </ButtonGroup>

                    {tab === 1 && (
                      <Button
                        variant="primary"
                        disabled={existingChecked.length === 0 || busy}
                        loading={busy}
                        onClick={assignExisting}
                      >
                        {existingChecked.length === 0
                          ? t("assign.assignToProduct")
                          : t("assign.assignPlayers", {
                              count: existingChecked.length,
                            })}
                      </Button>
                    )}
                  </InlineStack>

                  {tab === 0 ? (
                    /* Same gate the Videos page puts on its create modal:
                             without it a shop at its plan limit could keep
                             creating players from this page. */
                    usage.atLimit ? (
                      <Banner
                        tone="critical"
                        title={t("assign.limitTitle", { max: usage.max })}
                      >
                        <Text as="p">{t("assign.limitBody")}</Text>
                        <Box paddingBlockStart="400">
                          <Button
                            variant="primary"
                            url="/app/pricing"
                            onClick={() => navigate("/app/pricing")}
                          >
                            {tc("upgrade")}
                          </Button>
                        </Box>
                      </Banner>
                    ) : (
                      <Grid>
                        {PLAYER_TYPES.map((pt) => (
                          <Grid.Cell
                            key={pt.id}
                            columnSpan={{ xs: 6, sm: 3, md: 3, lg: 6, xl: 6 }}
                          >
                            <TypeCard
                              type={pt}
                              selected={playerType === pt.id}
                              onSelect={setPlayerType}
                            />
                          </Grid.Cell>
                        ))}
                      </Grid>
                    )
                  ) : videos.length === 0 ? (
                    <Banner tone="info">
                      {t("assign.noPlayersCreated")}
                    </Banner>
                  ) : (
                    <BlockStack gap="400">
                      <TextField
                        label={t("assign.searchPlayersLabel")}
                        value={existingSearch}
                        onChange={setExistingSearch}
                        autoComplete="off"
                        placeholder={t("assign.searchPlayersPlaceholder")}
                      />

                      <Box>
                        {filteredExisting.length === 0 ? (
                          <Text tone="subdued" as="p">
                            {t("assign.noPlayersMatch")}
                          </Text>
                        ) : (
                          pagedExisting.map((v) => (
                            <ExistingRow
                              key={v.id}
                              video={v}
                              assigned={selectedIds.includes(v.id)}
                              checked={existingChecked.includes(v.id)}
                              onToggle={toggleExisting}
                            />
                          ))
                        )}
                      </Box>

                      {existingPageCount > 1 && (
                        <InlineStack
                          align="center"
                          blockAlign="center"
                          gap="400"
                        >
                          <Button
                            icon={ChevronLeftIcon}
                            disabled={existingCurrentPage <= 1}
                            onClick={() =>
                              setExistingPage((p) => Math.max(1, p - 1))
                            }
                          />
                          <Text
                            tone="subdued"
                            as="span"
                          >
                            {t("assign.pageOf", {
                              page: existingCurrentPage,
                              total: existingPageCount,
                            })}
                          </Text>
                          <Button
                            icon={ChevronRightIcon}
                            disabled={existingCurrentPage >= existingPageCount}
                            onClick={() =>
                              setExistingPage((p) =>
                                Math.min(existingPageCount, p + 1),
                              )
                            }
                          />
                        </InlineStack>
                      )}
                    </BlockStack>
                  )}

                  {tab === 0 && (
                    <InlineStack align="space-between" blockAlign="center">
                      <Text
                        as="span"
                        tone={usage.atLimit ? "critical" : "subdued"}
                      >
                        {usage.unlimited
                          ? t("assign.usageUnlimited", usageVars)
                          : t("assign.usage", usageVars)}
                      </Text>
                      <Button
                        variant="primary"
                        disabled={usage.atLimit}
                        onClick={() => {
                          if (usage.atLimit) return;
                          setCreateOpen(true);
                        }}
                      >
                        {t("assign.createAssign")}
                      </Button>
                    </InlineStack>
                  )}
                </BlockStack>
              </Card>
            </Grid.Cell>
            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 4, xl: 4 }}>
              <Card>
                <BlockStack gap="400">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text variant="headingMd" as="h2">
                      {t("assign.howThisWorks")}
                    </Text>
                    {youtubeVideoLink && (
                      <Button
                        icon={PlayCircleIcon}
                        onClick={() => setWatchVideoOpen(true)}
                      >
                        {t("watchVideo")}
                      </Button>
                    )}
                  </InlineStack>
                  <List type="number">
                    {HOW_IT_WORKS_STEPS.map((step, i) => (
                      <List.Item key={i}>
                        <BlockStack gap="200">
                          <Text fontWeight="bold" as="span">
                            {t(step.titleKey)}
                          </Text>
                          <Text tone="subdued" as="p">
                            {t(step.bodyKey)}
                          </Text>
                        </BlockStack>
                      </List.Item>
                    ))}
                  </List>
                  <Banner tone="info">
                    <Text as="p">
                      {t.rich(
                        usage.unlimited ? "assign.tipUnlimited" : "assign.tip",
                        {
                          b: (c) => (
                            <Text as="span" fontWeight="bold">
                              {c}
                            </Text>
                          ),
                        },
                        usageVars,
                      )}
                    </Text>
                  </Banner>
                </BlockStack>
              </Card>
            </Grid.Cell>
          </Grid>
        </Layout.Section>
      </Layout>

      <Modal id="pv-watch-video" variant="large">
        <TitleBar title={t("watchVideo")}>
          <CustomButton onClick={() => setWatchVideoOpen(false)}>
            {tc("close")}
          </CustomButton>
        </TitleBar>
        <Box padding="400">
          <CustomBox
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: "16 / 9",
            }}
          >
            {watchVideoOpen && youtubeId && (
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                title={t("watchVideo")}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  border: 0,
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                /* Overrides the `Referrer-Policy: same-origin` that production
                   nginx puts on this document. Without a Referer YouTube
                   refuses to play and shows "Error 153". See app/root.jsx. */
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </CustomBox>
        </Box>
      </Modal>

      <InlinePlayerCreatorModal
        open={createOpen}
        playerType={playerType}
        onClose={() => setCreateOpen(false)}
        onAssigned={(newVideoId) => commit([...selectedIds, newVideoId])}
      />

      <Modal id="pv-remove-player">
        <TitleBar title={t("assign.removeTitle")}>
          <CustomButton
            variant="primary"
            tone="critical"
            onClick={confirmRemove}
          >
            {t("assign.removePlayer")}
          </CustomButton>
          <CustomButton onClick={() => setRemoveTarget(null)}>
            {t("assign.keepIt")}
          </CustomButton>
        </TitleBar>
        <Box padding="400">
          <BlockStack gap="400">
            <BlockStack gap="200">
              <Text tone="subdued" as="p">
                {t("assign.removeBody")}
              </Text>
            </BlockStack>

            <Box
              padding="400"
              borderRadius="200"
              background="bg-surface-secondary"
            >
              <InlineStack gap="400" blockAlign="center">
                <RowIcon
                  video={byId[removeTarget]}
                  boxed
                  missing={removeTarget != null && !byId[removeTarget]}
                />
                <BlockStack gap="0">
                  <Text fontWeight="bold" as="span">
                    {byId[removeTarget]?.title || t("assign.deletedPlayer")}
                  </Text>
                  <Text tone="subdued" as="span">
                    {!byId[removeTarget]
                      ? t("assign.noLongerInList")
                      : byId[removeTarget]?.data?.playerType === "multiple"
                        ? t("assign.multipleVideos")
                        : t("assign.singleVideo")}
                  </Text>
                </BlockStack>
              </InlineStack>
            </Box>

            <Banner tone="info">
              <Text as="p">
                {t("assign.removeInfo")}
              </Text>
            </Banner>
          </BlockStack>
        </Box>
      </Modal>
    </Page>
  );
}
