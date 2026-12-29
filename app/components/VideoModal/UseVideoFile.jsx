import { useRef, useState } from "react";
import { BlockStack, Box, Button, InlineStack, Text } from "@shopify/polaris";
import { appFetch } from "./cloudPickers";
import { MAX_VIDEO_BYTES, uploadVideoToShopify, validateVideo, VIDEO_TYPES } from "./useShopifyUploads";
import { useT } from "../../i18n";

/**
 * Shown for a selected Instagram video that has no file of its own:
 * upload the original file, and it plays in ours, with every control. The
 * file goes to the store's Shopify Files; title and cover stay.
 */
export default function UseVideoFile({ libraryId, onDone }) {
  const t = useT("media");
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const busy = progress !== null;

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be chosen again after an error
    if (!file) return;
    if (validateVideo(file)) {
      setError(t("instagram.file.invalid", { size: MAX_VIDEO_BYTES / 1024 ** 3 }));
      return;
    }
    setError(null);
    setProgress(0);
    try {
      const { fileId } = await uploadVideoToShopify(file, {
        onStage: (s) => setProgress(s.progress),
      });
      const { items } = await appFetch("/app/api/instagram", { intent: "file", id: libraryId, fileId });
      onDone(items[0]);
    } catch (err) {
      console.error("[instagram file]", err);
      setError(t("instagram.file.failed"));
    } finally {
      setProgress(null);
    }
  };

  return (
    <Box paddingInline="300" paddingBlockEnd="300">
      <Box padding="300" background="bg-surface-secondary" borderRadius="200">
        <InlineStack gap="300" align="space-between" blockAlign="center">
          <div style={{ flex: "1 1 260px" }}>
            <BlockStack gap="050">
              <Text as="p">{t("instagram.file.note")}</Text>
              {error ? (
                <Text as="p" tone="critical">
                  {error}
                </Text>
              ) : null}
            </BlockStack>
          </div>
          <Button onClick={() => input.current?.click()} disabled={busy}>
            {busy
              ? t("instagram.file.uploading", { percent: Math.round(progress) })
              : t("instagram.file.use")}
          </Button>
        </InlineStack>
        <input
          ref={input}
          type="file"
          accept={VIDEO_TYPES.join(",")}
          onChange={upload}
          hidden
          aria-hidden="true"
          tabIndex={-1}
        />
      </Box>
    </Box>
  );
}
