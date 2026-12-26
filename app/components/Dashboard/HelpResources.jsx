import { useState } from "react";
import {
  Box,
  Text,
  Button,
  InlineStack,
  BlockStack,
  InlineGrid,
  Avatar,
  Collapsible,
  VideoThumbnail,
  ButtonGroup,
} from "@shopify/polaris";
import { ChevronUpIcon, ChevronDownIcon } from "@shopify/polaris-icons";
import { ICONS } from "./StatusCards";
import { useT } from "../../i18n";
import { showToast } from "../../utils/toast";
import { DOCS_URL } from "../../utils/docsUrl";

const SUPPORT_EMAIL = "support@bplugins.com";
const REVIEW_URL =
  "https://apps.shopify.com/video-player-by-bplugins#modal-show=ReviewListingModal";

const HelpResources = ({ onOpenTicket, onOpenVideo }) => {
  const t = useT("home");
  const [open, setOpen] = useState(true);
  const [emailCopied, setEmailCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      showToast(t("help.emailCopied"));
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2000);
    } catch {
      showToast(t("help.copyFailed", { email: SUPPORT_EMAIL }), {
        isError: true,
      });
    }
  };

  const quickLinks = [
    {
      label: t("help.viewDocs"),
      icon: ICONS.docs,
      onClick: () => window.open(DOCS_URL, "_blank", "noopener"),
    },
    {
      label: t("help.writeReview"),
      icon: ICONS.review,
      onClick: () => window.open(REVIEW_URL, "_blank", "noopener"),
    },
    {
      label: t("help.requestFeature"),
      icon: ICONS.feature,
      // The subject prefix stays English: it lands in the bPlugins team's
      // ticket queue, not in the merchant's UI.
      onClick: () => onOpenTicket("feature", "Feature request: "),
    },
    { label: t("help.videoTutorials"), icon: ICONS.tutorials, onClick: onOpenVideo },
  ];

  return (
    <Box as="section" aria-label={t("help.sectionLabel")}>
      <BlockStack gap="400">
        <InlineStack align="space-between" blockAlign="center">
          <Text as="h2" variant="headingMd" fontWeight="bold">
            {t("help.title")}
          </Text>
        </InlineStack>

        <Collapsible
          id="vp-help-body"
          open={open}
          transition={{ duration: "150ms", timingFunction: "ease" }}
        >
          <InlineGrid columns={{ xs: 1, md: "3fr 1fr 1fr" }} gap="400">
            {/* Support */}
            <Box
              padding="400"
              borderRadius="300"
              background="bg-surface"
              shadow="100"
              minHeight="100%"
            >
              {/* The three cards stretch to the tallest in the row (the video
                  one), so the buttons used to sit right under the copy with
                  dead space beneath them. This column pushes them to the card
                  footer instead. BlockStack has no height prop, hence the div. */}
              <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <BlockStack gap="400">
                  <InlineStack gap="300" blockAlign="center" wrap={false}>
                    <Avatar initials="ST" alt={t("help.supportTeam")} size="md" />
                    <BlockStack gap="0">
                      <Text fontWeight="bold" as="span">
                        {t("help.supportTeam")}
                      </Text>
                      <Text tone="subdued" as="span">
                        {t("help.customerSuccess")}
                      </Text>
                    </BlockStack>
                  </InlineStack>
                  <Text tone="subdued" as="p">
                    {t("help.supportBody")}
                  </Text>
                </BlockStack>
                <div
                  style={{
                    marginBlockStart: "auto",
                    paddingBlockStart: "var(--p-space-400)",
                  }}
                >
                  <ButtonGroup>
                    <Button
                      variant="primary"
                      icon={emailCopied ? ICONS.copied : ICONS.email}
                      onClick={copyEmail}
                    >
                      {emailCopied ? t("help.copied") : t("help.emailSupport")}
                    </Button>
                    <Button
                      variant="secondary"
                      icon={ICONS.support}
                      onClick={() => onOpenTicket("support", "")}
                    >
                      {t("help.contactSupport")}
                    </Button>
                  </ButtonGroup>
                </div>
              </div>
            </Box>

            {/* Quick links */}
            <Box
              padding="400"
              borderRadius="300"
              background="bg-surface"
              shadow="100"
            >
              <BlockStack gap="200">
                {quickLinks.map((link) => (
                  <Button
                    key={link.label}
                    icon={link.icon}
                    url={link.href}
                    onClick={link.onClick}
                    textAlign="start"
                  >
                    {link.label}
                  </Button>
                ))}
              </BlockStack>
            </Box>

            {/* Overview video */}
            <Box
              padding="400"
              borderRadius="300"
              background="bg-surface"
              shadow="100"
            >
              <BlockStack gap="400">
                <Text fontWeight="bold" as="span">
                  {t("help.watchTutorial")}
                </Text>
                <VideoThumbnail
                  videoLength={141}
                  thumbnailUrl="/Video_Player_by_bPlugins_thumbnail.png"
                  onClick={onOpenVideo}
                  accessibilityLabel={t("help.playOverview")}
                />
              </BlockStack>
            </Box>
          </InlineGrid>
        </Collapsible>
      </BlockStack>
    </Box>
  );
};

export default HelpResources;
