import React, { useCallback, useMemo, useState } from "react";
import { useFetcher } from "@remix-run/react";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  DropZone,
  InlineStack,
  Select,
  Spinner,
  Text,
  TextField,
} from "@shopify/polaris";
import { SearchIcon } from "@shopify/polaris-icons";
import { CustomButton, CustomBox } from "../../utils/polarisWebComponents";
import {
  countCues,
  languageName,
  parseCues,
  readCaptionFiles,
} from "../../utils/captions";
import { useT } from "../../i18n";
import "./SubtitleModal.css";

export const SUBTITLE_MODAL_ID = "upload-subtitle";

const PREVIEW_CUES = 60;

/** Closed-captions glyph for the file tiles. */
const CcIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <rect
      x="2.5"
      y="5"
      width="19"
      height="14"
      rx="2.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M10.2 10.2a2.2 2.2 0 1 0 0 3.6M16.7 10.2a2.2 2.2 0 1 0 0 3.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Subtitle picker — the caption counterpart of the image and video pickers.
 *
 * Open with `shopify.modal.show(SUBTITLE_MODAL_ID)`. Merchants can drop new
 * .srt/.vtt files (uploaded files are selected for them) or reuse a file from
 * the library of captions already used on this shop's players. "Insert
 * selected" hands the chosen tracks to `onInsert`.
 *
 * @param {{
 *   existingTracks?: { content?: string }[],
 *   onInsert: (tracks: { label: string, srclang: string, content: string, filename: string }[]) => void,
 *   locale?: string,
 * }} props
 */
