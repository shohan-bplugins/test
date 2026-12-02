import { useMemo } from "react";
import { Banner, BlockStack, Select, Text } from "@shopify/polaris";

import { useT } from "../../i18n";
import { STOREFRONT_LOCALES } from "../../utils/storefrontStrings";
import TextInput from "../TextInput/TextInput";

/**
 * Per-language player text in the customizer: which language the password
 * screen, overlay and watermark fields are editing, and the fields themselves.
 *
 * The base text is what the merchant types with no language picked, and what
 * every shopper sees unless a translation exists (data.translations; see
 * utils/playerTranslations.js — the storefront picks exact locale, then
 * language, then base).
 */

/** "fr" -> "🇫🇷 Français", from the storefront's bundled list. */
function bundledLabel(code) {
  const l = STOREFRONT_LOCALES.find(
    (x) => x.code.toLowerCase() === String(code).toLowerCase(),
  );
  return l ? `${l.flag} ${l.name}` : null;
}

/**
 * The languages offered: the shop's published ones first (primary = base
 * text), then every other language the storefront player is translated into,
 * marked as not published yet.
 *
 * @param {{ locale: string, name: string, primary: boolean }[]} shopLocales
 *   From fetchShopLocales; empty when the read_locales scope is missing.
 */
export function usePlayerLanguages(shopLocales = []) {
  return useMemo(() => {
    const primary = shopLocales.find((l) => l.primary);
    const published = shopLocales
      .filter((l) => !l.primary)
      .map((l) => ({
        locale: l.locale,
        name: bundledLabel(l.locale) || l.name,
        published: true,
      }));
    const known = (code) =>
      code.toLowerCase() === (primary?.locale ?? "en").toLowerCase() ||
      published.some((l) => l.locale.toLowerCase() === code.toLowerCase());
    const more = STOREFRONT_LOCALES.filter((l) => !known(l.code)).map((l) => ({
      locale: l.code,
      name: bundledLabel(l.code),
      published: false,
    }));
    return {
      base: {
        locale: primary?.locale ?? null,
        name: primary
          ? bundledLabel(primary.locale) || primary.name
          : null,
      },
      languages: [...published, ...more],
    };
  }, [shopLocales]);
}

/**
 * The language switch shown at the top of each text section. `value` is the
 * locale being edited, or "" for the base text.
 */
export function PlayerLanguageSwitcher({ shopLocales, value, onChange }) {
  const t = useT("customize");
  const { base, languages } = usePlayerLanguages(shopLocales);
  const editing = languages.find((l) => l.locale === value) ?? null;

  const options = [
    {
      label: base.name
        ? t("playerText.baseNamed", { name: base.name })
        : t("playerText.base"),
      value: "",
    },
    ...languages.map((l) => ({
      label: l.published
        ? l.name
        : t("playerText.notPublished", { name: l.name }),
      value: l.locale,
    })),
  ];

  return (
    <BlockStack gap="200">
      <Select
        label={t("playerText.language")}
        helpText={t("playerText.languageHelp")}
        options={options}
        value={editing ? value : ""}
        onChange={(next) => onChange(next)}
      />
      {editing && !editing.published ? (
        <Banner tone="info">
          <p>{t("playerText.publishNote", { name: editing.name })}</p>
        </Banner>
      ) : null}
    </BlockStack>
  );
}

/**
 * A text field that edits either the base text or one language's
 * translation. In a language, the base text is the placeholder, and an empty
 * field is marked "Untranslated" on a second line under the label.
 */
export function TranslatableTextInput({
  label,
  base,
  onBaseChange,
  locale,
  translation,
  onTranslationChange,
  maxLength,
}) {
  const t = useT("customize");
  if (!locale) {
    return (
      <TextInput
        type="text"
        label={label}
        value={base}
        onChange={onBaseChange}
        maxLength={maxLength}
      />
    );
  }
  const empty = !String(translation ?? "").trim();
  return (
    <TextInput
      type="text"
      label={
        <BlockStack gap="050">
          <span>{label}</span>
          {empty ? (
            <Text as="span" variant="bodySm" tone="caution">
              {t("playerText.untranslated")}
            </Text>
          ) : null}
        </BlockStack>
      }
      value={translation ?? ""}
      placeholder={base || " "}
      onChange={onTranslationChange}
      maxLength={maxLength}
    />
  );
}
