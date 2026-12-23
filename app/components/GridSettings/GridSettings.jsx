import { useCallback } from "react";
import SelectInput from "../SelectInput/SelectInput";
import RangeSlider from "../RangeSlider/RangeSlider";
import ColorController from "../ColorController/ColorController";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import { useT } from "../../i18n";
import {
  CAROUSEL_PLAY,
  CAROUSEL_PRODUCTS,
  CAROUSEL_STYLES,
  GRID_LAYOUTS,
  NAV_ARROW_ICONS,
  NAV_ARROW_POSITIONS,
  NAV_ARROW_SHAPES,
  NAV_DOT_POSITIONS,
  NAV_DOT_STYLES,
  SLIDE_EFFECTS,
  SLIDE_SPEEDS,
  normalizeNav,
  normalizeStories,
} from "../../utils/popupSettings";

/**
 * GridSettings — layout controls for the multi-video player.
 *
 * Built on s-select / s-number-field / s-switch. The clamping logic is
 * unchanged; what went away is the markup around it — three
 * `.gs-column-input` number boxes with unassociated captions and a
 * checkbox-hack switch.
 *
 * View Mode is a select rather than the segmented <s-button-group> it was:
 * that group declares `slotAssignment: "manual"` with only `primary-action`
 * and `secondary-actions` slots, so its three unslotted buttons were never
 * assigned anywhere and the control rendered as empty space — Carousel and
 * Slider were unreachable even though both are implemented end to end (the
 * preview in app.videos_.$id.jsx and `svp-player.js` on the storefront).
 * Slotting them properly is not a fix either: a segmented group requires
 * gap="none", which only accepts `secondary` variants, leaving no way to show
 * which mode is active.
 *
 * The three device silhouettes next to Desktop/Tablet/Mobile are gone: they
 * repeated the text label beside them, and polaris-1.js has no device icon to
 * swap them for. Which device is being previewed is now said in words, under
 * the field it applies to, rather than encoded as a colour.
 *
 * Stories (circle bubbles) is a Pro view: a row of round bubbles that open a
 * full-screen story viewer. Its look lives in `gridSettings.stories` (see
 * normalizeStories in utils/popupSettings.js). Free shops see it disabled.
 */
// Labels are message keys ("multiVideo" / "controls"), translated at render.
const VIEW_MODES = [
  { value: "grid", labelKey: "grid.viewMode.grid" },
  { value: "carousel", labelKey: "grid.viewMode.carousel" },
  { value: "slider", labelKey: "grid.viewMode.slider" },
  { value: "stories", labelKey: "grid.viewMode.stories", pro: true },
];
const ALIGNS = ["left", "center", "right"];

const COLUMN_LIMITS = { desktop: [1, 6], tablet: [1, 4], mobile: [1, 3] };
const COLUMN_FIELDS = [
  { key: "desktop", labelKey: "device.desktop" },
  { key: "tablet", labelKey: "device.tablet" },
  { key: "mobile", labelKey: "device.mobile" },
];

// Small pictures of each grid layout: [x, y, width, height] boxes on a 36×28
// canvas, drawn the way the layout arranges its tiles.
const LAYOUT_ICONS = {
  standard: [
    [0, 0, 11, 8], [12.5, 0, 11, 8], [25, 0, 11, 8],
    [0, 10, 11, 8], [12.5, 10, 11, 8], [25, 10, 11, 8],
    [0, 20, 11, 8], [12.5, 20, 11, 8], [25, 20, 11, 8],
  ],
  masonry: [
    [0, 0, 11, 12], [0, 14, 11, 14],
    [12.5, 0, 11, 7], [12.5, 9, 11, 11], [12.5, 22, 11, 6],
    [25, 0, 11, 10], [25, 12, 11, 16],
  ],
  featured: [
    [0, 0, 23.5, 18], [25, 0, 11, 8], [25, 10, 11, 8],
    [0, 20, 11, 8], [12.5, 20, 11, 8], [25, 20, 11, 8],
  ],
  mosaic: [
    [0, 0, 17, 13], [18.5, 0, 17.5, 6], [18.5, 7, 17.5, 6],
    [0, 15, 17, 6], [0, 22, 17, 6], [18.5, 15, 17.5, 13],
  ],
};

