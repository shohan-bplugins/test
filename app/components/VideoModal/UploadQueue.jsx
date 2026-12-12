import { useState } from "react";
import {
  Box,
  Button,
  Icon,
  InlineStack,
  ProgressBar,
  Spinner,
  Text,
} from "@shopify/polaris";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  PlayCircleIcon,
  XIcon,
} from "@shopify/polaris-icons";
import { useT, useLocale } from "../../i18n";

/**
 * The bulk upload panel under the upload strip. Three phases:
 *
 *   review    — files picked but not started: each one listed (unsupported
 *               ones with the reason), remove one or all, then "Upload N".
 *   uploading — one summary line with an overall progress bar; the per-file
 *               list is collapsed for big batches (toggle to see it).
 *   finished  — "N uploaded · M failed", Retry failed, Clear.
 *
 * The file list scrolls inside a capped height, so dozens of files never
 * push the video grid out of view.
 */

const WORKING = new Set(["queued", "starting", "uploading", "processing"]);
const AUTO_EXPAND_MAX = 4;

export default function UploadQueue({
  queue,
  onStart,
  onRemoveAll,
  onDismiss,
  onRetry,
  onRetryFailed,
}) {
  const t = useT("media");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(null); // null = automatic
  if (!queue.length) return null;

  const count = (pred) => queue.filter(pred).length;
  const ready = count((q) => q.status === "ready");
  const invalid = count((q) => q.status === "invalid");
  const working = count((q) => WORKING.has(q.status));
  const done = count((q) => q.status === "done");
  const failed = count((q) => q.status === "error");
  const batch = queue.filter((q) => q.status !== "ready" && q.status !== "invalid");

  const phase = working ? "uploading" : ready ? "review" : "finished";
  const overall = batch.length
    ? Math.round(
        batch.reduce(
          (sum, q) => sum + (q.status === "done" || q.status === "error" ? 100 : q.progress || 0),
          0,
        ) / batch.length,
      )
    : 0;

  const showList =
    phase === "review" || (expanded ?? queue.length <= AUTO_EXPAND_MAX);

  const mb = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 1,
  });

  const statusText = (item) => {
    switch (item.status) {
      case "ready":
        return t("upload.status.ready");
      case "invalid":
        return t(`upload.status.${item.error}`);
      case "error":
        return t("upload.status.failed");
      case "done":
        return t("upload.status.done");
      case "processing":
        return t("upload.status.processing");
      case "uploading":
        return t("upload.status.uploading");
      default:
        return t("upload.status.queued");
    }
  };

  const rowIcon = (item) => {
    if (item.status === "done") return <Icon source={CheckCircleIcon} tone="success" />;
    if (item.status === "error" || item.status === "invalid") {
      return <Icon source={AlertCircleIcon} tone="critical" />;
    }
    if (item.status === "ready" || item.status === "queued") {
      return <Icon source={PlayCircleIcon} tone="subdued" />;
    }
    return <Spinner size="small" accessibilityLabel={statusText(item)} />;
  };

  return (
    <Box borderWidth="025" borderColor="border" borderRadius="300" background="bg-surface-secondary">
      {/* Summary line */}
      <Box paddingInline="300" paddingBlock="200">
        <InlineStack align="space-between" blockAlign="center" gap="200" wrap={false}>
          <InlineStack gap="200" blockAlign="center" wrap={false}>
            {phase === "uploading" ? (
              <Spinner size="small" accessibilityLabel={t("upload.status.uploading")} />
            ) : phase === "finished" && !failed ? (
              <Icon source={CheckCircleIcon} tone="success" />
            ) : null}
            <Text as="span" variant="bodySm" fontWeight="semibold">
              {phase === "review"
                ? t("upload.readyCount", { count: ready })
                : phase === "uploading"
                  ? t("upload.progressCount", { done: done + failed, total: batch.length })
                  : t("upload.doneCount", { count: done })}
            </Text>
            {phase === "uploading" ? (
              <Text as="span" variant="bodySm" tone="subdued">
                {overall}%
              </Text>
            ) : null}
            {phase !== "uploading" && (failed || invalid) ? (
              <Text as="span" variant="bodySm" tone="critical">
                {phase === "review"
                  ? t("upload.invalidCount", { count: invalid })
                  : t("upload.failedCount", { count: failed + invalid })}
              </Text>
            ) : null}
          </InlineStack>

          <InlineStack gap="200" blockAlign="center" wrap={false}>
            {phase !== "review" && queue.length > 1 ? (
              <Button variant="plain" onClick={() => setExpanded(!showList)}>
                {showList ? t("upload.hideDetails") : t("upload.showDetails")}
              </Button>
            ) : null}
            {phase === "review" ? (
              <>
                <Button variant="plain" tone="critical" onClick={onRemoveAll}>
                  {t("upload.removeAll")}
                </Button>
                <Button variant="primary" size="slim" onClick={onStart}>
                  {t("upload.startCount", { count: ready })}
                </Button>
              </>
            ) : null}
            {phase === "finished" && failed ? (
              <Button size="slim" onClick={onRetryFailed}>
                {t("upload.retryFailed")}
              </Button>
            ) : null}
            {phase === "finished" ? (
              <Button variant="plain" onClick={onRemoveAll}>
                {t("upload.clear")}
              </Button>
            ) : null}
          </InlineStack>
        </InlineStack>
        {phase === "uploading" ? (
          <Box paddingBlockStart="200">
            <ProgressBar progress={overall} size="small" tone="success" />
          </Box>
        ) : null}
      </Box>

      {/* Per-file list */}
      {showList ? (
        <div
          style={{
            maxHeight: 168,
            overflowY: "auto",
            borderTop: "var(--p-border-width-025, 1px) solid var(--p-color-border, #e3e3e3)",
          }}
        >
          {queue.map((item) => {
            const busy = WORKING.has(item.status) && item.status !== "queued";
            return (
              <Box key={item.id} paddingInline="300" paddingBlock="100">
                <InlineStack gap="200" blockAlign="center" wrap={false}>
                  <div style={{ width: 20, display: "flex", justifyContent: "center", flex: "none" }}>
                    {rowIcon(item)}
                  </div>
                  <div
                    style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    title={item.name}
                  >
                    <Text as="span" variant="bodySm">
                      {item.name}
                    </Text>
                  </div>
                  {busy ? (
                    <div style={{ width: 90, flex: "none" }}>
                      <ProgressBar progress={item.progress} size="small" tone="success" />
                    </div>
                  ) : null}
                  <Text
                    as="span"
                    variant="bodySm"
                    tone={item.status === "error" || item.status === "invalid" ? "critical" : "subdued"}
                  >
                    {statusText(item)}
                  </Text>
                  <div style={{ width: 64, textAlign: "end", flex: "none" }}>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {mb.format(item.size / (1024 * 1024))}
                    </Text>
                  </div>
                  <div style={{ width: 60, display: "flex", justifyContent: "flex-end", gap: 2, flex: "none" }}>
                    {item.status === "error" ? (
                      <Button variant="plain" size="slim" onClick={() => onRetry(item.id)}>
                        {t("upload.retry")}
                      </Button>
                    ) : null}
                    {!WORKING.has(item.status) ? (
                      <Button
                        variant="tertiary"
                        size="slim"
                        icon={XIcon}
                        accessibilityLabel={t("upload.remove", { name: item.name })}
                        onClick={() => onDismiss(item.id)}
                      />
                    ) : null}
                  </div>
                </InlineStack>
              </Box>
            );
          })}
        </div>
      ) : null}
    </Box>
  );
}
