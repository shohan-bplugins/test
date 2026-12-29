import React, { useEffect, useRef, useState, useMemo } from "react";
import { CustomButton, CustomBox } from "../../utils/polarisWebComponents";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import {
  Grid,
  LegacyStack,
  ResourceList,
  Scrollable,
  DropZone,
  Spinner,
  Button,
  Select,
  Popover,
  InlineGrid,
  Box,
  OptionList,
  BlockStack,
  InlineStack,
  TextField,
  DatePicker,
  useBreakpoints,
  Pagination,
  Text,
  Icon,
  ProgressBar,
} from "@shopify/polaris";
import AllVideos from "../AllVideos/AllVideos";
import CustomDatePicker from "../CustomDatePicker/CustomDatePicker";
import {
  ArrowRightIcon,
  CalendarIcon,
  ClockIcon,
  LayoutSidebarRightIcon,
  LinkIcon,
  PlayIcon,
  UploadIcon,
} from "@shopify/polaris-icons";
import VideoPreview from "../VideoPreview/VideoPreview";
import { useT } from "../../i18n";
import { filterByDateRange } from "../../utils/dateRange";
import {
  CloudFolderPanel,
  DropboxChooserPanel,
  FolderTabs,
  libraryItemToEdge,
  useVideoFolders,
} from "./VideoFolders";
import CloudBrowser from "./CloudBrowser";
import SocialImporter from "./SocialImporter";
import UseVideoFile from "./UseVideoFile";
import UploadQueue from "./UploadQueue";
import "./VideoModal.css";
import useShopifyUploads, { VIDEO_TYPES } from "./useShopifyUploads";

// Fixed sizes so the modal never changes height between folders, pages or
// loading states.
const BODY_HEIGHT = "560px";
const VIDEO_ACCEPT = VIDEO_TYPES.join(",");

