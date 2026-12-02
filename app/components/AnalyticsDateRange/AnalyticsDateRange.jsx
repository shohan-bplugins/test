import {
  Popover,
  Button,
  Select,
  TextField,
  DatePicker,
  BlockStack,
  InlineGrid,
  InlineStack,
  Box,
  Text,
  Icon,
  useBreakpoints,
} from "@shopify/polaris";
import { CalendarIcon } from "@shopify/polaris-icons";
import { useEffect, useState } from "react";
import { useLocale, useT } from "../../i18n";

/* ---------- date helpers ---------- */
function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function fmt(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}
function parse(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValid(str) {
  return DATE_RE.test(str) && !isNaN(parse(str).getTime());
}

// "Mar 3 – 9, 2025" in the merchant's language; raw strings if they don't parse.
function formatRange(since, until, locale) {
  if (!isValid(since) || !isValid(until)) return `${since} – ${until}`;
  try {
    const f = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    return f.formatRange
      ? f.formatRange(parse(since), parse(until))
      : `${f.format(parse(since))} – ${f.format(parse(until))}`;
  } catch {
    return `${since} – ${until}`;
  }
}

// Anchor the calendar one month back so the multi-month view shows the
// previous month on the left and the given (current) month on the right.
function prevMonthAnchor(date) {
  const d = startOfDay(date);
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return { month: d.getMonth(), year: d.getFullYear() };
}

// `titleKey` is a dateRange.json message key; translated at render.
function buildPresets(today) {
  const t0 = startOfDay(today);
  const rel = (n) => {
    const d = startOfDay(today);
    d.setDate(d.getDate() + n);
    return d;
  };
  return [
    { alias: "today", titleKey: "today", since: t0, until: t0 },
    { alias: "yesterday", titleKey: "yesterday", since: rel(-1), until: rel(-1) },
    { alias: "7d", titleKey: "last7", since: rel(-6), until: t0 },
    { alias: "30d", titleKey: "last30", since: rel(-29), until: t0 },
    { alias: "90d", titleKey: "last90", since: rel(-89), until: t0 },
    { alias: "365d", titleKey: "last365", since: rel(-364), until: t0 },
    { alias: "all", titleKey: "allTime", since: new Date(2000, 0, 1), until: t0 },
  ];
}

function tzLabel(t) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || t("localTime");
  const city = tz.split("/").pop()?.replace(/_/g, " ") || tz;
  const offMin = -new Date().getTimezoneOffset();
  const sign = offMin >= 0 ? "+" : "-";
  const h = String(Math.floor(Math.abs(offMin) / 60)).padStart(2, "0");
  const m = String(Math.abs(offMin) % 60).padStart(2, "0");
  return t("timezone", { city, offset: `${sign}${h}:${m}` });
}

/**
 * Date-range picker popover.
 * @param {{since:string, until:string}} value  YYYY-MM-DD strings
 * @param {(range:{since:string,until:string}) => void} onApply
 * @param {boolean} [freeOnlyToday]  Free plan: "Today" is full, "Yesterday" and
 *   "Last 7 days" are limited, the rest are labelled Pro (still selectable —
 *   they show Total plays).
 */
