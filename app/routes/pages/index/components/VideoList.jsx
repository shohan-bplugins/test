import {
  ActionList,
  Badge,
  Box,
  Button,
  Card,
  ChoiceList,
  EmptySearchResult,
  EmptyState,
  IndexFilters,
  IndexFiltersMode,
  IndexTable,
  InlineStack,
  Link as PolarisLink,
  Popover,
  SkeletonBodyText,
  SkeletonThumbnail,
  Text,
  Thumbnail,
  Tooltip,
  useIndexResourceState,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import React, { useEffect, useState } from "react";
import {
  CheckIcon,
  ClipboardIcon,
  CodeIcon,
  DeleteIcon,
  EditIcon,
  LayoutColumns3Icon,
  PlayIcon,
} from "@shopify/polaris-icons";
import { useLocation, useSearchParams, useNavigate } from "@remix-run/react";
import ModernDeleteModal from "../../../../components/deleteModal/ModernDeleteModal";
import { flag } from "../../../../utils/polarisWebComponents";
import { useT, useLocale } from "../../../../i18n";
import { showToast } from "../../../../utils/toast";

export const VideoList = ({
  videos,
  isLoading,
  nav,
  submit,
  toggleModal,
  paginationInfo,
}) => {
  const t = useT("videos");
  const tc = useT("common");
  const locale = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  //-------------------------Search / Filter / Sort---------------------------//
  // While the loader for a filter change is still running, useSearchParams
  // keeps returning the OLD url, so quick successive clicks (e.g. picking a
  // sort category and then a direction) would read stale state. Read from the
  // pending navigation location when there is one so the UI updates instantly.
  const effectiveParams = new URLSearchParams(
    nav?.location && nav.location.pathname === "/app/videos"
      ? nav.location.search
      : location.search,
  );

  const searchFromUrl = effectiveParams.get("search") || "";
  const videoTypesFromUrl = (effectiveParams.get("videoType") || "")
    .split(",")
    .filter(Boolean);
  const sortFromUrl = effectiveParams.get("sort") || "newest";

  const [queryValue, setQueryValue] = useState(searchFromUrl);
  // Start in Filtering mode so the search field and filters are visible
  // immediately, instead of hidden behind the search toggle button.
  const { mode, setMode } = useSetIndexFiltersMode(IndexFiltersMode.Filtering);

  const updateFilterParams = (updates) => {
    const params = new URLSearchParams(effectiveParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
    // Filters changed, so start back at the first page of results
    params.delete("page");
    setSearchParams(params, { replace: true });
  };

  // Debounce the search input so we don't refetch on every keystroke
  useEffect(() => {
    if (queryValue === searchFromUrl) return;
    const timeout = setTimeout(() => {
      updateFilterParams({ search: queryValue.trim() });
    }, 400);
    return () => clearTimeout(timeout);
  }, [queryValue]);

  const sortToUrl = {
    "createdAt desc": "newest",
    "createdAt asc": "oldest",
    "title asc": "title-asc",
    "title desc": "title-desc",
  };
  const sortFromUrlToPolaris = {
    newest: "createdAt desc",
    oldest: "createdAt asc",
    "title-asc": "title asc",
    "title-desc": "title desc",
  };

  const sortOptions = [
    {
      label: t("list.sortDateCreated"),
      value: "createdAt desc",
      directionLabel: t("list.sortNewest"),
    },
    {
      label: t("list.sortDateCreated"),
      value: "createdAt asc",
      directionLabel: t("list.sortOldest"),
    },
    {
      label: t("list.sortTitle"),
      value: "title asc",
      directionLabel: t("list.sortAz"),
    },
    {
      label: t("list.sortTitle"),
      value: "title desc",
      directionLabel: t("list.sortZa"),
    },
  ];

  const videoTypeLabels = {
    html5: t("list.sourceUploaded"),
    youtube: "YouTube",
    vimeo: "Vimeo",
  };

  const filters = [
    {
      key: "videoType",
      label: t("list.videoSource"),
      filter: (
        <ChoiceList
          title={t("list.videoSource")}
          titleHidden
          allowMultiple
          choices={Object.entries(videoTypeLabels).map(([value, label]) => ({
            label,
            value,
          }))}
          selected={videoTypesFromUrl}
          onChange={(selected) =>
            updateFilterParams({ videoType: selected.join(",") })
          }
        />
      ),
      shortcut: true,
    },
  ];

  const appliedFilters = videoTypesFromUrl.length
    ? [
        {
          key: "videoType",
          label: t("list.sourceApplied", {
            sources: new Intl.ListFormat(locale, {
              style: "narrow",
              type: "unit",
            }).format(
              videoTypesFromUrl.map((type) => videoTypeLabels[type] || type),
            ),
          }),
          onRemove: () => updateFilterParams({ videoType: "" }),
        },
      ]
    : [];

  const handleClearAll = () => {
    setQueryValue("");
    updateFilterParams({ search: "", videoType: "" });
  };

  const hasActiveFilters =
    Boolean(searchFromUrl) ||
    videoTypesFromUrl.length > 0 ||
    sortFromUrl !== "newest";

  const [videoForDelete, setVideoForDelete] = useState(null);
  const [activeMultipleDeleteModal, setActiveMultipleDeleteModal] =
    useState(false);
  const [copiedData, setCopiedData] = useState({ id: null, type: null });

  const handleCopy = (video, type, code) => {
    const id = video?.id;
    // A player without its video/poster would show up empty on the storefront.
    if (!video?.ready) {
      showToast(tc("playerNotReady"), { isError: true });
      return;
    }
    navigator.clipboard.writeText(code);
    showToast(
      type === "embed"
        ? t("toast.embedCopied")
        : type === "iframe"
          ? t("toast.iframeCopied")
          : t("toast.playerIdCopied"),
    );
    setCopiedData({ id, type });
    setTimeout(() => {
      setCopiedData((prev) =>
        prev.id === id && prev.type === type ? { id: null, type: null } : prev,
      );
    }, 2000);
  };
  const resourceName = {
    singular: t("list.resourceSingular"),
    plural: t("list.resourcePlural"),
  };

  const startIndex = paginationInfo?.page ? (paginationInfo.page - 1) * 10 : 0;

  const {
    selectedResources,
    allResourcesSelected,
    handleSelectionChange,
    clearSelection,
  } = useIndexResourceState(Array.isArray(videos) ? videos : []);

  const [sortDateSelected, setSortDateSelected] = useState(
    sortFromUrlToPolaris[sortFromUrl] || "createdAt desc",
  );

  // The three copy buttons differed only in icon, label and payload.
  const COPY_ACTIONS = [
    {
      type: "embed",
      icon: CodeIcon,
      label: t("list.copyEmbedLabel"),
      helpText: t("list.copyEmbedHelp"),
      value: (v) =>
        `<s-box class="video-plyr-by-bplugins" data-id="${v.id}"></s-box>`,
    },
    {
      type: "iframe",
      icon: CodeIcon,
      label: t("list.copyIframeMenu"),
      helpText: t("list.copyIframeHelp"),
      // Zero-setup embed: works on any site with no app embed, theme block or
      // script. The wrapper keeps it responsive at 16:9. window.location.origin
      // is this app's own host, since the admin page is served from it.
      value: (v) =>
        `<iframe src="${window.location.origin}/embed/${v.id}"\n  style="width:100%;aspect-ratio:16/9;min-height:220px;border:0;display:block"\n  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"\n  allowfullscreen title="Video"></iframe>`,
    },
    {
      type: "id",
      icon: ClipboardIcon,
      label: t("list.copyIdLabel"),
      value: (v) => v.id,
    },
  ];

  const rows = Array.isArray(videos) ? videos : [];

  // Columns follow Shopify's resource-index pattern: the resource (thumbnail +
  // title, which is the row's primary link) first, then scannable attributes,
  // then a compact actions column. Clicking anywhere on a row opens the editor,
  // so there is no separate Edit button.
  const headings = [
    { title: t("list.headingPlayer") },
    { title: t("list.headingType") },
    { title: t("list.headingSource") },
    { title: t("list.headingStatus") },
    { title: t("list.headingCreated") },
    { title: t("list.headingActions"), hidden: true, alignment: "end" },
  ];

  const [copyMenuFor, setCopyMenuFor] = useState(null);

  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const formatDate = (iso) => {
    const date = iso ? new Date(iso) : null;
    return date && !isNaN(date) ? dateFormat.format(date) : "—";
  };

  const playerTitle = (video) => video?.title || t("list.untitledPlayer");

  const videoRowMarkup = rows.map((video, index) => {
    const isMultiple = video?.playerType === "multiple";
    const title = playerTitle(video);
    const copiedType = copiedData.id === video.id ? copiedData.type : null;
    return (
      <IndexTable.Row
        id={video?.id}
        key={video?.id}
        selected={selectedResources.includes(video?.id)}
        position={index}
      >
        <IndexTable.Cell>
          <InlineStack gap="300" blockAlign="center" wrap={false}>
            <Thumbnail
              size="small"
              alt=""
              source={
                video?.thumbnail ||
                (isMultiple ? LayoutColumns3Icon : PlayIcon)
              }
            />
            {/* dataPrimaryLink makes a click anywhere on the row follow this
                link (Polaris' resource-index behaviour). No `url` on purpose:
                with an href, Polaris turns Cmd/Ctrl-click into window.open of
                the bare app path, outside the admin frame. stopPropagation
                keeps a direct click from also toggling the row selection. */}
            <PolarisLink
              dataPrimaryLink
              monochrome
              removeUnderline
              onClick={(ev) => {
                ev?.preventDefault?.();
                ev?.stopPropagation?.();
                navigate(`/app/videos/${video?.id}`);
              }}
            >
              <Text as="span" fontWeight="semibold">
                {title.length > 60 ? `${title.slice(0, 60)}…` : title}
              </Text>
            </PolarisLink>
          </InlineStack>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Text as="span">
            {isMultiple ? t("list.typeMultiple") : t("list.typeSingle")}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>
          {isMultiple ? (
            <Text as="span" tone="subdued">
              {t("list.sourceMixed")}
            </Text>
          ) : (
            <Text as="span">
              {videoTypeLabels[video?.videoType] || videoTypeLabels.html5}
            </Text>
          )}
        </IndexTable.Cell>
        <IndexTable.Cell>
          {video?.ready ? (
            <Badge tone="success">{t("list.statusReady")}</Badge>
          ) : (
            <Badge tone="attention" progress="incomplete">
              {t("list.statusNeedsVideo")}
            </Badge>
          )}
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Text as="span" tone="subdued">
            {formatDate(video?.createdAt)}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>
          {/* Stops clicks here (including ones from the popover, which React
              bubbles through its portal) from also opening the row or
              toggling its selection. */}
          <div onClick={(e) => e.stopPropagation()}>
            <InlineStack
              gap="200"
              align="end"
              blockAlign="center"
              wrap={false}
            >
              <Button
                size="slim"
                icon={EditIcon}
                accessibilityLabel={t("list.editPlayer", { title })}
                disabled={flag(isLoading)}
                onClick={() => navigate(`/app/videos/${video?.id}`)}
              >
                {tc("edit")}
              </Button>
              <Popover
                active={copyMenuFor === video.id}
                onClose={() => setCopyMenuFor(null)}
                preferredAlignment="right"
                activator={
                  <Button
                    size="slim"
                    disclosure
                    icon={copiedType ? CheckIcon : undefined}
                    disabled={flag(isLoading)}
                    accessibilityLabel={t("list.copyMenuLabel", { title })}
                    onClick={() =>
                      setCopyMenuFor((open) =>
                        open === video.id ? null : video.id,
                      )
                    }
                  >
                    {copiedType ? tc("copied") : t("list.copyCode")}
                  </Button>
                }
              >
                <ActionList
                  actionRole="menuitem"
                  items={COPY_ACTIONS.map((action) => ({
                    content: action.label,
                    helpText: action.helpText,
                    icon: action.icon,
                    onAction: () => {
                      setCopyMenuFor(null);
                      handleCopy(video, action.type, action.value(video));
                    },
                  }))}
                />
              </Popover>
              {/* activatorWrapper="div": the default inline <span> sat the
                  icon button on the text baseline, above the other buttons. */}
              <Tooltip content={tc("delete")} activatorWrapper="div">
                <Button
                  size="slim"
                  variant="tertiary"
                  tone="critical"
                  icon={DeleteIcon}
                  accessibilityLabel={t("list.deletePlayer", { title })}
                  disabled={flag(isLoading)}
                  onClick={() => setVideoForDelete(video)}
                />
              </Tooltip>
            </InlineStack>
          </div>
        </IndexTable.Cell>
      </IndexTable.Row>
    );
  });

  const promotedBulkActions = [
    {
      icon: DeleteIcon,
      destructive: true,
      content: t("list.bulkDelete"),
      onAction: () => {
        setActiveMultipleDeleteModal(true);
      },
    },
  ];

  const TableSkeleton = () => (
    // aria-busy + role=status: previously a screen reader was read an empty
    // data table on every filter, sort and page change.
    <Box role="status" aria-busy="true" aria-label={t("loadingPlayers")}>
      <IndexTable
        resourceName={resourceName}
        itemCount={5}
        headings={headings}
        selectable={false}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <IndexTable.Row key={i} id={`skel-${i}`} position={i}>
            <IndexTable.Cell>
              <InlineStack gap="300" blockAlign="center" wrap={false}>
                <SkeletonThumbnail size="small" />
                <Box minWidth="160px">
                  <SkeletonBodyText lines={1} />
                </Box>
              </InlineStack>
            </IndexTable.Cell>
            {[0, 1, 2, 3, 4].map((c) => (
              <IndexTable.Cell key={c}>
                <SkeletonBodyText lines={1} />
              </IndexTable.Cell>
            ))}
          </IndexTable.Row>
        ))}
      </IndexTable>
    </Box>
  );

  const isNavLoading =
    nav.state === "loading" &&
    nav.location &&
    nav.location.pathname === "/app/videos";

  const filtersBar = (
    <IndexFilters
      sortOptions={sortOptions}
      sortSelected={[sortDateSelected]}
      onSort={(selected) => {
        // Polaris keeps the previous direction when switching category, which
        // reads as broken (picking "Title" while on "Newest first" lands on
        // Z-A). Default each category to its natural direction instead.
        const [key] = selected[0].split(" ");
        const [prevKey] = (
          sortFromUrlToPolaris[sortFromUrl] || "createdAt desc"
        ).split(" ");
        const effective =
          key !== prevKey
            ? key === "title"
              ? "title asc"
              : "createdAt desc"
            : selected[0];
        const value = sortToUrl[effective] || "newest";
        updateFilterParams({ sort: value === "newest" ? "newest" : value });
      }}
      queryValue={queryValue}
      queryPlaceholder={t("list.searchPlaceholder")}
      onQueryChange={setQueryValue}
      onQueryClear={() => {
        setQueryValue("");
        updateFilterParams({ search: "" });
      }}
      filters={filters}
      appliedFilters={appliedFilters}
      onClearAll={handleClearAll}
      tabs={[]}
      selected={0}
      onSelect={() => {}}
      mode={mode}
      setMode={setMode}
      canCreateNewView={false}
      cancelAction={{ onAction: () => {} }}
      loading={isNavLoading}
    />
  );

  useEffect(() => {
    setSortDateSelected(sortFromUrlToPolaris[sortFromUrl] || "createdAt desc");
  }, [sortFromUrl]);

  const total = paginationInfo?.totalVideos ?? rows.length;
  const paginationLabel =
    rows.length > 0
      ? t("list.pagination", {
          from: startIndex + 1,
          to: startIndex + rows.length,
          total,
        })
      : undefined;

  const isEmpty = rows.length === 0 && !hasActiveFilters && !isNavLoading;

  return (
    <>
      {isEmpty ? (
        <Card>
          <EmptyState
            heading={t("list.emptyHeading")}
            action={{ content: t("addNewPlayer"), onAction: toggleModal }}
            image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
          >
            <Text as="p">{t("list.emptyBody")}</Text>
          </EmptyState>
        </Card>
      ) : (
        <Card padding="0">
          {filtersBar}
          {isNavLoading ? (
            <TableSkeleton />
          ) : (
            <IndexTable
              resourceName={resourceName}
              itemCount={rows.length}
              selectedItemsCount={
                allResourcesSelected ? "All" : selectedResources.length
              }
              onSelectionChange={handleSelectionChange}
              promotedBulkActions={promotedBulkActions}
              emptyState={
                <EmptySearchResult
                  title={t("list.noResultsHeading")}
                  description={t("list.noResultsBody")}
                  withIllustration
                />
              }
              pagination={{
                hasNext: paginationInfo?.hasNextPage,
                hasPrevious: paginationInfo?.hasPreviousPage,
                label: paginationLabel,
                onNext: () => {
                  const params = new URLSearchParams(effectiveParams);
                  params.set("page", paginationInfo?.page + 1);
                  setSearchParams(params);
                },
                onPrevious: () => {
                  const params = new URLSearchParams(effectiveParams);
                  params.set("page", Math.max(1, paginationInfo?.page - 1));
                  setSearchParams(params);
                },
              }}
              headings={headings}
            >
              {videoRowMarkup}
            </IndexTable>
          )}
        </Card>
      )}
      {/* Modern Deletion Modal - Handles both Single and Bulk */}
      <ModernDeleteModal
        open={videoForDelete !== null || activeMultipleDeleteModal}
        isBulk={activeMultipleDeleteModal}
        selectedItems={
          activeMultipleDeleteModal
            ? rows.filter((v) => selectedResources.includes(v.id))
            : videoForDelete
              ? [videoForDelete]
              : []
        }
        onClose={() => {
          setVideoForDelete(null);
          setActiveMultipleDeleteModal(false);
        }}
        onConfirm={() => {
          if (activeMultipleDeleteModal) {
            submit(
              {
                videoList: JSON.stringify(selectedResources),
                intent: "delete",
              },
              { method: "POST" },
            );
            showToast(t("toast.bulkDeleted"));
            setActiveMultipleDeleteModal(false);
            clearSelection();
          } else if (videoForDelete) {
            submit(
              { data: videoForDelete.id, intent: "delete" },
              { method: "POST" },
            );
            showToast(t("toast.deleted"));
            setVideoForDelete(null);
          }
        }}
      />
    </>
  );
};
