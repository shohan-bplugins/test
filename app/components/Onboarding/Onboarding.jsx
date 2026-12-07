import React, { useState, useEffect, useRef, useCallback } from "react";
import { flag, CustomSpan, CustomBox } from "../../utils/polarisWebComponents";
import { useFetcher, useSubmit, useActionData } from "@remix-run/react";
import {
  Box,
  Text,
  BlockStack,
  InlineStack,
  InlineGrid,
  Button,
  TextField,
  Divider,
  Scrollable,
  List,
  Link,
  Icon,
  DropZone,
} from "@shopify/polaris";
import {
  UploadIcon,
  CheckIcon,
  ClipboardIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ExternalIcon,
} from "@shopify/polaris-icons";
import { ToggleControl } from "../ToggleControl/ToggleControl";
import { useAppBridge } from "@shopify/app-bridge-react";
import FileUploadModal from "../Mediaaa";
import ImgUploadModal from "../MediaImg";
import ColorController from "../ColorController/ColorController";
import "./Onboarding.css";
import "../../styles/styles.css";
import "../../styles/MultipleVideoItems.css";
import TextInput from "../TextInput/TextInput";
import MultipleVideoItems from "../MultipleVideoItems/MultipleVideoItems";
import LanguagePicker from "../LanguagePicker/LanguagePicker";
import { useT } from "../../i18n";
import { showToast } from "../../utils/toast";
import { isPlayerReady } from "../../utils/playerReady";

const STORAGE_KEY = "vp_onboarding_done";

// The emoji stay as plain text nodes: they are decorative brand flavour, and
// s-icon only renders Polaris's own icon set.
// `text` is a message key in the "onboarding" namespace.
const WELCOME_FEATURES = [
  { icon: "\u{1F3AC}", text: "feature.sources" },
  { icon: "\u{1F3A8}", text: "feature.customization" },
  { icon: "\u{1F4F1}", text: "feature.mobile" },
];

// Bold run inside a translated sentence (t.rich's <b>…</b>).
const bold = (c) => (
  <Text as="span" fontWeight="bold">
    {c}
  </Text>
);

