import { useState } from "react";
import {
  Box,
  Text,
  BlockStack,
  Collapsible,
  Link,
  Icon,
} from "@shopify/polaris";
import { ChevronDownIcon, ChevronUpIcon } from "@shopify/polaris-icons";
import { useT } from "../../i18n";

const SUPPORT_EMAIL = "support@bplugins.com";

// Question / answer pairs are message keys in the "faq" namespace (q1/a1 …).
const FAQS = [1, 2, 3, 4, 5, 6, 7, 8];

const FaqSection = () => {
  const t = useT("faq");
  const [openIndex, setOpenIndex] = useState(null);

  return (
    <Box as="section" id="vp-faq" aria-label={t("sectionLabel")}>
      <BlockStack gap="400">
        <BlockStack gap="200">
          <Text as="h2" variant="headingMd" fontWeight="bold">
            {t("title")}
          </Text>
          <Text tone="subdued" as="p">
            {t("subtitle")}
          </Text>
        </BlockStack>

        <BlockStack gap="300">
          {FAQS.map((n, i) => {
            const open = openIndex === i;
            const panelId = `vp-faq-panel-${i}`;
            return (
              <Box
                key={n}
                padding="400"
                borderRadius="300"
                background="bg-surface"
                shadow="100"
              >
                {/* A native <button>: Enter/Space and focus come for free, and
                    .vp-faq-toggle draws a Polaris focus ring on :focus-visible
                    (keyboard only), so mouse clicks don't leave a ring behind. */}
                <button
                  type="button"
                  className="vp-faq-toggle"
                  onClick={() => setOpenIndex(open ? null : i)}
                  aria-expanded={open}
                  aria-controls={panelId}
                >
                  <span className="vp-faq-question">
                    <Text fontWeight="bold" as="span">
                      {t(`q${n}`)}
                    </Text>
                  </span>
                  <span className="vp-faq-chevron" aria-hidden="true">
                    <Icon
                      source={open ? ChevronUpIcon : ChevronDownIcon}
                      tone="subdued"
                    />
                  </span>
                </button>

                <Collapsible
                  id={panelId}
                  open={open}
                  transition={{ duration: "150ms", timingFunction: "ease" }}
                >
                  <Box paddingBlockStart="300">
                    <Text tone="subdued" as="p">
                      {t.rich(
                        `a${n}`,
                        {
                          link: (c) => (
                            <Link url={`mailto:${SUPPORT_EMAIL}`}>{c}</Link>
                          ),
                        },
                        { email: SUPPORT_EMAIL },
                      )}
                    </Text>
                  </Box>
                </Collapsible>
              </Box>
            );
          })}
        </BlockStack>
      </BlockStack>
    </Box>
  );
};

export default FaqSection;