// Links each external tab accepts (shopifyFolderOf files them the same way).
const EXTERNAL_HOSTS = {
  youtube: /^(https?:\/\/)?([\w-]+\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\/\S+/i,
  vimeo: /^(https?:\/\/)?([\w-]+\.)?vimeo\.com\/\S+/i,
};

/**
 * Header of the YouTube / Vimeo tabs, laid out like the Google Drive one: a
 * tinted band with the source card, the add-a-link row, and a section title
 * with the count. A link from the other site is refused with a message (it
 * would land in the other tab and look like nothing happened).
 */
function ExternalLinkPanel({
  provider,
  newUrl,
  setNewUrl,
  busy,
  onAdd,
  count,
  hasMore,
  stuck,
}) {
  const t = useT("media");
  const value = String(newUrl || "").trim();
  const invalid = value !== "" && !EXTERNAL_HOSTS[provider].test(value);
  const submit = () => {
    if (value && !invalid && !busy) onAdd();
  };
  return (
    <div className={`vm-cloud-head${stuck ? " is-stuck" : ""}`}>
      {/* Source card: which site this tab holds and what to do here. */}
      <div className="vm-cloud-account">
        <span className={`vm-cloud-avatar is-${provider}`} aria-hidden>
          <Icon source={PlayIcon} />
        </span>
        <div className="vm-cloud-who">
          <Text as="span" fontWeight="semibold">
            {t(`folder.${provider}`)}
          </Text>
          <Text as="span" variant="bodySm" tone="subdued">
            {t(`external.${provider}.hint`)}
          </Text>
        </div>
      </div>

      {/* Add-a-link row (Enter adds too). */}
      <div
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
      >
        <InlineStack gap="200" blockAlign="start" wrap={false}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <TextField
              type="url"
              label={t(`external.${provider}.url`)}
              labelHidden
              prefix={<Icon source={LinkIcon} tone="subdued" />}
              placeholder={
                provider === "youtube"
                  ? "https://www.youtube.com/watch?v=…"
                  : "https://vimeo.com/…"
              }
              value={newUrl}
              onChange={setNewUrl}
              error={invalid ? t(`external.${provider}.invalid`) : undefined}
              clearButton
              onClearButtonClick={() => setNewUrl("")}
              autoComplete="off"
              disabled={busy}
            />
          </div>
          <Button
            variant="primary"
            loading={busy}
            disabled={!value || invalid || busy}
            onClick={submit}
          >
            {t(`external.${provider}.add`)}
          </Button>
        </InlineStack>
      </div>

      {/* Section title: how the list is ordered, and how many. */}
      <div className="vm-cloud-title">
        <InlineStack gap="100" blockAlign="center" wrap={false}>
          <Icon source={ClockIcon} tone="subdued" />
          <Text as="span" tone="subdued">
            {t("browse.newest")}
          </Text>
        </InlineStack>
        <span className="vm-cloud-count">
          {t(hasMore ? "browse.countMore" : "browse.count", { count })}
        </span>
      </div>
    </div>
  );
}

const VideoModal = ({ video }) => {
  const {
    inputValues,
    setInputValues,
    isHiddenUploadOption,
    setAddUrlModalActive,
    options,
    handleSelectChange,
    isGridView,
    preview,
    handleScroll,
    handleDropZoneDrop,
    isUploading,
    uploadedFile,
    uploadedAndSelectedFile,
    setUploadedAndSelectedFile,
    fileUpload,
    filteredFiles: unfilteredFiles,
    selectedFiles,
    toggleFileSelection,
    setPreview,
    isLoading,
    loadNextPage,
    loadPrevPage,
    pageInfo,
    setNewUrl,
    newUrl,
    addUrlModalActive,
    confirmNewURL,
    uploadProgress,
  } = video.video;
  // Bulk upload + auto-sync of the Shopify library while the modal is open
  // on a Shopify-hosted folder (see useShopifyUploads).
  const [modalOpen, setModalOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const pendingSelect = useRef(null);
  const uploads = useShopifyUploads({
    enabled: modalOpen && libraryOpen,
    onUploaded: (fileId) => {
      pendingSelect.current = fileId;
    },
  });

  // The page's list plus the freshly synced first page (new uploads, files
  // added elsewhere), newest first, without duplicates. Only on the first
  // page — merging into page 2 would put new files in the wrong place.
  const libraryFiles = useMemo(() => {
    const synced = uploads.syncedFiles;
    if (!synced?.length || pageInfo?.hasPreviousPage) return unfilteredFiles;
    const seen = new Set();
    const out = [];
    for (const edge of [...synced, ...(unfilteredFiles || [])]) {
      const id = edge?.node?.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(edge);
    }
    return out;
  }, [uploads.syncedFiles, unfilteredFiles, pageInfo?.hasPreviousPage]);

  // The date filter is applied here, not by each page, so it works wherever
  // the picker opens (some callers never filtered at all).
  const filteredFiles = useMemo(
    () => filterByDateRange(libraryFiles, inputValues),
    [libraryFiles, inputValues],
  );
  const t = useT("media");
  const tc = useT("common");

  const [paginationLoading, setPaginationLoading] = useState(false);

  // Shopify uploads / YouTube / Vimeo / Google Drive / Dropbox folders.
  const folders = useVideoFolders(filteredFiles);
  const shownFiles = folders.visibleFiles;
  // A connected Google Drive / Dropbox is browsed live (and kept in sync)
  // instead of showing only the videos picked into the library.
  // Each tab offers only its own way to add videos: file uploads on Shopify
  // uploads, a YouTube link on YouTube, a Vimeo link on Vimeo.
  const isShopifyTab = folders.folder === "shopify";
  const isExternalTab = EXTERNAL_HOSTS[folders.folder] != null;
  const showCloudBrowser =
    folders.isCloud && !!folders.connections?.[folders.folder]?.connected;
  const [driveRefresh, setDriveRefresh] = useState(0);

  // The upload drop zone is large while the list is at the top and shrinks
  // to a slim strip once the merchant scrolls into the videos. Two
  // thresholds (collapse past 24px, expand only back at the very top) keep
  // it from flickering, and it never collapses when the list is too short:
  // the list's viewport grows as the zone shrinks, which would pull the
  // scroll position back to the top and snap it open again.
  //
  // Driven by the list's own onScroll: the picker renders inside the App
  // Bridge modal (a separate frame), so looking the scroll container up
  // from the page's document found nothing and the zone never shrank.
  const [uploadCompact, setUploadCompact] = useState(false);
  // Videos scrolled under the YouTube / Vimeo header → it shows its shadow.
  const [listScrolled, setListScrolled] = useState(false);
  const onListScroll = (e) => {
    handleScroll?.(e);
    const el = e.currentTarget;
    if (!el) return;
    const top = el.scrollTop;
    setListScrolled(top > 0);
    const room = el.scrollHeight - el.clientHeight;
    setUploadCompact((compact) => (compact ? top > 4 : top > 24 && room > 140));
  };
  // ── "Preview view": the preview panel stays open beside a compact grid ──
  // The view state is shared with the image picker, which only knows grid
  // and list, so the option is added here rather than to the shared list.
  const isPreviewView = isGridView === "preview_view";
  const viewOptions = [
    ...(options || []),
    {
      label: t("view.preview"),
      value: "preview_view",
      prefix: <Icon source={LayoutSidebarRightIcon} />,
    },
  ];
  // Cards in preview view are laid out like the grid.
  const cardView = isPreviewView ? "grid_view" : isGridView;
  const visibleCount = shownFiles?.length || 0;
  const selectedIndex = selectedFiles?.id
    ? (shownFiles || []).findIndex((e) => e?.node?.id === selectedFiles.id) + 1
    : 0;
  // Which file the panel shows: the one opened with the eye button, else
  // the selected one, else the first — so it is never empty.
  const previewIndex = isPreviewView
    ? preview && preview <= visibleCount
      ? preview
      : selectedIndex || (visibleCount ? 1 : 0)
    : preview;
  // A connected Google Drive / Dropbox has its own list (CloudBrowser), so the
  // panel there previews the picked video instead of an index into
  // shownFiles. A cloud video only gets a playable link once it is picked
  // (picking shares it and adds it to the library), so that's what plays;
  // before a pick the panel shows a hint. Not-connected cloud folders show
  // just the Connect panel, so there's nothing to preview.
  const cloudPreviewNode =
    showCloudBrowser &&
    selectedFiles?.url &&
    String(selectedFiles?.id || "").startsWith(`${folders.folder}:`)
      ? selectedFiles
      : null;
  // A Drive/Dropbox video opened with its Preview (eye) button. Picking a
  // video afterwards shows the pick instead, and leaving the folder clears it.
  const [cloudPreview, setCloudPreview] = useState(null);
  useEffect(() => setCloudPreview(null), [folders.folder, selectedFiles?.id]);
  const cloudPanelNode = showCloudBrowser
    ? cloudPreview || cloudPreviewNode
    : null;
  const panelOpen = isPreviewView
    ? showCloudBrowser || (!folders.isCloud && visibleCount > 0)
    : Boolean(preview) || Boolean(showCloudBrowser && cloudPreview);
  // In preview view, picking a card also previews it.
  const selectFile = (file) => {
    toggleFileSelection(file);
    if (!isPreviewView || !file?.id) return;
    const idx = (shownFiles || []).findIndex((e) => e?.node?.id === file.id);
    if (idx >= 0) setPreview?.(idx + 1);
  };

  // A different folder starts at the top of its list, so start large again.
  useEffect(() => {
    setUploadCompact(false);
    setListScrolled(false);
  }, [folders.folder]);
  // A half-typed link belongs to the tab it was typed in.
  useEffect(() => {
    setNewUrl?.("");
    setAddUrlModalActive?.(false);
  }, [folders.folder]);
  useEffect(() => setLibraryOpen(!folders.isLibrary), [folders.isLibrary]);

  // Select a finished upload once it appears in the list — unless the
  // merchant has already picked something.
  useEffect(() => {
    const id = pendingSelect.current;
    if (!id) return;
    const edge = libraryFiles?.find((e) => e?.node?.id === id);
    if (!edge) return;
    pendingSelect.current = null;
    if (!selectedFiles?.id) toggleFileSelection(edge.node);
  }, [libraryFiles, selectedFiles, toggleFileSelection]);
  const changeFolder = (next) => {
    // `preview` is an index into the shown list, which a folder switch changes.
    setPreview?.(false);
    folders.setFolder(next);
  };
  const [isUploadingFromUrl, setIsUploadingFromUrl] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openFileDialog, setOpenFileDialog] = useState(false);

  // Drag-and-drop anywhere on the modal (Shopify-hosted folders only; cloud
  // folders list Drive/Dropbox and don't upload). A depth counter, because
  // dragenter/dragleave fire for every child element crossed.
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);
  const canDrop = isShopifyTab;
  const hasFiles = (e) =>
    Array.from(e.dataTransfer?.types || []).includes("Files");
  const onDragEnter = (e) => {
    if (!canDrop || !hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };
  const onDragOver = (e) => {
    if (!canDrop || !hasFiles(e)) return;
    e.preventDefault(); // required for drop to fire
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (e) => {
    if (!isDragging) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };
  const onDropFiles = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    if (!canDrop) return;
    // Every dropped file joins the upload queue; unsupported ones show there
    // with the reason instead of silently disappearing.
    uploads.addFiles(e.dataTransfer.files);
  };

  useEffect(() => {
    if (!isLoading) {
      setPaginationLoading(false);
    }
  }, [isLoading, paginationLoading]);

  useEffect(() => {
    if (!isUploading) {
      setIsUploadingFromUrl(false);
      setAddUrlModalActive(false);
      setNewUrl("");
    }
  }, [filteredFiles?.[0]?.node?.id]);

  useEffect(() => {
    let timer;

    if (isUploading) {
      setLoading(true);
    } else {
      timer = setTimeout(() => {
        setLoading(false);
      }, 6500);
    }

    return () => clearTimeout(timer);
  }, [isUploading, loading]);

  return (
    <>
      <Modal
        id="upload-video"
        variant="large"
        onShow={() => setModalOpen(true)}
        onHide={() => setModalOpen(false)}
      >
        {/* <DropZone
          allowMultiple={false}
          onDrop={handleDropZoneDrop}
          outline={false}
        > */}
        <CustomBox
          onClick={(e) => e.stopPropagation()}
          style={{ position: "relative" }}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDropFiles}
        >
          {/* Header: one row — where the videos come from on the left,
              date filter (Shopify files only) and layout on the right. */}
          <Box
            paddingInline="300"
            paddingBlock="300"
            borderBlockEndWidth="025"
            borderColor="border"
          >
            <InlineStack
              align="space-between"
              blockAlign="center"
              gap="300"
              wrap={false}
            >
              <FolderTabs folder={folders.folder} setFolder={changeFolder} />
              <InlineStack gap="200" blockAlign="center" wrap={false}>
                {folders.isLibrary ? null : (
                  <CustomDatePicker
                    inputValues={inputValues}
                    setInputValues={setInputValues}
                    align="end"
                  />
                )}
                <Select
                  label={t("view.label")}
                  labelHidden
                  options={viewOptions}
                  onChange={handleSelectChange}
                  value={isGridView}
                />
              </InlineStack>
            </InlineStack>
          </Box>
          <LegacyStack vertical>
            <Grid>
              <Grid.Cell
                columnSpan={{
                  xs: 3,
                  sm: panelOpen ? 12 : 6,
                  md: panelOpen ? 12 : 6,
                  lg: panelOpen ? 12 : 6,
                  xl: panelOpen ? 12 : 6,
                }}
              >
                {/* A fixed height, not min/max: the modal stays the same size
                    whether a folder holds one video or hundreds, and long
                    lists scroll inside this area instead of growing the modal. */}
                <div className="vm-body" style={{ height: BODY_HEIGHT }}>
                  {isShopifyTab ? (
                    // Upload area, above the list (not inside it): its height
                    // change when it grows/shrinks then never alters the list's
                    // scroll position, which is what made it jump.
                    <div className="vm-upload-head">
                      <Box padding="300" paddingBlockEnd="200">
                        <BlockStack gap="200">
                          {/* Drop zone: click to browse. Drag-and-drop works on the
                            whole modal (see the overlay at the bottom). Large at
                            the top of the list; shrinks to a slim strip once the
                            list is scrolled (see uploadCompact), and grows back
                            at the top. Both layouts stay mounted so the change
                            can animate. */}
                          <div
                            role="button"
                            tabIndex={0}
                            className={`vm-drop${uploadCompact || isUploading ? " is-compact" : ""}`}
                            onClick={() => setOpenFileDialog(true)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setOpenFileDialog(true);
                              }
                            }}
                          >
                            <div
                              className="vm-drop-big"
                              aria-hidden={uploadCompact || isUploading}
                            >
                              <div className="vm-drop-big-inner">
                                <div className="vm-drop-big-content">
                                  <span className="vm-drop-icon">
                                    <Icon source={UploadIcon} tone="base" />
                                  </span>
                                  {/* One row: icon · text · button, so the
                                      zone stays short. */}
                                  <span className="vm-drop-text">
                                    <Text as="p" variant="headingSm">
                                      {t("upload.dropOr")}
                                    </Text>
                                    <Text
                                      as="p"
                                      variant="bodySm"
                                      tone="subdued"
                                    >
                                      {t("upload.formats")}
                                    </Text>
                                  </span>
                                  <Button variant="primary">
                                    {t("upload.addVideos")}
                                  </Button>
                                </div>
                              </div>
                            </div>
                            <div
                              className="vm-drop-slim"
                              aria-hidden={!(uploadCompact || isUploading)}
                            >
                              <div className="vm-drop-slim-inner">
                                <Box paddingBlock="300" paddingInline="400">
                                  {/* The page's own progress — now only YouTube/Vimeo links;
                                files go through the bulk queue below. */}
                                  {isUploading ? (
                                    <InlineStack
                                      gap="300"
                                      blockAlign="center"
                                      wrap={false}
                                    >
                                      <Spinner
                                        accessibilityLabel={t("uploadingVideo")}
                                        size="small"
                                      />
                                      <Text as="span" variant="bodySm">
                                        {uploadProgress > 0 &&
                                        uploadProgress < 100
                                          ? t("progress.uploading", {
                                              percent: uploadProgress,
                                            })
                                          : uploadProgress >= 100
                                            ? t("progress.complete")
                                            : t("progress.preparing")}
                                      </Text>
                                      {uploadProgress > 0 ? (
                                        <div style={{ flex: 1 }}>
                                          <ProgressBar
                                            progress={uploadProgress}
                                            size="small"
                                            tone="success"
                                          />
                                        </div>
                                      ) : null}
                                    </InlineStack>
                                  ) : (
                                    // One row at any width: the hint text and
                                    // the format note drop out as the column
                                    // narrows (container queries in
                                    // VideoModal.css), e.g. beside the preview.
                                    <div className="vm-slim-row">
                                      <div className="vm-slim-main">
                                        <span className="vm-slim-icon">
                                          <Icon
                                            source={UploadIcon}
                                            tone="subdued"
                                          />
                                        </span>
                                        <span className="vm-slim-text">
                                          <Text as="span" tone="subdued">
                                            {t("upload.dropOr")}
                                          </Text>
                                        </span>
                                        <Button size="slim">
                                          {t("upload.addVideos")}
                                        </Button>
                                      </div>
                                      <span className="vm-slim-formats">
                                        <Text
                                          as="span"
                                          variant="bodySm"
                                          tone="subdued"
                                        >
                                          {t("upload.formats")}
                                        </Text>
                                      </span>
                                    </div>
                                  )}
                                </Box>
                              </div>
                            </div>
                          </div>
                          <div style={{ display: "none" }}>
                            <DropZone
                              accept={VIDEO_ACCEPT}
                              type="video"
                              allowMultiple
                              openFileDialog={openFileDialog}
                              onFileDialogClose={() => setOpenFileDialog(false)}
                              onDrop={(files) => uploads.addFiles(files)}
                            />
                          </div>

                          <UploadQueue
                            queue={uploads.queue}
                            onStart={uploads.start}
                            onRemoveAll={uploads.removeAll}
                            onDismiss={uploads.dismiss}
                            onRetry={uploads.retry}
                            onRetryFailed={uploads.retryFailed}
                          />

                        </BlockStack>
                      </Box>
                    </div>
                  ) : isExternalTab ? (
                    <div className="vm-upload-head">
                      <ExternalLinkPanel
                        provider={folders.folder}
                        newUrl={newUrl}
                        setNewUrl={setNewUrl}
                        busy={isUploadingFromUrl}
                        onAdd={() => {
                          setIsUploadingFromUrl(true);
                          confirmNewURL();
                        }}
                        count={visibleCount}
                        hasMore={!!pageInfo?.hasNextPage}
                        stuck={listScrolled}
                      />
                    </div>
                  ) : null}
                  <Scrollable
                    scrollbarWidth="thin"
                    onScroll={onListScroll}
                    shadow
                    className="vm-list"
                    style={{ flex: "1 1 auto", minHeight: 0 }}
                    focusable
                  >
                    {folders.isCloud && !folders.connections ? (
                      <Box padding="800">
                        <InlineStack align="center">
                          <Spinner
                            accessibilityLabel={t("loadingFiles")}
                            size="large"
                          />
                        </InlineStack>
                      </Box>
                    ) : showCloudBrowser ? null : folders.isCloud ? (
                      <CloudFolderPanel
                        key={folders.folder}
                        provider={folders.folder}
                        config={folders.config}
                        saving={folders.saving}
                        addToLibrary={folders.addToLibrary}
                        connection={folders.connections?.[folders.folder]}
                        reloadConnections={folders.reloadConnections}
                        onDriveChanged={() => setDriveRefresh((n) => n + 1)}
                      />
                    ) : folders.folder === "dropbox" ? (
                      <DropboxChooserPanel
                        config={folders.config}
                        saving={folders.saving}
                        addToLibrary={folders.addToLibrary}
                      />
                    ) : null}
                    {showCloudBrowser ? (
                      <CloudBrowser
                        key={folders.folder}
                        provider={folders.folder}
                        isGridView={cardView}
                        compact={panelOpen}
                        onPreview={setCloudPreview}
                        previewId={cloudPanelNode?.id}
                        selectedFiles={selectedFiles}
                        toggleFileSelection={toggleFileSelection}
                        onReconnect={folders.reloadConnections}
                        refreshKey={driveRefresh}
                        account={folders.connections?.[folders.folder]}
                        config={folders.config}
                        onDisconnect={() =>
                          folders.disconnectCloud(folders.folder)
                        }
                      />
                    ) : folders.isCloud ? null : (
                      // Cloud folders show only Connect (not connected) or the
                      // live account browser (connected) — no separate library.
                      <>
                      {folders.folder === "tiktok" || folders.folder === "instagram" ? (
                        <SocialImporter
                          key={folders.folder}
                          provider={folders.folder}
                          connection={folders.connections?.[folders.folder]}
                          reloadConnections={folders.reloadConnections}
                          onDisconnect={() => folders.disconnectCloud(folders.folder)}
                          libraryItems={folders.libraryItems}
                          search={folders.search}
                          setSearch={folders.setSearch}
                          onSynced={folders.reloadLibrary}
                          onImported={(rows) => {
                            folders.reloadLibrary();
                            if (rows?.[0]) {
                              selectFile(libraryItemToEdge(rows[0]).node);
                            }
                          }}
                        />
                      ) : null}
                      {folders.folder === "instagram" &&
                      selectedFiles?.provider === "instagram" &&
                      selectedFiles.libraryId &&
                      selectedFiles.embedUrl ? (
                        <UseVideoFile
                          key={selectedFiles.libraryId}
                          libraryId={selectedFiles.libraryId}
                          onDone={(row) => {
                            folders.reloadLibrary();
                            selectFile(libraryItemToEdge(row).node);
                          }}
                        />
                      ) : null}
                      <Box paddingInline="300" paddingBlockEnd="300">
                        {(isLoading && paginationLoading) ||
                        folders.libraryLoading ? (
                          <CustomBox
                            style={{
                              height: "350px",
                              width: "100%",
                              display: "flex",
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Spinner
                              accessibilityLabel={t("loadingFiles")}
                              size="large"
                            />
                          </CustomBox>
                        ) : shownFiles.length === 0 ? (
                          <Box padding="800">
                            <BlockStack gap="100" inlineAlign="center">
                              <Text
                                as="p"
                                variant="headingSm"
                                alignment="center"
                              >
                                {folders.search
                                  ? t(`${folders.folder}.library.noMatch`)
                                  : t("folder.empty")}
                              </Text>
                              {folders.isLibrary && !folders.search ? (
                                <Text as="p" alignment="center" tone="subdued">
                                  {t("folder.emptyCloud")}
                                </Text>
                              ) : null}
                            </BlockStack>
                          </Box>
                        ) : cardView == "grid_view" ? (
                          // At most 5 cards per row (see .vm-card-grid).
                          <div className="vm-card-grid">
                            {/* {(isUploading || loading || uploadProgress > 0) && (
                          <Grid.Cell
                            key="uploading-placeholder"
                            columnSpan={{
                              xs: panelOpen ? 6 : 2,
                              sm: panelOpen ? 6 : 2,
                              md: panelOpen ? 3 : 1,
                              lg: panelOpen ? 3 : 1,
                              xl: panelOpen ? 3 : 1,
                            }}
                          >
                            <CustomBox
                              className="upload-placeholder-card"
                              style={{
                                listStyle: "none",
                                border: "2px dashed var(--app-primary)",
                                borderRadius: "5px",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "center",
                                alignItems: "center",
                                minHeight: "130px",
                                gap: "8px",
                                background: "#f0f5ff",
                              }}
                            >
                              <Spinner size="small" accessibilityLabel="Processing upload" />
                              <p style={{ fontSize: "12px", color: "var(--app-primary)", fontWeight: "500", margin: 0 }}>
                                Processing...
                              </p>
                            </CustomBox>
                          </Grid.Cell>
                        )} */}
                            {shownFiles.map((item, index) => {
                              if (item.node.fileStatus == "FAILED") {
                                return null;
                              } else {
                                return (
                                  <div key={"video" + index}>
                                    <CustomBox
                                      onClick={(e) => e.stopPropagation()}
                                      style={{ listStyle: "none" }}
                                    >
                                      <AllVideos
                                        index={index}
                                        item={item}
                                        isGridView={cardView}
                                        selectedFiles={selectedFiles}
                                        toggleFileSelection={selectFile}
                                        preview={previewIndex}
                                        setPreview={setPreview}
                                        isUploading={isUploading}
                                        onRemove={
                                          item.node.libraryId
                                            ? () =>
                                                folders.removeFromLibrary(
                                                  item.node.libraryId,
                                                )
                                            : undefined
                                        }
                                      />
                                    </CustomBox>
                                  </div>
                                );
                              }
                            })}
                          </div>
                        ) : (
                          <ResourceList
                            resourceName={{
                              singular: t("resourceSingular"),
                              plural: t("resourcePlural"),
                            }}
                            items={shownFiles}
                            renderItem={(item, index) => (
                              <CustomBox
                                key={"video" + index}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <AllVideos
                                  isGridView={cardView}
                                  item={item}
                                  selectedFiles={selectedFiles}
                                  toggleFileSelection={selectFile}
                                  preview={previewIndex}
                                  setPreview={setPreview}
                                  onRemove={
                                    item.node.libraryId
                                      ? () =>
                                          folders.removeFromLibrary(
                                            item.node.libraryId,
                                          )
                                      : undefined
                                  }
                                />
                              </CustomBox>
                            )}
                          />
                        )}
                      </Box>
                      </>
                    )}
                  </Scrollable>
                </div>
              </Grid.Cell>
              {panelOpen ? (
                <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 6, xl: 6 }}>
                  {/* Capped like the list, so a tall (portrait) video can't
                      stretch the modal either. */}
                  <div style={{ height: BODY_HEIGHT, overflowY: "auto" }}>
                    {showCloudBrowser ? (
                      cloudPanelNode ? (
                        <VideoPreview
                          filteredFiles={[{ node: cloudPanelNode }]}
                          preview={1}
                          // Close (grid/list views) drops the eye preview.
                          setPreview={() => setCloudPreview(null)}
                          closable={!isPreviewView}
                        />
                      ) : (
                        <Box padding="400">
                          <BlockStack gap="200">
                            <Text as="h3" variant="headingSm">
                              {tc("preview")}
                            </Text>
                            <Text as="p" tone="subdued">
                              {t("preview.cloudHint")}
                            </Text>
                          </BlockStack>
                        </Box>
                      )
                    ) : (
                      <VideoPreview
                        filteredFiles={shownFiles}
                        preview={previewIndex}
                        setPreview={setPreview}
                        // Always-on in preview view: no close button.
                        closable={!isPreviewView}
                      />
                    )}
                  </div>
                </Grid.Cell>
              ) : null}
            </Grid>
          </LegacyStack>
          {/* Pagination bar only when there is another page, so no empty
              strip sits above the modal's Insert / Cancel buttons. */}
          {!folders.isLibrary &&
          (pageInfo?.hasPreviousPage || pageInfo?.hasNextPage) ? (
            <Box
              paddingInline="300"
              paddingBlock="200"
              borderBlockStartWidth="025"
              borderColor="border"
            >
              <InlineStack align="center" blockAlign="center">
                <Pagination
                  hasPrevious={pageInfo.hasPreviousPage}
                  onPrevious={() => {
                    loadPrevPage("video");
                    setPaginationLoading(true);
                  }}
                  hasNext={pageInfo.hasNextPage}
                  onNext={() => {
                    loadNextPage("video");
                    setPaginationLoading(true);
                  }}
                />
              </InlineStack>
            </Box>
          ) : null}
          {isDragging ? (
            // Whole-modal drop target. pointer-events: none so the drag
            // events keep reaching the elements underneath (the depth
            // counter in onDragEnter/onDragLeave relies on that).
            <div
              style={{
                position: "absolute",
                inset: "var(--p-space-200, 8px)",
                zIndex: 50,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "var(--p-border-radius-400, 16px)",
                border: "2px dashed var(--app-primary, #178050)",
                background:
                  "color-mix(in srgb, var(--app-primary, #178050) 10%, rgba(255,255,255,0.92))",
              }}
            >
              <BlockStack gap="200" inlineAlign="center">
                <Icon source={UploadIcon} tone="success" />
                <Text as="p" variant="headingMd" alignment="center">
                  {t("upload.dropToUpload")}
                </Text>
                <Text as="p" variant="bodySm" tone="subdued" alignment="center">
                  {t("upload.formats")}
                </Text>
              </BlockStack>
            </div>
          ) : null}
        </CustomBox>

        {/* </DropZone> */}
        <TitleBar title={t("videoModalTitle")}>
          <CustomButton
            variant="primary"
            // An Instagram video without its file would play as Instagram's embed.
            disabled={
              selectedFiles?.length === 0 ||
              (selectedFiles?.provider === "instagram" && !!selectedFiles.embedUrl)
            }
            onClick={() => {
              setUploadedAndSelectedFile(selectedFiles);
              shopify.modal.hide("upload-video");
            }}
          >
            {t("insertSelected")}
          </CustomButton>
          <CustomButton onClick={() => shopify.modal.hide("upload-video")}>
            {tc("cancel")}
          </CustomButton>
        </TitleBar>
      </Modal>
    </>
  );
};

export default VideoModal;
