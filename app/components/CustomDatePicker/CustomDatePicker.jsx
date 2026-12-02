import {
  BlockStack,
  Box,
  Button,
  DatePicker,
  InlineStack,
  OptionList,
  Select,
  Text,
  TextField,
  useBreakpoints,
} from "@shopify/polaris";
import { CalendarIcon } from "@shopify/polaris-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useT, useLocale } from "../../i18n";

/*
 * Date range filter for the media pickers, following Polaris' date range
 * picker pattern: a button that opens a floating panel with presets on the
 * left, start/end fields and a calendar on the right, and Cancel / Apply.
 *
 * The panel is positioned by hand rather than with Polaris <Popover>: the
 * pickers live inside an App Bridge modal (its own iframe), where Popover's
 * portal doesn't land in the modal's document. An absolutely positioned
 * panel floats over the content instead of pushing the layout around.
 *
 * Choices are a draft until Apply; Cancel, Escape or a click outside throws
 * the draft away. The parent receives `{ since, until }` as YYYY-MM-DD
 * strings (what its filters compare against), on mount and on each Apply.
 */

const RANGE_LABEL_KEYS = {
  all: "range.all",
  today: "range.today",
  yesterday: "range.yesterday",
  last7days: "range.last7days",
  last30days: "range.last30days",
  last365days: "range.last365days",
  custom: "range.custom",
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return startOfDay(d);
}

function toYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// "2026-11-28" → local midnight (new Date("2026-11-28") would be UTC).
function parseYmd(value) {
  if (!DATE_RE.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null; // rejects 2026-02-31
}

function buildRanges(today) {
  const yesterday = addDays(today, -1);
  return [
    { alias: "all", since: new Date(0), until: today },
    { alias: "today", since: today, until: today },
    { alias: "yesterday", since: yesterday, until: yesterday },
    { alias: "last7days", since: addDays(today, -7), until: yesterday },
    { alias: "last30days", since: addDays(today, -30), until: yesterday },
    { alias: "last365days", since: addDays(today, -365), until: yesterday },
  ];
}

// A preset whose dates match exactly, otherwise a custom range.
function rangeFor(ranges, since, until) {
  return (
    ranges.find(
      (r) =>
        r.alias !== "all" &&
        r.since.valueOf() === since.valueOf() &&
        r.until.valueOf() === until.valueOf(),
    ) || { alias: "custom", since, until }
  );
}

// The fields stay empty for "All" instead of showing 1970-01-01.
function textFor(range) {
  return range.alias === "all"
    ? { since: "", until: "" }
    : { since: toYmd(range.since), until: toYmd(range.until) };
}

export default function CustomDatePicker({
  setInputValues,
  align = "start",
}) {
  const t = useT("media");
  const tc = useT("common");
  const locale = useLocale();
  const { mdDown } = useBreakpoints();

  const todayKey = toYmd(new Date());
  const today = useMemo(() => parseYmd(todayKey), [todayKey]);
  const ranges = useMemo(() => buildRanges(today), [today]);

  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(ranges[0]);
  const [draft, setDraft] = useState(ranges[0]);
  const [text, setText] = useState(textFor(ranges[0]));
  const [view, setView] = useState({
    month: today.getMonth(),
    year: today.getFullYear(),
  });
  const wrapperRef = useRef(null);

  const label = (alias) => t(RANGE_LABEL_KEYS[alias]);

  // Open the calendar on the month of the range's end date.
  const showMonthOf = (date) => {
    const d = new Date(date.getFullYear(), date.getMonth(), 1);
    setView({ month: d.getMonth(), year: d.getFullYear() });
  };

  // Hand the applied range to the parent's filter.
  useEffect(() => {
    setInputValues({ since: toYmd(applied.since), until: toYmd(applied.until) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applied]);

  // Close (discarding the draft) on Escape or a click outside. Listens on
  // the document the picker is rendered into — the modal's iframe.
  useEffect(() => {
    if (!open) return undefined;
    const doc = wrapperRef.current?.ownerDocument || document;
    const onPointer = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    doc.addEventListener("mousedown", onPointer);
    doc.addEventListener("keydown", onKey);
    return () => {
      doc.removeEventListener("mousedown", onPointer);
      doc.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (range) => {
    setDraft(range);
    setText(textFor(range));
    showMonthOf(range.until);
  };

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    choose(applied);
    setOpen(true);
  };

  // Typing a full, valid date updates the draft; an empty field means
  // "from the beginning" / "up to today".
  const onTextChange = (field) => (value) => {
    const next = { ...text, [field]: value };
    setText(next);
    const since = next.since ? parseYmd(next.since) : new Date(0);
    const until = next.until ? parseYmd(next.until) : today;
    if (!since || !until) return;
    if (!next.since && !next.until) {
      setDraft(ranges[0]);
      return;
    }
    const [a, b] = since <= until ? [since, until] : [until, since];
    setDraft(rangeFor(ranges, a, b));
    showMonthOf(b);
  };

  const onCalendarChange = ({ start, end }) => {
    const range = rangeFor(ranges, startOfDay(start), startOfDay(end));
    setDraft(range);
    setText(textFor(range));
  };

  const apply = () => {
    setApplied(draft);
    setOpen(false);
  };

  const formatRange = (since, until) => {
    const fmt = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    try {
      return fmt.formatRange(since, until);
    } catch {
      return `${fmt.format(since)} – ${fmt.format(until)}`;
    }
  };

  const buttonLabel =
    applied.alias === "custom"
      ? formatRange(applied.since, applied.until)
      : label(applied.alias);

  const textInvalid = (value) => value !== "" && !parseYmd(value);
  const canApply = !textInvalid(text.since) && !textInvalid(text.until);
  const presetValue = draft.alias === "custom" ? "custom" : draft.alias;

  return (
    <div ref={wrapperRef} style={{ position: "relative" }}>
      <Button
        icon={CalendarIcon}
        onClick={toggle}
        pressed={open}
        disclosure={open ? "up" : "down"}
        accessibilityLabel={`${t("range.label")}: ${buttonLabel}`}
      >
        {buttonLabel}
      </Button>

      {open ? (
        <div
          role="dialog"
          aria-label={t("range.label")}
          style={{
            position: "absolute",
            top: "calc(100% + var(--p-space-100, 4px))",
            [align === "end" ? "insetInlineEnd" : "insetInlineStart"]: 0,
            zIndex: 30,
            // An absolutely positioned box takes its width from its anchor
            // (the small button), which squeezed the preset column into one
            // letter per line. Size to the content instead.
            width: "max-content",
            maxWidth: "calc(100vw - 24px)",
          }}
        >
          <Box
            background="bg-surface"
            borderRadius="300"
            borderWidth="025"
            borderColor="border"
            shadow="400"
          >
            {/* Fixed column widths (presets | fields + one month) keep the
                panel compact — about 480px — so it fits inside the modal and
                no label gets squeezed or cut off. */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: mdDown ? "300px" : "148px 300px",
              }}
            >
              {mdDown ? null : (
                <Box
                  padding="200"
                  borderInlineEndWidth="025"
                  borderColor="border"
                >
                  <div style={{ whiteSpace: "nowrap" }}>
                    <OptionList
                      options={ranges.map((r) => ({
                        value: r.alias,
                        label: label(r.alias),
                      }))}
                      selected={[presetValue]}
                      onChange={([alias]) =>
                        choose(ranges.find((r) => r.alias === alias))
                      }
                    />
                  </div>
                </Box>
              )}

              <Box padding="300">
                <BlockStack gap="300">
                  {mdDown ? (
                    <Select
                      label={t("range.label")}
                      value={presetValue}
                      onChange={(alias) =>
                        alias !== "custom" &&
                        choose(ranges.find((r) => r.alias === alias))
                      }
                      options={[
                        ...ranges.map((r) => ({
                          value: r.alias,
                          label: label(r.alias),
                        })),
                        ...(draft.alias === "custom"
                          ? [{ value: "custom", label: label("custom") }]
                          : []),
                      ]}
                    />
                  ) : null}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "var(--p-space-200, 8px)",
                    }}
                  >
                    <TextField
                      label={t("range.since")}
                      placeholder="YYYY-MM-DD"
                      value={text.since}
                      onChange={onTextChange("since")}
                      error={textInvalid(text.since) && text.since.length >= 10}
                      autoComplete="off"
                    />
                    <TextField
                      label={t("range.until")}
                      placeholder="YYYY-MM-DD"
                      value={text.until}
                      onChange={onTextChange("until")}
                      error={textInvalid(text.until) && text.until.length >= 10}
                      autoComplete="off"
                    />
                  </div>

                  <DatePicker
                    month={view.month}
                    year={view.year}
                    onMonthChange={(month, year) => setView({ month, year })}
                    // Nothing highlighted for "All" — otherwise every day
                    // back to 1970 would be shaded.
                    selected={
                      draft.alias === "all"
                        ? undefined
                        : { start: draft.since, end: draft.until }
                    }
                    onChange={onCalendarChange}
                    disableDatesAfter={today}
                    allowRange
                  />
                </BlockStack>
              </Box>
            </div>

            <Box
              padding="300"
              borderBlockStartWidth="025"
              borderColor="border"
            >
              <InlineStack align="space-between" blockAlign="center" gap="200">
                <Text as="span" variant="bodySm" tone="subdued">
                  {draft.alias === "custom"
                    ? formatRange(draft.since, draft.until)
                    : draft.alias === "all"
                      ? label("all")
                      : `${label(draft.alias)} · ${formatRange(draft.since, draft.until)}`}
                </Text>
                <InlineStack gap="200">
                  <Button onClick={() => setOpen(false)}>{tc("cancel")}</Button>
                  <Button variant="primary" onClick={apply} disabled={!canApply}>
                    {t("range.apply")}
                  </Button>
                </InlineStack>
              </InlineStack>
            </Box>
          </Box>
        </div>
      ) : null}
    </div>
  );
}
