/**
 * Help text in "?" tooltips, right after a label's text. Shared by the
 * customize page's settings panels (Popup & Lightbox, Social share).
 *
 *   HelpTip        the "?" icon and its tooltip
 *   LabelWithHelp  a label's text followed by its "?"
 *   WithHelp       wraps a ToggleControl / SelectInput / TextInput /
 *                  UploadField and draws its label with the "?"
 *   InfoLine       a read-only line with its "?"
 *   Heading        a small group heading with an optional "?"
 */
import { cloneElement, isValidElement } from "react";
import { Icon, Tooltip } from "@shopify/polaris";
import { QuestionCircleIcon } from "@shopify/polaris-icons";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import "./HelpTip.css";

/**
 * Help text in a tooltip: a "?" icon that shows it on hover, focus or tap,
 * so the panel stays short.
 */
export function HelpTip({ text }) {
  if (!text) return null;
  return (
    <Tooltip
      content={text}
      width="wide"
      preferredPosition="above"
      hoverDelay={100}
    >
      <span className="pp-help" role="img" tabIndex={0} aria-label={text}>
        <Icon source={QuestionCircleIcon} tone="subdued" />
      </span>
    </Tooltip>
  );
}

/** A label with its help icon right after the text. */
export function LabelWithHelp({ children, help, onClick, heading = false }) {
  return (
    <span className={`pp-label${heading ? " pp-label--heading" : ""}`}>
      <span className="pp-label-text" onClick={onClick}>
        {children}
      </span>
      <HelpTip text={help} />
    </span>
  );
}

/**
 * A control with its help icon right after its label: the control's own
 * label is kept for screen readers only and drawn here instead. A switch
 * keeps its label to the right of it (a click on the text still flips
 * it); a field gets its label above it.
 */
export function WithHelp({ help, children }) {
  if (!help || !isValidElement(children)) return children;
  const { label, value, onChange, disabled } = children.props;
  const control = cloneElement(children, { labelHidden: true });
  if (children.type === ToggleControl) {
    return (
      <div className="pp-switch-help">
        {control}
        <LabelWithHelp
          help={help}
          onClick={() => !disabled && onChange?.(!value)}
        >
          {label}
        </LabelWithHelp>
      </div>
    );
  }
  return (
    <div className="pp-field-help">
      <LabelWithHelp help={help}>{label}</LabelWithHelp>
      {control}
    </div>
  );
}

/** A read-only line ("Viewer style: Classic") with its help in a "?". */
export function InfoLine({ text, help }) {
  return (
    <p className="pp-line">
      <LabelWithHelp help={help}>{text}</LabelWithHelp>
    </p>
  );
}

/** A small group heading, with an optional "?" after it. */
export function Heading({ children, help }) {
  return (
    <h3 className="pp-line">
      <LabelWithHelp help={help} heading>
        {children}
      </LabelWithHelp>
    </h3>
  );
}