export default function AnalyticsDateRange({
  value,
  onApply,
  disabled,
  freeOnlyToday = false,
}) {
  const t = useT("dateRange");
  const tc = useT("common");
  const locale = useLocale();
  const { mdUp } = useBreakpoints();
  const today = startOfDay(new Date());
  const presets = buildPresets(today).map((p) => ({
    ...p,
    title: t(p.titleKey),
  }));

  const [active, setActive] = useState(false);
  const [since, setSince] = useState(value.since);
  const [until, setUntil] = useState(value.until);
  const [{ month, year }, setMonth] = useState(() => {
    const base = isValid(value.until) ? parse(value.until) : today;
    return prevMonthAnchor(base);
  });

  // Re-sync working copy whenever the popover opens or props change.
  useEffect(() => {
    setSince(value.since);
    setUntil(value.until);
  }, [value.since, value.until]);

  const matchedPreset = presets.find(
    (p) => fmt(p.since) === since && fmt(p.until) === until,
  );
  const selectValue = matchedPreset ? matchedPreset.alias : "custom";

  const selectOptions = [
    ...presets.map((p) => ({
      label: !freeOnlyToday || p.alias === "today"
        ? p.title
        : p.alias === "yesterday" || p.alias === "7d"
          ? t("presetLimited", { preset: p.title })
          : t("presetPro", { preset: p.title }),
      value: p.alias,
    })),
    ...(matchedPreset ? [] : [{ label: t("custom"), value: "custom" }]),
  ];

  const triggerLabel = matchedPreset
    ? matchedPreset.title
    : formatRange(since, until, locale);

  const applyPreset = (alias) => {
    const p = presets.find((x) => x.alias === alias);
    if (!p) return;
    setSince(fmt(p.since));
    setUntil(fmt(p.until));
    setMonth(prevMonthAnchor(p.until));
  };

  const onCalendarChange = ({ start, end }) => {
    setSince(fmt(start));
    setUntil(fmt(end));
  };

  const canApply = isValid(since) && isValid(until) && parse(since) <= parse(until);

  const cancel = () => {
    setSince(value.since);
    setUntil(value.until);
    setActive(false);
  };

  const apply = () => {
    if (!canApply) return;
    onApply({ since, until });
    setActive(false);
  };

  const selected =
    isValid(since) && isValid(until)
      ? { start: parse(since), end: parse(until) }
      : undefined;

  const activator = (
    <Button
      disclosure="down"
      onClick={() => setActive((a) => !a)}
      disabled={disabled}
      fullWidth
      textAlign="start"
    >
      <InlineStack gap="200" blockAlign="center" wrap={false}>
        <Icon source={CalendarIcon} tone="base" />
        <Text as="span">{triggerLabel}</Text>
      </InlineStack>
    </Button>
  );

  return (
    <Popover
      active={active}
      activator={activator}
      onClose={cancel}
      preferredAlignment="left"
      fluidContent
      autofocusTarget="none"
    >
      <div
        className="AnalyticsDateRange"
        style={mdUp ? { width: 540 } : { maxWidth: 340 }}
      >
        <Box padding="400">
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">
                {t("label")}
              </Text>
              <Select
                label={t("label")}
                labelHidden
                options={selectOptions}
                value={selectValue}
                onChange={(v) => v !== "custom" && applyPreset(v)}
              />
            </BlockStack>

            {selectValue !== "all" && (
              <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
                <TextField
                  label={t("starting")}
                  value={since}
                  onChange={setSince}
                  autoComplete="off"
                  error={since && !isValid(since) ? t("invalidDate") : undefined}
                />
                <TextField
                  label={t("ending")}
                  value={until}
                  onChange={setUntil}
                  autoComplete="off"
                  error={until && !isValid(until) ? t("invalidDate") : undefined}
                />
              </InlineGrid>
            )}

            {selectValue !== "all" && (
              <DatePicker
                month={month}
                year={year}
                selected={selected}
                onMonthChange={(m, y) => setMonth({ month: m, year: y })}
                onChange={onCalendarChange}
                disableDatesAfter={today}
                multiMonth={mdUp}
                allowRange
              />
            )}

            <Text as="span" variant="bodySm" tone="subdued">
              {tzLabel(t)}
            </Text>
          </BlockStack>
        </Box>

        <div
          style={{ borderTop: "1px solid var(--p-color-border, #e1e3e5)" }}
        />
        <Box padding="300">
          <InlineStack align="space-between">
            <Button onClick={cancel}>{tc("cancel")}</Button>
            <Button variant="primary" onClick={apply} disabled={!canApply}>
              {t("apply")}
            </Button>
          </InlineStack>
        </Box>
      </div>
    </Popover>
  );
}
