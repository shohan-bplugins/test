import { CustomImg } from "../utils/polarisWebComponents";
import { useT } from "../i18n";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { DOCS_URL } from "../utils/docsUrl";
import "../styles/documentation.css";

// The docs site refuses to be framed (X-Frame-Options: SAMEORIGIN), so this
// page links out to it instead of embedding it.
export default function Documentation() {
  const t = useT("documentation");
  const tNav = useT("nav");

  const openDocs = (event) => {
    event?.preventDefault?.();
    window.open(DOCS_URL, "_blank", "noopener");
  };

  return (
    <>
      <AppTitleBar title={tNav("documentation")} />
      <s-box class="doc-page" padding="large-300">
        <s-stack direction="block" gap="base" alignItems="center">
          <s-box class="doc-logo">
            <CustomImg src="/docs-logo.webp" alt="" />
          </s-box>
          <s-heading>{t("title")}</s-heading>
          <s-text color="subdued">{t("description")}</s-text>
          <s-button
            variant="primary"
            icon="external"
            href={DOCS_URL}
            onClick={openDocs}
          >
            {t("open")}
          </s-button>
        </s-stack>
      </s-box>
    </>
  );
}
