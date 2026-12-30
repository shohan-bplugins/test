import {
  useActionData,
  useLoaderData,
  useNavigation,
  useNavigate,
  useSubmit,
} from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Button,
  Divider,
  Icon,
  Banner,
  ButtonGroup,
  InlineGrid,
  Box,
} from "@shopify/polaris";
import { ArrowLeftIcon, CheckIcon } from "@shopify/polaris-icons";
import React, { useEffect, useState } from "react";
import "../components/PageHeader/PageHeader.css";
import { useGoBack } from "../utils/useGoBack";
import { flag } from "../utils/polarisWebComponents";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  fetchAppSubscription,
  fetchShopProfile,
  isTestCharge,
} from "../utils/shopInfo.server";
import {
  chooseFreePlan,
  syncSubscriptionState,
  withVerifiedPlan,
} from "../utils/planSync.server";
import {
  BILLING_INTERVALS,
  YEARLY_FREE_MONTHS,
  creditLabel,
  planTitle,
  planUsage,
  resolvePlan,
  yearlyPrice,
} from "../utils/planLimits";
import { useLocale, useT } from "../i18n";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { getServerT } from "../i18n/i18n.server";
import stylesUrl from "../styles/styles.css?url";

// As <link>s rather than side-effect imports, so Remix loads them before the
// page renders on navigation instead of injecting them afterwards (which
// showed the page unstyled for a moment). pricing.css is linked by app.jsx.
export const links = () => [{ rel: "stylesheet", href: stylesUrl }];

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  try {
    // The shop's plan and charges, confirmed against Shopify billing.
    const [account, allPlans, webhookCall, videoCount] = await Promise.all([
      withVerifiedPlan(admin, session.shop, () =>
        Promise.all([
          prisma.Users.findMany({ where: { shop: session.shop } }),
          prisma.Charges.findMany({ where: { shop: session.shop } }),
        ]),
      ),
      prisma.plans.findMany({ orderBy: { price: "asc" } }),
      prisma.webhookCall.findUnique({ where: { shop: session.shop } }),
      // Players in use, for the current-plan summary.
      prisma.video.count({ where: { shop: session.shop } }),
    ]);
    const [user, charge] = account.user;

    if (!webhookCall?.called) {
      // GraphQL, not REST /shop.json (App Store requirement 2.2.4). Non-critical:
      // this only feeds the SwipeOne analytics ping below, so null is fine.
      const shopProfile = await fetchShopProfile(admin);
      const shopData = shopProfile ? { shop: shopProfile } : null;

      fetch(
        "https://integrations-api.swipeone.com/webhooks/apps/generic-webhooks/68f1d267d1a678d9726d5287",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            {
              type: "app.visit_pricing_page",
              app_name: "video-player",
              app_full_name: "Video Player by bPlugins",
              app_slug: "video-player-by-bplugins",
              success: true,
              shop: session?.shop,
              user_id: session?.id,
              data: {
                name: shopData?.shop?.shop_owner || "",
                email: shopData?.shop?.email || "",
                country_name: shopData?.shop?.country_name || "",
                address1: shopData?.shop?.address1 || "",
                address2: shopData?.shop?.address2 || "",
                phone: shopData?.shop?.phone || null,
                created_at: shopData?.shop?.created_at || "",
                domain: shopData?.shop?.domain || session.shop,
                myshopify_domain: shopData?.shop?.myshopify_domain || "",
                plan_display_name: shopData?.shop?.plan_display_name || "",
              },
              id: session?.id,
              created: new Date().toISOString().slice(0, 19).replace("T", " "),
              objects: {
                user: {
                  email: shopData?.shop?.email,
                },
              },
            },
          ]),
        },
      );

      await prisma.webhookCall.upsert({
        where: { shop: session.shop },
        update: { called: true, calledAt: new Date() },
        create: {
          shop: session.shop,
          called: true,
        },
      });
    }

    let subscription = [];

    if (user[0]?.chargeId) {
      // Same REST-shaped object the page already reads
      // (plan.recurring_application_charge), now fetched over GraphQL.
      const liveCharge = await fetchAppSubscription(admin, user[0].chargeId);
      if (liveCharge)
        subscription = { recurring_application_charge: liveCharge };
    }

    return { allPlans, user, plan: subscription, charge, videoCount };
  } catch (error) {
    console.error("Error fetching plans:", error);
    throw error;
  }
};

