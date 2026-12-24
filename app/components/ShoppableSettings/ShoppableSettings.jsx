/**
 * ShoppableSettings — the "Shoppable video" panel on the customize page.
 *
 * Built so a merchant can stop after two clicks: turn it on, pick products
 * with Shopify's own product picker, save. Each product then shows for the
 * whole video as a product card, with a "Shop" button listing them all.
 * Everything else (timing, hotspots, what happens after add to cart, colours)
 * already has a sensible value and is there to fine-tune.
 *
 * `shoppable` is the full normalised object from utils/shoppable.js and
 * `onChange` receives the next full object.
 */
import { useMemo, useRef, useState } from "react";
import {
  Badge,
  BlockStack,
  Button,
  ButtonGroup,
  Divider,
  Icon,
  InlineGrid,
  InlineStack,
  Text,
  TextField,
  Thumbnail,
} from "@shopify/polaris";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DeleteIcon,
  PlusIcon,
  ProductIcon,
} from "@shopify/polaris-icons";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import SelectInput from "../SelectInput/SelectInput";
import ColorController from "../ColorController/ColorController";
import {
  SHOP_CARD_STYLES,
  SHOP_MAX_TAGS,
  SHOP_POSITIONS,
  formatTime,
  parseTime,
  tagsForItem,
} from "../../utils/shoppable";
import { pickProducts } from "./pickProducts";
import { Clip, DetailOption, DrawerFigures, DrawerSection, LayoutCallout, Shot } from "../LearnMore/LearnMore";
import "./ShoppableSettings.css";

const LAYOUT_ART = {
  card: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="4" className="sp-video" />
      <rect x="6" y="24" width="30" height="10" rx="3" className="sp-card" />
      <rect x="8" y="26" width="6" height="6" rx="1.5" className="sp-thumb" />
      <rect x="16" y="27" width="10" height="2" rx="1" className="sp-line" />
      <rect x="28" y="26" width="6" height="6" rx="3" className="sp-accent" />
      <rect x="48" y="6" width="10" height="5" rx="2.5" className="sp-bag" />
    </svg>
  ),
  hotspot: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="4" className="sp-video" />
      <circle cx="22" cy="20" r="5" className="sp-ring" />
      <circle cx="22" cy="20" r="2.4" className="sp-dot" />
      <circle cx="42" cy="27" r="5" className="sp-ring" />
      <circle cx="42" cy="27" r="2.4" className="sp-dot" />
      <rect x="48" y="6" width="10" height="5" rx="2.5" className="sp-bag" />
    </svg>
  ),
};

const STATUS_TONE = {
  draft: "attention",
  archived: "critical",
  unlisted: "attention",
  soldout: "warning",
  deleted: "critical",
};

/** A time field: "1:23" in, seconds out. Keeps its own draft while typing. */
function TimeField({ label, value, onChange, placeholder, allowEmpty, errorText }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? (allowEmpty && !value ? "" : formatTime(value));
  const invalid = draft !== null && draft.trim() !== "" && parseTime(draft) === null;
  return (
    <TextField
      label={label}
      value={shown}
      placeholder={placeholder}
      autoComplete="off"
      inputMode="numeric"
      error={invalid ? errorText : undefined}
      onChange={(v) => setDraft(v)}
      onBlur={() => {
        if (draft === null) return;
        const s = draft.trim();
        if (s === "" && allowEmpty) onChange(0);
        else {
          const n = parseTime(s);
          if (n !== null) onChange(n);
          else return; // keep the draft so the error stays visible
        }
        setDraft(null);
      }}
    />
  );
}

/**
 * Where a hotspot sits: click (or drag) on the frame. Shows the poster so
 * the merchant can find the product.
 */
