/**
 * BannerSettings — the "Banner" panel on the customize page (single players).
 *
 * One switch turns the player into a video banner: the video plays muted and
 * looping behind a small label, a heading, a line of text and an optional
 * button, with the player's shoppable product cards under the text. Off by
 * default, so a player looks exactly as before until the merchant turns it on.
 *
 * `banner` is the full normalised object from utils/bannerSettings.js and
 * `onChange` receives the next full object.
 */
import { BlockStack, Button, ButtonGroup, Divider, InlineGrid, Text } from "@shopify/polaris";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import ColorController from "../ColorController/ColorController";
import RangeSlider from "../RangeSlider/RangeSlider";
import TextInput from "../TextInput/TextInput";
import SelectInput from "../SelectInput/SelectInput";
import { SHOP_CARD_STYLES } from "../../utils/shoppable";

/**
 * @param {object}   props
 * @param {object}   props.banner       full banner settings
 * @param {Function} props.onChange     receives the next banner settings
 * @param {boolean}  props.hasProducts  the player has shoppable products
 * @param {boolean}  props.popupOn      the player's popup / lightbox is on
 * @param {string}   props.cardStyle    shoppable.cardStyle (shared with Shoppable video)
 * @param {Function} props.onCardStyleChange  receives the new card style
 */
