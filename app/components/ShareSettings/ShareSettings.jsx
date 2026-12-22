/**
 * ShareSettings: the "Social share" panel on the customize page.
 *
 * One switch adds a Share button to the player on the storefront. The
 * merchant picks where it sits (in the control bar, or over the video's top
 * corner), which share targets the menu offers, and whether shared links get
 * UTM tags. Off by default, so a player looks exactly as before until the
 * merchant turns it on.
 *
 * `share` is the full normalised object from utils/shareSettings.js and
 * `onChange` receives the next full object.
 */
import { BlockStack, Divider, Text } from "@shopify/polaris";
import { useT } from "../../i18n";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import SelectInput from "../SelectInput/SelectInput";
import { Heading, WithHelp } from "../HelpTip/HelpTip";
import { SHARE_NETWORKS, SHARE_PLACEMENTS } from "../../utils/shareSettings";
import { SHARE_BRAND, SHARE_ICONS } from "./shareAssets";
import "./ShareSettings.css";

/** The name a share target goes by in the UI: brand names stay as they are. */
export function useShareLabel() {
  const t = useT("customize");
  return (network) =>
    network === "share"
      ? t("share.button")
      : network === "copied"
        ? t("share.copied")
        : SHARE_BRAND[network]?.[1] || t(`share.network.${network}`);
}

/**
 * @param {object}   props
 * @param {object}   props.share     full share settings
 * @param {Function} props.onChange  receives the next share settings
 * @param {boolean}  props.controlsOff  the player's control bar is hidden
 */
export default function ShareSettings({
  share,
  onChange,
  controlsOff = false,
}) {
  const t = useT("customize");
  const label = useShareLabel();
  const set = (key, value) => onChange({ ...share, [key]: value });
  const toggleNetwork = (network, on) =>
    set(
      "networks",
      SHARE_NETWORKS.filter((n) =>
        n === network ? on : share.networks.includes(n),
      ),
    );

  return (
    <BlockStack gap="400">
      {/* What the button does lives in the switch's "?". */}
      <WithHelp help={t("share.intro")}>
        <ToggleControl
          label={t("share.enabled")}
          value={share.enabled}
          onChange={(v) => set("enabled", v)}
        />
      </WithHelp>
      {share.enabled && (
        <>
          <Divider />

          <BlockStack gap="100">
            <SelectInput
              label={t("share.placement")}
              value={share.placement}
              onChange={(v) => set("placement", v)}
              options={SHARE_PLACEMENTS.map((v) => ({
                value: v,
                label: t(`share.placement.${v}`),
              }))}
            />
            {share.placement === "controls" && controlsOff && (
              <Text as="p" tone="caution" variant="bodySm">
                {t("share.placementControlsOff")}
              </Text>
            )}
          </BlockStack>

          <Divider />

          {/* Share targets as on / off tiles with their brand icon. */}
          <BlockStack gap="200">
            <Heading>
              {t("share.networks")}
            </Heading>
            <div className="ss-nets">
              {SHARE_NETWORKS.map((network) => {
                const on = share.networks.includes(network);
                return (
                  <button
                    key={network}
                    type="button"
                    className={`ss-net${on ? " is-on" : ""}`}
                    aria-pressed={on}
                    onClick={() => toggleNetwork(network, !on)}
                  >
                    <span
                      className="ss-net-icon"
                      style={{ color: SHARE_BRAND[network]?.[0] }}
                      // Our own constant SVG markup (shareAssets.js).
                      dangerouslySetInnerHTML={{ __html: SHARE_ICONS[network] }}
                    />
                    <span className="ss-net-name">{label(network)}</span>
                  </button>
                );
              })}
            </div>
            {!share.networks.length && (
              <Text as="p" tone="caution" variant="bodySm">
                {t("share.networksNone")}
              </Text>
            )}
          </BlockStack>

          <Divider />

          <WithHelp help={t("share.utmDetails")}>
            <ToggleControl
              label={t("share.utm")}
              value={share.utm}
              onChange={(v) => set("utm", v)}
            />
          </WithHelp>
        </>
      )}
    </BlockStack>
  );
}