function HotspotPicker({ x, y, poster, ratio, onChange, label }) {
  const ref = useRef(null);
  const dragging = useRef(false);
  const place = (e) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box || !box.width) return;
    const nx = ((e.clientX - box.left) / box.width) * 100;
    const ny = ((e.clientY - box.top) / box.height) * 100;
    onChange(
      Math.round(Math.min(97, Math.max(3, nx)) * 10) / 10,
      Math.round(Math.min(97, Math.max(3, ny)) * 10) / 10,
    );
  };
  const nudge = (e) => {
    const step = e.shiftKey ? 5 : 1;
    const moves = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    onChange(
      Math.min(97, Math.max(3, x + m[0])),
      Math.min(97, Math.max(3, y + m[1])),
    );
  };
  return (
    <div
      ref={ref}
      className="sp-frame"
      style={{
        aspectRatio: `${ratio?.[0] || 16}/${ratio?.[1] || 9}`,
        backgroundImage: poster ? `url("${poster.replace(/["\\]/g, "")}")` : undefined,
      }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuetext={`${Math.round(x)}%, ${Math.round(y)}%`}
      onKeyDown={nudge}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        place(e);
      }}
      onPointerMove={(e) => dragging.current && place(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <span className="sp-frame-dot" style={{ left: `${x}%`, top: `${y}%` }} />
    </div>
  );
}

/**
 * @param {object}   props
 * @param {object}   props.shoppable   full shoppable settings
 * @param {Function} props.onChange    receives the next settings
 * @param {boolean}  props.isMultiple  grid player
 * @param {Array}    props.items       grid items [{ _id, label, video, poster }]
 * @param {string}   props.poster      single player's poster
 * @param {Array}    props.ratio       the player's desktop ratio [w, h]
 * @param {object}   props.player      the preview's Plyr instance (for "now")
 * @param {object}   props.productInfo { [productGid]: { status, … } } from Shopify
 * @param {string}   props.activeItem  grid item being edited
 * @param {Function} props.onActiveItem
 * @param {string}   props.activeTag   tag id being edited (highlighted in the preview)
 * @param {Function} props.onActiveTag
 */
// Real storefront screenshots for each "After adding to cart" choice. The
// cart drawer depends on the theme, so it has none.
const AFTER_ADD_SHOT = { stay: "shop-added", drawer: "", cart: "shop-cart", checkout: "shop-checkout" };
// The GIF at the top of the same panel, for the option in use. The cart drawer
// is the theme's own, so it has none.
// Options whose Learn more entry has a "best for" line.
const AFTER_ADD_BEST = { stay: true, drawer: true, cart: false, checkout: true };
const AFTER_ADD_CLIP = {
  stay: { name: "after-add-keep-watching", still: "shop-added" },
  cart: { name: "after-add-cart-page", still: "shop-cart" },
  checkout: { name: "after-add-checkout", still: "shop-checkout" },
};

