/**
 * The bodies of the three popup sections on the customize page, for single
 * and grid players alike:
 *
 *   PopupTriggerSettings  "Popup": its own on / off. The video opens in a
 *                         window over the page, in the center or a corner.
 *                         Position, size, how shoppers open it, background
 *                         and closing.
 *   LightboxSettings      "Lightbox": its own on / off. The video opens in a
 *                         full-screen viewer. Size, how shoppers open it,
 *                         controls, background and closing.
 *   ViewerStyleSettings   "Viewer Style": how the video is presented in
 *                         whichever is on. Classic / Story / Shorts & Reels
 *                         (grid players, lightbox), shape, animation, button
 *                         under the video.
 *
 * Popup and Lightbox work independently: only one is on at a time, and
 * turning one on turns the other off.
 *
 * All three edit the same `popup` object (utils/popupSettings.js); each gets
 * the full object and `onChange` receives the next full object. Lightbox and
 * Viewer Style only apply while Popup is on.
 */
import { useState } from "react";
import {
  BlockStack,
  Button,
  ButtonGroup,
  Divider,
  InlineGrid,
  Icon,
  InlineStack,
  Text,
  TextField,
  Tooltip,
} from "@shopify/polaris";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import SelectInput from "../SelectInput/SelectInput";
import ColorController from "../ColorController/ColorController";
import RangeSlider from "../RangeSlider/RangeSlider";
import TextInput from "../TextInput/TextInput";
import UploadField from "../UploadField/UploadField";
import { Heading, InfoLine, LabelWithHelp, WithHelp } from "../HelpTip/HelpTip";
import {
  SHAPES,
  SIZES,
  LIGHTBOX_VIEWERS,
  VIEWER_CONTROLS,
  LIGHTBOX_BUTTONS,
  GALLERY_PARTS,
  cleanSelector,
  isCornerVideo,
  isGridOpener,
  isLightbox,
  isPopupOn,
  isPopupWindow,
  setLightboxOn,
  setPopupOn,
  setPopupPosition,
  viewerIsStory,
} from "../../utils/popupSettings";
import {
  Clip,
  DetailOption,
  DrawerFigures,
  DrawerLegend,
  DrawerSection,
  LayoutCallout,
  Shot,
} from "../LearnMore/LearnMore";
import "./PopupSettings.css";

/** The GIF at the top of the Trigger type panel: all thumbnails, one, a button. */
const TRIGGER_CLIP = {
  all: { name: "popup-trigger-thumbnail", still: "popup-grid-thumbnail" },
  one: { name: "popup-one-thumbnail", still: "popup-one-thumbnail" },
  button: { name: "popup-trigger-button", still: "popup-grid-button" },
};

/** The GIF at the top of the Viewer style panel, for the style in use. */
const VIEWER_CLIP = {
  classic: { name: "viewer-classic", still: "lightbox-classic" },
  story: { name: "viewer-story", still: "lightbox-story" },
  reels: { name: "viewer-shorts-reels", still: "lightbox-reels" },
};

/** `set(group, key, value)` for one popup object. */
function useSetter(popup, onChange) {
  return (group, key, value) =>
    onChange(
      group
        ? { ...popup, [group]: { ...popup[group], [key]: value } }
        : { ...popup, [key]: value },
    );
}

function Note({ children }) {
  return (
    <Text as="p" variant="bodySm" tone="subdued">
      {children}
    </Text>
  );
}

function Segmented({ label, value, options, onChange, help }) {
  return (
    <BlockStack gap="150">
      {label && (
        <p className="pp-line">
          <LabelWithHelp help={help}>{label}</LabelWithHelp>
        </p>
      )}
      <ButtonGroup variant="segmented" fullWidth>
        {options.map((o) => (
          <Button
            key={o.value}
            pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </Button>
        ))}
      </ButtonGroup>
    </BlockStack>
  );
}

/** Shown by Lightbox and Viewer Style while Popup is off. */
function PopupOffNote() {
  const t = useT("customize");
  return (
    <Text as="p" tone="subdued">
      {t("popup.needsPopup")}
    </Text>
  );
}

// ── Trigger cards (grid players) ─────────────────────────────────────────

/**
 * Button / Thumbnail for a grid player, as two option cards: a radio dot,
 * the name and a chip that says whether the Grid / Layout stays. The chosen
 * card takes the chip's colour. Thumbnail with "One thumbnail" hides it too.
 */
