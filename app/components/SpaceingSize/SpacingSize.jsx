import {
  BlockStack,
  InlineStack,
  InlineGrid,
  Text,
  ButtonGroup,
  Button,
  Select,
  TextField,
  Box,
  Icon,
  Badge,
} from "@shopify/polaris";
import { LinkIcon } from "@shopify/polaris-icons";
import { useLocale, useT } from "../../i18n";
import "./SpacingSize.css";

/**
 * SpacingGroup — the padding/margin/dimension editor in the customizer.
 *
 * Rebuilt on standard Polaris components to fix layout issues.
 */
const DEVICES = ["desktop", "tablet", "mobile"];
const UNITS = ["px", "%", "em", "rem", "vh", "vw"];

const LABELS_FOR_TYPE = {
  DIMENSIONS: ["HEIGHT", "WIDTH"],
  VIDEO_RATIO: ["WIDTH", "HEIGHT"],
};

// `type` and the field labels above are identifiers callers and the logic
// below compare against; these map them to messages in the "controls"
// namespace. An unknown type falls back to its own upper-cased name.
const TYPE_KEYS = {
  PADDING: "spacing.padding",
  MARGIN: "spacing.margin",
  "Round Corner": "spacing.roundCorner",
  DIMENSIONS: "spacing.dimensions",
  VIDEO_RATIO: "spacing.videoRatio",
};
const FIELD_KEYS = {
  TOP: "spacing.top",
  RIGHT: "spacing.right",
  BOTTOM: "spacing.bottom",
  LEFT: "spacing.left",
  HEIGHT: "spacing.height",
  WIDTH: "spacing.width",
};
const DEVICE_KEYS = {
  desktop: "device.desktop",
  tablet: "device.tablet",
  mobile: "device.mobile",
};

const DeviceIcon = ({ device, isActive }) => {
  const stroke = "currentColor";
  if (device === "desktop") {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={isActive ? stroke : "none"}
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="20" height="15" rx="2" ry="2" />
        <line x1="10" y1="22" x2="14" y2="22" />
      </svg>
    );
  }
  const [x, width] = device === "tablet" ? [5, 14] : [7, 10];
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect
        x={x}
        y="2"
        width={width}
        height="20"
        rx={device === "tablet" ? 2 : 1}
        ry={device === "tablet" ? 2 : 1}
      />
      <line x1="12" y1="18" x2="12" y2="18" />
    </svg>
  );
};

const SpacingGroup = ({
  type,
  // The heading. Pass it from the page so the settings search (which reads
  // props, not rendered output) can find this control; defaults by type.
  label,
  values,
  unit,
  isLinked,
  activeDevice,
  onValueChange,
  onUnitChange,
  onLinkToggle,
  onDeviceChange,
  // VIDEO_RATIO only: "original" takes the values from the video itself, so
  // the fields are read-only; `ratioNote` says what was read.
  ratioMode,
  onRatioModeChange,
  ratioNote,
}) => {
  const t = useT("controls");
  const locale = useLocale();
  const labels = LABELS_FOR_TYPE[type] ?? ["TOP", "RIGHT", "BOTTOM", "LEFT"];
  const showLink = !LABELS_FOR_TYPE[type];
  const showUnitDropdown = type !== "VIDEO_RATIO";

  return (
    <Box paddingBlockEnd="600">
      <BlockStack gap="300">
        <Text as="h3" variant="headingSm" tone="subdued">
          {(
            label ?? (TYPE_KEYS[type] ? t(TYPE_KEYS[type]) : type)
          ).toLocaleUpperCase(locale)}
        </Text>

        <InlineStack gap="300" blockAlign="center" align="space-between">
          <ButtonGroup segmented>
            {DEVICES.map((device) => (
              <Button
                key={device}
                pressed={device === activeDevice}
                accessibilityLabel={t(DEVICE_KEYS[device])}
                onClick={() => onDeviceChange(device)}
                size="micro"
              >
                <DeviceIcon
                  device={device}
                  isActive={device === activeDevice}
                />
              </Button>
            ))}
          </ButtonGroup>

          {showUnitDropdown ? (
            <Box width="90px">
              <Select
                label={t("unit")}
                labelHidden
                options={UNITS.map((u) => ({ label: u, value: u }))}
                value={unit}
                onChange={(value) => onUnitChange(value)}
              />
            </Box>
          ) : (
            <Badge tone="info">
              {t("spacing.ratio").toLocaleUpperCase(locale)}
            </Badge>
          )}
        </InlineStack>

        {onRatioModeChange ? (
          <Select
            label={t("spacing.ratioMode")}
            options={[
              { label: t("spacing.ratioOriginal"), value: "original" },
              { label: t("spacing.ratioCustom"), value: "custom" },
            ]}
            value={ratioMode}
            onChange={onRatioModeChange}
            helpText={ratioNote}
          />
        ) : null}

        {/* One grid rather than a flex row wrapping a grid: the link button is
            just a trailing auto-width column, and alignItems="end" replaces the
            2px nudge that used to bottom-align it against the fields. */}
        <div className="svp-spacing-fields">
        <InlineGrid
          columns={
            showLink
              ? `repeat(${labels.length}, minmax(0, 1fr)) auto`
              : `repeat(${labels.length}, minmax(0, 1fr))`
          }
          gap="200"
          alignItems="end"
        >
          {labels.map((label, index) => (
            <TextField
              key={label}
              label={t(FIELD_KEYS[label]).toLocaleUpperCase(locale)}
              type="number"
              min={0}
              value={String(values[index] ?? "")}
              disabled={
                ratioMode === "original" ||
                (type === "DIMENSIONS" &&
                  label === "HEIGHT" &&
                  values[index] == 0)
              }
              onChange={(value) => onValueChange(index, value)}
              autoComplete="off"
            />
          ))}

          {showLink && (
            <button
              type="button"
              className={`svp-spacing-link${isLinked ? " is-linked" : ""}`}
              aria-pressed={isLinked}
              aria-label={isLinked ? t("spacing.unlink") : t("spacing.link")}
              title={isLinked ? t("spacing.unlink") : t("spacing.link")}
              onClick={onLinkToggle}
            >
              <Icon source={LinkIcon} />
            </button>
          )}
        </InlineGrid>
        </div>
      </BlockStack>
    </Box>
  );
};

export default SpacingGroup;
