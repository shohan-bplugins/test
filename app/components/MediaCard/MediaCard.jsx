import { useState } from "react";
import "./MediaCard.css";
import { useT } from "../../i18n";

/**
 * MediaCard — one file in a media picker (videos and images), in grid or
 * list layout. Shared by AllVideos, AllIMG and the Drive/Dropbox browser.
 *
 * Grid: a 16:9 thumbnail filling the top of the card (cover-cropped, so every
 * tile lines up whatever the source size), the file name below it, a play
 * badge on videos, a check circle that marks the selection, and preview /
 * remove buttons that appear on hover or keyboard focus.
 * List: a small thumbnail with the name beside it.
 *
 * The thumbnail is a plain <img> (not s-thumbnail, whose shadow DOM can't be
 * sized or cropped from here). Thumbnails that fail to load — e.g. a Drive
 * file that is not public yet — fall back to a neutral placeholder.
 *
 * Selecting is a real <button> (keyboard + screen readers, aria-pressed)
 * that toggles: a second click on the selected card unselects it,
 * with preview/remove as separate controls rather than nested inside it.
 */

const PlayGlyph = () => (
  <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true">
    <path fill="currentColor" d="M6 4.5v11a.5.5 0 0 0 .77.42l8.5-5.5a.5.5 0 0 0 0-.84l-8.5-5.5A.5.5 0 0 0 6 4.5Z" />
  </svg>
);

const CheckGlyph = () => (
  <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="m5 10.5 3.2 3.2L15 7"
    />
  </svg>
);

const PlaceholderGlyph = ({ video }) => (
  <svg viewBox="0 0 20 20" width="28" height="28" aria-hidden="true">
    {video ? (
      <path
        fill="currentColor"
        d="M3.5 5A1.5 1.5 0 0 0 2 6.5v7A1.5 1.5 0 0 0 3.5 15h9a1.5 1.5 0 0 0 1.5-1.5v-1.6l2.86 1.9a.75.75 0 0 0 1.14-.63V6.83a.75.75 0 0 0-1.14-.63L14 8.1V6.5A1.5 1.5 0 0 0 12.5 5h-9Z"
      />
    ) : (
      <path
        fill="currentColor"
        d="M4.5 3A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17h11a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 15.5 3h-11Zm2.75 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM4.5 15l3.6-4.2a.75.75 0 0 1 1.13 0l1.77 2.06 2.2-2.64a.75.75 0 0 1 1.15 0L15.5 13.7V15h-11Z"
      />
    )}
  </svg>
);

const MediaCard = ({
  index,
  item,
  isGridView,
  selected,
  onSelect,
  previewIndex,
  onPreview,
  onRemove,
  // The image picker passes this so its cards never get the video play
  // badge, whatever fields the file node happens to carry.
  isImage: isImageProp = false,
}) => {
  const t = useT("media");
  const [broken, setBroken] = useState(false);
  const node = item?.node;
  const i = Number(index);

  const isGrid = isGridView === "grid_view";
  const isSelected = Boolean(node?.id && node?.id === selected?.id);
  const isPreviewing = Number(previewIndex) - 1 === i;

  // Shopify MediaImage nodes have mediaContentType "IMAGE" and no
  // type/mimeType, so they used to be taken for videos (play badge).
  const isImage =
    isImageProp ||
    node?.mediaContentType === "IMAGE" ||
    node?.__typename === "MediaImage" ||
    String(node?.type || "").startsWith("image") ||
    String(node?.mimeType || "").startsWith("image");
  const previewSrc = node?.preview?.image?.url || node?.preview?.image?.src;
  const src = isImage ? node?.url || previewSrc : previewSrc;
  const isReady = Boolean(
    node?.preview?.image?.url || node?.preview?.image?.src || node?.url,
  );
  const name = node?.alt || node?.filename || node?.name || t("untitled");

  const classes = [
    "media-card",
    isGrid ? "is-grid" : "is-list",
    isSelected ? "is-selected" : "",
    isPreviewing ? "is-previewing" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} title={name}>
      <button
        type="button"
        className="media-card-hit"
        // One click toggles: clicking the selected card clears the
        // selection. `[]` is what every picker uses for "nothing selected"
        // (it also keeps "Insert selected" disabled).
        onClick={() => onSelect?.(isSelected ? [] : node)}
        aria-pressed={isSelected}
        aria-label={t("card.select", { name })}
      >
        <span className="media-card-thumb">
          {!isReady ? (
            <span className="media-card-processing">
              <s-spinner accessibilityLabel={t("processing")} size="base" />
              <span>{t("processing")}</span>
            </span>
          ) : src && !broken ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              draggable={false}
              onError={() => setBroken(true)}
            />
          ) : (
            <span className="media-card-placeholder">
              <PlaceholderGlyph video={!isImage} />
            </span>
          )}
          {isReady && !isImage ? (
            <span className="media-card-play">
              <PlayGlyph />
            </span>
          ) : null}
        </span>
        <span className="media-card-name">{name}</span>
      </button>

      <span className="media-card-check" aria-hidden="true">
        <CheckGlyph />
      </span>

      {onPreview || onRemove ? (
        <span className="media-card-actions">
          {onPreview ? (
            <s-button
              icon="view"
              variant="secondary"
              accessibilityLabel={t("card.preview", { name })}
              onClick={(event) => {
                event.stopPropagation();
                onPreview(i + 1);
              }}
            />
          ) : null}
          {/* Only linked cloud videos (Drive/Dropbox) are removable here: it
              unlinks them from the library and never touches the file. */}
          {onRemove ? (
            <s-button
              icon="delete"
              variant="secondary"
              tone="critical"
              accessibilityLabel={t("card.remove", { name })}
              onClick={(event) => {
                event.stopPropagation();
                onRemove();
              }}
            />
          ) : null}
        </span>
      ) : null}
    </div>
  );
};

export default MediaCard;