export default function SubtitleModal({ existingTracks = [], onInsert, locale }) {
  const t = useT("customize");
  const tc = useT("common");
  const library = useFetcher();

  const [uploads, setUploads] = useState([]);
  const [problems, setProblems] = useState([]);
  const [reading, setReading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState("all");
  const [view, setView] = useState("grid_view");

  // Content already on this player, so those files show as added.
  const onPlayer = useMemo(
    () => new Set(existingTracks.map((tr) => tr?.content).filter(Boolean)),
    [existingTracks],
  );

  // New uploads first, then the library (skipping files just re-uploaded).
  const items = useMemo(() => {
    const libraryItems = library.data?.items || [];
    const uploadedContent = new Set(uploads.map((u) => u.content));
    return [
      ...uploads,
      ...libraryItems.filter((it) => !uploadedContent.has(it.content)),
    ];
  }, [uploads, library.data]);

  const languages = useMemo(() => {
    const codes = [...new Set(items.map((it) => it.srclang).filter(Boolean))];
    return codes
      .map((code) => ({ value: code, label: languageName(code, locale) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [items, locale]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (langFilter !== "all" && it.srclang !== langFilter) return false;
      if (!q) return true;
      return [
        it.filename,
        it.label,
        languageName(it.srclang, locale),
        ...(it.players || []).map((p) => p.title),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, query, langFilter, locale]);

  const previewItem = previewId
    ? items.find((it) => it.id === previewId) || null
    : null;
  const previewCues = useMemo(
    () => (previewItem ? parseCues(previewItem.content, PREVIEW_CUES) : []),
    [previewItem],
  );

  const toggle = useCallback(
    (id) =>
      setSelected((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
      ),
    [],
  );

  const handleDrop = useCallback(
    async (_all, accepted, rejected) => {
      const files = [...(accepted || []), ...(rejected || [])];
      if (!files.length) return;
      setReading(true);
      const { added, problems: found } = await readCaptionFiles(files);
      setReading(false);
      setProblems(found.map((p) => t(p.key, { name: p.name })));
      if (!added.length) return;
      const stamp = Date.now();
      const fresh = added.map((tr, i) => ({
        ...tr,
        id: `upload-${stamp}-${i}`,
        cues: countCues(tr.content),
        size: tr.content.length,
        isNew: true,
        players: [],
      }));
      setUploads((prev) => [...fresh, ...prev]);
      // Files dropped in are what the merchant wants — select them.
      setSelected((prev) => [
        ...prev,
        ...fresh.filter((f) => !onPlayer.has(f.content)).map((f) => f.id),
      ]);
    },
    [t, onPlayer],
  );

  const reset = () => {
    setUploads([]);
    setProblems([]);
    setSelected([]);
    setPreviewId(null);
    setQuery("");
    setLangFilter("all");
  };

  const insert = () => {
    const chosen = selected
      .map((id) => items.find((it) => it.id === id))
      .filter(Boolean)
      .map((it) => ({
        label: it.label || languageName(it.srclang),
        srclang: it.srclang || "en",
        content: it.content,
        filename: it.filename,
      }));
    if (chosen.length) onInsert?.(chosen);
    shopify.modal.hide(SUBTITLE_MODAL_ID);
  };

  const isLoading = library.state === "loading" && !library.data;

  const renderItem = (it) => {
    const added = onPlayer.has(it.content);
    const isSelected = selected.includes(it.id);
    const usedOn = (it.players || []).map((p) => p.title).filter(Boolean);
    return (
      <CustomBox
        key={it.id}
        className={`sm-item${isSelected ? " is-selected" : ""}${
          added ? " is-added" : ""
        }${previewId === it.id ? " is-previewing" : ""}`}
      >
        <CustomButton
          type="button"
          className="sm-item-select"
          disabled={added}
          aria-pressed={isSelected}
          onClick={() => toggle(it.id)}
        >
          <span className="sm-item-icon">
            <CcIcon />
          </span>
          <span className="sm-item-check" aria-hidden="true">
            {isSelected ? "✓" : ""}
          </span>
          <span className="sm-item-body">
            <span className="sm-item-name" title={it.filename}>
              {it.filename || t("captions.unnamedFile")}
            </span>
            <span className="sm-item-meta">
              {t("subtitleModal.cueCount", { count: it.cues || 0 })}
              {usedOn.length > 0 && (
                <>
                  {" · "}
                  {usedOn.length > 1
                    ? t("subtitleModal.usedOnMore", {
                        player: usedOn[0],
                        more: usedOn.length - 1,
                      })
                    : t("subtitleModal.usedOn", { player: usedOn[0] })}
                </>
              )}
            </span>
          </span>
        </CustomButton>
        <CustomBox className="sm-item-foot">
          <InlineStack gap="100" blockAlign="center" wrap>
            <Badge tone="info">{languageName(it.srclang, locale)}</Badge>
            {it.isNew && (
              <Badge tone="success">{t("subtitleModal.newBadge")}</Badge>
            )}
            {added && <Badge>{t("subtitleModal.addedBadge")}</Badge>}
          </InlineStack>
          <Button
            variant="plain"
            onClick={() => setPreviewId(previewId === it.id ? null : it.id)}
          >
            {previewId === it.id
              ? t("subtitleModal.hidePreview")
              : t("subtitleModal.preview")}
          </Button>
        </CustomBox>
      </CustomBox>
    );
  };

  return (
    <Modal
      id={SUBTITLE_MODAL_ID}
      variant="large"
      onShow={() => library.load("/app/api/captions")}
      onHide={reset}
    >
      <CustomBox className="sm-root" onClick={(e) => e.stopPropagation()}>
        <Box padding="300">
          <BlockStack gap="300">
            <InlineStack gap="200" blockAlign="center" wrap={false}>
              <div className="sm-search">
                <TextField
                  label={t("subtitleModal.search")}
                  labelHidden
                  placeholder={t("subtitleModal.search")}
                  prefix={<SearchIconSmall />}
                  value={query}
                  onChange={setQuery}
                  clearButton
                  onClearButtonClick={() => setQuery("")}
                  autoComplete="off"
                />
              </div>
              <Select
                label={t("captions.language")}
                labelHidden
                options={[
                  { value: "all", label: t("subtitleModal.allLanguages") },
                  ...languages,
                ]}
                value={langFilter}
                onChange={setLangFilter}
              />
              <Select
                label={t("subtitleModal.view")}
                labelHidden
                options={[
                  { value: "grid_view", label: t("subtitleModal.viewGrid") },
                  { value: "list_view", label: t("subtitleModal.viewList") },
                ]}
                value={view}
                onChange={setView}
              />
            </InlineStack>

            <div className="sm-drop">
              <DropZone
                allowMultiple
                accept=".srt,.vtt,text/vtt,application/x-subrip"
                type="file"
                onDrop={handleDrop}
                disabled={reading}
                variableHeight
              >
                <div className="sm-drop-inner">
                  {reading ? (
                    <Spinner size="small" accessibilityLabel={t("subtitleModal.reading")} />
                  ) : (
                    <>
                      <span className="sm-drop-icon">
                        <CcIcon />
                      </span>
                      <Button>{t("subtitleModal.addFiles")}</Button>
                      <Text as="p" variant="bodySm" tone="subdued">
                        {t("subtitleModal.dropHint")}
                      </Text>
                    </>
                  )}
                </div>
              </DropZone>
            </div>

            {problems.length > 0 && (
              <Banner tone="warning" onDismiss={() => setProblems([])}>
                <BlockStack gap="100">
                  {problems.map((p, i) => (
                    <Text as="p" key={i}>
                      {p}
                    </Text>
                  ))}
                </BlockStack>
              </Banner>
            )}
          </BlockStack>
        </Box>

        <div className={`sm-body${previewItem ? " has-preview" : ""}`}>
          <div className="sm-scroll" tabIndex={0}>
            <Box padding="300" paddingBlockStart="0">
              {isLoading ? (
                <div className="sm-empty">
                  <Spinner accessibilityLabel={t("subtitleModal.loading")} />
                </div>
              ) : visible.length === 0 ? (
                <div className="sm-empty">
                  <span className="sm-drop-icon">
                    <CcIcon />
                  </span>
                  <Text as="p" variant="headingSm">
                    {items.length
                      ? t("subtitleModal.noMatches")
                      : t("subtitleModal.emptyTitle")}
                  </Text>
                  {!items.length && (
                    <Text as="p" variant="bodySm" tone="subdued">
                      {t("subtitleModal.emptyBody")}
                    </Text>
                  )}
                </div>
              ) : (
                <div className={view === "grid_view" ? "sm-grid" : "sm-list"}>
                  {visible.map(renderItem)}
                </div>
              )}
            </Box>
          </div>

          {previewItem && (
            <aside className="sm-preview">
              <InlineStack align="space-between" blockAlign="center" wrap={false}>
                <BlockStack gap="050">
                  <Text as="h3" variant="headingSm" truncate>
                    {previewItem.filename || t("captions.unnamedFile")}
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    {languageName(previewItem.srclang, locale)} ·{" "}
                    {t("subtitleModal.cueCount", { count: previewItem.cues || 0 })}
                  </Text>
                </BlockStack>
                <Button
                  variant="tertiary"
                  onClick={() => setPreviewId(null)}
                  accessibilityLabel={t("subtitleModal.hidePreview")}
                >
                  ✕
                </Button>
              </InlineStack>
              <ol className="sm-cues">
                {previewCues.map((cue, i) => (
                  <li key={i}>
                    <span className="sm-cue-time">
                      {cue.start} → {cue.end}
                    </span>
                    <span className="sm-cue-text">{cue.text}</span>
                  </li>
                ))}
              </ol>
              {(previewItem.cues || 0) > PREVIEW_CUES && (
                <Text as="p" variant="bodySm" tone="subdued">
                  {t("subtitleModal.moreCues", {
                    count: previewItem.cues - PREVIEW_CUES,
                  })}
                </Text>
              )}
            </aside>
          )}
        </div>
      </CustomBox>

      <TitleBar title={t("subtitleModal.title")}>
        <CustomButton
          variant="primary"
          disabled={selected.length === 0}
          onClick={insert}
        >
          {selected.length
            ? t("subtitleModal.insertCount", { count: selected.length })
            : t("subtitleModal.insert")}
        </CustomButton>
        <CustomButton onClick={() => shopify.modal.hide(SUBTITLE_MODAL_ID)}>
          {tc("cancel")}
        </CustomButton>
      </TitleBar>
    </Modal>
  );
}

function SearchIconSmall() {
  return (
    <span className="sm-search-icon" aria-hidden="true">
      <SearchIcon />
    </span>
  );
}
