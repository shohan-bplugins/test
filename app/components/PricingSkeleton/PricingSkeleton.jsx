import {
  BlockStack,
  Box,
  Card,
  Divider,
  InlineGrid,
  InlineStack,
  Layout,
  Page,
  SkeletonBodyText,
  SkeletonDisplayText,
} from "@shopify/polaris";

// A plain grey bar of a given size, for the bits Polaris' skeletons don't
// cover (buttons, badges, the billing toggle).
const Bar = ({ width, height = "28px", radius = "200" }) => (
  <Box
    background="bg-fill-tertiary"
    borderRadius={radius}
    minHeight={height}
    width={width}
  />
);

/**
 * Placeholder for the Pricing page, shaped like the real one (current-plan
 * card with its details row, the Monthly/Yearly toggle, three plan cards) so
 * nothing jumps when the data lands. Shown by app.jsx while the pricing
 * loader runs, since that loader waits on Shopify billing calls. Its styles
 * (pricing.css) are linked by app.jsx.
 */
export default function PricingSkeleton() {
  return (
    <Page>
      <Layout>
        {/* Current plan */}
        <Layout.Section>
          <Card padding="400">
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="200">
                  <Box width="110px">
                    <SkeletonBodyText lines={1} />
                  </Box>
                  <InlineStack gap="200" blockAlign="center">
                    <Box width="140px">
                      <SkeletonDisplayText size="small" />
                    </Box>
                    <Bar width="56px" height="20px" radius="full" />
                    <Bar width="56px" height="20px" radius="full" />
                  </InlineStack>
                </BlockStack>
                <Bar width="150px" />
              </InlineStack>
              <Divider />
              <InlineGrid columns={{ xs: 2, md: 4 }} gap="400">
                {[0, 1, 2, 3].map((i) => (
                  <BlockStack key={i} gap="200">
                    <Box width="70px">
                      <SkeletonBodyText lines={1} />
                    </Box>
                    <Box width="110px">
                      <SkeletonBodyText lines={1} />
                    </Box>
                  </BlockStack>
                ))}
              </InlineGrid>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Monthly / Yearly toggle */}
        <Layout.Section>
          <InlineStack align="center" blockAlign="center" gap="300">
            <Bar width="160px" />
            <Bar width="96px" height="20px" radius="full" />
          </InlineStack>
        </Layout.Section>

        {/* Plan cards */}
        <Layout.Section>
          <div className="vp-pricing-grid">
            {[0, 1, 2].map((i) => (
              <Card key={i}>
                <div className="vp-plan-card">
                  <BlockStack gap="400">
                    <InlineStack align="space-between" blockAlign="center">
                      <Box width="90px">
                        <SkeletonDisplayText size="small" />
                      </Box>
                      <Bar width="90px" height="20px" radius="full" />
                    </InlineStack>
                    <SkeletonBodyText lines={2} />
                    <Box width="120px">
                      <SkeletonDisplayText size="medium" />
                    </Box>
                    <Divider />
                    <SkeletonBodyText lines={5} />
                  </BlockStack>
                  <div className="vp-plan-card-action">
                    <Bar width="100%" height="32px" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