// Carousel styles, same canvas. Faded boxes are the side tiles.
const CAROUSEL_ICONS = {
  standard: [
    [0, 6, 11, 16], [12.5, 6, 11, 16], [25, 6, 11, 16],
  ],
  peek: [
    [0, 6, 14, 16], [15.5, 6, 14, 16], [31, 6, 5, 16, 0.45],
  ],
  center: [
    [0, 9, 8, 10, 0.45], [9.5, 4, 17, 20], [28, 9, 8, 10, 0.45],
  ],
  coverflow: [
    [0, 8, 9, 12, 0.45, "skewY(12deg)"], [10, 4, 16, 20],
    [27, 8, 9, 12, 0.45, "skewY(-12deg)"],
  ],
};

/**
 * Picture tiles for a set of layouts (grid layout, carousel style). A radio
 * group: arrow keys move between them like any radio set, since they are real
 * radios.
 */
const GridLayoutPicker = ({
  label,
  value,
  labelFor,
  onChange,
  options = GRID_LAYOUTS,
  icons = LAYOUT_ICONS,
  name = "grid_layout",
}) => (
  <fieldset className="gs-layout-picker">
    <style>{`
      .gs-layout-picker { border: 0; margin: 0; padding: 0; min-width: 0; }
      .gs-layout-picker legend { padding: 0; margin-bottom: 6px; font-size: 13px; font-weight: 450; color: #303030; }
      .gs-layout-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
      .gs-layout-opt { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px;
        padding: 10px 4px 8px; border: 1px solid #e3e3e3; border-radius: 10px; background: #fff;
        cursor: pointer; color: #8a8a8a; transition: border-color .15s, background .15s, color .15s; }
      .gs-layout-opt:hover { border-color: #b5b5b5; background: #fafafa; }
      .gs-layout-opt input { position: absolute; opacity: 0; width: 1px; height: 1px; pointer-events: none; }
      .gs-layout-opt:has(input:checked) { border: 2px solid #303030; padding: 9px 3px 7px; color: #303030; background: #f7f7f7; }
      .gs-layout-opt:has(input:focus-visible) { outline: 2px solid #005bd3; outline-offset: 2px; }
      .gs-layout-opt svg { display: block; width: 100%; max-width: 44px; height: auto; }
      .gs-layout-name { font-size: 12px; line-height: 16px; color: #303030; text-align: center; overflow-wrap: anywhere; }
    `}</style>
    <legend>{label}</legend>
    <div className="gs-layout-grid">
      {options.map((v) => (
        <label key={v} className="gs-layout-opt">
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
          />
          <svg viewBox="0 0 36 28" aria-hidden="true">
            {icons[v].map(([x, y, w, h, opacity = 1, transform], i) => (
              <rect
                key={i}
                x={x}
                y={y}
                width={w}
                height={h}
                rx="1.5"
                fill="currentColor"
                fillOpacity={opacity}
                style={
                  transform
                    ? { transform, transformBox: "fill-box", transformOrigin: "center" }
                    : undefined
                }
              />
            ))}
          </svg>
          <span className="gs-layout-name">{labelFor(v)}</span>
        </label>
      ))}
    </div>
  </fieldset>
);

const clamp = (value, min, max, fallback) => {
  const num = parseInt(value, 10);
  return Number.isNaN(num) ? fallback : Math.max(min, Math.min(max, num));
};