function TriggerCards({ value, display, onChange }) {
  const t = useT("customize");
  const cards = [
    { value: "button", kept: false },
    { value: "thumbnail", kept: display !== "one" },
  ];
  return (
    <div className="pp-trigger-cards" role="radiogroup">
      {cards.map(({ value: v, kept }) => {
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            className={`pp-trigger-card ${kept ? "is-kept" : "is-hidden"}${
              active ? " is-active" : ""
            }`}
            onClick={() => onChange(v)}
          >
            <span className="pp-trigger-head">
              <span className="pp-trigger-radio" aria-hidden="true" />
              <span className="pp-trigger-name">{t(`popup.trigger.${v}`)}</span>
            </span>
            <span className="pp-chip">
              {t(kept ? "popup.trigger.chipKept" : "popup.trigger.chipHidden")}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── Opening: shared by Popup and Lightbox ────────────────────────────────

/**
 * How shoppers open the video: Button or Thumbnail and its settings, auto
 * open and the copy-paste link. Popup and Lightbox each show it while they
 * are on (only one is on at a time); both edit the same `popup.trigger` and
 * `popup.autoOpen`, so switching between them keeps the choices.
 */
function OpenerSettings({
  popup,
  onChange,
  isMultiple = false,
  playerId = "",
  onPickImage,
  showTrigger = true,
  showAutoOpen = true,
  showLink = true,
  afterTrigger = null,
  afterTriggerNote = null,
}) {
  const t = useT("customize");
  const set = useSetter(popup, onChange);
  const [copied, setCopied] = useState(false);
  const [selectorDraft, setSelectorDraft] = useState(popup.trigger.selector);
  const type = popup.trigger.type;
  // A grid player opening from its thumbnails keeps its real grid: the tiles
  // are drawn by Grid / Layout Settings, so the thumbnail look and alignment
  // controls don't apply to it. With "One thumbnail" it shows a single
  // thumbnail like a single-video player, and those controls are back.
  const gridTiles = isGridOpener(popup, isMultiple);
  // "My own element" is no longer offered, but a player saved with it keeps
  // the option so it stays editable.
  const triggers = [
    "button",
    "thumbnail",
    ...(type === "selector" ? ["selector"] : []),
  ];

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

  const alignment = (label) => (
    <Segmented
      label={label}
      value={popup.trigger.align}
      onChange={(v) => set("trigger", "align", v)}
      options={["left", "center", "right"].map((v) => ({
        value: v,
        label: t(`popup.align.${v}`),
      }))}
    />
  );

  return (
    <>
      {/* Trigger type: one of Button / Thumbnail, then only its settings.
          The Lightbox has no trigger: a click on the video opens it. */}
      {showTrigger && (
        <>
          <BlockStack gap="300">
            <Heading
              help={
                type === "thumbnail" && !gridTiles
                  ? t("popup.trigger.thumbnailHelp")
                  : undefined
              }
            >
              {t(
                triggers.length > 1
                  ? "popup.trigger"
                  : "popup.trigger.thumbnail",
              )}
            </Heading>
            {/* A grid player gets picture cards that show what the store
                page will look like, and a note on what happens to its
                Grid / Layout: a button (or the merchant's own element, or
                one thumbnail) replaces the whole block, all thumbnails keep
                it. Single players keep the plain switch. */}
            {isMultiple && triggers.length === 2 ? (
              <>
                <TriggerCards
                  value={type}
                  display={popup.trigger.display}
                  onChange={(v) => set("trigger", "type", v)}
                />
                <LayoutCallout
                  kept={gridTiles}
                  title={t(
                    gridTiles
                      ? "popup.trigger.thumbnailGridTitle"
                      : "popup.trigger.buttonGridTitle",
                  )}
                  details={
                    <>
                      <Clip
                        {...TRIGGER_CLIP[
                          gridTiles
                            ? "all"
                            : type === "thumbnail"
                              ? "one"
                              : "button"
                        ]}
                      />
                      <p className="pp-drawer-lead">
                        {t("popup.trigger.details.intro")}
                      </p>
                      <DrawerSection title={t("popup.details.whatShoppersSee")}>
                        <div className="pp-drawer-options">
                          <DetailOption
                            tone="is-kept"
                            name={`${t("popup.trigger.thumbnail")}: ${t("popup.display.all")}`}
                            title={t("popup.trigger.thumbnailGridTitle")}
                            current={gridTiles}
                            art={<Shot name="popup-grid-thumbnail" />}
                            best={t("popup.trigger.details.thumbnailBest")}
                          >
                            {t("popup.trigger.thumbnailGridNote")}
                          </DetailOption>
                          <DetailOption
                            tone="is-hidden"
                            name={`${t("popup.trigger.thumbnail")}: ${t("popup.display.one")}`}
                            title={t("popup.trigger.buttonGridTitle")}
                            current={type === "thumbnail" && !gridTiles}
                            art={<Shot name="popup-one-thumbnail" />}
                          >
                            {t("popup.display.oneHelp")}
                          </DetailOption>
                          <DetailOption
                            tone="is-hidden"
                            name={t("popup.trigger.button")}
                            title={t("popup.trigger.buttonGridTitle")}
                            current={type === "button"}
                            art={<Shot name="popup-grid-button" />}
                            best={t("popup.trigger.details.buttonBest")}
                          >
                            {t("popup.trigger.buttonGridNote")}
                          </DetailOption>
                        </div>
                      </DrawerSection>
                      <DrawerSection title={t("popup.details.goodToKnow")}>
                        <ul className="pp-drawer-list">
                          <li>{t("popup.trigger.details.oneThumbnail")}</li>
                          <li>{t("popup.trigger.details.switch")}</li>
                        </ul>
                      </DrawerSection>
                    </>
                  }
                >
                  {t(
                    gridTiles
                      ? "popup.trigger.thumbnailGridShort"
                      : type === "thumbnail"
                        ? "popup.display.oneHelp"
                        : "popup.trigger.buttonGridShort",
                  )}
                </LayoutCallout>
              </>
            ) : (
              triggers.length > 1 && (
                <Segmented
                  value={type}
                  onChange={(v) => set("trigger", "type", v)}
                  options={triggers.map((v) => ({
                    value: v,
                    label: t(`popup.trigger.${v}`),
                  }))}
                />
              )
            )}

            {type === "button" && (
              <BlockStack gap="300">
                {alignment(t("popup.button.align"))}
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

            {type === "thumbnail" && isMultiple && (
              <Segmented
                label={t("popup.display")}
                help={t(
                  gridTiles ? "popup.grid.help" : "popup.display.oneHelp",
                )}
                value={popup.trigger.display}
                onChange={(v) => set("trigger", "display", v)}
                options={["all", "one"].map((v) => ({
                  value: v,
                  label: t(`popup.display.${v}`),
                }))}
              />
            )}

            {type === "thumbnail" && !gridTiles && (
              <BlockStack gap="300">
                <BlockStack gap="100">
                  <WithHelp help={t("popup.thumb.imageHelp")}>
                    <UploadField
                      label={t("popup.thumb.image")}
                      value={popup.trigger.thumbnailImage}
                      placeholder="https://"
                      onChange={(v) => set("trigger", "thumbnailImage", v)}
                      pickLabel={t("popup.thumb.imagePick")}
                      onPick={onPickImage}
                    />
                  </WithHelp>
                  {popup.trigger.thumbnailImage ? (
                    <InlineStack align="end">
                      <Button
                        variant="plain"
                        tone="critical"
                        onClick={() => set("trigger", "thumbnailImage", "")}
                      >
                        {t("popup.thumb.imageRemove")}
                      </Button>
                    </InlineStack>
                  ) : null}
                </BlockStack>
                {alignment(t("popup.thumb.align"))}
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

            {type === "selector" && (
              <WithHelp help={t("popup.selector.help")}>
                <TextInput
                  label={t("popup.selector")}
                  value={selectorDraft}
                  maxLength={200}
                  placeholder=".watch-video"
                  error={
                    selectorInvalid ? t("popup.selector.invalid") : undefined
                  }
                  onChange={(v) => {
                    setSelectorDraft(v);
                    set("trigger", "selector", cleanSelector(v));
                  }}
                />
              </WithHelp>
            )}
          </BlockStack>

          {(afterTrigger || showAutoOpen || showLink) && <Divider />}
        </>
      )}

      {/* Popup: position and size come after all the trigger settings. */}
      {afterTrigger && (
        <>
          {afterTrigger}
          {afterTriggerNote}
          {(showAutoOpen || showLink) && <Divider />}
        </>
      )}

      {/* Auto open: shared by every trigger. The button / thumbnail stays
              and still opens the video, so it never looks clickable for
              nothing. */}
      {showAutoOpen && (
        <BlockStack gap="300">
          <WithHelp help={t("popup.auto.help")}>
            <ToggleControl
              label={t("popup.auto")}
              value={popup.autoOpen.enabled}
              onChange={(v) => set("autoOpen", "enabled", v)}
            />
          </WithHelp>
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
      )}

      {/* A link the merchant can paste anywhere in their theme. */}
      {showLink && (
        <div className="pp-snippet">
          <p className="pp-line pp-line--small">
            <LabelWithHelp help={t("popup.link.help")}>
              {t("popup.link.title")}
            </LabelWithHelp>
          </p>
          <div className="pp-snippet-row">
            <code>{snippet}</code>
            <Button size="slim" onClick={copySnippet}>
              {copied ? t("popup.copied") : t("popup.copy")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/** How large the video opens. */
function SizeSetting({ popup, onChange, isMultiple = false }) {
  const t = useT("customize");
  const set = useSetter(popup, onChange);
  // Story / Shorts & Reels always use a tall 9:16 card.
  const storyViewer =
    isMultiple && isLightbox(popup) && viewerIsStory(popup.style.viewer);
  const ratio = popup.customRatio || { w: 4, h: 3 };
  const setRatio = (k, v) =>
    onChange({
      ...popup,
      customRatio: {
        ...ratio,
        [k]: Math.min(100, Math.max(1, Math.round(Number(v)) || 1)),
      },
    });
  return (
    <BlockStack gap="300">
      {storyViewer ? (
        <InfoLine
          text={`${t("popup.shape")}: ${t("popup.shape.portrait")}`}
          help={t("popup.shape.storyHelp")}
        />
      ) : (
        <>
          <WithHelp
            help={t(
              popup.shape === "auto"
                ? "popup.shape.autoHelp"
                : popup.shape === "custom"
                  ? "popup.shape.customHelp"
                  : "popup.shape.fixedHelp",
            )}
          >
            <SelectInput
              label={t("popup.shape")}
              value={popup.shape}
              onChange={(v) => set(null, "shape", v)}
              options={SHAPES.map((v) => ({
                value: v,
                label: t(`popup.shape.${v}`),
              }))}
            />
          </WithHelp>
          {popup.shape === "custom" && (
            <InlineGrid columns={2} gap="200">
              <TextField
                type="number"
                label={t("popup.shape.ratioW")}
                min={1}
                max={100}
                value={String(ratio.w)}
                onChange={(v) => setRatio("w", v)}
                autoComplete="off"
              />
              <TextField
                type="number"
                label={t("popup.shape.ratioH")}
                min={1}
                max={100}
                value={String(ratio.h)}
                onChange={(v) => setRatio("h", v)}
                autoComplete="off"
              />
            </InlineGrid>
          )}
        </>
      )}
      <WithHelp
        help={
          popup.style.size === "original"
            ? t("popup.size.originalHelp")
            : undefined
        }
      >
        <SelectInput
          label={t("popup.size")}
          value={popup.style.size}
          onChange={(v) => set("style", "size", v)}
          options={SIZES.map((v) => ({
            value: v,
            label: t(`popup.size.${v}`),
          }))}
        />
      </WithHelp>
      {popup.style.size === "custom" && (
        <RangeSlider
          label={t("popup.size.width")}
          min={200}
          max={2000}
          step={10}
          initialValue={800}
          value={popup.style.width ?? 800}
          onChange={(v) => set("style", "width", v)}
        />
      )}
    </BlockStack>
  );
}

/**
 * Background and closing, for the popup window and the lightbox alike. A
 * popup in a corner has no background: only its close button (always
 * shown) and close-on-end apply.
 */
function OverlaySettings({ popup, onChange, corner = false }) {
  const t = useT("customize");
  const set = useSetter(popup, onChange);
  const closeOnEnd = (
    <ToggleControl
      label={t("popup.closeOnEnd")}
      value={popup.style.closeOnEnd}
      onChange={(v) => set("style", "closeOnEnd", v)}
    />
  );
  if (corner) {
    return (
      <BlockStack gap="300">
        <Heading help={t("popup.corner.closeNote")}>
          {t("popup.closing")}
        </Heading>
        {closeOnEnd}
      </BlockStack>
    );
  }
  return (
    <>
      <BlockStack gap="300">
        <Heading>{t("popup.background")}</Heading>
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
      </BlockStack>

      <Divider />

      <BlockStack gap="300">
        <Heading>{t("popup.closing")}</Heading>
        <ToggleControl
          label={t("popup.showClose")}
          value={popup.style.showCloseButton}
          onChange={(v) => set("style", "showCloseButton", v)}
        />
        <ToggleControl
          label={t("popup.closeOnBackdrop")}
          value={popup.style.closeOnBackdrop}
          onChange={(v) => set("style", "closeOnBackdrop", v)}
        />
        {closeOnEnd}
        {!popup.style.showCloseButton && !popup.style.closeOnBackdrop && (
          <LayoutCallout
            kept={false}
            title={t("popup.closing.noWayTitle")}
            details={
              <>
                <Clip name="popup-closing" still="popup-with-close" />
                <p className="pp-drawer-lead">{t("popup.closing.noWay")}</p>
                <DrawerSection title={t("popup.details.whatShoppersSee")}>
                  <DrawerFigures
                    items={[
                      {
                        art: <Shot name="popup-no-close" />,
                        caption: t("popup.closing.details.now"),
                        text: t("popup.closing.details.nowText"),
                        current: true,
                        badge: false,
                      },
                      {
                        art: <Shot name="popup-with-close" />,
                        caption: t("popup.closing.details.fixed"),
                        text: t("popup.closing.details.fixedText"),
                      },
                    ]}
                  />
                </DrawerSection>
                <DrawerSection title={t("popup.details.goodToKnow")}>
                  <ul className="pp-drawer-list">
                    <li>{t("popup.closing.details.esc")}</li>
                    <li>{t("popup.closing.details.end")}</li>
                  </ul>
                </DrawerSection>
              </>
            }
          >
            {t("popup.closing.noWayShort")}
          </LayoutCallout>
        )}
      </BlockStack>
    </>
  );
}

// ── 1. Popup ─────────────────────────────────────────────────────────────

/**
 * The popup window: the video opens in a window over the page, in the
 * center or a bottom corner (mode "popup"). Works on its own; turning it on
 * turns the Lightbox off.
 *
 * @param {object}   props
 * @param {object}   props.popup        full popup settings
 * @param {Function} props.onChange     receives the next popup settings
 * @param {boolean}  props.isMultiple   grid player
 * @param {string}   props.playerId     for the copy-paste link snippet
 * @param {Function} props.onPickImage  opens the image picker (thumbnail)
 */
export function PopupTriggerSettings(props) {
  const { popup, onChange } = props;
  const t = useT("customize");
  const on = isPopupWindow(popup);
  const corner = isCornerVideo(popup);
  return (
    <BlockStack gap="400">
      <WithHelp help={t("popup.popup.help")}>
        <ToggleControl
          label={t("popup.popup.enable")}
          value={on}
          onChange={(v) => onChange(setPopupOn(popup, v))}
        />
      </WithHelp>
      {on && (
        <>
          <Divider />
          <OpenerSettings
            {...props}
            showAutoOpen={false}
            showLink={false}
            afterTrigger={
              <Segmented
                label={t("popup.position")}
                help={t(
                  corner
                    ? "popup.position.cornerHelp"
                    : "popup.position.centerHelp",
                )}
                value={popup.style.position}
                onChange={(v) => onChange(setPopupPosition(popup, v))}
                options={["bottom-left", "center", "bottom-right"].map((v) => ({
                  value: v,
                  label: t(`popup.position.${v}`),
                }))}
              />
            }
            afterTriggerNote={
              /* A corner window keeps only a few controls (svp-player.js,
                 .svp-pp-corner): say so, so missing ones don't look broken. */
              corner ? (
                <LayoutCallout
                  info
                  title={t("popup.corner.controlsTitle")}
                  details={
                    <>
                      <Clip name="popup-corner" still="popup-corner" />
                      <p className="pp-drawer-lead">
                        {t("popup.corner.controlsNote")}
                      </p>
                      <DrawerSection title={t("popup.details.whatShoppersSee")}>
                        <DrawerFigures
                          items={[
                            {
                              art: <Shot name="popup-corner" />,
                              caption: t("popup.corner.details.inCorner"),
                              text: t("popup.corner.details.cornerList"),
                            },
                            {
                              art: <Shot name="popup-corner-fullscreen" />,
                              caption: t("popup.corner.details.inFull"),
                              text: t("popup.corner.details.fullList"),
                            },
                          ]}
                        />
                      </DrawerSection>
                      <DrawerSection title={t("popup.details.goodToKnow")}>
                        <ul className="pp-drawer-list">
                          <li>{t("popup.corner.details.why")}</li>
                          <li>{t("popup.corner.details.where")}</li>
                        </ul>
                      </DrawerSection>
                    </>
                  }
                >
                  {t("popup.corner.controlsShort")}
                </LayoutCallout>
              ) : null
            }
          />
          <Note>{t("popup.tabs.styleNote")}</Note>
        </>
      )}
    </BlockStack>
  );
}

// ── 2. Lightbox ──────────────────────────────────────────────────────────

/**
 * The lightbox: a full-screen viewer over a dimmed page (mode "lightbox").
 * Works on its own; turning it on turns the Popup off.
 *
 * @param {object}   props
 * @param {object}   props.popup        full popup settings
 * @param {Function} props.onChange     receives the next popup settings
 * @param {boolean}  props.isMultiple   grid player
 * @param {string}   props.playerId     for the copy-paste link snippet
 * @param {Function} props.onPickImage  opens the image picker (thumbnail)
 */
export function LightboxSettings(props) {
  const { popup, onChange, isMultiple = false } = props;
  const t = useT("customize");
  const set = useSetter(popup, onChange);
  const on = isLightbox(popup);
  const gallery = popup.style.gallery || {};

  return (
    <BlockStack gap="400">
      <WithHelp help={t("popup.lightbox.help")}>
        <ToggleControl
          label={t("popup.lightbox.enable")}
          value={on}
          onChange={(v) => onChange(setLightboxOn(popup, v))}
        />
      </WithHelp>
      {on && (
        <>
          <LayoutCallout
            info
            title={t("popup.lightbox.calloutTitle")}
            details={
              <>
                <Clip name="lightbox-open" still="lightbox-open" />
                <p className="pp-drawer-lead">{t("popup.lightbox.help")}</p>
                <DrawerSection title={t("popup.details.whatShoppersSee")}>
                  <DrawerFigures
                    items={[
                      {
                        art: <Shot name="lightbox-page" />,
                        caption: t("popup.lightbox.details.onPage"),
                        text: t("popup.lightbox.details.onPageText"),
                      },
                      {
                        art: <Shot name="lightbox-open" />,
                        caption: t("popup.lightbox.details.afterClick"),
                        text: t("popup.lightbox.details.afterClickText"),
                      },
                    ]}
                  />
                </DrawerSection>
                <DrawerSection title={t("popup.details.goodToKnow")}>
                  <ul className="pp-drawer-list">
                    <li>{t("popup.lightbox.details.closing")}</li>
                    <li>{t("popup.lightbox.details.style")}</li>
                  </ul>
                </DrawerSection>
              </>
            }
          >
            {t("popup.lightbox.short")}
          </LayoutCallout>
          <Divider />

          {/* The Lightbox buttons: one group with the top-bar
              buttons (slideshow play / pause, sound, fullscreen) and the
              gallery parts (arrows, strip, counter, slideshow on at open).
              It stays the same whatever the Viewer Style: the Story and
              Shorts & Reels viewers' own buttons are set under Viewer
              Style. A single video has only the sound and fullscreen
              buttons. */}
          <>
            <BlockStack gap="200">
              <Heading>{t("popup.lbButtons")}</Heading>
              {LIGHTBOX_BUTTONS.filter(
                (k) => isMultiple || k !== "slideshow",
              ).map((k) => (
                <ToggleControl
                  key={k}
                  label={t(`popup.lbButtons.${k}`)}
                  value={gallery[k] !== false}
                  onChange={(v) =>
                    set("style", "gallery", { ...gallery, [k]: v })
                  }
                />
              ))}
              {(isMultiple ? GALLERY_PARTS : []).map((k) => (
                <ToggleControl
                  key={k}
                  label={t(`popup.gallery.${k}`)}
                  value={gallery[k] !== false}
                  onChange={(v) =>
                    set("style", "gallery", { ...gallery, [k]: v })
                  }
                />
              ))}
              {/* Where each button sits, drawn with the merchant's own
                  switches: parts turned off are left out of the drawing. */}
              <LayoutCallout
                info
                title={t("popup.lbButtons.calloutTitle")}
                details={
                  <>
                    {/* A single video has no counter, arrows or strip. */}
                    <Clip
                      {...(isMultiple
                        ? {
                            name: "lightbox-buttons",
                            still: "lightbox-classic",
                          }
                        : { name: "lightbox-open", still: "lightbox-open" })}
                    />
                    <p className="pp-drawer-lead">
                      {t(
                        isMultiple
                          ? "popup.lbButtons.details.intro"
                          : "popup.lbButtons.singleHelp",
                      )}
                    </p>
                    <DrawerSection title={t("popup.details.whatShoppersSee")}>
                      <div className="pp-drawer-art">
                        <Shot name="lightbox-classic" />
                      </div>
                      <DrawerLegend
                        items={[
                          ...(isMultiple
                            ? [
                                {
                                  label: t("popup.gallery.counter"),
                                  on: gallery.counter !== false,
                                },
                                {
                                  label: t("popup.lbButtons.slideshow"),
                                  on: gallery.slideshow !== false,
                                },
                              ]
                            : []),
                          {
                            label: t("popup.lbButtons.sound"),
                            on: gallery.sound !== false,
                          },
                          {
                            label: t("popup.lbButtons.fullscreen"),
                            on: gallery.fullscreen !== false,
                          },
                          ...(isMultiple
                            ? [
                                {
                                  label: t("popup.gallery.arrows"),
                                  on: gallery.arrows !== false,
                                },
                                {
                                  label: t("popup.gallery.strip"),
                                  on: gallery.strip !== false,
                                },
                              ]
                            : []),
                        ]}
                      />
                    </DrawerSection>
                    {isMultiple && (
                      <DrawerSection title={t("popup.details.goodToKnow")}>
                        <ul className="pp-drawer-list">
                          <li>{t("popup.lbButtons.details.slideshow")}</li>
                          <li>{t("popup.lbButtons.details.story")}</li>
                        </ul>
                      </DrawerSection>
                    )}
                  </>
                }
              >
                {t(
                  isMultiple
                    ? "popup.lbButtons.short"
                    : "popup.lbButtons.singleShort",
                )}
              </LayoutCallout>
            </BlockStack>
            <Divider />
          </>

          <Note>{t("popup.tabs.styleNote")}</Note>
        </>
      )}
    </BlockStack>
  );
}

// ── 3. Viewer Style ──────────────────────────────────────────────────────

/**
 * @param {object}   props
 * @param {object}   props.popup       full popup settings
 * @param {Function} props.onChange    receives the next popup settings
 * @param {Array}    props.videos      [{ url, videoType }] the player's videos
 * @param {Array}    props.ratio       the player's desktop ratio [w, h]
 * @param {boolean}  props.isMultiple  grid player
 */
export function ViewerStyleSettings({ popup, onChange, isMultiple = false }) {
  const t = useT("customize");
  const set = useSetter(popup, onChange);

  if (!isPopupOn(popup)) return <PopupOffNote />;

  // Story / Shorts & Reels are lightbox viewers; the popup window is Classic.
  const lightbox = isLightbox(popup);

  return (
    <BlockStack gap="400">
      {/* Viewer style: Story / Shorts & Reels swipe between videos, so only
          grid players have them, and only in the lightbox. */}
      {isMultiple && lightbox && (
        <BlockStack gap="300">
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
          <LayoutCallout
            info
            title={`${t("popup.viewer")}: ${t(`popup.viewer.${popup.style.viewer}`)}`}
            details={
              <>
                <Clip {...VIEWER_CLIP[popup.style.viewer]} />
                <p className="pp-drawer-lead">
                  {t("popup.viewer.details.intro")}
                </p>
                <DrawerSection title={t("popup.details.whatShoppersSee")}>
                  <div className="pp-drawer-options">
                    {LIGHTBOX_VIEWERS.map((v) => (
                      <DetailOption
                        key={v}
                        tone="is-info"
                        name={t(`popup.viewer.${v}`)}
                        current={popup.style.viewer === v}
                        art={
                          v === "classic" ? (
                            <Shot name="lightbox-classic" />
                          ) : v === "story" ? (
                            <Shot name="lightbox-story" />
                          ) : (
                            <Shot name="lightbox-reels" />
                          )
                        }
                      >
                        {t(`popup.viewer.${v}Help`)}
                      </DetailOption>
                    ))}
                  </div>
                </DrawerSection>
                <DrawerSection title={t("popup.details.goodToKnow")}>
                  <ul className="pp-drawer-list">
                    <li>{t("popup.shape.storyHelp")}</li>
                    <li>{t("popup.controls.help")}</li>
                    <li>{t("popup.viewer.singleClassic")}</li>
                  </ul>
                </DrawerSection>
              </>
            }
          >
            {t(`popup.viewer.${popup.style.viewer}Short`)}
          </LayoutCallout>
          {viewerIsStory(popup.style.viewer) && (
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
          {/* The Story / Shorts & Reels viewers' own buttons over the video
              (style.controls; no Fullscreen: that button only exists on a
              story in a corner). Kept here with the viewer, apart from the
              Lightbox's buttons, so neither changes the other. */}
          {viewerIsStory(popup.style.viewer) && (
            <BlockStack gap="200">
              <Heading help={t("popup.controls.help")}>
                {t("popup.controls")}
              </Heading>
              {VIEWER_CONTROLS.filter(
                (k) => k !== "fullscreen" && k !== "sound",
              ).map((k) => (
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
        </BlockStack>
      )}
      {(!isMultiple || !lightbox) && (
        <InfoLine
          text={`${t("popup.viewer")}: ${t("popup.viewer.classic")}`}
          help={t(
            !lightbox
              ? "popup.viewer.popupClassic"
              : "popup.viewer.singleClassic",
          )}
        />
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

      <Divider />

      {/* Button below the video */}
      <BlockStack gap="300">
        <WithHelp help={t("popup.cta.help")}>
          <ToggleControl
            label={t("popup.cta.enable")}
            value={popup.cta.enabled}
            onChange={(v) => set("cta", "enabled", v)}
          />
        </WithHelp>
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
    </BlockStack>
  );
}

// ── 3. Style: options shared by Popup and Lightbox ───────────────────────

/**
 * Everything the Popup and the Lightbox share, for whichever is on: size,
 * the viewer (style, animation, button below the video), background and
 * closing, auto open and the copy-paste link.
 *
 * @param {object}   props
 * @param {object}   props.popup       full popup settings
 * @param {Function} props.onChange    receives the next popup settings
 * @param {boolean}  props.isMultiple  grid player
 * @param {string}   props.playerId    for the copy-paste link snippet
 */
export function PopupStyleSettings(props) {
  const { popup, onChange, isMultiple = false } = props;
  const t = useT("customize");

  if (!isPopupOn(popup)) return <PopupOffNote />;

  return (
    <BlockStack gap="400">
      <BlockStack gap="300">
        <Heading>{t("popup.window")}</Heading>
        <SizeSetting
          popup={popup}
          onChange={onChange}
          isMultiple={isMultiple}
        />
      </BlockStack>
      <Divider />
      <BlockStack gap="300">
        <Heading>{t("section.viewerStyle")}</Heading>
        <ViewerStyleSettings
          popup={popup}
          onChange={onChange}
          isMultiple={isMultiple}
        />
      </BlockStack>
      <Divider />
      <OverlaySettings
        popup={popup}
        onChange={onChange}
        corner={isCornerVideo(popup)}
      />
      <Divider />
      <OpenerSettings {...props} showTrigger={false} />
    </BlockStack>
  );
}

// ── Popup & Lightbox: one section, three tabs ────────────────────────────

const PANEL_TABS = ["popup", "lightbox", "style"];
/**
 * The Popup & Lightbox section: Popup and Lightbox each have their own tab
 * with their switch; the Style tab holds what they share and the Viewer
 * Style. Only one of the two is on at a time: while one is on, the other's
 * tab is locked, with a tooltip saying to turn the first one off. Opens on
 * the tab of whichever is on.
 *
 * Takes the same props as PopupTriggerSettings / LightboxSettings.
 */
export function PopupLightboxTabs(props) {
  const { popup } = props;
  const t = useT("customize");
  const [selected, setTab] = useState(isLightbox(popup) ? "lightbox" : "popup");
  const isOn = {
    popup: isPopupWindow(popup),
    lightbox: isLightbox(popup),
  };
  // A mode's tab is locked while the other mode is on.
  const locked = { popup: isOn.lightbox, lightbox: isOn.popup, style: false };
  // Never left on a locked tab: show the mode that is on instead.
  const tab = locked[selected] ? (isOn.popup ? "popup" : "lightbox") : selected;
  const open = PANEL_TABS.filter((k) => !locked[k]);
  const label = {
    popup: t("section.popupOnly"),
    lightbox: t("section.lightbox"),
    style: t("popup.tabs.style"),
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const dir = document.dir === "rtl" ? -step : step;
    // Locked tabs are skipped.
    const next = open[(open.indexOf(tab) + dir + open.length) % open.length];
    setTab(next);
    e.currentTarget.querySelector(`[data-tab="${next}"]`)?.focus();
  };

  return (
    <BlockStack gap="400">
      <div className="pp-tabs" role="tablist" onKeyDown={onKeyDown}>
        {PANEL_TABS.map((k) => {
          const button = (
            <button
              key={k}
              type="button"
              role="tab"
              id={`pp-tab-${k}`}
              data-tab={k}
              aria-selected={tab === k}
              aria-controls={`pp-tabpanel-${k}`}
              // aria-disabled, not disabled: a disabled button gets no
              // hover, so its tooltip would never show.
              aria-disabled={locked[k] || undefined}
              tabIndex={tab === k ? 0 : -1}
              className={`pp-tab${tab === k ? " is-active" : ""}${
                locked[k] ? " is-locked" : ""
              }`}
              onClick={() => !locked[k] && setTab(k)}
            >
              {k in isOn && (
                <span
                  className={`pp-tab-dot${isOn[k] ? " is-on" : ""}`}
                  aria-hidden="true"
                />
              )}
              {label[k]}
            </button>
          );
          return locked[k] ? (
            <Tooltip
              key={k}
              content={t(`popup.tabs.${k}Locked`)}
              preferredPosition="above"
              activatorWrapper="div"
            >
              {button}
            </Tooltip>
          ) : (
            button
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`pp-tabpanel-${tab}`}
        aria-labelledby={`pp-tab-${tab}`}
      >
        {tab === "popup" ? (
          <PopupTriggerSettings {...props} />
        ) : tab === "lightbox" ? (
          <LightboxSettings {...props} />
        ) : (
          <PopupStyleSettings {...props} />
        )}
      </div>
    </BlockStack>
  );
}
