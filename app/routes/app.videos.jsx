import {
  Page,
  Box,
  Text,
  BlockStack,
  InlineStack,
  Spinner,
  Badge,
  Banner,
} from "@shopify/polaris";
import { useCallback, useEffect, useState } from "react";

import {
  isRouteErrorResponse,
  useActionData,
  useLoaderData,
  useNavigation,
  useRouteError,
  useSubmit,
  useSearchParams,
} from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { ClientOnly } from "remix-utils/client-only";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import "../styles/plyr.css";
import "../styles/styles.css";
import "../styles/MultipleVideoItems.css";
import { loader as handleIndexLoader } from "./pages/index/loader";
import { action as handleIndexAction } from "./pages/index/action";
import { VideoList } from "./pages/index/components/VideoList";
import {
  CustomButton,
  CustomBox,
  flag,
  useGo,
} from "../utils/polarisWebComponents";
import { resolvePlan, planUsage } from "../utils/planLimits";
import { appBridge } from "../utils/appBridge";
import { useT } from "../i18n";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { showToast } from "../utils/toast";

export const loader = handleIndexLoader;

export const action = handleIndexAction;

export default function Index() {
  const t = useT("videos");
  const tc = useT("common");
  const tn = useT("nav");
  // New players get the same default titles as the product page's creator.
  const tCreator = useT("playerCreator");
  const nav = useNavigation();
  const submit = useSubmit();
  const actionData = useActionData();
  const loaderData = useLoaderData();
  const [searchParams, setSearchParams] = useSearchParams();
  const isLoading =
    (["loading", "submitting"].includes(nav.state) &&
      nav.formMethod === "POST") ||
    nav.formMethod === "PUT" ||
    nav.formMethod === "DELETE";

  const go = useGo();
  const [active, setActive] = useState(false);

  // The create-player dialog is an App Bridge <ui-modal>, which is shown and
  // hidden imperatively by id. `active` stays the source of truth so every
  // existing caller (toggleModal, handleClose, the ?action=new deep link)
  // keeps working unchanged.
  useEffect(() => {
    const bridge = appBridge();
    if (!bridge) return;
    if (active) bridge.modal.show("create-player-modal");
    else bridge.modal.hide("create-player-modal");
  }, [active]);

  // Esc and the dialog's own close button never route through handleClose, so
  // without this `active` would stay true and the modal could not reopen.
  useEffect(() => {
    const el = document.getElementById("create-player-modal");
    if (!el) return;
    const onHide = () => setActive(false);
    el.addEventListener("hide", onHide);
    return () => el.removeEventListener("hide", onHide);
  }, []);

  useEffect(() => {
    if (searchParams.get("action") === "new") {
      setActive(true);
      // Remove the search param so it doesn't re-trigger on refresh
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [loading, setLoading] = useState(false);
  const [selectedPlayerType, setSelectedPlayerType] = useState("single");

  // Shared resolver — same plan, credits and limit the dashboard shows. The
  // magic `> 5` this replaced was the Free allowance hardcoded in four files.
  const currentPlan = resolvePlan({
    plans: loaderData?.allPlans || [],
    user: loaderData?.user || actionData?.user,
  });

  const playerCount = loaderData?.totalAllVideos ?? loaderData?.videos?.length;
  const usage = planUsage(playerCount, currentPlan);

  const isPremium = currentPlan.isPaid;
  const isAtPlayerLimit = usage.atLimit;

  const toggleModal = useCallback(() => {
    setActive((active) => !active);
    setSelectedPlayerType("single");
  }, []);

  const handleCreatePlayer = useCallback(() => {
    const isSingle = selectedPlayerType === "single";
    const submitData = {
      id: "052020",
      title: isSingle
        ? tCreator("defaultTitleSingle")
        : tCreator("defaultTitleMultiple"),
      url: "",
      videoType: "html5",
      poster: "",
      playerType: selectedPlayerType,
    };
    if (!isSingle) {
      submitData.items = JSON.stringify([{ video: "", poster: "" }]);
    }
    submit(submitData, { replace: true, method: "POST" });
    setLoading(true);
    setActive(false);
  }, [selectedPlayerType, submit, tCreator]);

  useEffect(() => {
    // A failed create (limit reached, server error) returns here instead of
    // redirecting. Without this the "Creating…" state stuck forever and the
    // merchant saw nothing.
    if (actionData?.error) {
      setLoading(false);
      showToast(actionData.error, { isError: true });
    }
  }, [actionData]);

  const handleClose = () => setActive(false);

  // The two player-type cards differ only in copy, icon and the Pro badge.
  const PLAYER_TYPES = [
    {
      value: "single",
      title: t("type.single.title"),
      label: t("type.single.label"),
      description: t("type.single.description"),
      icon: (
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <polygon
            points="10,8.5 16,12 10,15.5"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      ),
    },
    {
      value: "multiple",
      title: t("type.multiple.title"),
      label: t("type.multiple.label"),
      description: t("type.multiple.description"),
      pro: false,
      icon: (
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="2" y="3" width="8" height="7" rx="1" />
          <rect x="14" y="3" width="8" height="7" rx="1" />
          <rect x="2" y="14" width="8" height="7" rx="1" />
          <rect x="14" y="14" width="8" height="7" rx="1" />
        </svg>
      ),
    },
  ];

  return (
    <Page>
      <AppTitleBar title={tn("videos")}>
        <CustomButton variant="primary" onClick={toggleModal}>
          {t("addNewPlayer")}
        </CustomButton>
      </AppTitleBar>
      <ClientOnly
        fallback={
          <CustomBox className="vp-videos-loading">
            <Spinner
              accessibilityLabel={t("loadingPlayers")}
              size="large"
            />
          </CustomBox>
        }
      >
        {() => (
          <>
            <Box as="section" aria-label={t("playersRegion")}>
              <VideoList
                isLoading={isLoading}
                videos={loaderData?.videos}
                paginationInfo={loaderData?.paginationInfo}
                submit={submit}
                nav={nav}
                toggleModal={toggleModal}
              />
            </Box>
          </>
        )}
      </ClientOnly>
      {/* Create-New-Player dialog on App Bridge's <ui-modal> (the primitive
          SupportTicketModal and the Dashboard video modals already use), rather
          than Polaris React's Modal wrapped in a <Frame>. */}
      <Modal id="create-player-modal" variant="base">
        <TitleBar title={t("create.title")}>
          <CustomButton
            variant="primary"
            onClick={() => {
              if (isAtPlayerLimit) return;
              handleCreatePlayer();
            }}
            disabled={isAtPlayerLimit || loading ? true : undefined}
          >
            {loading ? t("create.creating") : tc("next")}
          </CustomButton>
          <CustomButton
            onClick={handleClose}
            disabled={loading ? true : undefined}
          >
            {tc("cancel")}
          </CustomButton>
        </TitleBar>

        <Box padding="400">
          {isAtPlayerLimit ? (
            <BlockStack gap="400">
              <Banner
                tone="critical"
                title={t("create.limitTitle", { count: usage.max })}
              >
                <Text as="p">{t("create.limitBody")}</Text>
                <Box paddingBlockStart="400">
                  <s-button
                    variant="primary"
                    href="/app/pricing"
                    onClick={go("/app/pricing")}
                    loading={flag(isLoading)}
                  >
                    {tc("upgrade")}
                  </s-button>
                </Box>
              </Banner>
            </BlockStack>
          ) : (
            <BlockStack gap="400">
              <Text as="p" fontWeight="bold">
                {t("create.chooseType")}
              </Text>

              {/* s-clickable, not <CustomBox onClick>: the original cards exposed no
                  role, were not focusable and could not be activated from the
                  keyboard, so the player type could not be chosen without a
                  mouse.

                  The two cards were near-identical blocks of markup; they are
                  one data-driven map now. Only the radio indicator and the
                  illustrations stay hand-rolled — Polaris has no icon for
                  either, and the radio is a CSS-only affordance. */}
              <BlockStack gap="300">
                {PLAYER_TYPES.map((type) => {
                  const selected = selectedPlayerType === type.value;
                  return (
                    <CustomBox
                      key={type.value}
                      role="button"
                      tabIndex={0}
                      aria-label={type.label}
                      aria-pressed={selected ? "true" : "false"}
                      onClick={() => setSelectedPlayerType(type.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedPlayerType(type.value);
                        }
                      }}
                      className={`pts-option${selected ? " selected" : ""}`}
                    >
                      <InlineStack gap="300" blockAlign="start" wrap={false}>
                        <CustomBox className="pts-radio">
                          <CustomBox className="pts-radio-dot" />
                        </CustomBox>
                        <CustomBox style={{ flexGrow: 1 }}>
                          <BlockStack gap="500">
                            <InlineStack gap="300" blockAlign="center">
                              <Text as="span" fontWeight="bold">
                                {type.title}
                              </Text>
                              {type.pro && !isPremium && (
                                <Badge tone="info">{tc("pro")}</Badge>
                              )}
                            </InlineStack>
                            <Text as="p" tone="subdued">
                              {type.description}
                            </Text>
                          </BlockStack>
                        </CustomBox>
                        <CustomBox className="pts-option-icon">
                          {type.icon}
                        </CustomBox>
                      </InlineStack>
                    </CustomBox>
                  );
                })}
              </BlockStack>
            </BlockStack>
          )}
        </Box>
      </Modal>

    </Page>
  );
}

/**
 * Keeps a failure on this page inside this page.
 *
 * app.jsx's boundary is Shopify's `boundary.error()`, which handles thrown
 * Responses and re-throws everything else — so before this existed, one bad
 * value in the list or a loader hiccup escaped to the root and replaced the
 * entire embedded app with Remix's default error page.
 *
 * Thrown Responses still go to Shopify's helper untouched: that is how the
 * 401/410 re-authorize handshake reaches App Bridge, and swallowing it here
 * would leave the app unable to recover an expired session.
 */
export function ErrorBoundary() {
  const error = useRouteError();
  const t = useT("videos");
  const tn = useT("nav");

  if (isRouteErrorResponse(error)) {
    return boundary.error(error);
  }

  const message =
    error instanceof Error
      ? error.message
      : String(error ?? t("error.unknown"));

  return (
    <Page>
      <AppTitleBar title={tn("videos")} />
      <Box paddingBlockStart="400">
        <Banner
          tone="critical"
          title={t("error.title")}
          action={{
            content: t("error.reload"),
            onAction: () => window.location.reload(),
          }}
        >
          <BlockStack gap="200">
            <Text as="p">{t("error.body")}</Text>
            <Text as="p" breakWord>
              <code>{message}</code>
            </Text>
          </BlockStack>
        </Banner>
      </Box>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