export default function Onboarding({ loaderData, apiKey, onComplete }) {
  const shopify = useAppBridge();
  const t = useT("onboarding");
  const tc = useT("common");
  const tm = useT("media");
  const tcu = useT("customize");
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState("next");
  const [animating, setAnimating] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  // Customization State
  const [playerType, setPlayerType] = useState("single");
  const [gridSettings, setGridSettings] = useState({
    viewMode: "grid",
    columns: { desktop: 3, tablet: 2, mobile: 1 },
    gap: 16,
    autoplay: false,
    autoplaySpeed: 3,
  });
  const [videoItems, setVideoItems] = useState([
    { video: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", poster: "" },
  ]);

  // Single Player Global Settings
  const [singleTitle, setSingleTitle] = useState(() =>
    t("defaultSingleTitle"),
  );
  const [multipleTitle, setMultipleTitle] = useState(() =>
    t("defaultGalleryTitle"),
  );
  const [singleUrl, setSingleUrl] = useState("");
  const [singlePoster, setSinglePoster] = useState("");
  const [globalStyles, setGlobalStyles] = useState({
    brandColor: "#00A550",
    borderRadius: "5px",
    width: "100%",
  });

  // Global Toggles
  const [repeat, setRepeat] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [mutedOptions, setMutedOptions] = useState(false);
  const [resetOnEnd, setResetOnEnd] = useState(false);
  const [hideControls, setHideControls] = useState(true);

  // Auto-enable muted when autoPlay is turned on (browsers require this)
  const isFirstLoad = useRef(true);
  useEffect(() => {
    if (!isFirstLoad.current) {
      if (autoPlay) {
        setMutedOptions(true);
        try {
          localStorage.removeItem("plyr");
        } catch (e) {
          /* ignore */
        }
      }
    } else {
      isFirstLoad.current = false;
    }
  }, [autoPlay]);

  const fetcher = useFetcher();
  const submit = useSubmit();
  const actionData = useActionData();

  // MEDIA MODAL STATE
  const [videoFiles, setVideoFiles] = useState(loaderData?.videoFiles || []);
  const [imageFiles, setImageFiles] = useState(loaderData?.imageFiles || []);
  const [videoPageInfo, setVideoPageInfo] = useState(
    loaderData?.pageInfoVideo || {},
  );
  const [imagePageInfo, setImagePageInfo] = useState(
    loaderData?.pageInfoImage || {},
  );
  const [inputValues, setInputValues] = useState({});
  const [isHiddenUploadOption, setIsHiddenUploadOption] = useState(false);
  const [addUrlModalActive, setAddUrlModalActive] = useState(false);
  const [addPosterModalActive, setAddPosterModalActive] = useState(false);
  const options = [
    { label: t("view.grid"), value: "grid_view" },
    { label: t("view.list"), value: "list_view" },
  ];
  const [isGridView, setIsGridView] = useState("grid_view");
  const [preview, setPreview] = useState(0);
  const [previewImg, setPreviewImg] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedAndSelectedFile, setUploadedAndSelectedFile] = useState(null);
  const [uploadedAndSelectedImg, setUploadedAndSelectedImg] = useState(null);
  const [file, setFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedImgs, setSelectedImgs] = useState([]);
  const [newUrl, setNewUrl] = useState("");
  const [toastContent, setToastContent] = useState({
    content: "",
    error: false,
  });
  const [toastActive, setToastActive] = useState(false);
  const [copiedField, setCopiedField] = useState(null);

  const handleCopyWithAnimation = (text, field) => {
    // Same rule as everywhere else: no copying the ID / embed code of a
    // player that has no video or poster — it would render empty.
    const ready = isPlayerReady({
      url: playerType === "single" ? singleUrl : "",
      poster: playerType === "single" ? singlePoster : "",
      data: { playerType, items: videoItems },
    });
    if (!text || !ready) {
      showToast(tc("playerNotReady"), { isError: true });
      return;
    }
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    showToast(t("copiedToClipboard"));
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Track which field is currently being edited so we can apply the selected file URL
  const [activeItemIndex, setActiveItemIndex] = useState(null);
  const [uploadingTarget, setUploadingTarget] = useState(null);

  const handleSetActiveItemIndex = (index) => {
    setActiveItemIndex(index);
    if (index !== null) setUploadingTarget(null);
  };

  useEffect(() => {
    // If the store already has one or more players AND we haven't started onboarding, skip it entirely.
    // We check step === 0 so we don't accidentally dismiss mid-way through if we submit a new player.
    if ((loaderData?.videos?.length || 0) > 0 && step === 0) {
      setDismissed(true);
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const savedStep = Number(saved);
      if (saved === "5") {
        setDismissed(true);
      } else {
        setDismissed(false);
        if (savedStep > 0 && savedStep < 5) {
          setStep(savedStep);
        }
        const savedType = localStorage.getItem("vp_onboarding_playerType");
        if (savedType === "single" || savedType === "multiple") {
          setPlayerType(savedType);
        }
      }
    } catch (e) {
      setDismissed(false);
    }
  }, [loaderData?.videos?.length, step]);

  useEffect(() => {
    if (fetcher.data && fetcher.data.id && step === 2) {
      setAnimating(true);
      setDirection("next");
      setTimeout(() => {
        // Persist before switching: the restore effect above re-runs on step
        // change and would otherwise pull the saved step (2) back in.
        try {
          localStorage.setItem(STORAGE_KEY, "3");
        } catch (e) {}
        setStep(3);
        setDirection("enter");
        setAnimating(false);
      }, 300);
    }
  }, [fetcher.data, step]);

  // MEDIA MODAL FUNCTIONS
  const handleSelectChange = () => {};
  const handleScroll = (e) => {
    const scrollTop = e.target.scrollTop;
    setIsHiddenUploadOption(scrollTop >= 50);
  };
  const handleDropZoneDrop = useCallback(
    (_dropFiles, acceptedFiles, _rejectedFiles) => {
      setFile(acceptedFiles[0]);
      setIsUploading(true);
      submit(
        {
          name: acceptedFiles[0]?.name,
          type: acceptedFiles[0]?.type,
          size: acceptedFiles[0]?.size,
          file: acceptedFiles[0],
        },
        { method: "POST", action: "/app/videos" },
      );
    },
    [submit],
  );

  const toggleFileSelection = useCallback((file) => setSelectedFiles(file), []);
  const toggleImgSelection = useCallback((img) => setSelectedImgs(img), []);

  const confirmNewURL = useCallback(() => {
    if (newUrl) {
      submit(
        { contentType: "EXTERNAL_VIDEO", originalSource: newUrl },
        { method: "PUT", action: "/app/videos" },
      );
      setToastContent({ content: t("urlAdded"), error: false });
      setToastActive(true);
      setAddUrlModalActive(false);
    }
  }, [newUrl, submit, t]);

  // What the media modals show inside their drop zone: the upload button, the
  // URL button and the accepted-formats hint. Passing the raw `file` state here
  // left the drop zone empty (and a dropped File isn't renderable at all).
  const fileUpload = (
    <BlockStack gap="150" inlineAlign="center">
      <InlineStack gap="300" blockAlign="center">
        <DropZone.FileUpload />
        <Button
          onClick={(e) => {
            e.stopPropagation();
            setAddUrlModalActive(true);
          }}
        >
          {tm("uploadFromYoutubeVimeo")}
        </Button>
      </InlineStack>
      <Text as="p" variant="bodySm" tone="subdued" alignment="center">
        {tcu("upload.videoAccepted")}
      </Text>
    </BlockStack>
  );
  const imgUpload = (
    <BlockStack gap="150" inlineAlign="center">
      <InlineStack gap="300" blockAlign="center">
        <DropZone.FileUpload />
        <Button
          onClick={(e) => {
            e.stopPropagation();
            setAddPosterModalActive(!addPosterModalActive);
          }}
        >
          {tm("uploadFromUrl")}
        </Button>
      </InlineStack>
      <Text as="p" variant="bodySm" tone="subdued" alignment="center">
        {tcu("upload.imageAccepted")}
      </Text>
    </BlockStack>
  );

  const toggleModal = () => {};
  const loadNextPage = () => {};
  const loadPrevPage = () => {};

  // APPLY SELECTED URL TO TARGET FIELD
  useEffect(() => {
    if (
      uploadedAndSelectedFile &&
      (uploadingTarget || activeItemIndex !== null)
    ) {
      const file = Array.isArray(uploadedAndSelectedFile)
        ? uploadedAndSelectedFile[0]
        : uploadedAndSelectedFile;
      const selectedUrl =
        (file?.mediaContentType === "VIDEO" || file?.__typename === "Video"
          ? file?.sources?.find((a) => a.format?.toLowerCase() === "mp4")
              ?.url || file?.sources?.[0]?.url
          : file?.url) ||
        file?.embedUrl ||
        file?.originalSource?.url ||
        file?.originUrl;

      if (selectedUrl) {
        if (activeItemIndex !== null) {
          const newItems = [...videoItems];
          newItems[activeItemIndex].video = selectedUrl;
          setVideoItems(newItems);
          setActiveItemIndex(null);
        } else if (uploadingTarget?.field === "singleUrl") {
          setSingleUrl(selectedUrl);
        } else if (
          (uploadingTarget?.field === "video" ||
            uploadingTarget?.field === "multiple-video") &&
          uploadingTarget?.index !== null
        ) {
          const newItems = [...videoItems];
          newItems[uploadingTarget.index].video = selectedUrl;
          setVideoItems(newItems);
        }
      }
    }
  }, [uploadedAndSelectedFile]);

  useEffect(() => {
    if (
      uploadedAndSelectedImg &&
      (uploadingTarget || activeItemIndex !== null)
    ) {
      const file = Array.isArray(uploadedAndSelectedImg)
        ? uploadedAndSelectedImg[0]
        : uploadedAndSelectedImg;
      const selectedImgUrl =
        file?.preview?.image?.url || file?.preview?.image?.src || file?.url;
      if (selectedImgUrl) {
        if (activeItemIndex !== null) {
          const newItems = [...videoItems];
          newItems[activeItemIndex].poster = selectedImgUrl;
          setVideoItems(newItems);
          setActiveItemIndex(null);
        } else if (uploadingTarget?.field === "singlePoster") {
          setSinglePoster(selectedImgUrl);
        } else if (
          (uploadingTarget?.field === "poster" ||
            uploadingTarget?.field === "multiple-poster") &&
          uploadingTarget?.index !== null
        ) {
          const newItems = [...videoItems];
          newItems[uploadingTarget.index].poster = selectedImgUrl;
          setVideoItems(newItems);
        }
      }
    }
  }, [uploadedAndSelectedImg]);

  const openUploadModal = (field, index = null, type = "video") => {
    setUploadingTarget({ field, index });
    setUploadedAndSelectedFile(null);
    setUploadedAndSelectedImg(null);
    setActiveItemIndex(null);
    if (type === "video") {
      if (shopify) shopify.modal.show("upload-video");
    } else {
      if (shopify) shopify.modal.show("upload-img");
    }
  };

  const goTo = (nextIdx, dir = "next") => {
    if (animating) return;
    setAnimating(true);
    setDirection(dir);
    setTimeout(() => {
      setStep(nextIdx);
      setDirection("enter");
      setAnimating(false);
    }, 300);
  };

  const next = () => {
    if (step === 2) {
      createPlayer();
    } else if (step === 3) {
      finish();
    } else {
      goTo(step + 1, "next");
      localStorage.setItem(STORAGE_KEY, step + 1);
    }
  };

  const back = () => {
    localStorage.setItem(STORAGE_KEY, step - 1);
    goTo(step - 1, "prev");
  };

  const finish = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, "5");
    } catch (e) {}
    if (onComplete) onComplete();
  };

  const skip = () => finish();

  const createPlayer = () => {
    const submitData = {
      id: "052020",
      title:
        playerType === "single"
          ? singleTitle || t("defaultSingleTitle")
          : multipleTitle || t("defaultGalleryTitle"),
      url: playerType === "single" ? singleUrl : "",
      videoType:
        playerType === "single"
          ? singleUrl.includes("youtu")
            ? "youtube"
            : singleUrl.includes("vimeo")
              ? "vimeo"
              : "html5"
          : "html5",
      poster: playerType === "single" ? singlePoster : "",
      playerType: playerType,
      styles: JSON.stringify(globalStyles),
      repeat: repeat.toString(),
      autoPlay: autoPlay.toString(),
      resetOnEnd: resetOnEnd.toString(),
      options: JSON.stringify({
        muted: mutedOptions,
        autoHideControls: hideControls,
      }),
      preventRedirect: "true",
    };

    if (playerType === "multiple") {
      submitData.items = JSON.stringify(videoItems);
      submitData.gridSettings = JSON.stringify(gridSettings);
    }
    fetcher.submit(submitData, { method: "POST", action: "/app/videos" });
  };

  // The wizard is a full-screen overlay with its primary button bottom-right,
  // exactly where the Crisp bubble sits (and Crisp stacks above everything).
  // Hide the bubble while the wizard is open; bring it back when it closes.
  // Commands queue in window.$crisp if the widget hasn't loaded yet.
  useEffect(() => {
    if (dismissed || typeof window === "undefined") return undefined;
    window.$crisp = window.$crisp || [];
    window.$crisp.push(["do", "chat:hide"]);
    return () => window.$crisp?.push(["do", "chat:show"]);
  }, [dismissed]);

  if (dismissed) return null;

  const renderStepContent = () => {
    if (step === 0) {
      return (
        <>
          <CustomBox className="ob-card-emoji">👋</CustomBox>
          <Text as="h2" variant="headingLg" fontWeight="bold">{t("welcome.title")}</Text>
          <Text as="p" tone="subdued">{t("welcome.by")}</Text>
          <CustomBox className="ob-card-desc">
            <Text as="p">{t("welcome.desc")}</Text>
          </CustomBox>
          <BlockStack
            gap="200"
            inlineAlign="center"
          >
            <CustomBox className="ob-features" style={{ width: '100%', maxWidth: '340px' }}>
              <BlockStack gap="200">
                {WELCOME_FEATURES.map(({ icon, text }) => (
                  <Box
                    key={text}
                    background="bg-surface-secondary"
                    borderRadius="200"
                    paddingBlock="200"
                    paddingInline="100"
                  >
                    <CustomBox className="ob-feature">
                      <InlineStack gap="300" blockAlign="center" wrap={false}>
                        <CustomBox className="ob-feature-icon">{icon}</CustomBox>
                        <Text as="span">{t(text)}</Text>
                      </InlineStack>
                    </CustomBox>
                  </Box>
                ))}
              </BlockStack>
            </CustomBox>
          </BlockStack>
        </>
      );
    } else if (step === 1) {
      return (
        <>
          <Text as="h2" variant="headingLg" fontWeight="bold">{t("type.title")}</Text>
          <CustomBox className="ob-card-desc" style={{ marginTop: 'var(--p-space-200)', marginBottom: 'var(--p-space-400)' }}>
            <Text as="p" tone="subdued">{t("type.desc")}</Text>
          </CustomBox>
          
          <InlineGrid
            columns={{ xs: 1, md: 2 }}
            gap="400"
          >
            <CustomBox
              role="button"
              tabIndex={0}
              aria-label={t("type.singleAria")}
              aria-pressed={playerType === "single" ? "true" : "false"}
              onClick={() => {
                setPlayerType("single");
                localStorage.setItem("vp_onboarding_playerType", "single");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setPlayerType("single");
                  localStorage.setItem("vp_onboarding_playerType", "single");
                }
              }}
              className="vp-unstyled-button"
            >
              <CustomBox
                className={`ob-option-card ${playerType === "single" ? "active-type" : ""}`}
              >
                <BlockStack
                  gap="300"
                  inlineAlign="center"
                >
                  <CustomBox className="ob-option-icon">▶️</CustomBox>
                  <Text as="span" fontWeight="bold">{t("type.single")}</Text>
                  <Text tone="subdued" as="span">
                    {t("type.singleDesc")}
                  </Text>
                </BlockStack>
              </CustomBox>
            </CustomBox>
            <CustomBox
              role="button"
              tabIndex={0}
              aria-label={t("type.multipleAria")}
              aria-pressed={playerType === "multiple" ? "true" : "false"}
              onClick={() => {
                setPlayerType("multiple");
                localStorage.setItem("vp_onboarding_playerType", "multiple");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  setPlayerType("multiple");
                  localStorage.setItem("vp_onboarding_playerType", "multiple");
                }
              }}
              className="vp-unstyled-button"
            >
              <CustomBox
                className={`ob-option-card ${playerType === "multiple" ? "active-type" : ""}`}
              >
                <BlockStack
                  gap="300"
                  inlineAlign="center"
                >
                  <CustomBox className="ob-option-icon">🎞️</CustomBox>
                  <Text as="span" fontWeight="bold">{t("type.multiple")}</Text>
                  <Text tone="subdued" as="span">
                    {t("type.multipleDesc")}
                  </Text>
                </BlockStack>
              </CustomBox>
            </CustomBox>
          </InlineGrid>
        </>
      );
    } else if (step === 2) {
      return (
        <CustomBox className="ob-step2">
          <CustomBox className="ob-card-title ob-center">
            <Text as="h2" variant="headingLg" fontWeight="bold">
              {playerType === "single"
                ? t("config.titleSingle")
                : t("config.titleMultiple")}
            </Text>
          </CustomBox>
          <CustomBox className="ob-card-desc ob-center ob-step2-desc">
            <Text as="p" tone="subdued">
              {playerType === "single"
                ? t("config.descSingle")
                : t("config.descMultiple")}
            </Text>
          </CustomBox>

          <Box
            padding="400"
            background="bg-surface-secondary"
            borderRadius="200"
            borderWidth="025"
            borderColor="border"
          >
            <Scrollable style={{ maxHeight: "400px" }} focusable>
              {playerType === "single" ? (
                <CustomBox className="ob-global-settings">
                  <Box paddingBlockEnd="400">
                    <Text as="h3" variant="headingMd" fontWeight="bold">{t("config.globalSettings")}</Text>
                  </Box>
                  <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
                    <BlockStack gap="400">
                      <TextField
                        type="text"
                        label={t("field.title")}
                        value={singleTitle}
                        onChange={setSingleTitle}
                        autoComplete="off"
                      />
                      <TextField
                        label={t("field.addVideo")}
                        value={singleUrl}
                        onChange={setSingleUrl}
                        placeholder="https://www.youtube.com/watch?v=..."
                        autoComplete="off"
                        connectedRight={
                          <Button
                            icon={UploadIcon}
                            accessibilityLabel={t("field.chooseVideo")}
                            onClick={() =>
                              openUploadModal("singleUrl", null, "video")
                            }
                          />
                        }
                      />
                      <TextField
                        label={t("field.poster")}
                        value={singlePoster}
                        onChange={setSinglePoster}
                        placeholder="https://example.com/poster.jpg"
                        autoComplete="off"
                        connectedRight={
                          <Button
                            icon={UploadIcon}
                            accessibilityLabel={t("field.choosePoster")}
                            onClick={() =>
                              openUploadModal("singlePoster", null, "image")
                            }
                          />
                        }
                      />
                    </BlockStack>
                    
                    <BlockStack gap="300">
                      <ColorController
                        label={t("field.brandColor")}
                        value={globalStyles.brandColor}
                        onChange={(color) =>
                          setGlobalStyles({
                            ...globalStyles,
                            brandColor: color,
                          })
                        }
                      />

                      <Divider />

                      <ToggleControl
                        label={t("toggle.repeat")}
                        value={repeat}
                        onChange={setRepeat}
                      />
                      <ToggleControl
                        label={t("toggle.autoplay")}
                        value={autoPlay}
                        onChange={setAutoPlay}
                        details={t("toggle.autoplayDetails")}
                        detailsTone="warning"
                      />
                      <ToggleControl
                        label={t("toggle.muted")}
                        value={mutedOptions}
                        onChange={setMutedOptions}
                      />
                      <ToggleControl
                        label={t("toggle.resetOnEnd")}
                        value={resetOnEnd}
                        onChange={setResetOnEnd}
                      />
                      <ToggleControl
                        label={t("toggle.autoHideControls")}
                        value={hideControls}
                        onChange={setHideControls}
                      />
                    </BlockStack>
                  </InlineGrid>
                </CustomBox>
              ) : (
                <CustomBox className="ob-multiple-settings">
                  <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
                    <BlockStack gap="400">
                      <Text as="h3" variant="headingMd" fontWeight="bold">{t("config.videoItems")}</Text>
                      <CustomBox className="ob-fill">
                        <MultipleVideoItems
                          items={videoItems}
                          setItems={setVideoItems}
                          shopify={shopify}
                          activeItemIndex={activeItemIndex}
                          setActiveItemIndex={handleSetActiveItemIndex}
                          setUploadedAndSelectedFile={
                            setUploadedAndSelectedFile
                          }
                          setUploadedAndSelectedImg={setUploadedAndSelectedImg}
                        />
                      </CustomBox>
                    </BlockStack>

                    <BlockStack gap="300">
                      <TextField
                        type="text"
                        label={t("field.galleryTitle")}
                        value={multipleTitle}
                        onChange={setMultipleTitle}
                        autoComplete="off"
                      />

                      <Divider />

                      <Text as="h3" variant="headingMd" fontWeight="bold">{t("config.globalSettings")}</Text>
                      <ColorController
                        label={t("field.brandColor")}
                        value={globalStyles.brandColor}
                        onChange={(color) =>
                          setGlobalStyles({
                            ...globalStyles,
                            brandColor: color,
                          })
                        }
                      />

                      <Divider />

                      <ToggleControl
                        label={t("toggle.repeat")}
                        value={repeat}
                        onChange={setRepeat}
                      />
                      <ToggleControl
                        label={t("toggle.autoplay")}
                        value={autoPlay}
                        onChange={setAutoPlay}
                        details={t("toggle.autoplayDetailsMultiple")}
                        detailsTone="warning"
                      />
                      <ToggleControl
                        label={t("toggle.muted")}
                        value={mutedOptions}
                        onChange={setMutedOptions}
                      />
                      <ToggleControl
                        label={t("toggle.resetOnEnd")}
                        value={resetOnEnd}
                        onChange={setResetOnEnd}
                      />
                      <ToggleControl
                        label={t("toggle.autoHideControls")}
                        value={hideControls}
                        onChange={setHideControls}
                      />
                    </BlockStack>
                  </InlineGrid>
                </CustomBox>
              )}
            </Scrollable>
          </Box>
        </CustomBox>
      );
    } else if (step === 3) {
      const embedCode = `<s-box class="video-plyr-by-bplugins" data-id="${fetcher.data?.id}"></s-box>`;
      const themeEditorUrl =
        apiKey && loaderData?.shop && loaderData?.themeId
          ? `https://${loaderData.shop}/admin/themes/${loaderData.themeId}/editor?context=apps&activateAppId=${apiKey}/video_player_by_bplugins_script`
          : null;
      return (
        <>
          <Text as="h2" variant="headingLg" fontWeight="bold">{t("done.title")}</Text>
          <CustomBox className="ob-card-desc" style={{ marginTop: 'var(--p-space-200)', marginBottom: 'var(--p-space-400)' }}>
            <Text as="p" tone="subdued">{t("done.desc")}</Text>
          </CustomBox>

          <CustomBox className="ob-final-steps">
            <List type="number">
              <List.Item>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd" fontWeight="bold">{t("done.step1Title")}</Text>
                  <Text as="p">{t.rich("done.step1Body", { b: bold })}</Text>
                  {themeEditorUrl && (
                    <InlineStack>
                      <Button
                        variant="primary"
                        icon={ExternalIcon}
                        url={themeEditorUrl}
                        target="_blank"
                      >
                        {t("done.enableAppEmbed")}
                      </Button>
                    </InlineStack>
                  )}
                </BlockStack>
              </List.Item>

              <List.Item>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd" fontWeight="bold">{t("done.step2Title")}</Text>
                  <Text as="p">{t.rich("done.step2Body", { b: bold })}</Text>

                  <Box
                    padding="300"
                    borderRadius="200"
                    background="bg-surface-secondary"
                  >
                    <BlockStack gap="300">
                      <Text as="span" fontWeight="bold">
                        {t("done.optionA")}
                      </Text>
                      <Text as="p" tone="subdued">
                        {t("done.optionABody")}
                      </Text>
                      <CustomBox className="ob-copy-row">
                        <code className="ob-code">
                          <CustomSpan className="ob-code-label">{t("done.playerIdLabel")}</CustomSpan>
                          {fetcher.data?.id || "—"}
                        </code>
                        <Button
                          icon={
                            copiedField === "playerId" ? CheckIcon : ClipboardIcon
                          }
                          onClick={() =>
                            handleCopyWithAnimation(
                              fetcher.data?.id || "",
                              "playerId",
                            )
                          }
                        >
                          {copiedField === "playerId" ? t("done.copied") : t("done.copyId")}
                        </Button>
                      </CustomBox>
                    </BlockStack>
                  </Box>

                  <Box
                    padding="300"
                    borderRadius="200"
                    background="bg-surface-secondary"
                  >
                    <BlockStack gap="300">
                      <Text as="span" fontWeight="bold">{t("done.optionB")}</Text>
                      <Text as="p" tone="subdued">
                        {t("done.optionBBody")}
                      </Text>
                      <CustomBox className="ob-copy-row">
                        <code className="ob-code ob-code--nowrap">
                          {embedCode}
                        </code>
                        <Button
                          icon={
                            copiedField === "embedCode" ? CheckIcon : ClipboardIcon
                          }
                          onClick={() =>
                            handleCopyWithAnimation(embedCode, "embedCode")
                          }
                        >
                          {copiedField === "embedCode"
                            ? t("done.copied")
                            : t("done.copyCode")}
                        </Button>
                      </CustomBox>
                    </BlockStack>
                  </Box>
                </BlockStack>
              </List.Item>
            </List>
          </CustomBox>
        </>
      );
    }
  };

  const isSubmitting =
    fetcher.state === "submitting" || fetcher.state === "loading";

  return (
    <CustomBox className="ob-fullscreen">
      <CustomBox className="ob-bg-blob ob-bg-blob--1" />
      <CustomBox className="ob-bg-blob ob-bg-blob--2" />

      <CustomBox
        className="ob-container"
        style={{ width: "100%", maxWidth: "950px", display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--p-space-800)' }}
      >
        {/* The overlay hides the Home page's language picker, so the wizard
            carries its own. */}
        <CustomBox className="ob-language" style={{ alignSelf: "flex-end", minWidth: "220px" }}>
          <LanguagePicker compact />
        </CustomBox>

        <CustomBox className="ob-stepper">
          {[0, 1, 2, 3].map((i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <CustomBox
                  className={`ob-stepper-line${i <= step ? " ob-stepper-line--done" : ""}`}
                />
              )}
              <CustomBox
                className={`ob-stepper-dot${i < step ? " ob-stepper-dot--done" : ""}${i === step ? " ob-stepper-dot--active" : ""}`}
              >
                {i < step ? (
                  <svg viewBox="0 0 20 20" fill="none" width="14" height="14">
                    <path
                      d="M5 10.5l3 3 7-7"
                      stroke="#fff"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <Text as="span">{i + 1}</Text>
                )}
              </CustomBox>
            </React.Fragment>
          ))}
        </CustomBox>

        <CustomBox
          className={`ob-card${animating ? ` ob-card--exit-${direction}` : ""}`}
          key={step}
        >
          {renderStepContent()}
        </CustomBox>

        <CustomBox
          className="ob-footer"
          style={{ width: "100%", display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--p-space-200)' }}
        >
          <CustomBox className="ob-footer-left">
            {step > 0 && step < 3 && (
              <Button
                variant="tertiary"
                icon={ArrowLeftIcon}
                onClick={back}
                disabled={flag(isSubmitting)}
              >
                {tc("back")}
              </Button>
            )}
          </CustomBox>

          {step < 3 && (
            <Button
              variant="tertiary"
              onClick={skip}
              disabled={flag(isSubmitting)}
            >
              {t("footer.skip")}
            </Button>
          )}

          <Button
            variant="primary"
            icon={step < 3 ? ArrowRightIcon : undefined}
            onClick={next}
            loading={flag(isSubmitting)}
            disabled={flag(isSubmitting)}
          >
            {step === 0
              ? t("footer.start")
              : step === 1
                ? t("footer.next")
                : step === 2
                  ? t("footer.make")
                  : tc("done")}
          </Button>
        </CustomBox>
      </CustomBox>

      {/* RENDER THE DEFAULT UPLOAD MODALS */}
      <FileUploadModal
        inputValues={inputValues}
        setInputValues={setInputValues}
        isHiddenUploadOption={isHiddenUploadOption}
        setAddUrlModalActive={setAddUrlModalActive}
        options={options}
        handleSelectChange={handleSelectChange}
        isGridView={isGridView}
        preview={preview}
        handleScroll={handleScroll}
        handleDropZoneDrop={handleDropZoneDrop}
        isUploading={isUploading}
        uploadedFile={null}
        fileUpload={fileUpload}
        filteredFiles={videoFiles}
        selectedFiles={selectedFiles}
        toggleFileSelection={toggleFileSelection}
        addUrlModalActive={addUrlModalActive}
        confirmNewURL={confirmNewURL}
        newUrl={newUrl}
        setNewUrl={setNewUrl}
        toastMarkup={null}
        isLoading={false}
        setPreview={setPreview}
        actionData={actionData}
        files={videoFiles}
        uploadedAndSelectedFile={uploadedAndSelectedFile}
        setUploadedAndSelectedFile={setUploadedAndSelectedFile}
        toggleModal={toggleModal}
        loadNextPage={loadNextPage}
        loadPrevPage={loadPrevPage}
        pageInfo={videoPageInfo}
      />

      <ImgUploadModal
        loaderData={loaderData}
        inputValues={inputValues}
        setInputValues={setInputValues}
        isHiddenUploadOption={isHiddenUploadOption}
        setAddPosterModalActive={setAddPosterModalActive}
        options={options}
        handleSelectChange={handleSelectChange}
        isGridView={isGridView}
        previewImg={previewImg}
        handleScroll={handleScroll}
        handleDropZoneDrop={handleDropZoneDrop}
        isUploading={isUploading}
        uploadedAndSelectedImg={uploadedAndSelectedImg}
        setUploadedAndSelectedImg={setUploadedAndSelectedImg}
        fileUpload={imgUpload}
        filteredFiles={imageFiles}
        selectedImgs={selectedImgs}
        toggleImgSelection={toggleImgSelection}
        addPosterModalActive={addPosterModalActive}
        confirmNewPoster={confirmNewURL}
        newPoster={newUrl}
        setNewPoster={setNewUrl}
        toastMarkup={null}
        isLoading={false}
        setPreviewImg={setPreviewImg}
        actionData={actionData}
        imageFiles={imageFiles}
        toggleModal={toggleModal}
        loadNextPage={loadNextPage}
        loadPrevPage={loadPrevPage}
        pageInfo={imagePageInfo}
      />
    </CustomBox>
  );
}