export const action = async ({ request }) => {
  const { admin, session, redirect } = await authenticate.admin(request);
  const body = await request.formData();
  const t = getServerT(request, "pricing");
  try {
    const user = await prisma.Users.findMany({
      where: { shop: session.shop },
    });
    const charge = await prisma.Charges.findMany({
      where: { shop: session.shop },
    });

    if (user.length === 0) {
      return { error: t("errors.userNotFound") };
    }

    // Update user planId

    let response;

    // First-run gate: choosing Free is recorded straight away (no charge).
    if (request.method === "POST" && body.get("intent") === "choose-free") {
      const result = await chooseFreePlan(admin, session.shop);
      if (!result.ok) {
        const tBilling = getServerT(request, "billing");
        return {
          error: result.errorKey ? tBilling(result.errorKey) : result.error,
        };
      }
      return redirect("/app");
    }

    if (request.method === "POST") {
      // Only the plan id is taken from the form. Name, price, currency and
      // trial come from the Plans catalogue, so an edited form can't buy a
      // plan at a made-up price.
      const planId = String(body.get("id") || "");
      const plan = /^[a-f0-9]{24}$/i.test(planId)
        ? await prisma.Plans.findUnique({ where: { id: planId } })
        : null;
      if (!plan) {
        return { error: t("errors.planNotFound") };
      }

      // Billing period is the only other thing the form chooses; the yearly
      // amount is computed here from the catalogue price, never posted.
      const yearly = body.get("interval") === BILLING_INTERVALS.yearly;
      const amount = yearly ? yearlyPrice(plan.price) : Number(plan.price);

      // planId is NOT written here. Recording the plan before the merchant
      // approves the charge let an abandoned checkout count as a paid plan;
      // it is written once Shopify reports the charge ACTIVE (SuccessBilling,
      // the subscriptions webhook, or verifyShopPlan on the next app open).

      // Real charge unless this is a Partner development store or
      // SHOPIFY_BILLING_TEST says otherwise (see isTestCharge).
      const testCharge = isTestCharge(await fetchShopProfile(admin));
      const appHandle =
        process.env.SHOPIFY_APP_HANDLE || "video-player-by-bplugins";

      // Create new subscription
      response = await admin.graphql(
        `#graphql
        mutation AppSubscriptionCreate($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!, $trialDays: Int, $test: Boolean) {
          appSubscriptionCreate(name: $name, returnUrl: $returnUrl, lineItems: $lineItems, trialDays: $trialDays, test: $test) {
            userErrors {
              field
              message
            }
            appSubscription {
              id
            }
            confirmationUrl
          }
        }`,
        {
          variables: {
            name: plan.name,
            returnUrl: `https://admin.shopify.com/store/${session.shop.split(".")[0]}/apps/${appHandle}/app/SuccessBilling`,
            lineItems: [
              {
                plan: {
                  appRecurringPricingDetails: {
                    price: {
                      amount,
                      currencyCode: plan.currencyCode,
                    },
                    interval: yearly
                      ? BILLING_INTERVALS.yearly
                      : BILLING_INTERVALS.monthly,
                  },
                },
              },
            ],
            trialDays: Number(plan.trial_days) || 0,
            test: testCharge,
          },
        },
      );

      const data = await response.json();

      // The charge confirmation page lives on admin.shopify.com, which sends
      // X-Frame-Options: deny — loading it inside the app's iframe fails with
      // "Refused to display 'https://admin.shopify.com/' in a frame". It has to
      // be a TOP-level navigation, and `redirect(..., { target: "_top" })` is
      // the only reliable way to get one: it answers this POST with the
      // App Bridge reauthorize-url header, and App Bridge — which sits outside
      // the iframe — performs the navigation. Doing it client-side instead
      // (`window.top.location = confirmationUrl`) is what used to run here, and
      // a cross-origin top navigation issued after an async round trip has no
      // user activation left to spend, so the browser refuses it.
      const confirmationUrl =
        data?.data?.appSubscriptionCreate?.confirmationUrl;

      if (confirmationUrl) {
        return redirect(confirmationUrl, { target: "_top" });
      }

      return { data, charges: charge, user: user };
    } else if (request.method === "PUT") {
      // Cancel existing subscription
      const appSubscriptionResponse = await admin.graphql(
        `#graphql
        mutation AppSubscriptionCancel($id: ID!) {
          appSubscriptionCancel(id: $id) {
            userErrors {
              field
              message
            }
            appSubscription {
              id
              status
            }
          }
        }`,
        {
          variables: {
            id: `gid://shopify/AppSubscription/${user[0]?.chargeId}`,
          },
        },
      );
      const appSubscription = await appSubscriptionResponse.json(); // Single json call

      // Error Handling — checked BEFORE the local rows are touched. This used
      // to run last, so a cancel that Shopify rejected still downgraded the
      // shop's credits locally and left it paying for a plan the app no longer
      // granted.
      if (
        appSubscription?.errors ||
        (appSubscription?.data &&
          appSubscription?.data?.appSubscriptionCancel?.userErrors?.length > 0)
      ) {
        return {
          error: t("errors.operationFailed"),
          details: appSubscription.errors || appSubscription.data.userErrors,
        };
      }

      // Same helper the app_subscriptions/update webhook uses, so an in-app
      // cancel and one made from the Shopify admin leave identical rows. It
      // clears planId and chargeId as well as cardits — the code here used to
      // write only cardits, leaving planId on the paid plan and chargeId
      // pointing at a cancelled charge that every loader kept re-fetching.
      const cancelled =
        appSubscription?.data?.appSubscriptionCancel?.appSubscription;

      await syncSubscriptionState({
        shop: session.shop,
        status: cancelled?.status || "CANCELLED",
        chargeId: cancelled?.id || user[0]?.chargeId,
      });

      return { data: appSubscription };
    }

    const data = await response.json();

    return { data, charges: charge, user: user };
  } catch (error) {
    console.error("Error fetching:", error);
    throw error;
  }
  // Authentication
};

