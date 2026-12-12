/**
 * PasswordButtonSettings — the look of the password screen's unlock button
 * (passwordProtected.button). Shown only once "Customize button style" is on;
 * the storefront mirror is svpPasswordButtonCss in
 * extensions/star-video-player/assets/svp-player.js — keep the two in step.
 *
 * The defaults reproduce the stock button (green, medium, rounded, full width),
 * so switching the option on changes nothing until a value is changed.
 */
import { useState } from "react";
import SelectInput from "../SelectInput/SelectInput";
import ColorController from "../ColorController/ColorController";

export const PASSWORD_BUTTON_DEFAULTS = {
  custom: false,
  style: "filled",
  size: "medium",
  shape: "rounded",
  width: "full",
  bg: "#1a8d5a",
  gradientTo: "#0f5c3a",
  color: "#ffffff",
  hoverBg: "#15734a",
  hoverColor: "#ffffff",
  borderColor: "#1a8d5a",
};

const SIZES = {
  small: { padding: "6px 12px", fontSize: 12 },
  medium: { padding: "8px 16px", fontSize: 13 },
  large: { padding: "11px 22px", fontSize: 15 },
};
const RADII = { square: 0, rounded: 8, pill: 999 };

// The same rules as the storefront, for the preview.
function previewStyle(b, hover) {
  const size = SIZES[b.size] || SIZES.medium;
  const bg = hover ? b.hoverBg : b.bg;
  const s = {
    ...size,
    fontWeight: 600,
    borderRadius: RADII[b.shape] ?? 8,
    color: hover ? b.hoverColor : b.color,
    width: b.width === "auto" ? "auto" : "100%",
    minWidth: b.width === "auto" ? 96 : undefined,
    cursor: "pointer",
    transition: "all .2s ease",
    fontFamily: "inherit",
  };
  if (b.style === "outline") {
    s.background = hover ? bg : "transparent";
    s.border = `1.5px solid ${hover ? bg : b.borderColor}`;
  } else if (b.style === "gradient") {
    s.background = `linear-gradient(135deg, ${bg}, ${b.gradientTo})`;
    s.border = "none";
  } else {
    s.background = bg;
    s.border = "none";
  }
  return s;
}

export default function PasswordButtonSettings({ button, buttonText, onChange, t }) {
  const [hover, setHover] = useState(false);
  const b = { ...PASSWORD_BUTTON_DEFAULTS, ...button };

  return (
    <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
      <SelectInput
        label={t("password.buttonStyle")}
        value={b.style}
        onChange={(v) => onChange("style", v)}
        options={[
          { label: t("password.styleFilled"), value: "filled" },
          { label: t("password.styleOutline"), value: "outline" },
          { label: t("password.styleGradient"), value: "gradient" },
        ]}
      />
      <SelectInput
        label={t("password.buttonSize")}
        value={b.size}
        onChange={(v) => onChange("size", v)}
        options={[
          { label: t("password.sizeSmall"), value: "small" },
          { label: t("password.sizeMedium"), value: "medium" },
          { label: t("password.sizeLarge"), value: "large" },
        ]}
      />
      <SelectInput
        label={t("password.buttonShape")}
        value={b.shape}
        onChange={(v) => onChange("shape", v)}
        options={[
          { label: t("password.shapeSquare"), value: "square" },
          { label: t("password.shapeRounded"), value: "rounded" },
          { label: t("password.shapePill"), value: "pill" },
        ]}
      />
      <SelectInput
        label={t("password.buttonWidth")}
        value={b.width}
        onChange={(v) => onChange("width", v)}
        options={[
          { label: t("password.widthFull"), value: "full" },
          { label: t("password.widthAuto"), value: "auto" },
        ]}
      />

      <ColorController
        label={t("password.buttonBg")}
        value={b.bg}
        onChange={(v) => onChange("bg", v)}
      />
      {b.style === "gradient" && (
        <ColorController
          label={t("password.buttonGradientTo")}
          value={b.gradientTo}
          onChange={(v) => onChange("gradientTo", v)}
        />
      )}
      {b.style === "outline" && (
        <ColorController
          label={t("password.buttonBorder")}
          value={b.borderColor}
          onChange={(v) => onChange("borderColor", v)}
        />
      )}
      <ColorController
        label={t("password.buttonTextColor")}
        value={b.color}
        onChange={(v) => onChange("color", v)}
      />
      <ColorController
        label={t("password.buttonHoverBg")}
        value={b.hoverBg}
        onChange={(v) => onChange("hoverBg", v)}
      />
      <ColorController
        label={t("password.buttonHoverText")}
        value={b.hoverColor}
        onChange={(v) => onChange("hoverColor", v)}
      />

      <div>
        <div style={{ fontSize: 13, marginBottom: 6 }}>{t("password.buttonPreview")}</div>
        <div
          style={{
            padding: 16,
            borderRadius: 10,
            background: "#f6f6f7",
            display: "flex",
            flexDirection: "column",
            alignItems: b.width === "auto" ? "center" : "stretch",
          }}
        >
          <button
            type="button"
            style={previewStyle(b, hover)}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
          >
            {buttonText || "Access"}
          </button>
        </div>
      </div>
    </div>
  );
}
