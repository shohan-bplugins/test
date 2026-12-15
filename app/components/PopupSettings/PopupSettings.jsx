/**
 * PopupSettings — the "Popup & Lightbox" panel on the customize page.
 *
 * Laid out so a merchant can stop after the first choice: pick a display
 * mode, optionally a quick-start preset, and everything else already has a
 * sensible value. Details (trigger, auto-open, window, button under the
 * video) only appear once a non-inline mode is chosen.
 *
 * `popup` is the full normalised object from utils/popupSettings.js and
 * `onChange` receives the next full object.
 */
import { useMemo, useState } from "react";
import {
  BlockStack,
  Button,
  ButtonGroup,
  Divider,
  InlineGrid,
  Text,
} from "@shopify/polaris";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import SelectInput from "../SelectInput/SelectInput";
import ColorController from "../ColorController/ColorController";
import RangeSlider from "../RangeSlider/RangeSlider";
import TextInput from "../TextInput/TextInput";
import {
  POPUP_PRESETS,
  applyPopupPreset,
  LIGHTBOX_VIEWERS,
  viewerIsStory,
  VIEWER_CONTROLS,
  cleanSelector,
  matchPopupPreset,
  popupShape,
  videoSource,
} from "../../utils/popupSettings";
import "./PopupSettings.css";

export const MODE_ART = {
  inline: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="4" className="pp-page" />
      <rect x="8" y="8" width="30" height="4" rx="2" className="pp-line" />
      <rect x="8" y="16" width="34" height="18" rx="2" className="pp-video" />
      <path d="M23 21v8l6-4z" className="pp-play" />
      <rect x="46" y="16" width="10" height="3" rx="1.5" className="pp-line" />
      <rect x="46" y="22" width="10" height="3" rx="1.5" className="pp-line" />
    </svg>
  ),
  popup: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="4" className="pp-page" />
      <rect x="8" y="8" width="30" height="4" rx="2" className="pp-line" />
      <rect x="8" y="16" width="22" height="3" rx="1.5" className="pp-line" />
      <rect
        x="34"
        y="20"
        width="24"
        height="15"
        rx="2"
        className="pp-video pp-shadow"
      />
      <path d="M44 24v7l5-3.5z" className="pp-play" />
    </svg>
  ),
  lightbox: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="4" className="pp-dim" />
      <rect x="12" y="8" width="40" height="24" rx="2" className="pp-video" />
      <path d="M29 15v10l8-5z" className="pp-play" />
    </svg>
  ),
};

/**
 * @param {object}   props
 * @param {object}   props.popup      full popup settings
 * @param {Function} props.onChange   receives the next popup settings
 * @param {Array}    props.videos     [{ url, videoType }] the player's videos
 * @param {Array}    props.ratio      the player's desktop ratio [w, h]
 * @param {boolean}  props.isMultiple grid player
 * @param {string}   props.playerId   for the copy-paste link snippet
 */