const SubscriptionBtn = () => {
  const submit = useSubmit();
  const nav = useNavigation();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const loaderData = useLoaderData();
  const actionData = useActionData();
  const [loading, setLoading] = useState(false);
  const t = useT("pricing");
  const tPlans = useT("plans");
  const tc = useT("common");
  const tNav = useT("nav");
  const locale = useLocale();
  // Catalogue prices are numbers in the plan's billing currency.
  const formatPrice = (price, currency) => {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency || "USD",
      }).format(Number(price) || 0);
    } catch {
      return `$${price}`;
    }
  };

  const isLoading =
    (["loading", "submitting"].includes(nav.state) &&
      nav.formMethod === "POST") ||
    nav.formMethod === "PUT" ||
    nav.formMethod === "DELETE";

  const plan = loaderData.plan;
  const plans = loaderData.allPlans;
  const pageLoading = nav.state == "loading";

  // Only the id and billing period are posted; the action prices the plan
  // from the catalogue.
  const startSub = (plan) =>
    submit(
      { id: plan.id, interval: BILLING_INTERVALS[period] },
      { replace: true, method: "POST" },
    );

  const cancelSubscription = () => {
    if (canCancel) {
      submit(
        { name: "Md Shohanur Rahman" },
        { replace: true, method: "PUT" }, // optional: verify how encoding is being handled
      );
    }
  };

  // Current-plan summary shown in the banner. Resolved the same way as every
  // other page: the live Shopify subscription wins, then the stored plan, then
  // stored credits, then Free. This used to read the subscription alone, so a
  // failed REST lookup showed a paying merchant as Free here while the
  // dashboard still showed their real plan.
  const charge = plan?.recurring_application_charge;
  const currentPlan = resolvePlan({
    plans: plans || [],
    user: loaderData?.user?.[0],
    subscription: charge,
  });
  const isActivePaid = currentPlan.isPaid;
  // Cancelling needs a live charge to cancel. `isActivePaid` can be true from
  // stored credits alone (e.g. the REST lookup failed), which is right for the
  // plan label but must not enable a cancel that has nothing to act on.
  const canCancel = charge?.status === "active" && Number(charge?.price) > 0;
  // No plan chosen yet (first run): nothing is "current", Free gets a button,
  // and there is nowhere to go back to.
  const planChosen = Boolean(loaderData?.user?.[0]?.planId);
  const chooseFree = () =>
    submit({ intent: "choose-free" }, { replace: true, method: "POST" });
  const currentPlanName = planTitle(currentPlan, tPlans);

  // ── Current-plan details ────────────────────────────────────────────────
  const usage = planUsage(loaderData?.videoCount, currentPlan, tPlans);
  const formatDate = (value) => {
    const d = value ? new Date(value) : null;
    if (!d || Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(d);
  };
  const liveCharge = canCancel ? charge : null;
  const chargeYearly = liveCharge?.interval === BILLING_INTERVALS.yearly;
  // Trial end = subscription start + trial days; only shown while it's ahead.
  const trialEnd =
    liveCharge && Number(liveCharge.trial_days) > 0 && liveCharge.created_at
      ? new Date(
          new Date(liveCharge.created_at).getTime() +
            Number(liveCharge.trial_days) * 86400000,
        )
      : null;
  const inTrial = Boolean(trialEnd && trialEnd.getTime() > Date.now());
  const planDetails = planChosen
    ? [
        {
          label: t("details.price"),
          value: liveCharge
            ? `${formatPrice(liveCharge.price, liveCharge.currency)} ${
                chargeYearly ? t("perYear") : t("perMonth")
              }`
            : t("details.free"),
        },
        { label: t("details.players"), value: usage.label },
        // Billing dates only exist for a live paid charge; Free shows none
        // rather than a row of dashes.
        ...(liveCharge
          ? [
              inTrial
                ? { label: t("details.trialEnds"), value: formatDate(trialEnd) }
                : {
                    label: t("details.nextBilling"),
                    value: formatDate(liveCharge.billing_on) || "—",
                  },
              {
                label: t("details.since"),
                value: formatDate(liveCharge.created_at) || "—",
              },
            ]
          : []),
      ]
    : [];

  // ── Billing period ──────────────────────────────────────────────────────
  // A merchant already on a yearly charge opens on Yearly.
  const currentInterval =
    canCancel && charge?.interval === BILLING_INTERVALS.yearly
      ? "yearly"
      : "monthly";
  const [period, setPeriod] = useState(currentInterval);
  const isYearly = period === "yearly";

  // ── Which plans to show ─────────────────────────────────────────────────
  // Every plan is always shown; only the order changes. Current plan first,
  // then the one most worth moving to (Free -> Pro, Pro -> Pro Plus,
  // Pro Plus -> Pro), then the rest. On first run nothing is current, so the
  // catalogue order (cheapest first) is kept.
  const NEXT_PLAN = { free: "pro", pro: "pro plus", "pro plus": "pro" };
  const norm = (name) =>
    String(name || "")
      .trim()
      .toLowerCase();
  const currentItem = planChosen
    ? plans?.find((p) => norm(p.name) === norm(currentPlan.name))
    : null;
  const nextName = NEXT_PLAN[norm(currentItem?.name)];
  const nextItem =
    plans?.find((p) => norm(p.name) === nextName) ||
    // Unknown catalogue names: the next plan up in price, else the one below.
    plans?.find((p) => Number(p.price) > Number(currentItem?.price)) ||
    [...(plans || [])]
      .reverse()
      .find(
        (p) =>
          p !== currentItem && Number(p.price) < Number(currentItem?.price),
      );
  const orderedPlans = currentItem
    ? [
        currentItem,
        ...(nextItem ? [nextItem] : []),
        ...plans.filter((p) => p !== currentItem && p !== nextItem),
      ]
    : plans || [];
  const currentPlanNote = currentPlan.isPaid
    ? t("currentPlanNotePaid", {
        limit: creditLabel(currentPlan.credits, tPlans),
      })
    : t("currentPlanNoteFree");

  return (
    <Page>
      <AppTitleBar title={tNav("pricing")} help={planChosen}>
        {/* First run only: skip the plan cards and start on Free in one
            click, from the title bar where it's always visible. */}
        {!planChosen && (
          <button onClick={chooseFree} disabled={flag(isLoading)}>
            {t("continueWithFree")}
          </button>
        )}
      </AppTitleBar>

      <Layout>
        <Layout.Section>
          <Card padding="400">
            <InlineStack align="space-between" blockAlign="center" wrap={false}>
              <InlineStack gap="400" blockAlign="center">
                {planChosen && (
                  <Button
                    icon={ArrowLeftIcon}
                    onClick={goBack}
                    accessibilityLabel={tc("back")}
                    disabled={pageLoading}
                    variant="tertiary"
                  />
                )}

                {planChosen ? (
                  <BlockStack gap="100">
                    <Text variant="bodySm" tone="subdued">
                      {t("yourCurrentPlan")}
                    </Text>
                    <InlineStack gap="200" blockAlign="center">
                      <Text variant="headingLg" as="h2">
                        {currentPlanName}
                      </Text>
                      {liveCharge && (
                        <Badge tone={inTrial ? "info" : "success"}>
                          {inTrial ? t("details.trial") : t("active")}
                        </Badge>
                      )}
                      {liveCharge && (
                        <Badge>
                          {chargeYearly
                            ? t("period.yearly")
                            : t("period.monthly")}
                        </Badge>
                      )}
                      {liveCharge?.test && (
                        <Badge tone="attention">{t("details.test")}</Badge>
                      )}
                    </InlineStack>
                    <Text variant="bodySm" tone="subdued">
                      {currentPlanNote}
                    </Text>
                  </BlockStack>
                ) : (
                  <BlockStack gap="100">
                    <Text variant="headingMd" as="h2">
                      {t("chooseHeading")}
                    </Text>
                    <Text variant="bodySm" tone="subdued">
                      {t("chooseSubheading")}
                    </Text>
                  </BlockStack>
                )}
              </InlineStack>

              {planChosen && (
                <Button
                  tone="critical"
                  disabled={flag(!canCancel || isLoading)}
                  loading={flag(isLoading)}
                  onClick={() => cancelSubscription()}
                >
                  {t("cancelSubscription")}
                </Button>
              )}
            </InlineStack>
            {planDetails.length > 0 && (
              <Box paddingBlockStart="400">
                <BlockStack gap="400">
                  <Divider />
                  <InlineGrid columns={{ xs: 2, md: 4 }} gap="400">
                    {planDetails.map((d) => (
                      <BlockStack key={d.label} gap="100">
                        <Text variant="bodySm" tone="subdued">
                          {d.label}
                        </Text>
                        <Text variant="bodyMd" fontWeight="semibold">
                          {d.value}
                        </Text>
                      </BlockStack>
                    ))}
                  </InlineGrid>
                </BlockStack>
              </Box>
            )}
          </Card>
        </Layout.Section>

        {actionData?.error && (
          <Layout.Section>
            <Banner tone="critical">{actionData.error}</Banner>
          </Layout.Section>
        )}

        <Layout.Section>
          <InlineStack align="center" blockAlign="center" gap="300">
            <ButtonGroup variant="segmented">
              <Button pressed={!isYearly} onClick={() => setPeriod("monthly")}>
                {t("period.monthly")}
              </Button>
              <Button pressed={isYearly} onClick={() => setPeriod("yearly")}>
                {t("period.yearly")}
              </Button>
            </ButtonGroup>
            <Badge tone="success">
              {t("period.save", { count: YEARLY_FREE_MONTHS })}
            </Badge>
          </InlineStack>
        </Layout.Section>

        <Layout.Section>
          <div className="vp-pricing-grid">
            {orderedPlans?.map((plan_item, index) => {
              const isCurrentPlan =
                planChosen && plan_item?.name === currentPlan.name;
              const isPaidItem = Number(plan_item?.price) > 0;
              // Same plan on the other billing period: offered as a switch,
              // not shown as the active one.
              const isActive =
                isCurrentPlan &&
                (!isPaidItem || !canCancel || period === currentInterval);
              const isSwitch = isCurrentPlan && !isActive;
              const isPopular = plan_item?.name === "Pro";
              const showRibbon = isPopular && !isActive;

              return (
                <Card
                  key={index}
                  background={isActive ? "bg-surface-success" : "bg-surface"}
                >
                  <div className="vp-plan-card">
                    <BlockStack gap="400">
                      {showRibbon && (
                        <InlineStack>
                          <Badge tone="success">{t("mostPopular")}</Badge>
                        </InlineStack>
                      )}
                      <InlineStack align="space-between" blockAlign="center">
                        <Text variant="headingMd">
                          {planTitle(plan_item, tPlans)}
                        </Text>
                        {isActive || isSwitch ? (
                          <Badge tone="success">{t("active")}</Badge>
                        ) : plan_item?.price > 0 ? (
                          <Badge tone="info">
                            {t("trialBadge", { count: 7 })}
                          </Badge>
                        ) : null}
                      </InlineStack>

                      <Text variant="bodyMd" tone="subdued">
                        {plan_item?.description}
                      </Text>

                      {isYearly && isPaidItem ? (
                        <BlockStack gap="100">
                          <InlineStack gap="200" blockAlign="baseline">
                            <Text variant="headingLg">
                              {formatPrice(
                                yearlyPrice(plan_item.price),
                                plan_item?.currencyCode,
                              )}
                            </Text>
                            <Text variant="bodyMd" tone="subdued">
                              {t("perYear")}
                            </Text>
                            <Text
                              variant="bodySm"
                              tone="subdued"
                              textDecorationLine="line-through"
                            >
                              {formatPrice(
                                Number(plan_item.price) * 12,
                                plan_item?.currencyCode,
                              )}
                            </Text>
                          </InlineStack>
                          <Text variant="bodySm" tone="success">
                            {t("billedYearly", {
                              price: formatPrice(
                                yearlyPrice(plan_item.price) / 12,
                                plan_item?.currencyCode,
                              ),
                            })}
                          </Text>
                        </BlockStack>
                      ) : (
                        <InlineStack gap="100" blockAlign="baseline">
                          <Text variant="headingLg">
                            {formatPrice(
                              plan_item?.price,
                              plan_item?.currencyCode,
                            )}
                          </Text>
                          <Text variant="bodyMd" tone="subdued">
                            {t("perMonth")}
                          </Text>
                        </InlineStack>
                      )}

                      <Divider />

                      <BlockStack gap="200" inlineAlign="start">
                        {plan_item?.features?.map((feature, fIndex) => (
                          <InlineStack
                            gap="200"
                            align="start"
                            blockAlign="start"
                            wrap={false}
                            key={fIndex}
                          >
                            <Icon source={CheckIcon} tone="success" />
                            <Text variant="bodyMd" as="span">
                              {feature}
                            </Text>
                          </InlineStack>
                        ))}
                      </BlockStack>
                    </BlockStack>

                    {/* Pinned to the bottom of the card so every plan's CTA lines
                    up, however many features the plan lists. */}
                    <div className="vp-plan-card-action">
                      {isActive ? (
                        <Button icon={CheckIcon} disabled fullWidth>
                          {t("currentPlan")}
                        </Button>
                      ) : plan_item?.price > 0 ? (
                        <Button
                          variant="primary"
                          onClick={() => startSub(plan_item)}
                          disabled={flag(isLoading)}
                          loading={flag(isLoading)}
                          fullWidth
                        >
                          {/* First run: make the trial explicit, so a paid
                          plan can't be mistaken for the Free one. */}
                          {isSwitch
                            ? isYearly
                              ? t("period.switchToYearly")
                              : t("period.switchToMonthly")
                            : planChosen
                              ? Number(plan_item.price) >
                                Number(currentItem?.price ?? 0)
                                ? tc("upgrade")
                                : t("choosePlan", {
                                    plan: planTitle(plan_item, tPlans),
                                  })
                              : Number(plan_item?.trial_days) > 0
                                ? t("startTrial", {
                                    count: Number(plan_item.trial_days),
                                  })
                                : plan_item?.title
                                  ? t("choosePlan", {
                                      plan: planTitle(plan_item, tPlans),
                                    })
                                  : t("choosePlanGeneric")}
                        </Button>
                      ) : !planChosen ? (
                        <Button
                          onClick={chooseFree}
                          disabled={flag(isLoading)}
                          loading={flag(isLoading)}
                          fullWidth
                        >
                          {t("startWithFree")}
                        </Button>
                      ) : (
                        <Button disabled fullWidth>
                          {t("included")}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </Layout.Section>
      </Layout>
    </Page>
  );
};

export default SubscriptionBtn;
