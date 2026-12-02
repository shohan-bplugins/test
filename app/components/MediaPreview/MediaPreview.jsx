import { useEffect, useState } from "react";
import { CustomBox, CustomSpan, CustomButton } from "../../utils/polarisWebComponents";
import "./MediaPreview.css";
import { useT, useLocale } from "../../i18n";
import { localeDir } from "../../i18n/config";

/**
 * MediaPreview — the lightbox shell shared by the image and video pickers.
 *
 * VideoPreview and ImgPreview were the same component twice over; they
 * differed only in the media element they render and which field holds the
 * file name. Both are now thin adapters passing `renderMedia` and `getName`.
 *
 * Fixed while converting:
 *
 *   • ImgPreview crashed on a file with no `alt`: one of its two
 *     `.substring()` calls was reached through `.alt.substring(` with no
 *     optional chain, so opening the preview threw. Name parsing is now one
 *     guarded helper.
 *   • the nav and close controls were raw <CustomButton>s carrying
 *     `accessibilityLabel`, which is not a DOM attribute — React dropped it,
 *     so all three buttons were unlabelled. They are s-buttons now.
 *   • `.leftButton` / `.rightButton` were swapped (the previous-button carried
 *     the "rightButton" class).
 *   • the old stylesheet quoted its values (`background: "none"`), so every
 *     declaration in it was invalid and ignored except `opacity`. Only the
 *     hover reveal ever worked, and that is what is kept.
 */
const DATE_OPTIONS = { year: "numeric", month: "long", day: "numeric" };

/** "clip.final.mp4" -> ["clip.final", "MP4"]; no name -> [null, ""]. */
const splitName = (name) => {
  if (!name) return [null, ""];
  const dot = name.lastIndexOf(".");
  return dot > 0
    ? [name.slice(0, dot), name.slice(dot + 1).toUpperCase()]
    : [name, ""];
};

/** The iframe fallback needs pixel dimensions, so this survives the rewrite. */
const useViewportSize = () => {
  const [size, setSize] = useState({ width: 320, height: 240 });
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 576) setSize({ width: 150, height: 90 });
      else if (window.innerWidth <= 768) setSize({ width: 280, height: 190 });
      else setSize({ width: 320, height: 240 });
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
};

const MediaPreview = ({
  filteredFiles = [],
  index,
  setIndex,
  getName,
  renderMedia,
  closable = true,
}) => {
  const t = useT("media");
  const tc = useT("common");
  const locale = useLocale();
  const rtl = localeDir(locale) === "rtl";
  const size = useViewportSize();
  const current = Number(index);
  const node = filteredFiles[current - 1]?.node;
  const [splitBase, extension] = splitName(getName?.(node));
  const baseName = splitBase ?? t("untitled");

  const created = node?.createdAt ? new Date(node.createdAt) : null;
  const formattedDate =
    created && !Number.isNaN(created.valueOf())
      ? created.toLocaleDateString(locale, DATE_OPTIONS)
      : "";

  const step = (delta) => (event) => {
    event.stopPropagation();
    setIndex(current + delta);
  };

  const total = filteredFiles.length;
  const hasPrev = current > 1;
  const hasNext = current < total;

  // Header, stage and details are stacked in normal flow (they used to be
  // absolutely positioned, so the title and file name sat on top of the
  // video), and the stage is a fixed-ratio box the media is fitted into —
  // a wide or tall video can no longer push the panel wider than its column.
  return (
    <div className="media-preview">
      <div className="media-preview-header">
        <s-heading>{tc("preview")}</s-heading>
        {closable ? (
          <s-button
            icon="x"
            variant="tertiary"
            accessibilityLabel={t("preview.close")}
            onClick={(event) => {
              event.stopPropagation();
              setIndex(0);
            }}
          />
        ) : null}
      </div>

      <div className="media-preview-stage">
        {renderMedia?.(node, size, { t, tc })}

        {total > 1 ? (
          <span className="media-preview-count" aria-hidden="true">
            {current} / {total}
          </span>
        ) : null}

        {hasPrev ? (
          <div className="media-preview-nav media-preview-nav--prev">
            <s-button
              icon={rtl ? "chevron-right" : "chevron-left"}
              variant="tertiary"
              accessibilityLabel={t("preview.previous")}
              onClick={step(-1)}
            />
          </div>
        ) : null}
        {hasNext ? (
          <div className="media-preview-nav media-preview-nav--next">
            <s-button
              icon={rtl ? "chevron-left" : "chevron-right"}
              variant="tertiary"
              accessibilityLabel={t("preview.next")}
              onClick={step(1)}
            />
          </div>
        ) : null}
      </div>

      <div className="media-preview-meta">
        <div className="media-preview-name" title={baseName}>
          {baseName}
        </div>
        {formattedDate || extension ? (
          <s-text color="subdued">
            {[formattedDate, extension].filter(Boolean).join(" · ")}
          </s-text>
        ) : null}
      </div>
    </div>
  );
};

export default MediaPreview;
