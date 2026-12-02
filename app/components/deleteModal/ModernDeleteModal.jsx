import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { useState, useCallback, useEffect } from "react";
import {
  Box,
  BlockStack,
  InlineStack,
  Banner,
  Text,
  Icon,
  Badge,
} from "@shopify/polaris";
import { DeleteIcon } from "@shopify/polaris-icons";
import { appBridge } from "../../utils/appBridge";
import { useT } from "../../i18n";

const MODAL_ID = "modern-delete-modal";

/**
 * ModernDeleteModal - delete confirmation, built entirely from Polaris web
 * components inside an App Bridge <ui-modal>.
 *
 * @param {boolean} open - Whether the modal is open
 * @param {function} onClose - Callback to close the modal
 * @param {function} onConfirm - Callback to trigger the deletion
 * @param {Array} selectedItems - Array of video objects to delete
 * @param {boolean} isBulk - Whether this is a bulk deletion
 */
export default function ModernDeleteModal({
  open,
  onClose,
  onConfirm,
  selectedItems = [],
  isBulk = false,
}) {
  const t = useT("videos");
  const tc = useT("common");
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset when the modal closes.
  useEffect(() => {
    if (open) return;
    setIsDeleting(false);
  }, [open]);

  const handleConfirm = useCallback(() => {
    setIsDeleting(true);
    onConfirm();
  }, [onConfirm]);

  const itemCount = isBulk ? selectedItems.length : 1;
  const canDelete = !isDeleting;

  // The dialog is an App Bridge <ui-modal>, shown and hidden imperatively by
  // id. The `open` prop stays the source of truth, so callers are unchanged.
  useEffect(() => {
    // Guarded: this runs at hydration, when `window.shopify` may not exist yet.
    // An unguarded reference here threw a ReferenceError inside <Await>, which
    // is why the whole videos page died before anything rendered.
    const bridge = appBridge();
    if (!bridge) return;
    if (open) bridge.modal.show(MODAL_ID);
    else bridge.modal.hide(MODAL_ID);
  }, [open]);

  // Esc and the dialog's own close button never route through onClose, so
  // without this `open` would stay true and the modal could not reopen.
  useEffect(() => {
    const el = document.getElementById(MODAL_ID);
    if (!el) return;
    el.addEventListener("hide", onClose);
    return () => el.removeEventListener("hide", onClose);
  }, [onClose]);

  const firstNames = selectedItems
    .slice(0, 3)
    .map((i) => i.title || t("delete.untitled"))
    .join(", ");
  const summary = isBulk
    ? selectedItems.length > 3
      ? t("delete.summaryMore", {
          names: firstNames,
          count: selectedItems.length - 3,
        })
      : firstNames
    : selectedItems[0]?.title || t("list.untitledPlayer");

  return (
    <Modal id={MODAL_ID}>
      {/* The two <button>s are App Bridge's own API for declaring a modal's
          actions — TitleBar takes plain buttons, not components. */}
      <TitleBar
        title={isBulk ? t("delete.titleBulk") : t("delete.titleSingle")}
      >
        <button
          variant="primary"
          tone="critical"
          onClick={handleConfirm}
          disabled={canDelete ? undefined : true}
        >
          {isDeleting
            ? t("delete.deleting")
            : isBulk
              ? t("delete.confirmBulk")
              : t("delete.confirmSingle")}
        </button>
        <button onClick={onClose} disabled={isDeleting ? true : undefined}>
          {tc("cancel")}
        </button>
      </TitleBar>

      <Box padding="400">
        <BlockStack gap="400">
          <Banner tone="warning" title={t("delete.permanentTitle")}>
            <Text as="p">{t("delete.permanentBody")}</Text>
          </Banner>

          {/* What is about to be deleted. */}
          <Box
            padding="400"
            borderRadius="200"
            background="bg-surface-secondary"
          >
            <InlineStack align="space-between" blockAlign="center" gap="400">
              <InlineStack blockAlign="center" gap="300">
                <Icon source={DeleteIcon} tone="critical" />
                <BlockStack gap="0">
                  <Text fontWeight="bold" as="span">
                    {t("delete.selected", { count: itemCount })}
                  </Text>
                  <Text tone="subdued" as="span">
                    {summary}
                  </Text>
                </BlockStack>
              </InlineStack>
              {isDeleting && <Badge tone="critical">{t("delete.badge")}</Badge>}
            </InlineStack>
          </Box>

          <Text as="p">
            {t.rich(isBulk ? "delete.warningBulk" : "delete.warningSingle", {
              b: (c) => (
                <Text fontWeight="bold" as="span">
                  {c}
                </Text>
              ),
            })}
          </Text>
        </BlockStack>
      </Box>
    </Modal>
  );
}
