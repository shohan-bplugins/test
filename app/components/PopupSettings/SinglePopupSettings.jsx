/**
 * SinglePopupSettings — the "Popup & Lightbox" panel for single video
 * players. A short version of PopupSettings (still used by grid players),
 * in four steps:
 *
 *   –  Display mode     Inline, or Popup / Lightbox (one choice)
 *   1. Open with        Thumbnail or Button, and its alignment
 *   2. Window           position, size and video shape. Center opens a
 *                       lightbox, a corner a floating popup.
 *   3. Extras           open automatically, button under the video
 *
 * Everything else (presets, animation, backdrop, close behaviour, finer
 * colours) is left out of the panel and keeps its saved or default value,
 * so nothing a merchant set before is lost. A player saved with the
 * "My own element" trigger, or an auto-open other than the delay, still
 * shows those controls so it stays editable.
 *
 * `popup` is the full normalised object from utils/popupSettings.js and
 * `onChange` receives the next full object.
 */
import { useMemo, useState } from "react";
import { BlockStack, Button, ButtonGroup, Divider, Text } from "@shopify/polaris";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import SelectInput from "../SelectInput/SelectInput";
import ColorController from "../ColorController/ColorController";
import RangeSlider from "../RangeSlider/RangeSlider";
import TextInput from "../TextInput/TextInput";
import { cleanSelector, popupShape, videoSource } from "../../utils/popupSettings";
import { MODE_ART } from "./PopupSettings";
import "./PopupSettings.css";

function Step({ n, title, children }) {
  return (
    <BlockStack gap="300">
      <div className="pp-step">
        <span className="pp-step-n" aria-hidden="true">
          {n}
        </span>
        <Text as="h3" variant="headingSm">
          {title}
        </Text>
      </div>
      {children}
    </BlockStack>
  );
}

/**
 * @param {object}   props
 * @param {object}   props.popup     full popup settings
 * @param {Function} props.onChange  receives the next popup settings
 * @param {Array}    props.videos    [{ url, videoType }] the player's video
 * @param {Array}    props.ratio     the player's desktop ratio [w, h]
 * @param {string}   props.playerId  for the copy-paste link snippet
 */
export default function SinglePopupSettings({
  popup,
  onChange,
  videos = [],
  ratio,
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

  const on = popup.mode !== "inline";
  // Lightbox always opens in the center; a popup can sit in a corner.
  const placement =
    popup.mode === "lightbox" ? "center" : popup.style.position;
  const isSelector = popup.trigger.type === "selector";
  const triggers = isSelector
    ? ["thumbnail", "button", "selector"]
    : ["thumbnail", "button"];

  // What "Automatic" shape will do for this video.
  const detected = useMemo(() => {
    const first = videos.find((v) => v?.url);
    if (!first) return null;
    const [w, h] = popupShape("auto", first.url, first.videoType, ratio);
    const shape = w < h ? "portrait" : w === h ? "square" : "landscape";
    return {
      source: t(`popup.source.${videoSource(first.url, first.videoType)}`),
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

      {/* Display mode: Popup and Lightbox are one choice here; where the
          window opens (step 2) decides which one it is. */}
      <div
        className="pp-modes pp-modes--two"
        role="radiogroup"
        aria-label={t("popup.modeLabel")}
      >
        {[
          { key: "inline", art: MODE_ART.inline, name: t("popup.mode.inline"), help: t("popup.mode.inlineHelp") },
          { key: "overlay", art: MODE_ART.lightbox, name: t("popup.single.overlay"), help: t("popup.single.overlayHelp") },
        ].map((m) => {
          const active = m.key === "inline" ? !on : on;
          return (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={active}
              className={`pp-mode${active ? " is-active" : ""}`}
              onClick={() => {
                if (m.key === "inline") set(null, "mode", "inline");
                else if (!on) set(null, "mode", "lightbox");
              }}
            >
              {m.art}
              <span className="pp-mode-name">{m.name}</span>
              <span className="pp-mode-help">{m.help}</span>
            </button>
          );
        })}
      </div>

      {on && (
        <>
          <Divider />

          {/* 1 — How shoppers open it */}
          <Step n={1} title={t("popup.trigger")}>
            <ButtonGroup variant="segmented" fullWidth>
              {triggers.map((type) => (
                <Button
                  key={type}
                  pressed={popup.trigger.type === type}
                  onClick={() => set("trigger", "type", type)}
                >
                  {t(`popup.trigger.${type}`)}
                </Button>
              ))}
            </ButtonGroup>

            {popup.trigger.type === "thumbnail" && (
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
                <ColorController
                  label={t("popup.thumb.playBg")}
                  value={popup.trigger.playIconBg}
                  onChange={(v) => set("trigger", "playIconBg", v)}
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
                <ColorController
                  label={t("popup.button.bg")}
                  value={popup.trigger.buttonBg}
                  onChange={(v) => set("trigger", "buttonBg", v)}
                />
              </BlockStack>
            )}

            {isSelector && (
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

            {!isSelector && (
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
          </Step>

          <Divider />

          {/* 2 — Window */}
          <Step n={2} title={t("popup.window")}>
            {/* Center = lightbox (dark background); a corner = floating popup. */}
            <SelectInput
              label={t("popup.position")}
              value={placement}
              onChange={(v) =>
                onChange({
                  ...popup,
                  mode: v === "center" ? "lightbox" : "popup",
                  style: { ...popup.style, position: v },
                })
              }
              options={["center", "bottom-right", "bottom-left"].map((v) => ({
                value: v,
                label: t(`popup.single.position.${v}`),
              }))}
            />
            <SelectInput
              label={t("popup.size")}
              value={popup.style.size}
              onChange={(v) => set("style", "size", v)}
              options={["sm", "md", "lg", "full"].map((v) => ({
                value: v,
                label: t(`popup.size.${v}`),
              }))}
            />
            <BlockStack gap="100">
              <SelectInput
                label={t("popup.shape")}
                value={popup.shape}
                onChange={(v) => set(null, "shape", v)}
                options={["auto", "landscape", "portrait", "square"].map(
                  (v) => ({ value: v, label: t(`popup.shape.${v}`) }),
                )}
              />
              {popup.shape === "auto" && detected && (
                <Text as="p" variant="bodySm" tone="subdued">
                  {t("popup.shape.detected", detected)}
                </Text>
              )}
            </BlockStack>
          </Step>

          <Divider />

          {/* 3 — Extras */}
          <Step n={3} title={t("popup.single.extras")}>
            <ToggleControl
              label={t("popup.auto")}
              details={t("popup.auto.help")}
              value={popup.autoOpen.enabled}
              onChange={(v) =>
                onChange({
                  ...popup,
                  // The short panel only offers "after a delay".
                  autoOpen: v
                    ? { ...popup.autoOpen, enabled: true, on: "delay" }
                    : { ...popup.autoOpen, enabled: false },
                })
              }
            />
            {popup.autoOpen.enabled && (
              <BlockStack gap="300">
                {popup.autoOpen.on !== "delay" && (
                  <SelectInput
                    label={t("popup.auto.on")}
                    value={popup.autoOpen.on}
                    onChange={(v) => set("autoOpen", "on", v)}
                    options={["delay", "scroll", "exit"].map((v) => ({
                      value: v,
                      label: t(`popup.auto.${v}`),
                    }))}
                  />
                )}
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
              </BlockStack>
            )}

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
              </BlockStack>
            )}
          </Step>

          {/* A link the merchant can paste anywhere in their theme. */}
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
        </>
      )}
    </BlockStack>
  );
}
