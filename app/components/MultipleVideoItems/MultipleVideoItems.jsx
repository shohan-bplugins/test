import { useCallback, useContext, useState, useRef, useEffect } from "react";
import { useNavigate } from "@remix-run/react";
import { Button, Thumbnail } from "@shopify/polaris";
import { PlusIcon, ProductIcon, XSmallIcon } from "@shopify/polaris-icons";
import { CustomButton, CustomBox } from "../../utils/polarisWebComponents";
import UploadField from "../UploadField/UploadField";
import { AccordionContext } from "../Collapse/Collapse";
import { pickProducts } from "../ShoppableSettings/pickProducts";
import { openModal } from "../../utils/openModal";
import { newTagId, tagsForItem } from "../../utils/shoppable";
import { useT } from "../../i18n";

// Duplicate icon
const DuplicateIcon = () => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
    <path d="M6 6V2a1 1 0 011-1h10a1 1 0 011 1v10a1 1 0 01-1 1h-4v4a1 1 0 01-1 1H2a1 1 0 01-1-1V7a1 1 0 011-1h4zm2 0h4a1 1 0 011 1v4h3V3H8v3zm-1 2H3v8h8V8H7z" />
  </svg>
);

// Generate a unique ID
const generateId = () =>
  `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Ensure every item has a unique _id
const ensureIds = (items) =>
  items.map((item) => (item._id ? item : { ...item, _id: generateId() }));

const MultipleVideoItems = ({
  items,
  setItems,
  shopify,
  activeItemIndex,
  setActiveItemIndex,
  setUploadedAndSelectedFile,
  setUploadedAndSelectedImg,
  // Shoppable video: each item tags its own products (see ShoppableSettings).
  shoppable = null,
  setShoppable = null,
  shopAllowed = false,
  shopSectionTitle = "",
  onEditShop = () => {},
}) => {
  const t = useT("multiVideo");
  const navigate = useNavigate();
  const accordion = useContext(AccordionContext);
  const [pickingId, setPickingId] = useState(null);
  const [skippedId, setSkippedId] = useState(null);
  const canShop = !!(shoppable && setShoppable);

  const addProducts = async (itemId) => {
    if (!canShop || !shopAllowed || !itemId) return;
    setPickingId(itemId);
    setSkippedId(null);
    try {
      const res = await pickProducts(shoppable, itemId);
      if (res?.skipped) setSkippedId(itemId);
      if (res?.next) setShoppable(res.next);
    } finally {
      setPickingId(null);
    }
  };
  const removeProduct = (tagId) =>
    setShoppable((prev) => ({ ...prev, tags: prev.tags.filter((tag) => tag.id !== tagId) }));
  // "Timing & hotspots": the Shoppable panel, on this video.
  const editShop = (itemId) => {
    onEditShop(itemId);
    if (accordion && shopSectionTitle) accordion.setOpenId(shopSectionTitle);
  };
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const dragCounter = useRef({});
  const initialized = useRef(false);

  // Assign IDs to items on first render & auto-expand first item
  useEffect(() => {
    if (!initialized.current && items.length > 0) {
      initialized.current = true;
      const itemsWithIds = ensureIds(items);
      // Check if any items were missing IDs
      const needsUpdate = items.some((item) => !item._id);
      if (needsUpdate) {
        setItems(itemsWithIds);
      }
      // Expand first item by default
      setExpandedId(itemsWithIds[0]._id);
    }
  }, [items, setItems]);

  // --- Expand/Collapse by ID ---
  const toggleExpand = useCallback((id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  // --- Drag & Drop Handlers ---
  // IMPORTANT: e.stopPropagation() prevents events from bubbling up
  // to the parent Shopify DropZone, which would trigger a file upload
  // with undefined data and cause a GraphQL error.
  const handleDragStart = useCallback((e, index) => {
    e.stopPropagation();
    setDragIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
    if (e.target && e.dataTransfer.setDragImage) {
      e.dataTransfer.setDragImage(e.target, 0, 0);
    }
  }, []);

  const handleDragEnd = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    setDragIndex(null);
    setDragOverIndex(null);
    dragCounter.current = {};
  }, []);

  const handleDragEnter = useCallback((e, index) => {
    e.stopPropagation();
    e.preventDefault();
    if (!dragCounter.current[index]) dragCounter.current[index] = 0;
    dragCounter.current[index]++;
    setDragOverIndex(index);
  }, []);

  const handleDragLeave = useCallback((e, index) => {
    e.stopPropagation();
    e.preventDefault();
    if (dragCounter.current[index]) dragCounter.current[index]--;
    if (dragCounter.current[index] === 0) {
      setDragOverIndex((prev) => (prev === index ? null : prev));
    }
  }, []);

  const handleDragOver = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e, dropIndex) => {
      e.stopPropagation();
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
      if (isNaN(fromIndex) || fromIndex === dropIndex) {
        setDragIndex(null);
        setDragOverIndex(null);
        dragCounter.current = {};
        return;
      }
      setItems((prevItems) => {
        const newItems = [...prevItems];
        const [movedItem] = newItems.splice(fromIndex, 1);
        newItems.splice(dropIndex, 0, movedItem);
        return newItems;
      });
      setDragIndex(null);
      setDragOverIndex(null);
      dragCounter.current = {};
    },
    [setItems],
  );

  // --- Item CRUD ---
  const addItem = useCallback(() => {
    const newId = generateId();
    setItems((prev) => [...prev, { _id: newId, video: "", poster: "" }]);
    setExpandedId(newId);
  }, [setItems]);

  const removeItem = useCallback(
    (index, id) => {
      setItems((prev) => {
        if (prev.length <= 1) return prev;
        return prev.filter((_, i) => i !== index);
      });
      setExpandedId((prevId) => (prevId === id ? null : prevId));
      // Its products go with it.
      if (setShoppable && id && items.length > 1) {
        setShoppable((prev) => ({ ...prev, tags: prev.tags.filter((tag) => tag.item !== id) }));
      }
    },
    [setItems, setShoppable, items.length],
  );

  const duplicateItem = useCallback(
    (index) => {
      const newId = generateId();
      const sourceId = items[index]?._id;
      setItems((prev) => {
        const newItems = [...prev];
        const clone = { ...newItems[index], _id: newId };
        newItems.splice(index + 1, 0, clone);
        return newItems;
      });
      // The copy gets the same products (same times and hotspots).
      if (setShoppable && sourceId) {
        setShoppable((prev) => ({
          ...prev,
          tags: [
            ...prev.tags,
            ...prev.tags
              .filter((tag) => tag.item === sourceId)
              .map((tag) => ({ ...tag, id: newTagId(), item: newId })),
          ],
        }));
      }
      setExpandedId(newId);
    },
    [setItems, setShoppable, items],
  );

  const updateItem = useCallback(
    (index, field, value) => {
      setItems((prev) =>
        prev.map((item, i) =>
          i === index ? { ...item, [field]: value } : item,
        ),
      );
    },
    [setItems],
  );

  return (
    <CustomBox
      className="mvi-container"
      // Block any drag events from this whole container from reaching parent DropZone
      onDragOver={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {/* Scrollable items list */}
      <CustomBox className="mvi-items-list">
        {items.map((item, index) => {
          const id = item._id;
          const isExpanded = expandedId === id;
          const isDragging = dragIndex === index;
          const isDragOver = dragOverIndex === index && dragIndex !== index;

          return (
            <CustomBox
              key={id || index}
              className={`mvi-item${isDragging ? " mvi-dragging" : ""}${isDragOver ? " mvi-drag-over" : ""}${isExpanded ? " mvi-expanded" : ""}`}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragEnd={handleDragEnd}
              onDragEnter={(e) => handleDragEnter(e, index)}
              onDragLeave={(e) => handleDragLeave(e, index)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, index)}
            >
              {/* Clickable header row */}
              <div className="mvi-item-header" onClick={() => toggleExpand(id)}>
                {/* Drag handle */}
                <div
                  className="mvi-drag-handle"
                  onClick={(e) => e.stopPropagation()}
                >
                  <s-icon type="drag-handle" />
                </div>

                {/* Item label badge — always "Video N" */}
                <span className="mvi-item-badge">
                  {t("item.badge", { number: index + 1 })}
                </span>
                {canShop && shoppable.enabled && tagsForItem(shoppable, id).length > 0 && (
                  <span
                    className="mvi-shop-count"
                    title={t("item.productCount", { count: tagsForItem(shoppable, id).length })}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 7h12l1 13H5L6 7z" />
                      <path d="M9 7a3 3 0 0 1 6 0" />
                    </svg>
                    {tagsForItem(shoppable, id).length}
                  </span>
                )}

                {/* Duplicate button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    duplicateItem(index);
                  }}
                  title={t("item.duplicate")}
                  aria-label={t("item.duplicate")}
                  className="mvi-action-btn mvi-duplicate-btn"
                >
                  <DuplicateIcon />
                </button>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeItem(index, id);
                  }}
                  disabled={items.length <= 1}
                  title={t("item.remove")}
                  aria-label={t("item.remove")}
                  className={`mvi-action-btn mvi-delete-btn${items.length <= 1 ? " disabled" : ""}`}
                >
                  <s-icon type="delete" />
                </button>
              </div>

              {/* Expandable fields area */}
              <CustomBox
                className={`mvi-item-fields-wrapper${isExpanded ? " expanded" : ""}`}
              >
                <CustomBox className="mvi-item-fields">
                  {/* Both fields previously shared one id (FileUpload-${id}),
                      so each item rendered duplicate ids and the Poster label
                      pointed at the Video input. UploadField owns its ids. */}
                  <UploadField
                    label={t("item.videoUrl")}
                    value={item.video || ""}
                    onChange={(next) => updateItem(index, "video", next)}
                    pickLabel={t("item.chooseVideo")}
                    onPick={(e) => {
                      e.preventDefault();
                      setActiveItemIndex(index);
                      // Reset so useEffect fires fresh on the new selection
                      if (setUploadedAndSelectedFile)
                        setUploadedAndSelectedFile(null);
                      if (shopify) openModal(shopify, "upload-video");
                    }}
                  />

                  <UploadField
                    label={t("item.posterUrl")}
                    value={item.poster || ""}
                    onChange={(next) => updateItem(index, "poster", next)}
                    pickLabel={t("item.choosePoster")}
                    onPick={(e) => {
                      e.preventDefault();
                      setActiveItemIndex(index);
                      if (setUploadedAndSelectedImg)
                        setUploadedAndSelectedImg(null);
                      if (shopify) openModal(shopify, "upload-img");
                    }}
                  />

                  {canShop && (() => {
                    const itemTags = tagsForItem(shoppable, id);
                    return (
                      <div className="mvi-shop">
                        <div className="mvi-shop-head">
                          <span className="mvi-shop-label">{t("item.products")}</span>
                          {!shopAllowed && (
                            <button
                              type="button"
                              className="mvi-shop-pro"
                              onClick={() => navigate("/app/pricing")}
                              title={t("item.proHelp")}
                            >
                              {t("item.pro")}
                            </button>
                          )}
                        </div>
                        {itemTags.length > 0 ? (
                          <ul className="mvi-shop-list">
                            {itemTags.map((tag) => (
                              <li key={tag.id} className="mvi-shop-chip">
                                <Thumbnail source={tag.image || ProductIcon} alt="" size="extraSmall" />
                                <span className="mvi-shop-chip-title">{tag.title || tag.handle}</span>
                                <Button
                                  variant="tertiary"
                                  size="micro"
                                  icon={XSmallIcon}
                                  accessibilityLabel={t("item.removeProduct", { title: tag.title || tag.handle })}
                                  onClick={() => removeProduct(tag.id)}
                                />
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mvi-shop-help">
                            {shopAllowed ? t("item.productsHelp") : t("item.proHelp")}
                          </p>
                        )}
                        <div className="mvi-shop-actions">
                          <Button
                            size="slim"
                            icon={PlusIcon}
                            disabled={!shopAllowed || !id}
                            loading={pickingId === id}
                            onClick={() => addProducts(id)}
                          >
                            {t("item.addProducts")}
                          </Button>
                          {shopAllowed && itemTags.length > 0 && (
                            <Button size="slim" variant="plain" onClick={() => editShop(id)}>
                              {t("item.editShop")}
                            </Button>
                          )}
                        </div>
                        {skippedId === id && (
                          <p className="mvi-shop-help">{t("item.someSkipped")}</p>
                        )}
                      </div>
                    );
                  })()}
                </CustomBox>
              </CustomBox>
            </CustomBox>
          );
        })}
      </CustomBox>

      {/* Sticky Add Item button */}
      <CustomBox className="mvi-add-btn-wrapper">
        <CustomButton
          type="button"
          onClick={(e) => {
            e.preventDefault();
            addItem();
          }}
          className="mvi-add-btn"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
          </svg>
          {t("addItem")}
        </CustomButton>
      </CustomBox>
    </CustomBox>
  );
};

export default MultipleVideoItems;