const GridSettings = ({
  gridSettings,
  setGridSettings,
  activeDevice,
  isPremium = false,
  // The player's brand colour: what the active dot uses until one is picked.
  brandColor = "#202223",
  // Global settings → Autoplay is on. It plays the first video whatever
  // Video playback says, so Click to play / Play on hover warn about it and
  // offer to turn it off (onAutoplayOff) rather than look broken.
  autoPlayOn = false,
  onAutoplayOff,
  // Popup is on and opens from something that replaces the whole block on
  // the store ("button", "selector" or "thumbnailOne"), so none of these
  // layout settings show there. A banner says so and offers
  // onShowLayout, which switches the popup to open from every thumbnail
  // (the layout stays and each tile opens its video). Mirrors
  // svpPopupMount in svp-player.js.
  replacedBy = null,
  onShowLayout,
}) => {
  const t = useT("multiVideo");
  const tControls = useT("controls");
  const tCustomize = useT("customize");
  const tCommon = useT("common");
  const viewMode = gridSettings.viewMode || "grid";
  const stories = viewMode === "stories";
  // Auto scroll moves on its own: no loop, autoplay, arrows or dots.
  const marquee =
    (viewMode === "carousel" || viewMode === "slider") &&
    gridSettings.slideEffect === "marquee";
  // Carousel / slider arrows and dots (gridSettings.nav).
  const nav = normalizeNav(gridSettings.nav);
  const setNav = useCallback(
    (key, value) =>
      setGridSettings((prev) => ({
        ...prev,
        nav: { ...normalizeNav(prev.nav), [key]: value },
      })),
    [setGridSettings],
  );
  const storySettings = normalizeStories(gridSettings.stories);

  const handleViewModeChange = useCallback(
    (mode) => setGridSettings((prev) => ({ ...prev, viewMode: mode })),
    [setGridSettings],
  );

  const handleGridLayoutChange = useCallback(
    (layout) => setGridSettings((prev) => ({ ...prev, gridLayout: layout })),
    [setGridSettings],
  );

  const handleCarouselStyleChange = useCallback(
    (style) => setGridSettings((prev) => ({ ...prev, carouselStyle: style })),
    [setGridSettings],
  );

  const handleColumnChange = useCallback(
    (device, value) => {
      const [min, max] = COLUMN_LIMITS[device];
      setGridSettings((prev) => ({
        ...prev,
        columns: { ...prev.columns, [device]: clamp(value, min, max, min) },
      }));
    },
    [setGridSettings],
  );

  const handleGapChange = useCallback(
    (value) =>
      setGridSettings((prev) => ({ ...prev, gap: clamp(value, 0, 100, 0) })),
    [setGridSettings],
  );

  const handleAutoplayChange = useCallback(
    (checked) => setGridSettings((prev) => ({ ...prev, autoplay: checked })),
    [setGridSettings],
  );

  const handleAutoplaySpeedChange = useCallback(
    (value) =>
      setGridSettings((prev) => ({
        ...prev,
        autoplaySpeed: clamp(value, 2, 10, 3),
      })),
    [setGridSettings],
  );

  const handleStoryChange = useCallback(
    (key, value) =>
      setGridSettings((prev) => ({
        ...prev,
        stories: normalizeStories({ ...prev.stories, [key]: value }),
      })),
    [setGridSettings],
  );

  const body = (
    <s-stack direction="block" gap="base">
      <SelectInput
        label={t("grid.viewMode")}
        name="view_mode"
        options={VIEW_MODES.map(({ value, labelKey, pro }) => ({
          value,
          label:
            pro && !isPremium
              ? `${t(labelKey)} (${tCommon("pro")})`
              : t(labelKey),
          // A free shop can't pick it, but one that already has it (after a
          // downgrade) still sees what is selected.
          disabled: pro && !isPremium && viewMode !== value,
        }))}
        value={viewMode}
        onChange={handleViewModeChange}
      />

      {viewMode === "grid" && (
        <s-stack direction="block" gap="small-200">
          <GridLayoutPicker
            label={t("grid.layout")}
            value={gridSettings.gridLayout || "standard"}
            labelFor={(v) => t(`grid.layout.${v}`)}
            onChange={handleGridLayoutChange}
          />
          <s-text color="subdued">
            {t(`grid.layout.${gridSettings.gridLayout || "standard"}Help`)}
          </s-text>
        </s-stack>
      )}

      {viewMode === "carousel" && (
        <s-stack direction="block" gap="small-200">
          <GridLayoutPicker
            label={t("grid.carouselStyle")}
            name="carousel_style"
            options={CAROUSEL_STYLES}
            icons={CAROUSEL_ICONS}
            value={gridSettings.carouselStyle || "standard"}
            labelFor={(v) => t(`grid.carouselStyle.${v}`)}
            onChange={handleCarouselStyleChange}
          />
          <s-text color="subdued">
            {t(`grid.carouselStyle.${gridSettings.carouselStyle || "standard"}Help`)}
          </s-text>
          {!marquee && (
          <s-switch
            label={t("grid.carouselLoop")}
            details={t("grid.carouselLoopHelp")}
            checked={gridSettings.carouselLoop === true}
            onChange={(event) =>
              setGridSettings((prev) => ({
                ...prev,
                carouselLoop: event.target.checked,
              }))
            }
          />
          )}
        </s-stack>
      )}

      {!stories && (
        <s-stack direction="block" gap="small-200">
          <SelectInput
            label={t("grid.carouselPlay")}
            name="carousel_play"
            options={CAROUSEL_PLAY.map((v) => ({
              value: v,
              label: t(`grid.carouselPlay.${v}`),
            }))}
            value={gridSettings.carouselPlay || "click"}
            onChange={(v) =>
              setGridSettings((prev) => ({ ...prev, carouselPlay: v }))
            }
          />
          <s-text color="subdued">
            {t(`grid.carouselPlay.${gridSettings.carouselPlay || "click"}Help`)}
          </s-text>
          {autoPlayOn &&
            ["click", "hover"].includes(gridSettings.carouselPlay || "click") && (
              <s-banner tone="info">
                <s-stack direction="block" gap="small-200">
                  <s-text>{t("grid.carouselPlay.autoplayConflict")}</s-text>
                  {typeof onAutoplayOff === "function" && (
                    <s-button onClick={onAutoplayOff}>
                      {t("grid.carouselPlay.autoplayOff")}
                    </s-button>
                  )}
                </s-stack>
              </s-banner>
            )}
          {(gridSettings.carouselPlay === "active" ||
            gridSettings.carouselPlay === "hover") && (
            <>
              <SelectInput
                label={t("grid.carouselProducts")}
                name="carousel_products"
                options={CAROUSEL_PRODUCTS.map((v) => ({
                  value: v,
                  label: t(`grid.carouselProducts.${v}`),
                }))}
                value={gridSettings.carouselProducts || "playing"}
                onChange={(v) =>
                  setGridSettings((prev) => ({ ...prev, carouselProducts: v }))
                }
              />
              <s-text color="subdued">{t("grid.carouselProductsHelp")}</s-text>
            </>
          )}
        </s-stack>
      )}

      {(viewMode === "carousel" || viewMode === "slider") && (
        <s-stack direction="block" gap="small-200">
          <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
            <SelectInput
              label={t("grid.slideEffect")}
              name="slide_effect"
              options={SLIDE_EFFECTS.map((v) => ({
                value: v,
                label: t(`grid.slideEffect.${v}`),
              }))}
              value={gridSettings.slideEffect || "slide"}
              onChange={(v) =>
                setGridSettings((prev) => ({ ...prev, slideEffect: v }))
              }
            />
            <SelectInput
              label={t("grid.slideSpeed")}
              name="slide_speed"
              options={SLIDE_SPEEDS.map((v) => ({
                value: v,
                label: t(`grid.slideSpeed.${v}`),
              }))}
              value={gridSettings.slideSpeed || "normal"}
              onChange={(v) =>
                setGridSettings((prev) => ({ ...prev, slideSpeed: v }))
              }
            />
          </s-grid>
          {(gridSettings.slideEffect || "slide") !== "slide" && (
            <s-text color="subdued">
              {t(`grid.slideEffect.${gridSettings.slideEffect}Help`)}
            </s-text>
          )}
        </s-stack>
      )}

      {stories && (
        <s-stack direction="block" gap="base">
          <s-text color="subdued">
            {tCustomize("popup.view.storiesHelp")}
          </s-text>
          {!isPremium && (
            <s-banner tone="warning">{t("grid.storiesPro")}</s-banner>
          )}
          <RangeSlider
            label={tCustomize("popup.bubble.size")}
            min={56}
            max={140}
            step={2}
            initialValue={0}
            value={storySettings.bubbleSize}
            onChange={(v) => handleStoryChange("bubbleSize", v)}
          />
          <SelectInput
            label={tCustomize("popup.align")}
            name="stories_align"
            options={ALIGNS.map((v) => ({
              value: v,
              label: tCustomize(`popup.align.${v}`),
            }))}
            value={storySettings.align}
            onChange={(v) => handleStoryChange("align", v)}
          />
          <SelectInput
            label={t("grid.storiesLayout")}
            name="stories_layout"
            options={["scroll", "wrap"].map((v) => ({
              value: v,
              label: t(`grid.storiesLayout.${v}`),
            }))}
            value={storySettings.layout}
            onChange={(v) => handleStoryChange("layout", v)}
          />
          <s-text color="subdued">
            {t(`grid.storiesLayout.${storySettings.layout}Help`)}
          </s-text>
          <ToggleControl
            label={t("grid.storiesBubblePlay")}
            details={t("grid.storiesBubblePlayHelp")}
            value={storySettings.bubblePlay}
            onChange={(v) => handleStoryChange("bubblePlay", v)}
          />
          <SelectInput
            label={t("grid.storiesDirection")}
            name="stories_direction"
            options={["horizontal", "vertical"].map((v) => ({
              value: v,
              label: t(`grid.storiesDirection.${v}`),
            }))}
            value={storySettings.direction}
            onChange={(v) => handleStoryChange("direction", v)}
          />
          <SelectInput
            label={t("grid.storiesOpen")}
            name="stories_open"
            options={[
              "lightbox",
              "bottom-right",
              "bottom-left",
              "top-right",
              "top-left",
            ].map((v) => ({
              value: v,
              label: t(`grid.storiesOpen.${v}`),
            }))}
            value={storySettings.open}
            onChange={(v) => handleStoryChange("open", v)}
          />
          <s-text color="subdued">{t("grid.storiesTapHelp")}</s-text>
          <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
            <ColorController
              label={tCustomize("popup.bubble.ringFrom")}
              value={storySettings.ringFrom}
              onChange={(v) => handleStoryChange("ringFrom", v)}
            />
            <ColorController
              label={tCustomize("popup.bubble.ringTo")}
              value={storySettings.ringTo}
              onChange={(v) => handleStoryChange("ringTo", v)}
            />
          </s-grid>
          <ToggleControl
            label={tCustomize("popup.bubble.labels")}
            value={storySettings.labels}
            onChange={(v) => handleStoryChange("labels", v)}
          />
          <s-number-field
            label={t("grid.bubbleGap")}
            suffix="px"
            min={4}
            max={40}
            value={String(gridSettings.gap ?? 16)}
            onInput={(event) => handleGapChange(event.target.value)}
          />
        </s-stack>
      )}

      {!stories && (
        <ToggleControl
          label={t("grid.fullWidth")}
          details={t("grid.fullWidthHelp")}
          value={gridSettings.fullWidth === true}
          onChange={(v) => setGridSettings((prev) => ({ ...prev, fullWidth: v }))}
        />
      )}

      {viewMode !== "slider" && !stories && (
        <s-stack direction="block" gap="small-200">
          <s-heading>{t("grid.videosPerRow")}</s-heading>
          <s-grid gridTemplateColumns="repeat(3, 1fr)" gap="small-200">
            {COLUMN_FIELDS.map(({ key, labelKey }) => (
              <s-number-field
                key={key}
                label={tControls(labelKey)}
                details={
                  activeDevice === key ? t("grid.previewing") : undefined
                }
                min={COLUMN_LIMITS[key][0]}
                max={COLUMN_LIMITS[key][1]}
                value={String(gridSettings.columns?.[key] || 1)}
                onInput={(event) => handleColumnChange(key, event.target.value)}
              />
            ))}
          </s-grid>
          <s-number-field
            label={t("grid.gap")}
            suffix="px"
            min={0}
            max={100}
            value={String(gridSettings.gap || 0)}
            onInput={(event) => handleGapChange(event.target.value)}
          />
        </s-stack>
      )}

      {(viewMode === "carousel" || viewMode === "slider") && !marquee && (
        <s-stack direction="block" gap="small-200">
          <s-switch
            label={t("grid.autoplay")}
            checked={gridSettings.autoplay || false}
            onChange={(event) => handleAutoplayChange(event.target.checked)}
          />
          {gridSettings.autoplay && (
            <s-number-field
              label={t("grid.interval")}
              suffix={t("grid.secondsSuffix")}
              min={2}
              max={10}
              value={String(gridSettings.autoplaySpeed || 3)}
              onInput={(event) => handleAutoplaySpeedChange(event.target.value)}
            />
          )}
        </s-stack>
      )}

      {(viewMode === "carousel" || viewMode === "slider") && !marquee && (
        <s-stack direction="block" gap="small-200">
          <s-heading>{t("grid.nav.title")}</s-heading>

          <ToggleControl
            label={t("grid.nav.arrows")}
            value={nav.arrows}
            onChange={(v) => setNav("arrows", v)}
          />
          {nav.arrows && (
            <>
              <SelectInput
                label={t("grid.nav.arrowPosition")}
                name="nav_arrow_position"
                options={NAV_ARROW_POSITIONS.map((v) => ({
                  value: v,
                  label: t(`grid.nav.arrowPosition.${v}`),
                }))}
                value={nav.arrowPosition}
                onChange={(v) => setNav("arrowPosition", v)}
              />
              <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
                <SelectInput
                  label={t("grid.nav.arrowIcon")}
                  name="nav_arrow_icon"
                  options={NAV_ARROW_ICONS.map((v) => ({
                    value: v,
                    label: t(`grid.nav.arrowIcon.${v}`),
                  }))}
                  value={nav.arrowIcon}
                  onChange={(v) => setNav("arrowIcon", v)}
                />
                <SelectInput
                  label={t("grid.nav.arrowShape")}
                  name="nav_arrow_shape"
                  options={NAV_ARROW_SHAPES.map((v) => ({
                    value: v,
                    label: t(`grid.nav.arrowShape.${v}`),
                  }))}
                  value={nav.arrowShape}
                  onChange={(v) => setNav("arrowShape", v)}
                />
              </s-grid>
              <RangeSlider
                label={t("grid.nav.arrowSize")}
                min={24}
                max={64}
                step={2}
                initialValue={0}
                value={nav.arrowSize}
                onChange={(v) => setNav("arrowSize", v)}
              />
              <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
                <ColorController
                  label={t("grid.nav.arrowBg")}
                  value={nav.arrowBg}
                  onChange={(v) => setNav("arrowBg", v)}
                />
                <ColorController
                  label={t("grid.nav.arrowColor")}
                  value={nav.arrowColor}
                  onChange={(v) => setNav("arrowColor", v)}
                />
              </s-grid>
            </>
          )}

          <ToggleControl
            label={t("grid.nav.dots")}
            value={nav.dots}
            onChange={(v) => setNav("dots", v)}
          />
          {nav.dots && (
            <>
              <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
                <SelectInput
                  label={t("grid.nav.dotStyle")}
                  name="nav_dot_style"
                  options={NAV_DOT_STYLES.map((v) => ({
                    value: v,
                    label: t(`grid.nav.dotStyle.${v}`),
                  }))}
                  value={nav.dotStyle}
                  onChange={(v) => setNav("dotStyle", v)}
                />
                <SelectInput
                  label={t("grid.nav.dotsPosition")}
                  name="nav_dots_position"
                  options={NAV_DOT_POSITIONS.map((v) => ({
                    value: v,
                    label: t(`grid.nav.dotsPosition.${v}`),
                  }))}
                  value={nav.dotsPosition}
                  onChange={(v) => setNav("dotsPosition", v)}
                />
              </s-grid>
              {nav.dotStyle !== "numbers" && (
                <RangeSlider
                  label={t("grid.nav.dotSize")}
                  min={4}
                  max={20}
                  initialValue={0}
                  value={nav.dotSize}
                  onChange={(v) => setNav("dotSize", v)}
                />
              )}
              <s-grid gridTemplateColumns="1fr 1fr" gap="small-200">
                <ColorController
                  label={t(nav.dotStyle === "numbers" ? "grid.nav.countBg" : "grid.nav.dotColor")}
                  value={nav.dotColor}
                  onChange={(v) => setNav("dotColor", v)}
                />
                <ColorController
                  label={t(nav.dotStyle === "numbers" ? "grid.nav.countColor" : "grid.nav.dotActiveColor")}
                  value={nav.dotActiveColor || brandColor}
                  onChange={(v) => setNav("dotActiveColor", v)}
                />
              </s-grid>
            </>
          )}
        </s-stack>
      )}
    </s-stack>
  );

  if (!replacedBy) return body;

  return (
    <s-stack direction="block" gap="base">
      <s-banner tone="warning" heading={t(`grid.replaced.${replacedBy}`)}>
        <s-stack direction="block" gap="small-200">
          <s-text>{t("grid.replaced.body")}</s-text>
          {typeof onShowLayout === "function" && (
            <s-button onClick={onShowLayout}>
              {t("grid.replaced.action")}
            </s-button>
          )}
        </s-stack>
      </s-banner>
      {/* Still editable (it comes back with thumbnails), just faded so it
          doesn't look like it is in use. */}
      <div style={{ opacity: 0.55 }}>{body}</div>
    </s-stack>
  );
};

export default GridSettings;
