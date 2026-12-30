import { json } from "@remix-run/node";
import {
  Link,
  Outlet,
  useLoaderData,
  useRouteError,
  useLocation,
  useNavigation,
} from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { useTrackNavHistory } from "../utils/useGoBack";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import variablesStyles from "../styles/variables.css?url";
import themeOverrides from "../styles/theme-overrides.css?url";
// Linked here, not imported from the Pricing route: a real <link> in the
// document head is loaded before the page paints, so neither Pricing nor its
// navigation skeleton (shown from this layout) flashes up unstyled. Every
// selector in it is scoped to pricing-only class names.
import pricingStyles from "../styles/pricing.css?url";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { FREE_PLAN_NAME, FREE_PLAN_CREDITS } from "../utils/planLimits";
import { hasChosenPlan, verifyShopPlan } from "../utils/planSync.server";
import { useEffect } from "react";
import PricingSkeleton from "../components/PricingSkeleton/PricingSkeleton";
import TopToastHost from "../components/TopToast/TopToast";
import { I18nProvider, usePolarisTranslations, useT } from "../i18n";
import {
  catalogFor,
  languageChoice,
  localeCookieHeaders,
  polarisTranslationsFor,
  resolveAdminLocale,
} from "../i18n/i18n.server";

// Pages reachable before a plan is chosen (lower-case, no trailing slash).
const PLAN_GATE_ALLOWED_PATHS = new Set(["/app/pricing", "/app/successbilling"]);

export const links = () => [
  { rel: "stylesheet", href: variablesStyles },
  { rel: "stylesheet", href: polarisStyles },
  { rel: "stylesheet", href: themeOverrides },
  { rel: "stylesheet", href: pricingStyles },
];

export const loader = async ({ request }) => {
  const startedAt = Date.now();
  const { admin, session, redirect } = await authenticate.admin(request);
  const authMs = Date.now() - startedAt;

  const shop = session.shop;

  // This loader runs on EVERY admin page, so its cost lands in the TTFB of all
  // of them.
  //
  // On every app open: is the shop's charge approved and still ACTIVE? If not,
  // the stored plan is corrected (see verifyShopPlan). The check reads the
  // shop's row, so when it reports a chosen plan there is nothing left to look
  // up. Anything else (new shop, no plan yet, plan just corrected, Shopify not
  // answering) is settled from the database below.
  const check = await verifyShopPlan(admin, shop);
  const existing =
    Boolean(check.planId) ||
    (await prisma.users.findUnique({ where: { shop }, select: { id: true } }));

  if (!existing) {
    const freePlan = await prisma.plans.findFirst({
      where: { name: FREE_PLAN_NAME },
    });
    await prisma.users.create({
      // `?? FREE_PLAN_CREDITS` so a missing catalogue row cannot write a null
      // allowance, which every limit check would then read as 0 players.
      data: { shop, cardits: freePlan?.cradit ?? FREE_PLAN_CREDITS },
    });
    // The check above had no row to correct; run it again now there is one.
    await verifyShopPlan(admin, shop, { force: true });
  }

  // First-run gate: until the shop has chosen a plan (Free, or a paid plan
  // whose charge Shopify reports as approved and active), every page except
  // pricing — and the billing return page that completes a purchase —
  // redirects to pricing.
  const planChosen = Boolean(check.planId) || (await hasChosenPlan(shop));
  const path = new URL(request.url).pathname.replace(/\/+$/, "").toLowerCase();
  if (!planChosen && !PLAN_GATE_ALLOWED_PATHS.has(path)) {
    throw redirect("/app/pricing");
  }

  // LOADER_TIMINGS=1: how much of a slow first open is this server. When these
  // are small but the reported TTFB is not, the time went to redirects and the
  // network before the request got here.
  if (process.env.LOADER_TIMINGS === "1") {
    console.log(
      `[timing] ${path} auth=${authMs}ms layout=${Date.now() - startedAt}ms`,
    );
  }

  /*
   * The merchant's admin language, for every page below this layout. Only a
   * non-English catalog is sent: English is bundled with the app. Cookies
   * remember ?locale= / ?lang= for requests that don't carry them (see
   * resolveAdminLocale).
   */
  const locale = resolveAdminLocale(request);
  const headers = new Headers();
  for (const cookie of localeCookieHeaders(request)) {
    headers.append("Set-Cookie", cookie);
  }

  return json(
    {
      locale,
      messages: locale === "en" ? null : catalogFor(locale),
      polaris: polarisTranslationsFor(locale),
      languageChoice: languageChoice(request),
      apiKey: process.env.SHOPIFY_API_KEY || "",
      shop,
      planChosen,
    },
    { headers },
  );
};