export default function ShoppableSettings({
  shoppable,
  onChange,
  isMultiple = false,
  items = [],
  poster = "",
  ratio,
  player = null,
  productInfo = {},
  activeItem = "",
  onActiveItem = () => {},
  activeTag = "",
  onActiveTag = () => {},
  bannerOn = false,
}) {
  const t = useT("customize");
  // The banner shows products only as cards (svpBannerMount): show the
  // panel that way too, even for a player saved with hotspots.
  const layout = bannerOn ? "card" : shoppable.layout;
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState("");

  const set = (key, value) => onChange({ ...shoppable, [key]: value });
  const setTag = (id, patch) =>
    onChange({
      ...shoppable,
      tags: shoppable.tags.map((tag) => (tag.id === id ? { ...tag, ...patch } : tag)),
    });
  const removeTag = (id) => {
    onChange({ ...shoppable, tags: shoppable.tags.filter((tag) => tag.id !== id) });
    if (activeTag === id) onActiveTag("");
  };
  const moveTag = (id, dir) => {
    const list = [...shoppable.tags];
    const from = list.findIndex((tag) => tag.id === id);
    // Swap with the neighbour on the same video.
    let to = from + dir;
    while (to >= 0 && to < list.length && (list[to].item || "") !== (list[from].item || "")) to += dir;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];
    onChange({ ...shoppable, tags: list });
  };

  const itemId = isMultiple ? activeItem || items[0]?._id || "" : "";
  const tags = tagsForItem(shoppable, itemId);
  const currentItem = isMultiple ? items.find((it) => it._id === itemId) : null;
  const framePoster = isMultiple ? currentItem?.poster || "" : poster;

  const itemOptions = useMemo(
    () =>
      items
        .filter((it) => it?._id)
        .map((it, i) => {
          const n = tagsForItem(shoppable, it._id).length;
          const name = it.label?.trim() || t("shoppable.videoN", { n: i + 1 });
          return {
            value: it._id,
            label: n ? t("shoppable.videoWithCount", { name, count: n }) : name,
          };
        }),
    [items, shoppable, t],
  );

  const now = () => {
    try {
      const n = Number(player?.currentTime);
      return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
    } catch {
      return 0;
    }
  };

  const addProducts = async () => {
    setPicking(true);
    setNotice("");
    try {
      const res = await pickProducts(shoppable, itemId);
      if (!res) return;
      if (res.skipped) setNotice(t("shoppable.someSkipped"));
      if (!res.next) return;
      onChange(res.next);
      onActiveTag(res.firstId);
    } finally {
      setPicking(false);
    }
  };

  const seek = (sec) => {
    try {
      if (!player) return;
      player.currentTime = sec;
      const r = player.play?.();
      if (r?.catch) r.catch(() => {});
    } catch {
      // the preview player may be rebuilding
    }
  };

  const full = shoppable.tags.length >= SHOP_MAX_TAGS;

  return (
    <BlockStack gap="400">
      {/* How shopping in the video looks to shoppers, with real storefront
          screenshots in the Learn more panel. */}
      <LayoutCallout
        info
        title={t("shoppable.learn.title")}
        details={
          <>
            <Clip name="shop-flow" still="shop-cards" />
            <p className="pp-drawer-lead">{t("shoppable.intro")}</p>
            <DrawerSection title={t("popup.details.whatShoppersSee")}>
              <DrawerFigures
                items={[
                  { art: <Shot name="shop-cards" />, caption: t("shoppable.learn.watching"), text: t("shoppable.learn.watchingText") },
                  { art: <Shot name="shop-panel" />, caption: t("shoppable.learn.details"), text: t("shoppable.learn.detailsText") },
                  { art: <Shot name="shop-added" />, caption: t("shoppable.learn.added"), text: t("shoppable.learn.addedText") },
                ]}
              />
            </DrawerSection>
            <DrawerSection title={t("popup.details.goodToKnow")}>
              <ul className="pp-drawer-list">
                <li>{t("shoppable.learn.bag")}</li>
                <li>{t("shoppable.liveNote")}</li>
              </ul>
            </DrawerSection>
          </>
        }
      >
        {t("shoppable.learn.short")}
      </LayoutCallout>

      <ToggleControl
        label={t("shoppable.enable")}
        value={shoppable.enabled}
        onChange={(v) => set("enabled", v)}
      />

      {shoppable.enabled && (
        <>
          {isMultiple && itemOptions.length > 0 && (
            <BlockStack gap="100">
              <SelectInput
                label={t("shoppable.whichVideo")}
                value={itemId}
                onChange={(v) => {
                  onActiveItem(v);
                  onActiveTag("");
                }}
                options={itemOptions}
              />
              <Text as="p" variant="bodySm" tone="subdued">
                {t("shoppable.whichVideoHelp")}
              </Text>
            </BlockStack>
          )}

          {/* Products */}
          {tags.length === 0 ? (
            <div className="sp-empty">
              <div className="sp-empty-art" aria-hidden="true">
                <Icon source={ProductIcon} tone="subdued" />
              </div>
              <Text as="h3" variant="headingSm">
                {t("shoppable.emptyTitle")}
              </Text>
              <Text as="p" variant="bodySm" tone="subdued" alignment="center">
                {t("shoppable.emptyHelp")}
              </Text>
              <Button variant="primary" icon={PlusIcon} onClick={addProducts} loading={picking} disabled={full}>
                {t("shoppable.addProducts")}
              </Button>
            </div>
          ) : (
            <BlockStack gap="200">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h3" variant="headingSm">
                  {t("shoppable.products", { count: tags.length })}
                </Text>
                <Button icon={PlusIcon} onClick={addProducts} loading={picking} disabled={full} size="slim">
                  {t("shoppable.add")}
                </Button>
              </InlineStack>

              <ul className="sp-list">
                {tags.map((tag, i) => {
                  const open = activeTag === tag.id;
                  const info = productInfo[tag.productId];
                  const status = info?.status && info.status !== "active" ? info.status : "";
                  const when =
                    tag.timing === "range"
                      ? tag.end > 0
                        ? t("shoppable.timeRange", { from: formatTime(tag.start), to: formatTime(tag.end) })
                        : t("shoppable.timeFrom", { from: formatTime(tag.start) })
                      : t("shoppable.wholeVideo");
                  return (
                    <li key={tag.id} className={`sp-item${open ? " is-open" : ""}`}>
                      <div className="sp-row">
                        <button
                          type="button"
                          className="sp-row-main"
                          aria-expanded={open}
                          onClick={() => onActiveTag(open ? "" : tag.id)}
                        >
                          <Thumbnail
                            source={tag.image || ProductIcon}
                            alt=""
                            size="small"
                          />
                          <span className="sp-row-text">
                            <span className="sp-row-title">{tag.title || tag.handle}</span>
                            <span className="sp-row-meta">
                              {[tag.price, when].filter(Boolean).join(" · ")}
                            </span>
                            {status && (
                              <span className="sp-row-badge">
                                <Badge tone={STATUS_TONE[status]}>
                                  {t(`shoppable.status.${status}`)}
                                </Badge>
                              </span>
                            )}
                          </span>
                          <Icon source={open ? ChevronUpIcon : ChevronDownIcon} tone="subdued" />
                        </button>
                        <Button
                          variant="tertiary"
                          icon={DeleteIcon}
                          accessibilityLabel={t("shoppable.remove", { title: tag.title || tag.handle })}
                          onClick={() => removeTag(tag.id)}
                        />
                      </div>

                      {open && (
                        <div className="sp-edit">
                          <BlockStack gap="300">
                            {status && (
                              <Text as="p" variant="bodySm" tone="caution">
                                {t(`shoppable.statusHelp.${status}`)}
                              </Text>
                            )}
                            <BlockStack gap="200">
                              <Text as="p" variant="bodyMd" fontWeight="semibold">
                                {t("shoppable.when")}
                              </Text>
                              <ButtonGroup variant="segmented" fullWidth>
                                <Button
                                  pressed={tag.timing !== "range"}
                                  onClick={() => setTag(tag.id, { timing: "always" })}
                                >
                                  {t("shoppable.wholeVideo")}
                                </Button>
                                <Button
                                  pressed={tag.timing === "range"}
                                  onClick={() =>
                                    setTag(tag.id, {
                                      timing: "range",
                                      // Start from where the preview is: the
                                      // merchant has usually just paused there.
                                      start: tag.start || now(),
                                    })
                                  }
                                >
                                  {t("shoppable.partOfVideo")}
                                </Button>
                              </ButtonGroup>
                            </BlockStack>

                            {tag.timing === "range" && (
                              <BlockStack gap="200">
                                <InlineGrid columns={2} gap="200">
                                  <BlockStack gap="100">
                                    <TimeField
                                      key={`s-${tag.id}-${tag.start}`}
                                      label={t("shoppable.from")}
                                      value={tag.start}
                                      placeholder="0:00"
                                      errorText={t("shoppable.timeInvalid")}
                                      onChange={(v) => setTag(tag.id, { start: v })}
                                    />
                                    {player && (
                                      <Button size="slim" variant="plain" onClick={() => setTag(tag.id, { start: now() })}>
                                        {t("shoppable.useNow")}
                                      </Button>
                                    )}
                                  </BlockStack>
                                  <BlockStack gap="100">
                                    <TimeField
                                      key={`e-${tag.id}-${tag.end}`}
                                      label={t("shoppable.to")}
                                      value={tag.end}
                                      allowEmpty
                                      placeholder={t("shoppable.toEnd")}
                                      errorText={t("shoppable.timeInvalid")}
                                      onChange={(v) => setTag(tag.id, { end: v })}
                                    />
                                    {player && (
                                      <Button size="slim" variant="plain" onClick={() => setTag(tag.id, { end: now() })}>
                                        {t("shoppable.useNow")}
                                      </Button>
                                    )}
                                  </BlockStack>
                                </InlineGrid>
                                <Text as="p" variant="bodySm" tone="subdued">
                                  {tag.end > 0 && tag.end <= tag.start
                                    ? t("shoppable.endBeforeStart")
                                    : t("shoppable.timeHelp")}
                                </Text>
                                {player && !isMultiple && (
                                  <InlineStack>
                                    <Button size="slim" onClick={() => seek(tag.start)}>
                                      {t("shoppable.previewFrom", { time: formatTime(tag.start) })}
                                    </Button>
                                  </InlineStack>
                                )}
                              </BlockStack>
                            )}

                            {layout === "hotspot" && (
                              <BlockStack gap="100">
                                <Text as="p" variant="bodyMd" fontWeight="semibold">
                                  {t("shoppable.hotspotPlace")}
                                </Text>
                                <HotspotPicker
                                  x={tag.x}
                                  y={tag.y}
                                  poster={framePoster}
                                  ratio={ratio}
                                  label={t("shoppable.hotspotPlace")}
                                  onChange={(x, y) => setTag(tag.id, { x, y })}
                                />
                                <Text as="p" variant="bodySm" tone="subdued">
                                  {isMultiple ? t("shoppable.hotspotHelpGrid") : t("shoppable.hotspotHelp")}
                                </Text>
                              </BlockStack>
                            )}

                            {tags.length > 1 && (
                              <InlineStack gap="200">
                                <Button size="slim" disabled={i === 0} onClick={() => moveTag(tag.id, -1)}>
                                  {t("shoppable.moveUp")}
                                </Button>
                                <Button size="slim" disabled={i === tags.length - 1} onClick={() => moveTag(tag.id, 1)}>
                                  {t("shoppable.moveDown")}
                                </Button>
                              </InlineStack>
                            )}
                          </BlockStack>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </BlockStack>
          )}
          {notice && (
            <Text as="p" variant="bodySm" tone="subdued">
              {notice}
            </Text>
          )}
          {full && (
            <Text as="p" variant="bodySm" tone="caution">
              {t("shoppable.limit", { max: SHOP_MAX_TAGS })}
            </Text>
          )}

          <Divider />

          {/* Look */}
          <BlockStack gap="200">
            <Text as="h3" variant="headingSm">
              {t("shoppable.look")}
            </Text>
            <div className="sp-layouts" role="radiogroup" aria-label={t("shoppable.look")}>
              {["card", "hotspot"].map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={layout === l}
                  // The banner shows products only as cards beside its text.
                  disabled={bannerOn && l === "hotspot"}
                  className={`sp-layout${layout === l ? " is-active" : ""}`}
                  onClick={() => set("layout", l)}
                >
                  {LAYOUT_ART[l]}
                  <span className="sp-layout-name">{t(`shoppable.layout.${l}`)}</span>
                  <span className="sp-layout-help">{t(`shoppable.layout.${l}Help`)}</span>
                </button>
              ))}
            </div>
          </BlockStack>

          {bannerOn && (
            <LayoutCallout
              kept={false}
              title={t("shoppable.bannerOn.title")}
              details={
                <>
                  <Clip name="shop-banner" still="shop-banner" />
                  <p className="pp-drawer-lead">{t("shoppable.bannerOn")}</p>
                  <DrawerSection title={t("popup.details.whatShoppersSee")}>
                    <DrawerFigures
                      items={[{ art: <Shot name="shop-banner" />, caption: t("shoppable.bannerOn.caption"), text: t("shoppable.bannerOn.captionText") }]}
                    />
                  </DrawerSection>
                </>
              }
            >
              {t("shoppable.bannerOn.short")}
            </LayoutCallout>
          )}

          {layout === "card" && (
            <BlockStack gap="100">
              <SelectInput
                label={t("shoppable.position")}
                // The banner stacks the cards under its text: no position.
                disabled={bannerOn}
                value={shoppable.position}
                onChange={(v) => set("position", v)}
                options={SHOP_POSITIONS.map((v) => ({
                  value: v,
                  label: t(`shoppable.position.${v}`),
                }))}
              />
              <SelectInput
                label={t("shoppable.cardStyle")}
                value={shoppable.cardStyle || "card"}
                onChange={(v) => set("cardStyle", v)}
                options={SHOP_CARD_STYLES.map((v) => ({
                  value: v,
                  label: t(`shoppable.cardStyle.${v}`),
                }))}
              />
              {!bannerOn && (shoppable.position === "below" || shoppable.position === "bottom-full") && (
                <LayoutCallout
                  info
                  title={t(`shoppable.position.${shoppable.position}`)}
                  details={
                    <>
                      <Clip
                        {...(shoppable.position === "below"
                          ? { name: "shop-below-video", still: "shop-below-video" }
                          : { name: "shop-wide-bar", still: "shop-bar" })}
                      />
                      <p className="pp-drawer-lead">{t(`shoppable.position.${shoppable.position}Help`)}</p>
                      {shoppable.position === "bottom-full" && (
                        <DrawerSection title={t("popup.details.whatShoppersSee")}>
                          <DrawerFigures
                            items={[{ art: <Shot name="shop-bar" />, caption: t("shoppable.position.bottom-full"), text: t("shoppable.position.bottom-fullShort") }]}
                          />
                        </DrawerSection>
                      )}
                    </>
                  }
                >
                  {t(`shoppable.position.${shoppable.position}Short`)}
                </LayoutCallout>
              )}
            </BlockStack>
          )}

          <ToggleControl
            label={t("shoppable.showBag")}
            details={t("shoppable.showBagHelp")}
            value={shoppable.showBag}
            onChange={(v) => set("showBag", v)}
          />

          <BlockStack gap="100">
            <SelectInput
              label={t("shoppable.afterAdd")}
              value={shoppable.afterAdd}
              onChange={(v) => set("afterAdd", v)}
              options={["stay", "drawer", "cart", "checkout"].map((v) => ({
                value: v,
                label: t(`shoppable.afterAdd.${v}`),
              }))}
            />
            <LayoutCallout
              info
              title={`${t("shoppable.afterAdd")}: ${t(`shoppable.afterAdd.${shoppable.afterAdd}`)}`}
              details={
                <>
                  {AFTER_ADD_CLIP[shoppable.afterAdd] && (
                    <Clip {...AFTER_ADD_CLIP[shoppable.afterAdd]} />
                  )}
                  <p className="pp-drawer-lead">{t("shoppable.afterAdd.intro")}</p>
                  <DrawerSection title={t("popup.details.whatShoppersSee")}>
                    <div className="pp-drawer-options">
                      {["stay", "drawer", "cart", "checkout"].map((v) => (
                        <DetailOption
                          key={v}
                          tone="is-info"
                          name={t(`shoppable.afterAdd.${v}`)}
                          current={shoppable.afterAdd === v}
                          art={AFTER_ADD_SHOT[v] ? <Shot name={AFTER_ADD_SHOT[v]} /> : null}
                          title={t(`shoppable.afterAdd.details.${v}Line`)}
                          best={AFTER_ADD_BEST[v] ? t(`shoppable.afterAdd.details.${v}Best`) : undefined}
                        />
                      ))}
                    </div>
                  </DrawerSection>
                </>
              }
            >
              {t(`shoppable.afterAdd.${shoppable.afterAdd}Short`)}
            </LayoutCallout>
          </BlockStack>

          <InlineGrid columns={2} gap="300">
            <ColorController
              label={t("shoppable.accent")}
              value={shoppable.accent}
              onChange={(v) => set("accent", v)}
            />
            <ColorController
              label={t("shoppable.accentText")}
              value={shoppable.accentText}
              onChange={(v) => set("accentText", v)}
            />
          </InlineGrid>

          <LayoutCallout
            info
            title={t("shoppable.live.title")}
            details={
              <>
                <Clip name="live-from-store" still="shop-panel" />
                <p className="pp-drawer-lead">{t("shoppable.liveNote")}</p>
                <DrawerSection title={t("popup.details.whatShoppersSee")}>
                  <DrawerFigures
                    items={[{ art: <Shot name="shop-panel" />, caption: t("shoppable.learn.details"), text: t("shoppable.live.captionText") }]}
                  />
                </DrawerSection>
                <DrawerSection title={t("popup.details.goodToKnow")}>
                  <ul className="pp-drawer-list">
                    <li>{t("shoppable.statusHelp.soldout")}</li>
                    <li>{t("shoppable.statusHelp.draft")}</li>
                    <li>{t("shoppable.statusHelp.unlisted")}</li>
                  </ul>
                </DrawerSection>
              </>
            }
          >
            {t("shoppable.live.short")}
          </LayoutCallout>
        </>
      )}
    </BlockStack>
  );
}
