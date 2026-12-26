import { useState } from "react";
import { useLocation, useNavigate } from "@remix-run/react";
import SupportTicketModal from "../SupportTicketModal/SupportTicketModal";
import { useT } from "../../i18n";
import { DOCS_URL } from "../../utils/docsUrl";

// External destinations. Change these in one place.
const CHANGELOG_URL = "https://bplugins.com/changelog/";
const COMMUNITY_URL = "https://www.facebook.com/groups/bplugins";
const REVIEW_URL =
  "https://apps.shopify.com/video-player-by-bplugins#modal-show=ReviewListingModal";

const TICKET_MODAL_ID = "helpMenuTicketModal";
// Id of the FAQ section on Home (Dashboard/FaqSection.jsx).
const FAQ_ID = "vp-faq";

/**
 * The page's Shopify admin title bar (App Bridge <ui-title-bar>), with a
 * "Help ▾" menu added after the page's own actions: changelog, community,
 * docs, FAQ, feature request, support, review.
 *
 * Use this instead of a bare <ui-title-bar> on every admin page. A page may
 * only have one title bar, so the help menu can't live in the layout.
 * The admin renders the menu itself: plain text items, Shopify's styling.
 *
 *   <AppTitleBar title="Videos">
 *     <button variant="primary" onClick={…}>Add player</button>
 *   </AppTitleBar>
 *
 * `help={false}` leaves the menu out (Pricing before a plan is chosen, when
 * the in-app destinations would only redirect back to Pricing).
 *
 * `breadcrumb={{ label, to }}` shows the parent page before the title in the
 * admin's title bar ("Videos › Player Settings") for pages that sit under
 * another one.
 */
export default function AppTitleBar({
  title,
  help = true,
  breadcrumb,
  children,
}) {
  const t = useT("helpMenu");
  const navigate = useNavigate();
  const location = useLocation();
  const [ticket, setTicket] = useState({ intent: "support", subject: "" });

  const openExternal = (url) => window.open(url, "_blank", "noopener");

  const openTicket = (intent, subject) => {
    setTicket({ intent, subject });
    window.shopify?.modal?.show(TICKET_MODAL_ID);
  };

  const goToFaq = () => {
    const scroll = () => {
      const el = document.getElementById(FAQ_ID);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      return Boolean(el);
    };
    if (location.pathname === "/app" && scroll()) return;
    navigate("/app");
    // Home renders after its loader; retry briefly until the section exists.
    let tries = 0;
    const timer = setInterval(() => {
      if (scroll() || ++tries > 30) clearInterval(timer);
    }, 100);
  };

  const items = [
    // { key: "changelog", onClick: () => openExternal(CHANGELOG_URL) },
    // { key: "community", onClick: () => openExternal(COMMUNITY_URL) },
    { key: "documentation", onClick: () => openExternal(DOCS_URL) },
    { key: "faq", onClick: goToFaq },
    {
      key: "requestFeature",
      // The subject prefix stays English: it lands in the bPlugins team's
      // ticket queue, not in the merchant's UI.
      onClick: () => openTicket("feature", "Feature request: "),
    },
    { key: "contactSupport", onClick: () => openTicket("support", "") },
    { key: "writeReview", onClick: () => openExternal(REVIEW_URL) },
  ];

  return (
    <>
      <ui-title-bar title={title}>
        {/* A button, not <a href>: App Bridge loads a link's href in the
            app frame as a fresh page, without the embedded app's shop /
            host / session token, so the app answered with its login page.
            Remix's navigate stays in the app like the rest of the admin. */}
        {breadcrumb && (
          <button variant="breadcrumb" onClick={() => navigate(breadcrumb.to)}>
            {breadcrumb.label}
          </button>
        )}
        {children}
        {help && (
          <section label={t("button")}>
            {items.map((item) => (
              <button key={item.key} onClick={item.onClick}>
                {t(`item.${item.key}`)}
              </button>
            ))}
          </section>
        )}
      </ui-title-bar>

      {/* Always mounted; raised via shopify.modal.show(TICKET_MODAL_ID). */}
      {help && (
        <SupportTicketModal
          id={TICKET_MODAL_ID}
          heading={
            ticket.intent === "feature"
              ? t("item.requestFeature")
              : t("item.contactSupport")
          }
          defaultSubject={ticket.subject}
        />
      )}
    </>
  );
}
