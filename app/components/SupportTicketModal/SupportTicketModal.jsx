import { useEffect, useState } from "react";
import {
  Banner,
  BlockStack,
  Box,
  InlineGrid,
  TextField,
} from "@shopify/polaris";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { useFetcher } from "@remix-run/react";
import { useT } from "../../i18n";

const TICKET_ENDPOINT = "/app/api/ticket";

/**
 * Support / feature-request form, raised as an App Bridge modal so the
 * merchant never leaves the app.
 *
 * `product` and `hasPaidLicense` are not collected here — the action at
 * /app/api/ticket fills both in server-side.
 *
 * Show it with `shopify.modal.show(id)`.
 */
export default function SupportTicketModal({
  id = "supportTicketModal",
  heading,
  defaultSubject = "",
}) {
  const t = useT("support");
  const tc = useT("common");
  // Two fetchers: one GETs the store owner's name/email to prefill the form,
  // the other POSTs the ticket. Keeping them separate means a failed submit
  // doesn't discard the prefill.
  const defaultsFetcher = useFetcher();
  const submitFetcher = useFetcher();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (defaultsFetcher.state === "idle" && !defaultsFetcher.data) {
      defaultsFetcher.load(TICKET_ENDPOINT);
    }
  }, [defaultsFetcher]);

  // Prefill from the shop record, but never overwrite something the merchant
  // has already typed.
  useEffect(() => {
    const defaults = defaultsFetcher.data;
    if (!defaults) return;
    setName((current) => current || defaults.name || "");
    setEmail((current) => current || defaults.email || "");
  }, [defaultsFetcher.data]);

  // The two entry points (support vs. feature request) share this component
  // and differ only by the subject they open with.
  useEffect(() => {
    setSubject((current) => current || defaultSubject);
  }, [defaultSubject]);

  const result = submitFetcher.data;
  const submitting = submitFetcher.state !== "idle";
  const created = result?.success === true;

  // Clear the body once a ticket lands, so a second ticket starts from a blank
  // message rather than re-sending the previous one.
  useEffect(() => {
    if (created) setMessage("");
  }, [created]);

  const canSubmit =
    Boolean(name.trim() && email.trim() && subject.trim() && message.trim()) &&
    !submitting;

  const handleSubmit = () => {
    if (!canSubmit) return;
    submitFetcher.submit(
      { name, email, subject, message },
      { method: "POST", action: TICKET_ENDPOINT, encType: "application/json" },
    );
  };

  return (
    <Modal id={id}>
      {/* Polaris React, like the rest of the dashboard (it used to be the one
          block of Polaris web components on the home page). */}
      <Box padding="400">
        <BlockStack gap="400">
          {result ? (
            <Banner tone={created ? "success" : "critical"}>
              {created
                ? t("ticketCreated", { number: String(result.ticketNumber) })
                : result.message}
            </Banner>
          ) : null}

          <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
            <TextField
              label={t("name")}
              value={name}
              onChange={setName}
              placeholder={t("namePlaceholder")}
              autoComplete="name"
              requiredIndicator
              disabled={submitting}
            />
            <TextField
              type="email"
              label={t("email")}
              value={email}
              onChange={setEmail}
              placeholder={t("emailPlaceholder")}
              autoComplete="email"
              requiredIndicator
              disabled={submitting}
              helpText={t("emailDetails")}
            />
          </InlineGrid>

          <TextField
            label={t("subject")}
            value={subject}
            onChange={setSubject}
            placeholder={t("subjectPlaceholder")}
            autoComplete="off"
            requiredIndicator
            disabled={submitting}
          />

          <TextField
            label={t("message")}
            value={message}
            onChange={setMessage}
            placeholder={t("messagePlaceholder")}
            multiline={5}
            autoComplete="off"
            requiredIndicator
            disabled={submitting}
            helpText={t("messageDetails")}
          />
        </BlockStack>
      </Box>

      <TitleBar title={heading || t("contactSupport")}>
        {/* App Bridge's `shopify` global, touched inside a handler only —
            calling useAppBridge() here would throw during SSR. */}
        <button onClick={() => shopify.modal.hide(id)}>{tc("close")}</button>
        <button
          variant="primary"
          disabled={!canSubmit}
          onClick={handleSubmit}
        >
          {submitting ? t("sending") : t("createTicket")}
        </button>
      </TitleBar>
    </Modal>
  );
}