export default function BannerSettings({
  banner,
  onChange,
  hasProducts = false,
  popupOn = false,
  cardStyle = "card",
  onCardStyleChange,
}) {
  const t = useT("customize");
  const set = (key, value) => onChange({ ...banner, [key]: value });
  const setButton = (key, value) =>
    onChange({ ...banner, button: { ...banner.button, [key]: value } });
  const setControl = (key, value) =>
    onChange({ ...banner, controls: { ...banner.controls, [key]: value } });
  const c = banner.controls;
  const anyButton = c.sound || c.play || c.fullscreen;

  return (
    <BlockStack gap="400">
      <Text as="p" tone="subdued">
        {t("banner.intro")}
      </Text>

      <ToggleControl
        label={t("banner.enable")}
        details={popupOn ? t("banner.popupNote") : ""}
        value={banner.enabled}
        onChange={(v) => set("enabled", v)}
      />

      {banner.enabled && (
        <>
          <Divider />

          {/* Text */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("banner.text")}
            </Text>
            <TextInput
              label={t("banner.eyebrow")}
              value={banner.eyebrow}
              maxLength={60}
              placeholder={t("banner.eyebrowPlaceholder")}
              onChange={(v) => set("eyebrow", v)}
            />
            <TextInput
              label={t("banner.title")}
              value={banner.title}
              maxLength={120}
              placeholder={t("banner.titlePlaceholder")}
              onChange={(v) => set("title", v)}
            />
            <TextInput
              label={t("banner.body")}
              value={banner.body}
              maxLength={300}
              multiline={2}
              placeholder={t("banner.bodyPlaceholder")}
              onChange={(v) => set("body", v)}
            />
            <BlockStack gap="150">
              <Text as="p" variant="bodyMd">
                {t("banner.align")}
              </Text>
              <ButtonGroup variant="segmented" fullWidth>
                {["left", "center", "right"].map((v) => (
                  <Button key={v} pressed={banner.align === v} onClick={() => set("align", v)}>
                    {t(`popup.align.${v}`)}
                  </Button>
                ))}
              </ButtonGroup>
            </BlockStack>
            <ColorController
              label={t("banner.textColor")}
              value={banner.textColor}
              onChange={(v) => set("textColor", v)}
            />
          </BlockStack>

          <Divider />

          {/* Button */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("banner.button")}
            </Text>
            <Text as="p" variant="bodySm" tone="subdued">
              {t("banner.buttonHelp")}
            </Text>
            <TextInput
              label={t("popup.cta.text")}
              value={banner.button.text}
              maxLength={40}
              onChange={(v) => setButton("text", v)}
            />
            <TextInput
              label={t("popup.cta.url")}
              value={banner.button.url}
              placeholder="/collections/all"
              onChange={(v) => setButton("url", v)}
            />
            <ToggleControl
              label={t("popup.cta.newTab")}
              value={banner.button.newTab}
              onChange={(v) => setButton("newTab", v)}
            />
            <InlineGrid columns={2} gap="300">
              <ColorController
                label={t("banner.buttonBg")}
                value={banner.button.bg}
                onChange={(v) => setButton("bg", v)}
              />
              <ColorController
                label={t("banner.buttonColor")}
                value={banner.button.color}
                onChange={(v) => setButton("color", v)}
              />
            </InlineGrid>
          </BlockStack>

          <Divider />

          {/* Products */}
          <ToggleControl
            label={t("banner.showProducts")}
            details={hasProducts ? t("banner.showProductsHelp") : t("banner.noProducts")}
            value={banner.showProducts}
            onChange={(v) => set("showProducts", v)}
          />
          {banner.showProducts && hasProducts && (
            <BlockStack gap="100">
              {/* Shoppable video's card style, also picked here. */}
              <SelectInput
                label={t("shoppable.cardStyle")}
                value={cardStyle}
                onChange={(v) => onCardStyleChange?.(v)}
                options={SHOP_CARD_STYLES.map((v) => ({
                  value: v,
                  label: t(`shoppable.cardStyle.${v}`),
                }))}
              />
              <Text as="p" variant="bodySm" tone="subdued">
                {t("banner.cardStyleHelp")}
              </Text>
            </BlockStack>
          )}

          <Divider />

          {/* Controls */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("banner.controls")}
            </Text>
            <Text as="p" variant="bodySm" tone="subdued">
              {t("banner.controlsHelp")}
            </Text>
            <ToggleControl
              label={t("banner.controls.sound")}
              value={c.sound}
              onChange={(v) => setControl("sound", v)}
            />
            <ToggleControl
              label={t("banner.controls.play")}
              value={c.play}
              onChange={(v) => setControl("play", v)}
            />
            <ToggleControl
              label={t("banner.controls.fullscreen")}
              details={t("banner.controls.fullscreenHelp")}
              value={c.fullscreen}
              onChange={(v) => setControl("fullscreen", v)}
            />
            {anyButton && (
              <InlineGrid columns={2} gap="300">
                <SelectInput
                  label={t("banner.controls.position")}
                  value={c.position}
                  onChange={(v) => setControl("position", v)}
                  options={["top-right", "top-left", "bottom-right", "bottom-left"].map((v) => ({
                    value: v,
                    label: t(`banner.controls.position.${v}`),
                  }))}
                />
                <SelectInput
                  label={t("banner.controls.theme")}
                  value={c.theme}
                  onChange={(v) => setControl("theme", v)}
                  options={["light", "dark"].map((v) => ({
                    value: v,
                    label: t(`banner.controls.theme.${v}`),
                  }))}
                />
              </InlineGrid>
            )}
          </BlockStack>

          <Divider />

          {/* Look */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("banner.look")}
            </Text>
            <BlockStack gap="100">
              <SelectInput
                label={t("banner.size")}
                value={banner.size}
                onChange={(v) => set("size", v)}
                options={["ratio", "height"].map((v) => ({
                  value: v,
                  label: t(`banner.size.${v}`),
                }))}
              />
              <Text as="p" variant="bodySm" tone="subdued">
                {t(`banner.size.${banner.size}Help`)}
              </Text>
            </BlockStack>
            {banner.size === "height" && (
              <>
                <RangeSlider
                  label={t("banner.height")}
                  min={240}
                  max={1000}
                  step={10}
                  initialValue={0}
                  value={banner.height}
                  onChange={(v) => set("height", v)}
                />
                <RangeSlider
                  label={t("banner.mobileHeight")}
                  min={200}
                  max={900}
                  step={10}
                  initialValue={0}
                  value={banner.mobileHeight}
                  onChange={(v) => set("mobileHeight", v)}
                />
              </>
            )}
            <RangeSlider
              label={t("banner.radius")}
              min={0}
              max={40}
              step={1}
              initialValue={0}
              value={banner.radius}
              onChange={(v) => set("radius", v)}
            />
            <RangeSlider
              label={t("banner.overlay")}
              min={0}
              max={80}
              step={5}
              initialValue={0}
              value={banner.overlay}
              onChange={(v) => set("overlay", v)}
            />
          </BlockStack>
        </>
      )}
    </BlockStack>
  );
}