export default function App() {
  const { locale, messages, polaris, languageChoice, ...rest } =
    useLoaderData();
  return (
    <I18nProvider
      locale={locale}
      messages={messages}
      polaris={polaris}
      choice={languageChoice}
    >
      <AppLayout {...rest} />
    </I18nProvider>
  );
}

function AppLayout({ apiKey, shop, planChosen }) {
  const t = useT("nav");
  // Polaris React's own strings follow the dashboard's language; null keeps
  // AppProvider's bundled English.
  const polarisI18n = usePolarisTranslations();

  // Real-user Core Web Vitals for every admin route. Client-only, and imported
  // lazily so web-vitals never lands in the server bundle or blocks first paint.
  useEffect(() => {
    import("../utils/webVitals.client").then((m) => m.startWebVitals());
  }, []);

  // Crisp live chat, admin pages only. Loaded here rather than in root.jsx so
  // it never appears on the storefront-facing embed/proxy routes. The guard
  // keeps client-side navigation (and dev HMR) from injecting it twice.
  //
  // The widget is ~100 KB of third-party JS that nobody needs in the first
  // seconds, so it starts only after the page has fully loaded and the browser
  // is idle (at most 5 s later). That keeps it off LCP, and out of the way of
  // the first clicks (INP).
  useEffect(() => {
    // A flag rather than `window.$crisp`: other components may queue Crisp
    // commands (e.g. Onboarding hiding the bubble) before this runs.
    if (window.__vpCrispInit) return undefined;
    window.__vpCrispInit = true;
    window.$crisp = window.$crisp || [];
    window.CRISP_WEBSITE_ID = "e9e3fe6a-6052-4c62-9d27-3c2d73a2c277";
    if (shop) window.$crisp.push(["set", "session:data", [[["shop", shop]]]]);

    const inject = () => {
      if (document.getElementById("crisp-loader")) return;
      const s = document.createElement("script");
      s.id = "crisp-loader";
      s.src = "https://client.crisp.chat/l.js";
      s.async = true;
      document.head.appendChild(s);
      // Reserves room under each page for the bubble (theme-overrides.css).
      document.documentElement.classList.add("vp-chat");
    };
    const whenIdle = () => {
      if (window.requestIdleCallback) {
        window.requestIdleCallback(inject, { timeout: 5000 });
      } else {
        window.setTimeout(inject, 2000);
      }
    };
    // No cleanup: injection is global and one-time (guarded by the flag), so
    // a remount must not cancel a pending load listener.
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
    return undefined;
  }, [shop]);

  const navigation = useNavigation();
  const location = useLocation();
  // Feeds the back buttons (utils/useGoBack) the in-app page history.
  useTrackNavHistory();
  const loading =
    navigation.state === "loading" || navigation.state === "submitting";
  // Arriving at Pricing from another page: its loader waits on Shopify
  // billing calls, so show the page's skeleton instead of leaving the old
  // page up. A reload of Pricing itself (after a plan action) keeps the real
  // page so its buttons can show their own loading state.
  const showPricingSkeleton =
    navigation.state === "loading" &&
    navigation.location?.pathname === "/app/pricing" &&
    location.pathname !== "/app/pricing";

  // The admin's own loading bar (App Bridge), shown above the app frame
  // during navigations and form submits. Pages stay interactive meanwhile;
  // content areas show their own skeletons where data streams in.
  useEffect(() => {
    if (typeof window === "undefined" || !window.shopify?.loading) return;
    window.shopify.loading(loading);
  }, [loading]);

  return (
    <AppProvider
      isEmbeddedApp
      apiKey={apiKey}
      {...(polarisI18n ? { i18n: polarisI18n } : {})}
    >
      {/* Until a plan is chosen, pricing is the only page — so it is the only
          menu entry too (the loader redirects everything else there). */}
      {planChosen ? (
        <ui-nav-menu>
          <Link to="/app" rel="home">
            {t("home")}
          </Link>
          <Link to="/app/videos">{t("videos")}</Link>
          <Link to="/app/product-video">{t("productVideo")}</Link>
          <Link to="/app/analytics">{t("analytics")}</Link>
          <Link to="/app/documentation">{t("documentation")}</Link>
          <Link to="/app/setup">{t("setup")}</Link>
          <Link to="/app/pricing">{t("pricing")}</Link>
        </ui-nav-menu>
      ) : (
        <ui-nav-menu>
          <Link to="/app/pricing" rel="home">
            {t("pricing")}
          </Link>
        </ui-nav-menu>
      )}
      {showPricingSkeleton ? <PricingSkeleton /> : <Outlet />}
      <TopToastHost />
    </AppProvider>
  );
}

// Shopify needs Remix to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
