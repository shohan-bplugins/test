import { useLoaderData, useNavigate, useNavigation } from "@remix-run/react";
import { CustomBox } from "../utils/polarisWebComponents";
import React, { useEffect, useState } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { fetchAppSubscription } from "../utils/shopInfo.server";
import { syncSubscriptionState } from "../utils/planSync.server";
import { planTitle } from "../utils/planLimits";
import { useLocale, useT } from "../i18n";
import "../styles/variables.css";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);

  const url = new URL(request.url);
  // Shopify charge ids are numeric; anything else is rejected before it is
  // turned into a gid.
  const rawChargeId = url.searchParams.get("charge_id");
  const charge_id = /^\d+$/.test(rawChargeId || "") ? rawChargeId : null;

  try {
    let appCharge;

    if (charge_id) {
      // GraphQL (App Store requirement 2.2.4), returned in the REST
      // recurring_application_charge shape the code below already reads.
      appCharge = await fetchAppSubscription(admin, charge_id);
      if (!appCharge) {
        throw new Error(
          `Subscription ${charge_id} not found for ${session.shop}`,
        );
      }
      // return { appCharge };
      const charge = await prisma.Charges.findMany({
        where: { chargeId: charge_id },
      });
      // return { charge, name: "Md Shohanur Rahman", charge_id };

      let createCharge = [];

      const user = await prisma.Users.findMany({
        where: { shop: session.shop },
      });

      if (!charge[0]) {
        createCharge = await prisma.Charges.create({
          data: {
            shop: session.shop,
            name: appCharge.name,
            price: appCharge.price,
            status: appCharge.status,
            cradit: 0,
            activated_on: appCharge?.created_at,
            trial_days: `${appCharge?.trial_days}`,
            cancelled_on: null,
            billing_on: appCharge?.created_at,
            planId: "",
            chargeId: charge_id,
          },
        });
        await prisma.Users.update({
          where: {
            id: user[0].id,
          },
          data: {
            chargeId: charge_id,
          },
        });
      }

      // Same helper the cancel paths use, so activation and cancellation write
      // the same columns. Replaces a hardcoded if/else on "Pro" / "Pro Plus"
      // that granted nothing at all for any other plan name, and that set
      // `cardits` without ever writing `planId` — so the user's plan and their
      // credits could disagree.
      await syncSubscriptionState({
        shop: session.shop,
        status: appCharge?.status,
        planName: appCharge?.name,
        chargeId: charge_id,
        occurredAt: appCharge?.updated_at,
      });
    }

    return { appCharge: appCharge, charge_id };
  } catch (error) {
    console.error("Error fetching Billing:", error);
    throw error;
  }
};
export const action = async ({ request }) => {
  // Authentication
  const { admin } = await authenticate.admin(request);

  return null;
};
const REDIRECT_SECONDS = 6;
const REDIRECT_TO = "/app/pricing";

const SuccessBilling = () => {
  const loaderData = useLoaderData();
  const navigate = useNavigate();
  const nav = useNavigation();
  const t = useT("billing");
  const tPlans = useT("plans");
  const tc = useT("common");
  const locale = useLocale();

  const charge = loaderData?.appCharge;
  // charge.name is the plan's identifier; only its display title is translated.
  const planName = charge?.name ? planTitle({ name: charge.name }, tPlans) : "";
  const planPrice = charge?.price;
  const formattedPrice = (() => {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: charge?.currency || "USD",
      }).format(Number(planPrice) || 0);
    } catch {
      return `$${planPrice}`;
    }
  })();

  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const [autoRedirect, setAutoRedirect] = useState(true);

  // Countdown that auto-forwards to the Pricing page, the way most external
  // payment providers bounce you back after a successful charge.
  useEffect(() => {
    if (!autoRedirect) return undefined;
    if (secondsLeft <= 0) {
      navigate(REDIRECT_TO);
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, autoRedirect, navigate]);

  const progress = ((REDIRECT_SECONDS - secondsLeft) / REDIRECT_SECONDS) * 100;

  if (nav.state === "loading") {
    return (
      <s-box class="sb-center">
        <s-spinner accessibilityLabel={tc("loading")} size="large" />
      </s-box>
    );
  }

  return (
    <s-box class="sb-center">
      <s-box
        class="sb-card"
        border="base"
        borderRadius="base"
        padding="large-100"
      >
        {/* Animated success badge — bespoke motion, no Polaris equivalent. */}
        <s-box class="sb-badge">
          <s-text class="sb-ring" aria-hidden="true" />
          <s-box class="sb-disc">
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                className="sb-check"
                d="M5 12.5 10 17l9-10"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </s-box>
        </s-box>

        <s-stack direction="block" gap="small-300" alignItems="center">
          <s-heading class="sb-title">{t("upgradeSuccessful")}</s-heading>

          <s-text color="subdued">
            {planName
              ? t("planActive", { plan: planName })
              : t("upgradeActive")}
          </s-text>

          {planName && planPrice ? (
            <s-text color="subdued">
              {t(
                charge?.interval === "ANNUAL" ? "planPriceYearly" : "planPrice",
                { plan: planName, price: formattedPrice },
              )}
            </s-text>
          ) : null}

          <s-stack
            direction="inline"
            gap="small-300"
            justifyContent="center"
            alignItems="center"
          >
            <s-button variant="primary" onClick={() => navigate(REDIRECT_TO)}>
              {t("goToPricingNow")}
            </s-button>
            <s-button onClick={() => navigate("/app")}>
              {t("goToDashboard")}
            </s-button>
          </s-stack>

          {autoRedirect ? (
            <>
              <s-text color="subdued">
                {t.rich(
                  "redirectingIn",
                  { b: (c) => <s-text type="strong">{c}</s-text> },
                  { seconds: secondsLeft },
                )}
              </s-text>
              {/* Plain divs: an inline style object is dropped on an s-*
                  element, and the fill width has to be inline. */}
              <s-box class="sb-track">
                <CustomBox
                  className="sb-fill"
                  style={{ width: `${progress}%` }}
                />
              </s-box>
              <s-button
                variant="tertiary"
                onClick={() => setAutoRedirect(false)}
              >
                {t("cancelAutoRedirect")}
              </s-button>
            </>
          ) : (
            <s-text color="subdued">{t("autoRedirectCancelled")}</s-text>
          )}
        </s-stack>
      </s-box>
    </s-box>
  );
};

export default SuccessBilling;