export default function PopupSettings({
  popup,
  onChange,
  videos = [],
  ratio,
  isMultiple = false,
  playerId = "",
}) {
  const t = useT("customize");
  const [copied, setCopied] = useState(false);
  const [selectorDraft, setSelectorDraft] = useState(popup.trigger.selector);

  const set = (group, key, value) =>
    onChange(
      group
        ? { ...popup, [group]: { ...popup[group], [key]: value } }
        : { ...popup, [key]: value },
    );

  const activePreset = matchPopupPreset(popup);
  const on = popup.mode !== "inline";
  // A grid player opening from its thumbnails keeps its real grid: the tiles
  // are drawn by Grid / Layout Settings, so the thumbnail look and alignment
  // controls don't apply to it.
  const gridTiles = isMultiple && popup.trigger.type === "thumbnail";

  // What "Automatic" shape will do for this player's video(s).
  const detected = useMemo(() => {
    const sources = [
      ...new Set(
        videos
          .filter((v) => v?.url)
          .map((v) => videoSource(v.url, v.videoType)),
      ),
    ];
    if (!sources.length) return null;
    const first = videos.find((v) => v?.url);
    const [w, h] = popupShape("auto", first?.url, first?.videoType, ratio);
    const shape = w < h ? "portrait" : w === h ? "square" : "landscape";
    return {
      source:
        sources.length > 1
          ? t("popup.source.mixed")
          : t(`popup.source.${sources[0]}`),
      shape: t(`popup.shapeName.${shape}`),
    };
  }, [videos, ratio, t]);

  const snippet = `<a href="#svp-${playerId}">${popup.trigger.buttonText || t("popup.button.defaultText")}</a>`;
  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const selectorInvalid =
    selectorDraft.trim() !== "" && cleanSelector(selectorDraft) === "";

  return (
    <BlockStack gap="400">
      <Text as="p" tone="subdued">
        {t("popup.intro")}
      </Text>

      {/* 1 — Display mode */}
      <div
        className="pp-modes"
        role="radiogroup"
        aria-label={t("popup.modeLabel")}
      >
        {["inline", "popup", "lightbox"].map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={popup.mode === m}
            className={`pp-mode${popup.mode === m ? " is-active" : ""}`}
            onClick={() => set(null, "mode", m)}
          >
            {MODE_ART[m]}
            <span className="pp-mode-name">{t(`popup.mode.${m}`)}</span>
            <span className="pp-mode-help">{t(`popup.mode.${m}Help`)}</span>
          </button>
        ))}
      </div>

      {on && (
        <>
          {/* 2 — Quick start */}
          <BlockStack gap="200">
            <Text as="h3" variant="headingSm">
              {t("popup.presets")}
            </Text>
            <div className="pp-presets">
              {Object.keys(POPUP_PRESETS).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activePreset === key}
                  className={`pp-preset${activePreset === key ? " is-active" : ""}`}
                  onClick={() => onChange(applyPopupPreset(popup, key))}
                >
                  <span className="pp-preset-name">
                    {t(`popup.preset.${key}`)}
                  </span>
                  <span className="pp-preset-help">
                    {t(`popup.preset.${key}Help`)}
                  </span>
                </button>
              ))}
            </div>
          </BlockStack>

          {gridTiles && (
            <Text as="p" tone="subdued">
              {t("popup.grid.help")}
            </Text>
          )}

          {!gridTiles && (
            <BlockStack gap="100">
              <SelectInput
                label={t("popup.shape")}
                value={popup.shape}
                onChange={(v) => set(null, "shape", v)}
                options={["auto", "landscape", "portrait", "square"].map(
                  (v) => ({
                    value: v,
                    label: t(`popup.shape.${v}`),
                  }),
                )}
              />
              {popup.shape === "auto" && detected && (
                <Text as="p" variant="bodySm" tone="subdued">
                  {t("popup.shape.detected", detected)}
                </Text>
              )}
            </BlockStack>
          )}

          <Divider />

          {/* 3 — Trigger */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("popup.trigger")}
            </Text>
            <ButtonGroup variant="segmented" fullWidth>
              {["thumbnail", "button", "selector"].map((type) => (
                <Button
                  key={type}
                  pressed={popup.trigger.type === type}
                  onClick={() => set("trigger", "type", type)}
                >
                  {t(`popup.trigger.${type}`)}
                </Button>
              ))}
            </ButtonGroup>

            {/* Where the thumbnail, gallery or button sits on the page. */}
            {popup.trigger.type !== "selector" && !gridTiles && (
              <BlockStack gap="150">
                <Text as="p" variant="bodyMd">
                  {t("popup.align")}
                </Text>
                <ButtonGroup variant="segmented" fullWidth>
                  {["left", "center", "right"].map((v) => (
                    <Button
                      key={v}
                      pressed={popup.trigger.align === v}
                      onClick={() => set("trigger", "align", v)}
                    >
                      {t(`popup.align.${v}`)}
                    </Button>
                  ))}
                </ButtonGroup>
              </BlockStack>
            )}

            {popup.trigger.type === "thumbnail" && !gridTiles && (
              <BlockStack gap="300">
                <Text as="p" variant="bodySm" tone="subdued">
                  {t("popup.trigger.thumbnailHelp")}
                </Text>
                <RangeSlider
                  label={t("popup.thumb.maxWidth")}
                  min={160}
                  max={1600}
                  step={10}
                  initialValue={0}
                  value={popup.trigger.thumbnailMaxWidth}
                  onChange={(v) => set("trigger", "thumbnailMaxWidth", v)}
                />
                <RangeSlider
                  label={t("popup.thumb.radius")}
                  min={0}
                  max={40}
                  initialValue={0}
                  value={popup.trigger.thumbnailRadius}
                  onChange={(v) => set("trigger", "thumbnailRadius", v)}
                />
                <InlineGrid columns={2} gap="300">
                  <ColorController
                    label={t("popup.thumb.playBg")}
                    value={popup.trigger.playIconBg}
                    onChange={(v) => set("trigger", "playIconBg", v)}
                  />
                  <ColorController
                    label={t("popup.thumb.playIcon")}
                    value={popup.trigger.playIconColor}
                    onChange={(v) => set("trigger", "playIconColor", v)}
                  />
                </InlineGrid>
                <ToggleControl
                  label={t("popup.thumb.showTitle")}
                  value={popup.trigger.showTitle}
                  onChange={(v) => set("trigger", "showTitle", v)}
                />
                <ToggleControl
                  label={t("popup.thumb.pulse")}
                  value={popup.trigger.pulse}
                  onChange={(v) => set("trigger", "pulse", v)}
                />
              </BlockStack>
            )}

            {popup.trigger.type === "button" && (
              <BlockStack gap="300">
                <TextInput
                  label={t("popup.button.text")}
                  value={popup.trigger.buttonText}
                  maxLength={60}
                  placeholder={t("popup.button.defaultText")}
                  onChange={(v) => set("trigger", "buttonText", v)}
                />
                <SelectInput
                  label={t("popup.button.style")}
                  value={popup.trigger.buttonStyle}
                  onChange={(v) => set("trigger", "buttonStyle", v)}
                  options={["filled", "outline", "link"].map((v) => ({
                    value: v,
                    label: t(`popup.button.${v}`),
                  }))}
                />
                <InlineGrid columns={2} gap="300">
                  <ColorController
                    label={t("popup.button.bg")}
                    value={popup.trigger.buttonBg}
                    onChange={(v) => set("trigger", "buttonBg", v)}
                  />
                  {popup.trigger.buttonStyle === "filled" && (
                    <ColorController
                      label={t("popup.button.color")}
                      value={popup.trigger.buttonColor}
                      onChange={(v) => set("trigger", "buttonColor", v)}
                    />
                  )}
                </InlineGrid>
                {popup.trigger.buttonStyle !== "link" && (
                  <RangeSlider
                    label={t("popup.button.radius")}
                    min={0}
                    max={40}
                    initialValue={0}
                    value={popup.trigger.buttonRadius}
                    onChange={(v) => set("trigger", "buttonRadius", v)}
                  />
                )}
              </BlockStack>
            )}

            {popup.trigger.type === "selector" && (
              <TextInput
                label={t("popup.selector")}
                value={selectorDraft}
                maxLength={200}
                placeholder=".watch-video"
                helpText={t("popup.selector.help")}
                error={
                  selectorInvalid ? t("popup.selector.invalid") : undefined
                }
                onChange={(v) => {
                  setSelectorDraft(v);
                  set("trigger", "selector", cleanSelector(v));
                }}
              />
            )}

            {/* Works with every trigger type: a link the merchant can paste anywhere. */}
            <div className="pp-snippet">
              <Text as="p" variant="bodySm" fontWeight="medium">
                {t("popup.link.title")}
              </Text>
              <Text as="p" variant="bodySm" tone="subdued">
                {t("popup.link.help")}
              </Text>
              <div className="pp-snippet-row">
                <code>{snippet}</code>
                <Button size="slim" onClick={copySnippet}>
                  {copied ? t("popup.copied") : t("popup.copy")}
                </Button>
              </div>
            </div>
          </BlockStack>

          <Divider />

          {/* 4 — Auto-open */}
          <BlockStack gap="300">
            <ToggleControl
              label={t("popup.auto")}
              details={t("popup.auto.help")}
              value={popup.autoOpen.enabled}
              onChange={(v) => set("autoOpen", "enabled", v)}
            />
            {popup.autoOpen.enabled && (
              <BlockStack gap="300">
                <SelectInput
                  label={t("popup.auto.on")}
                  value={popup.autoOpen.on}
                  onChange={(v) => set("autoOpen", "on", v)}
                  options={["delay", "scroll", "exit"].map((v) => ({
                    value: v,
                    label: t(`popup.auto.${v}`),
                  }))}
                />
                {popup.autoOpen.on === "delay" && (
                  <RangeSlider
                    label={t("popup.auto.delaySeconds")}
                    min={0}
                    max={120}
                    initialValue={0}
                    value={popup.autoOpen.delaySeconds}
                    onChange={(v) => set("autoOpen", "delaySeconds", v)}
                  />
                )}
                {popup.autoOpen.on === "scroll" && (
                  <RangeSlider
                    label={t("popup.auto.scrollPercent")}
                    min={5}
                    max={100}
                    step={5}
                    initialValue={0}
                    value={popup.autoOpen.scrollPercent}
                    onChange={(v) => set("autoOpen", "scrollPercent", v)}
                  />
                )}
                <SelectInput
                  label={t("popup.auto.frequency")}
                  value={popup.autoOpen.frequency}
                  onChange={(v) => set("autoOpen", "frequency", v)}
                  options={["always", "session", "days"].map((v) => ({
                    value: v,
                    label: t(`popup.auto.${v}`),
                  }))}
                />
                {popup.autoOpen.frequency === "days" && (
                  <RangeSlider
                    label={t("popup.auto.daysLabel")}
                    min={1}
                    max={60}
                    initialValue={0}
                    value={popup.autoOpen.days}
                    onChange={(v) => set("autoOpen", "days", v)}
                  />
                )}
              </BlockStack>
            )}
          </BlockStack>

          <Divider />

          {/* 5 — Window */}
          <BlockStack gap="300">
            <Text as="h3" variant="headingSm">
              {t("popup.window")}
            </Text>
            <InlineGrid columns={popup.mode === "popup" ? 2 : 1} gap="300">
              <SelectInput
                label={t("popup.size")}
                value={popup.style.size}
                onChange={(v) => set("style", "size", v)}
                options={["sm", "md", "lg", "full"].map((v) => ({
                  value: v,
                  label: t(`popup.size.${v}`),
                }))}
              />
              {popup.mode === "popup" && (
                <SelectInput
                  label={t("popup.position")}
                  value={popup.style.position}
                  onChange={(v) => set("style", "position", v)}
                  options={["center", "bottom-right", "bottom-left"].map(
                    (v) => ({
                      value: v,
                      label: t(`popup.position.${v}`),
                    }),
                  )}
                />
              )}
            </InlineGrid>
            {popup.mode === "lightbox" && isMultiple && (
              <BlockStack gap="100">
                <SelectInput
                  label={t("popup.viewer")}
                  value={popup.style.viewer}
                  onChange={(v) =>
                    // Shorts & Reels are swiped top to bottom: start it there.
                    onChange({
                      ...popup,
                      style: {
                        ...popup.style,
                        viewer: v,
                        ...(v === "reels" && popup.style.viewer !== "reels"
                          ? { swipe: "vertical" }
                          : {}),
                      },
                    })
                  }
                  options={LIGHTBOX_VIEWERS.map((v) => ({
                    value: v,
                    label: t(`popup.viewer.${v}`),
                  }))}
                />
                <Text as="p" variant="bodySm" tone="subdued">
                  {t(`popup.viewer.${popup.style.viewer}Help`)}
                </Text>
              </BlockStack>
            )}
            {popup.mode === "lightbox" &&
              isMultiple &&
              viewerIsStory(popup.style.viewer) && (
                <SelectInput
                  label={t("popup.swipe")}
                  value={popup.style.swipe}
                  onChange={(v) => set("style", "swipe", v)}
                  options={["horizontal", "vertical"].map((v) => ({
                    value: v,
                    label: t(`popup.swipe.${v}`),
                  }))}
                />
              )}
            {/* The story / Shorts & Reels viewer's own buttons. */}
            {popup.mode === "lightbox" &&
              isMultiple &&
              viewerIsStory(popup.style.viewer) && (
                <BlockStack gap="100">
                  <Text as="h3" variant="headingSm">
                    {t("popup.controls")}
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    {t("popup.controls.help")}
                  </Text>
                  {/* No Fullscreen here: the button only exists on a story
                      that opens in a corner, never in this lightbox viewer. */}
                  {VIEWER_CONTROLS.filter((k) => k !== "fullscreen").map((k) => (
                    <ToggleControl
                      key={k}
                      label={t(`popup.controls.${k}`)}
                      value={popup.style.controls?.[k] !== false}
                      onChange={(v) =>
                        set("style", "controls", {
                          ...(popup.style.controls || {}),
                          [k]: v,
                        })
                      }
                    />
                  ))}
                </BlockStack>
              )}
            <SelectInput
              label={t("popup.animation")}
              value={popup.style.animation}
              onChange={(v) => set("style", "animation", v)}
              options={["fade", "zoom", "slide"].map((v) => ({
                value: v,
                label: t(`popup.animation.${v}`),
              }))}
            />
            <ColorController
              label={t("popup.overlayColor")}
              value={popup.style.overlayColor}
              onChange={(v) => set("style", "overlayColor", v)}
            />
            <RangeSlider
              label={t("popup.overlayOpacity")}
              min={0}
              max={100}
              step={5}
              initialValue={0}
              value={popup.style.overlayOpacity}
              onChange={(v) => set("style", "overlayOpacity", v)}
            />
            <ToggleControl
              label={t("popup.closeOnBackdrop")}
              value={popup.style.closeOnBackdrop}
              onChange={(v) => set("style", "closeOnBackdrop", v)}
            />
            <ToggleControl
              label={t("popup.showClose")}
              value={popup.style.showCloseButton}
              onChange={(v) => set("style", "showCloseButton", v)}
            />
            <ToggleControl
              label={t("popup.closeOnEnd")}
              value={popup.style.closeOnEnd}
              onChange={(v) => set("style", "closeOnEnd", v)}
            />
          </BlockStack>

          <Divider />

          {/* 6 — Button under the video */}
          <BlockStack gap="300">
            <ToggleControl
              label={t("popup.cta.enable")}
              details={t("popup.cta.help")}
              value={popup.cta.enabled}
              onChange={(v) => set("cta", "enabled", v)}
            />
            {popup.cta.enabled && (
              <BlockStack gap="300">
                <TextInput
                  label={t("popup.cta.text")}
                  value={popup.cta.text}
                  maxLength={40}
                  onChange={(v) => set("cta", "text", v)}
                />
                <TextInput
                  label={t("popup.cta.url")}
                  value={popup.cta.url}
                  placeholder="/products/…"
                  error={
                    popup.cta.url && !/^(https?:\/\/|\/)/i.test(popup.cta.url)
                      ? t("popup.cta.urlInvalid")
                      : undefined
                  }
                  onChange={(v) => set("cta", "url", v)}
                />
                <InlineGrid columns={2} gap="300">
                  <ColorController
                    label={t("popup.cta.bg")}
                    value={popup.cta.bg}
                    onChange={(v) => set("cta", "bg", v)}
                  />
                  <ColorController
                    label={t("popup.cta.color")}
                    value={popup.cta.color}
                    onChange={(v) => set("cta", "color", v)}
                  />
                </InlineGrid>
                <ToggleControl
                  label={t("popup.cta.newTab")}
                  value={popup.cta.newTab}
                  onChange={(v) => set("cta", "newTab", v)}
                />
              </BlockStack>
            )}
          </BlockStack>
        </>
      )}
    </BlockStack>
  );
}
