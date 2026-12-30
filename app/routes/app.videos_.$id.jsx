import {
  json,
  Link,
  NavLink,
  useActionData,
  useLoaderData,
  useLocation,
  useNavigate,
  useNavigation,
  useSubmit,
} from "@remix-run/react";
import { useGoBack } from "../utils/useGoBack";
import { detectVideoCodec } from "../utils/videoCodec.client";
import {
  cssValue,
  escapeHtml,
  parseSettings,
  safeUrl,
  sanitizeSettings,
  sanitizeVideoRecord,
  validateUpload,
} from "../utils/sanitize";
import { requestReviewAfterTask } from "../utils/reviewPrompt.client";
import { useT, useLocale, useSearchText } from "../i18n";
import AppTitleBar from "../components/AppTitleBar/AppTitleBar";
import { getServerT } from "../i18n/i18n.server";
import { fetchShopLocales } from "../utils/shopLocales.server";
import {
  PLAYER_TEXT_FIELDS,
  sanitizePlayerTranslations,
} from "../utils/playerTranslations";
import {
  PlayerLanguageSwitcher,
  TranslatableTextInput,
} from "../components/PlayerTextLanguage/PlayerTextLanguage";
import { verifyShopPlan, withVerifiedPlan } from "../utils/planSync.server";
import {
  DEFAULT_GRID_SETTINGS,
  DEFAULT_POPUP,
  migrateLegacyStories,
  normalizeGridSettings,
  gridTile,
  carouselTilesInView,
  carouselIsCentered,
  normalizePopup,
  popupLayout,
  storiesPopup,
  isGridOpener,
  isCornerVideo,
} from "../utils/popupSettings";
import { defer } from "@remix-run/node";
import { lazyPanel } from "../utils/lazyPanel";
// The lazy panels' styles, loaded with the page: the previews use them too.
import "../components/PopupSettings/PopupSettings.css";
import "../styles/mediaUpload.css";
import "../components/VideoModal/VideoModal.css";
import "../components/VideoModal/imageModal.css";
import "../components/VideoModal/SocialImporter.css";
import "../components/ShoppableSettings/ShoppableSettings.css";
import ShoppablePreview from "../components/ShoppableSettings/ShoppablePreview";
import { guardOverlay } from "../utils/overlayGuard";
import { DEFAULT_SHOPPABLE, SHOP_CARD_STYLES, normalizeShoppable } from "../utils/shoppable";
import { DEFAULT_BANNER, normalizeBanner } from "../utils/bannerSettings";
import ShareSettings, {
  useShareLabel,
} from "../components/ShareSettings/ShareSettings";
import { attachSharePreview } from "../components/ShareSettings/sharePreview";
import { floatShareForTile, normalizeShare } from "../utils/shareSettings";
import {
  fetchShopProducts,
  refreshTags,
} from "../utils/shoppableProducts.server";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import {
  NoteIcon,
  DragHandleIcon,
  ListBulletedIcon,
  GlobeIcon,
  LayoutBlockIcon,
  ShieldCheckMarkIcon,
  ColorNoneIcon,
  SunIcon,
  ChevronLeftIcon,
  CheckIcon,
  ClipboardIcon,
  CartIcon,
  ImageIcon,
  LayoutPopupIcon,
  ChevronDownIcon,
  LayoutSidebarLeftIcon,
  ShareIcon,
} from "@shopify/polaris-icons";
import {
  Banner,
  BlockStack,
  Box,
  Button,
  ButtonGroup,
  DropZone,
  Frame,
  Divider,
  Icon,
  InlineStack,
  LegacyStack,
  Text,
  Thumbnail,
} from "@shopify/polaris";
import stylesUrl from "../styles/styles.css?url";
import plyrUrl from "../styles/plyr.css?url";
import multiVideoUrl from "../styles/MultipleVideoItems.css?url";
import captionsUrl from "../styles/captions.css?url";
import "../components/PageHeader/PageHeader.css";

import { flag, CustomBox, CustomButton } from "../utils/polarisWebComponents";
import { useAppBridge } from "@shopify/app-bridge-react";
import Collapse, { Accordion } from "../components/Collapse/Collapse";
import TextInput from "../components/TextInput/TextInput";
import UploadField from "../components/UploadField/UploadField";
import { ToggleControl } from "../components/ToggleControl/ToggleControl";
import NumberUnit from "../components/NumberUnit/NumberUnit";
import { authenticate } from "../shopify.server";
import { normalizeExternalVideoUrl } from "../utils/externalVideoUrl";
import SelectInput from "../components/SelectInput/SelectInput";
import ColorController from "../components/ColorController/ColorController";
import PasswordButtonSettings, {
  PASSWORD_BUTTON_DEFAULTS,
} from "../components/PasswordButtonSettings/PasswordButtonSettings";
import prisma from "../db.server";
import { openModal } from "../utils/openModal";
import SubtitleModal, {
  SUBTITLE_MODAL_ID,
} from "../components/SubtitleModal/SubtitleModal";
import SpacingGroup from "../components/SpaceingSize/SpacingSize";
import RangeSlider from "../components/RangeSlider/RangeSlider";
import { ClientOnly } from "remix-utils/client-only";
import MobileIcon from "../components/icons/MobileIcon";
import TabletIcon from "../components/icons/TabletIcon";
import DesktopIcon from "../components/icons/DesktopIcon";
import MultipleVideoItems from "../components/MultipleVideoItems/MultipleVideoItems";
import GridSettings from "../components/GridSettings/GridSettings";
import { trackMarquee, trackMotion } from "../utils/trackMotion";
import CarouselNav, {
  NAV_SCOPE,
  markNavDots,
} from "../components/CarouselNav/CarouselNav";
import PlyrGridItem from "../components/PlyrGridItem/PlyrGridItem";
import {
  CAROUSEL_PREVIEW_CSS,
  carouselActiveItem,
  carouselCanLoop,
  carouselMove,
  createCarouselLoop,
  carouselActiveDot,
  carouselGoTo,
  carouselMark,
} from "../utils/carouselTrack";
import { loadPlyr, plyrPreloadLinks } from "../utils/loadPlyr";
import {
  languageName,
  captionLanguageOptions as buildCaptionLanguageOptions,
} from "../utils/captions";
import { resolvePlan, isPaidCredits } from "../utils/planLimits";
import { isTikTokUrl, tiktokVideoId } from "../utils/tiktok";
import { svpTikTokPlyr } from "../utils/tiktokPlyr";
import { detectVideoRatio } from "../utils/videoRatio";
import { instagramPlayback } from "../utils/instagramPlayback.server";
import InstagramVideo from "../components/InstagramVideo/InstagramVideo";
import { instagramShortcode, isInstagramUrl } from "../utils/instagram";
import { showToast } from "../utils/toast";
import { isPlayerReady } from "../utils/playerReady";

export const links = () => [
  ...plyrPreloadLinks,
  { rel: "stylesheet", href: stylesUrl },
  { rel: "stylesheet", href: plyrUrl },
  { rel: "stylesheet", href: multiVideoUrl },
  { rel: "stylesheet", href: captionsUrl },
];

export const loader = async ({ params, request }) => {
  const { admin, session } = await authenticate.admin(request);
  try {
    // The player, then what depends on it. Everything else this page needs is
    // fetched at the same time (see the Promise.all below).
    const loadPlayer = async () => {
      // Scoped to the session's shop: player ids are public (they sit in every
      // storefront's HTML), so an id alone must never open another shop's player.
      const stored = await prisma.Video.findFirst({
        where: { id: params.id, shop: session.shop },
      });
      if (!stored)
        throw new Response(
          getServerT(request, "customize")("errors.playerNotFound"),
          {
            status: 404,
          },
        );
      // Records saved before input sanitising existed are cleaned on the way out
      // too, so an old payload renders as text in the editor instead of running.
      const video = await instagramPlayback(session.shop, sanitizeVideoRecord(stored), {
        forPlayer: true,
      });
      // Shoppable video: whether each tagged product still exists and is on
      // the Online Store, so the panel can warn before shoppers miss it.
      const shopProducts = await fetchShopProducts(
        admin,
        (video?.data?.shoppable?.tags || []).map((tag) => tag?.productId),
      );
      return { video, shopProducts };
    };

    async function fetchFilesByMediaType(mediaType) {
      const query = `
    #graphql
    query FetchFiles {
      files(reverse: true, first: 50, query:"${mediaType}") {
        edges {
          node {
            id
            alt
            createdAt
            fileStatus
            preview {
              image {
                url(transform: {})
                src
              }
            }
            ... on GenericFile {
              id
              url
              mimeType
              alt
              originalFileSize
            }
            ... on MediaImage {
              id
              preview {
                image {
                  src
                }
              }
              mediaContentType
            }
            ... on ExternalVideo {
              id
              alt
              createdAt
              embedUrl
              embeddedUrl
              host
              mediaContentType
              originUrl
            }
            ... on Video {
              id
              mediaContentType
              sources {
                fileSize
                url
              }
              preview {
                image {
                  src
                }
              }
              sources {
                fileSize
                format
                mimeType
                url
              }
              filename
              originalSource {
                fileSize
                mimeType
              }
            }
          }
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  `;

      const response = await admin.graphql(query);
      const result = await response.json();

      // 👇 filter out FAILED or PROCESSING items
      let readyFiles =
        result?.data?.files?.edges?.filter(
          (edge) =>
            edge?.node?.fileStatus === "READY" ||
            edge?.node?.fileStatus === "PROCESSING",
        ) || [];

      // Filter GenericFile to only include video mimeTypes
      if (mediaType.includes("GenericFile")) {
        const videoMimeTypes = [
          "video/mp4",
          "video/quicktime",
          "video/webm",
          "video/x-msvideo",
          "video/x-matroska",
          "video/mpeg",
        ];
        readyFiles = readyFiles.filter((edge) => {
          if (edge?.node?.__typename !== "GenericFile") return true;
          return (
            videoMimeTypes.includes(edge?.node?.mimeType) ||
            edge?.node?.mimeType?.startsWith("video/")
          );
        });
      }

      return {
        files: readyFiles,
        pageInfo: result?.data?.files?.pageInfo,
      };
    }

    // The file pickers' lists. Streamed in after the page instead of awaited:
    // nothing on screen needs them until a picker is opened. A failure leaves
    // the pickers empty (uploads still work) rather than failing the page.
    const media = Promise.all([
      fetchFilesByMediaType(
        "media_type:Video OR media_type:ExternalVideo OR media_type:GenericFile",
      ),
      fetchFilesByMediaType("media_type:Image"),
    ]).then(
      ([videoFiles, imageFiles]) => ({
        videoFiles: videoFiles.files,
        imageFiles: imageFiles.files,
        pageInfoVideo: videoFiles.pageInfo,
        pageInfoImage: imageFiles.pageInfo,
      }),
      (error) => {
        console.error("Error loading the editor's media lists:", error);
        return null;
      },
    );

    const [
      { video, shopProducts },
      user,
      allPlans,
      shopLocales,
    ] = await Promise.all([
      loadPlayer(),
      // Confirm the stored plan against Shopify billing before reading it.
      withVerifiedPlan(admin, session.shop, () =>
        prisma.Users.findFirst({ where: { shop: session.shop } }),
      ).then((r) => r.user),
      // Needed so this page gates Pro features on the same resolved plan the
      // dashboard and the players list use, rather than an inlined `> 5`.
      prisma.plans.findMany({ orderBy: { price: "asc" } }),
      // The shop's published languages, for the player text translations. Empty
      // (never an error) without the read_locales scope.
      fetchShopLocales(admin),
    ]);
    return defer({
      video,
      shopLocales,
      shopProducts,
      id: params.id,
      media,
      user,
      allPlans: allPlans || [],
    });
  } catch (error) {
    console.error("Error fetching Videos Loading:", error);
    throw error;
  }
};

// validateUpload's English messages -> keys in the "videos" namespace (the
// same table as routes/pages/index/action.jsx).
// Whether the preview's popup / lightbox (PopupPreview) is open: its
// .svp-pp-root is only rendered while a video is open. The preview carousel's
// autoplay and auto scroll wait while it is, as svp-player.js does with
// window.__svpPopupOpenCtx on the storefront.
const popupPreviewOpen = () =>
  typeof document !== "undefined" && !!document.querySelector(".svp-pp-root");

// Settings sections that are closed when the editor opens, previews only some
// players use, and the file pickers. Their code is left out of the page's own
// bundle and fetched just after it appears (see the preload effect in
// Customize). Their styles are NOT split: see the .css imports above.
const PopupLightboxTabs = lazyPanel(() =>
  import("../components/PopupSettings/PopupSettings").then(
    (m) => m.PopupLightboxTabs,
  ),
);
const ShoppableSettings = lazyPanel(() =>
  import("../components/ShoppableSettings/ShoppableSettings").then(
    (m) => m.default,
  ),
);
const BannerSettings = lazyPanel(() =>
  import("../components/BannerSettings/BannerSettings").then((m) => m.default),
);
const PopupPreview = lazyPanel(() =>
  import("../components/PopupSettings/PopupPreview").then((m) => m.default),
);
const BannerPreview = lazyPanel(() =>
  import("../components/BannerSettings/BannerPreview").then((m) => m.default),
);
// The file pickers. Open them with openModal(), which waits for their code.
const FileUploadModal = lazyPanel(() =>
  import("../components/Mediaaa").then((m) => m.default),
);
const ImgUploadModal = lazyPanel(() =>
  import("../components/MediaImg").then((m) => m.default),
);
const LAZY_PANELS = [
  PopupLightboxTabs,
  ShoppableSettings,
  BannerSettings,
  PopupPreview,
  BannerPreview,
];

const UPLOAD_ERROR_KEYS = {
  "This file type is not allowed.": "errors.fileTypeNotAllowed",
  "This file is too large.": "errors.fileTooLarge",
  "Invalid file name.": "errors.invalidFileName",
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  // Confirm the stored plan against Shopify billing before anything reads it.
  await verifyShopPlan(admin, session.shop);
  const formData = await request.formData();
  const file = formData.get("file");

  let updateUrl;
  let updateVideo;
  // "saved" / "error" for the Save (settings PUT) path only, so the client
  // can tell a finished save apart from uploads and file refreshes.
  let saveStatus;
  let stagedUpload;
  let allFiles;
  let videoFiles;
  let imageFiles;
  let pageInfoVideo;
  let pageInfoImage;
  let user;

  try {
    user = await prisma.users.findFirst({
      where: { shop: session?.shop },
    });
  } catch (error) {
    throw new Error("Error fetching user:", error);
  }

  // Every write below is keyed on the client-supplied id, so make sure that
  // player belongs to this shop before touching it.
  const targetId = formData.get("id");
  if (targetId) {
    const owned = await prisma.video
      .findFirst({
        where: { id: String(targetId), shop: session.shop },
        select: { id: true },
      })
      .catch(() => null);
    if (!owned)
      return json(
        { error: getServerT(request, "customize")("errors.playerNotFound") },
        { status: 404 },
      );
  }

  // Pagination cursors are opaque base64 tokens from Shopify; anything else is
  // dropped so it cannot alter the GraphQL query it is spliced into.
  const endCursor = String(formData.get("endCursor") || "").replace(
    /[^A-Za-z0-9+/=_-]/g,
    "",
  );
  const startCursor = String(formData.get("startCursor") || "").replace(
    /[^A-Za-z0-9+/=_-]/g,
    "",
  );

  if (endCursor) {
    // Helper function to fetch files
    async function fetchFilesByMediaType(mediaType) {
      const query = `
  #graphql
  query FetchFiles {
    files(reverse: true, first: 50, query:"${mediaType}",after:"${endCursor}") {
      edges {
        node {
          id
          alt
          createdAt
          fileStatus
          preview {
            image {
              url(transform: {})
              src
            }
          }
          ... on GenericFile {
            id
            url
            mimeType
            alt
            originalFileSize
          }
          ... on MediaImage {
            id
            preview {
              image {
                src
              }
            }
            mediaContentType
          }
          ... on ExternalVideo {
            id
            alt
            createdAt
            embedUrl
            embeddedUrl
            host
            mediaContentType
            originUrl
          }
          ... on Video {
            id
            mediaContentType
            sources {
              fileSize
              url
            }
            preview {
              image {
                src
              }
            }
            sources {
              fileSize
              format
              mimeType
              url
            }
            filename
            originalSource {
              fileSize
              mimeType
            }
          }
        }
      }
      pageInfo {
        hasPreviousPage
        hasNextPage
        endCursor
        startCursor
      }
    }
  }
`;

      const response = await admin.graphql(query);
      const result = await response.json();
      let readyFiles =
        result?.data?.files?.edges?.filter(
          (edge) =>
            edge?.node?.fileStatus === "READY" ||
            edge?.node?.fileStatus === "PROCESSING",
        ) || [];

      if (mediaType.includes("GenericFile")) {
        const videoMimeTypes = [
          "video/mp4",
          "video/quicktime",
          "video/webm",
          "video/x-msvideo",
          "video/x-matroska",
          "video/mpeg",
        ];
        readyFiles = readyFiles.filter((edge) => {
          if (edge?.node?.__typename !== "GenericFile") return true;
          return (
            videoMimeTypes.includes(edge?.node?.mimeType) ||
            edge?.node?.mimeType?.startsWith("video/")
          );
        });
      }
      return {
        files: readyFiles,
        pageInfo: result?.data?.files?.pageInfo,
      };
    }

    // Fetch videos
    videoFiles = await fetchFilesByMediaType(
      "media_type:Video OR media_type:ExternalVideo OR media_type:GenericFile",
    );

    // Fetch images
    imageFiles = await fetchFilesByMediaType("media_type:Image");
    pageInfoVideo = videoFiles?.pageInfo;
    pageInfoImage = imageFiles?.pageInfo;

    allFiles = [...videoFiles?.files, ...imageFiles?.files];

    return json({
      allFiles: [...videoFiles?.files, ...imageFiles?.files],
      videoFiles: videoFiles?.files,
      imageFiles: imageFiles?.files,
      pageInfoVideo: videoFiles?.pageInfo,
      pageInfoImage: imageFiles?.pageInfo,
      user,
    });
  } else if (startCursor) {
    // Helper function to fetch files
    async function fetchFilesByMediaType(mediaType) {
      const query = `
  #graphql
  query FetchFiles {
    files(reverse: true, last: 50, query:"${mediaType}",before:"${startCursor}") {
      edges {
        node {
          id
          alt
          createdAt
          fileStatus
          preview {
            image {
              url(transform: {})
              src
            }
          }
          ... on GenericFile {
            id
            url
            mimeType
            alt
            originalFileSize
          }
          ... on MediaImage {
            id
            preview {
              image {
                src
              }
            }
            mediaContentType
          }
          ... on ExternalVideo {
            id
            alt
            createdAt
            embedUrl
            embeddedUrl
            host
            mediaContentType
            originUrl
          }
          ... on Video {
            id
            mediaContentType
            sources {
              fileSize
              url
            }
            preview {
              image {
                src
              }
            }
            sources {
              fileSize
              format
              mimeType
              url
            }
            filename
            originalSource {
              fileSize
              mimeType
            }
          }
        }
      }
      pageInfo {
        hasPreviousPage
        hasNextPage
        endCursor
        startCursor
      }
    }
  }
`;

      const response = await admin.graphql(query);
      const result = await response.json();
      let readyFiles =
        result?.data?.files?.edges?.filter(
          (edge) =>
            edge?.node?.fileStatus === "READY" ||
            edge?.node?.fileStatus === "PROCESSING",
        ) || [];

      if (mediaType.includes("GenericFile")) {
        const videoMimeTypes = [
          "video/mp4",
          "video/quicktime",
          "video/webm",
          "video/x-msvideo",
          "video/x-matroska",
          "video/mpeg",
        ];
        readyFiles = readyFiles.filter((edge) => {
          if (edge?.node?.__typename !== "GenericFile") return true;
          return (
            videoMimeTypes.includes(edge?.node?.mimeType) ||
            edge?.node?.mimeType?.startsWith("video/")
          );
        });
      }
      return {
        files: readyFiles,
        pageInfo: result?.data?.files?.pageInfo,
      };
    }

    // Fetch videos
    videoFiles = await fetchFilesByMediaType(
      "media_type:Video OR media_type:ExternalVideo OR media_type:GenericFile",
    );

    // Fetch images
    imageFiles = await fetchFilesByMediaType("media_type:Image");
    pageInfoVideo = videoFiles?.pageInfo;
    pageInfoImage = imageFiles?.pageInfo;

    allFiles = [...videoFiles?.files, ...imageFiles?.files];

    return json({
      allFiles: [...videoFiles?.files, ...imageFiles?.files],
      videoFiles: videoFiles?.files,
      imageFiles: imageFiles?.files,
      pageInfoVideo: videoFiles?.pageInfo,
      pageInfoImage: imageFiles?.pageInfo,
      user,
    });
  } else {
    // Helper function to fetch files
    async function fetchFilesByMediaType(mediaType) {
      const query = `
  #graphql
  query FetchFiles {
    files(reverse: true, first: 50, query:"${mediaType}") {
      edges {
        node {
          id
          alt
          createdAt
          fileStatus
          preview {
            image {
              url(transform: {})
              src
            }
          }
          ... on GenericFile {
            id
            url
            mimeType
            alt
            originalFileSize
          }
          ... on MediaImage {
            id
            preview {
              image {
                src
              }
            }
            mediaContentType
          }
          ... on ExternalVideo {
            id
            alt
            createdAt
            embedUrl
            embeddedUrl
            host
            mediaContentType
            originUrl
          }
          ... on Video {
            id
            mediaContentType
            sources {
              fileSize
              url
            }
            preview {
              image {
                src
              }
            }
            sources {
              fileSize
              format
              mimeType
              url
            }
            filename
            originalSource {
              fileSize
              mimeType
            }
          }
        }
      }
      pageInfo {
        hasPreviousPage
        hasNextPage
        endCursor
        startCursor
      }
    }
  }
`;

      const response = await admin.graphql(query);
      const result = await response.json();
      let readyFiles =
        result?.data?.files?.edges?.filter(
          (edge) =>
            edge?.node?.fileStatus === "READY" ||
            edge?.node?.fileStatus === "PROCESSING",
        ) || [];

      if (mediaType.includes("GenericFile")) {
        const videoMimeTypes = [
          "video/mp4",
          "video/quicktime",
          "video/webm",
          "video/x-msvideo",
          "video/x-matroska",
          "video/mpeg",
        ];
        readyFiles = readyFiles.filter((edge) => {
          if (edge?.node?.__typename !== "GenericFile") return true;
          return (
            videoMimeTypes.includes(edge?.node?.mimeType) ||
            edge?.node?.mimeType?.startsWith("video/")
          );
        });
      }
      return {
        files: readyFiles,
        pageInfo: result?.data?.files?.pageInfo,
      };
    }

    // Fetch videos
    videoFiles = await fetchFilesByMediaType(
      "media_type:Video OR media_type:ExternalVideo OR media_type:GenericFile",
    );

    // Fetch images
    imageFiles = await fetchFilesByMediaType("media_type:Image");
    pageInfoVideo = videoFiles?.pageInfo;
    pageInfoImage = imageFiles?.pageInfo;
    allFiles = [...videoFiles?.files, ...imageFiles?.files];
  }
  if (request.method === "POST") {
    const url = formData.get("url");
    let name = formData.get("name");
    let type = formData.get("type");
    let size = formData.get("size");

    // Only proceed if file metadata is present
    if (name && type && size) {
      const upload = validateUpload({ name, type, size });
      if (!upload.ok) {
        // validateUpload answers in English; the Videos namespace has these.
        const key = UPLOAD_ERROR_KEYS[upload.error];
        return json(
          { error: key ? getServerT(request, "videos")(key) : upload.error },
          { status: 400 },
        );
      }
      ({ name, type, size } = upload);
      // Step 1: Create a staged upload
      const response = await admin.graphql(
        `#graphql
      mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) {
          stagedTargets {
             url
             resourceUrl
            parameters {
               name
             value
            }
          }
         }
       }`,
        {
          variables: {
            input: [
              {
                filename: name,
                mimeType: type,
                httpMethod: "POST",
                resource:
                  type?.split("/")[0].toUpperCase() === "AUDIO"
                    ? "FILE"
                    : type?.split("/")[0].toUpperCase(),
                fileSize: String(size),
              },
            ],
          },
        },
      );

      const stagedUploadResult = await response.json();

      stagedUpload =
        stagedUploadResult?.data?.stagedUploadsCreate?.stagedTargets?.[0];
      return json({ stagedUpload, user });
    } else if (url && url.length > 0) {
      const response = await admin.graphql(
        `#graphql
        mutation fileCreate($files: [FileCreateInput!]!) {
          fileCreate(files: $files) {
            files {
              id
            }
          }
        }`,
        {
          variables: {
            files: {
              alt: "Video",
              contentType: "FILE",
              originalSource: url,
            },
          },
        },
      );
      const responseJson = await response.json();

      const getUrlPromise = new Promise((resolve, reject) => {
        setTimeout(async () => {
          const responsevideoUrl = await admin.graphql(
            `#graphql
      query {
      node(id: "${responseJson?.data?.fileCreate?.files[0]?.id}") {
          ... on GenericFile {
              id
              url
          }
      }
  }
      `,
          );
          const responsevideoUrlJson = await responsevideoUrl.json();
          resolve({ responsevideoUrlJson });
        }, [1000]);
      });

      const { responsevideoUrlJson } = await getUrlPromise;

      if (responsevideoUrlJson.data.node.url) {
        updateUrl = await prisma.video.update({
          where: {
            id: formData.get("id"),
          },
          data: { url: responsevideoUrlJson.data.node.url },
        });
      }
    } else {
      console.error("Invalid URL");
      return { error: getServerT(request, "customize")("errors.invalidUrl") };
    }
  } else if (request.method === "PUT") {
    if (formData.get("contentType") === "EXTERNAL_VIDEO") {
      const createFileQuery = await admin.graphql(
        `#graphql
          mutation fileCreate($files: [FileCreateInput!]!) {
          fileCreate(files: $files) {
            files {
              id
              fileStatus
            }
            userErrors {
              field
              message
            }
          }
      }
          `,
        {
          variables: {
            files: {
              contentType: "EXTERNAL_VIDEO",
              // Same cleanup as the browser does, for any caller that didn't.
              originalSource:
                normalizeExternalVideoUrl(formData.get("originalSource")) ||
                formData.get("originalSource"),
            },
          },
        },
      );
      const createFileResult = await createFileQuery.json();
      return json({
        createFileResult: createFileResult?.data?.fileCreate?.files?.[0],
        allFiles,
        videoFiles: videoFiles?.files,
        imageFiles: imageFiles?.files,
        pageInfoImage,
        pageInfoVideo,
        user,
      });
    } else if (formData.get("refreshFiles")) {
      // Fresh fetch of all file lists after a successful upload
      async function fetchFilesByMediaType(mediaType) {
        const query = `
  #graphql
  query FetchFiles {
    files(reverse: true, first: 50, query:"${mediaType}") {
      edges {
        node {
          id
          alt
          createdAt
          fileStatus
          preview {
            image {
              url(transform: {})
              src
            }
          }
          ... on GenericFile {
            id
            url
            mimeType
            alt
            originalFileSize
          }
          ... on Video {
            id
            sources {
              url
              format
              mimeType
            }
          }
          ... on ExternalVideo {
            id
            originUrl
            embeddedUrl
          }
          ... on MediaImage {
            id
            image { url src }
          }
        }
      }
      pageInfo { hasNextPage hasPreviousPage endCursor startCursor }
    }
  }`;
        const result = await admin.graphql(query);
        const resultJson = await result.json();
        const videoMimeTypes = [
          "video/mp4",
          "video/webm",
          "video/ogg",
          "video/quicktime",
          "video/x-msvideo",
          "video/mpeg",
        ];
        // Keep the {node: ...} wrapper so components can use item.node consistently
        const allEdges = resultJson?.data?.files?.edges || [];
        let readyFiles;
        if (mediaType.includes("Image")) {
          readyFiles = allEdges.filter(
            ({ node }) => node?.preview?.image?.url || node?.image?.url,
          );
        } else {
          readyFiles = allEdges.filter(
            ({ node }) =>
              videoMimeTypes.includes(node?.mimeType) ||
              node?.mimeType?.startsWith("video/") ||
              node?.sources?.length > 0 ||
              node?.originUrl,
          );
        }
        return {
          files: readyFiles,
          pageInfo: resultJson?.data?.files?.pageInfo,
        };
      }
      const freshVideoFiles = await fetchFilesByMediaType(
        "media_type:Video OR media_type:ExternalVideo OR media_type:GenericFile",
      );
      const freshImageFiles = await fetchFilesByMediaType("media_type:Image");
      return json({
        videoFiles: freshVideoFiles?.files,
        imageFiles: freshImageFiles?.files,
        pageInfoVideo: freshVideoFiles?.pageInfo,
        pageInfoImage: freshImageFiles?.pageInfo,
        allFiles: [
          ...(freshVideoFiles?.files || []),
          ...(freshImageFiles?.files || []),
        ],
        user,
        refreshed: true,
      });
    } else if (formData.get("ids")) {
      const status = await admin.graphql(
        `
         query FileStatusPoll($ids: [ID!]!) {
            nodes(ids: $ids) {
              __typename
              ... on Node {
                id
                __typename
              }
              ... on File {
                alt
                fileStatus
                fileErrors {
                  code
                  __typename
                }
                __typename
              }
              ... on GenericFile {
                id
                originalFileSize
                url
                __typename
              }
              ... on MediaImage {
                id
                image {
                  id
                  thumbnail: url(transform: {maxWidth: 150})
                  preview: url(transform: {maxWidth: 430})
                  original: url
                  width
                  height
                  __typename
                }
                __typename
              }
              ...VideoFragment
            }
          }

          fragment VideoFragment on Video {
            id
            alt
            duration
            originalSource {
              url
              width
              height
              format
              mimeType
              __typename
            }
            sources {
              url
              width
              height
              format
              mimeType
              __typename
            }
            ...FilePreviewFragment
            __typename
          }

          fragment FilePreviewFragment on File {
            preview {
              status
              image {
                id
                width
                height
                url
                transformedSrc: url(transform: {maxWidth: 200, maxHeight: 200})
                __typename
              }
              __typename
            }
            __typename
          }


          `,
        {
          variables: {
            ids: [formData.get("ids")],
          },
        },
      );
      const statusResult = await status.json();

      return json({
        status: statusResult?.data?.nodes,
        id: formData.get("ids"),
        allFiles,
        videoFiles: videoFiles?.files,
        imageFiles: imageFiles?.files,
        pageInfoImage,
        pageInfoVideo,
        user,
      });
    } else if (formData.get("name")) {
      // Step 3: Create the file record in Shopify

      const createFileQuery = await admin.graphql(
        `#graphql
      mutation fileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) {
          files {
            id
            fileStatus
          }
          userErrors {
            field
            message
          }
        }
      }`,
        {
          variables: {
            files: [
              {
                alt: formData.get("name"),
                contentType:
                  formData.get("type")?.split("/")[0].toUpperCase() === "AUDIO"
                    ? "FILE"
                    : formData.get("type")?.split("/")[0].toUpperCase(),
                originalSource: formData.get("resourceUrl"),
              },
            ],
          },
        },
      );

      // Log the entire response

      const createFileResult = await createFileQuery.json();

      // // const createFileResult = await makeGraphQLRequest(createFileQuery, createFileVariables);
      const uploadedFile = createFileResult?.fileCreate?.files[0];
      return json({
        id: uploadedFile?.id,
        name: uploadedFile?.filename,
        url: uploadedFile?.url,
        size: uploadedFile?.originalFileSize,
        type: file?.type,
        createFileResult: createFileResult?.data?.fileCreate?.files?.[0],
        allFiles,
        videoFiles: videoFiles?.files,
        imageFiles: imageFiles?.files,
        pageInfoImage,
        pageInfoVideo,
        user,
      });
    } else {
      try {
        // Everything the client sends is parsed AND sanitised: tags stripped
        // from text, non-http(s) URLs dropped, CSS/enum values defanged.
        const proOptionData = {
          controlsByDevice: parseSettings(formData.get("controlsByDevice")),
          passwordProtected: parseSettings(formData.get("passwordProtected")),
          watermark: parseSettings(formData.get("watermark")),
          overlay: parseSettings(formData.get("overlay")),
          captions: parseSettings(formData.get("captions")),
          // Popup / Lightbox / Viewer Style — whitelisted field by field.
          // Stories now live in the grid's View mode; the popup sections no
          // longer offer them.
          popup: (() => {
            const p = popupLayout(parseSettings(formData.get("popup")));
            return { ...p, trigger: { ...p.trigger, view: "grid" } };
          })(),
          translations: (() => {
            try {
              return sanitizePlayerTranslations(
                JSON.parse(String(formData.get("translations") || "{}")),
              );
            } catch {
              return {};
            }
          })(),
        };

        // Merge multi-video data into the data payload
        const playerType =
          formData.get("playerType") === "multiple" ? "multiple" : "single";
        const multiVideoData = { playerType };
        if (playerType === "multiple") {
          const items = parseSettings(formData.get("multiItems"), []);
          multiVideoData.items = Array.isArray(items) ? items : [];
          // Stories (circle bubbles) is a Pro view: Grid for free shops.
          multiVideoData.gridSettings = normalizeGridSettings(
            parseSettings(formData.get("gridSettings")),
            { allowStories: isPaidCredits(user?.cardits) },
          );
        }

        // Shoppable video — whitelisted field by field. A grid player's tags
        // must name one of its videos; then every product is re-read from
        // Shopify, so the stored handle (what the storefront fetches) never
        // comes from the browser and follows a renamed product.
        const shoppable = normalizeShoppable(
          parseSettings(formData.get("shoppable")),
          {
            itemIds:
              playerType === "multiple"
                ? (multiVideoData.items || [])
                    .map((it) => (typeof it?._id === "string" ? it._id : ""))
                    .filter(Boolean)
                : [],
          },
        );
        if (isPaidCredits(user?.cardits) && shoppable.tags.length) {
          shoppable.tags = refreshTags(
            shoppable.tags,
            await fetchShopProducts(
              admin,
              shoppable.tags.map((tag) => tag.productId),
            ),
          );
        }
        proOptionData.shoppable = shoppable;
        // Video banner: single players only.
        proOptionData.banner = (() => {
          const b = normalizeBanner(parseSettings(formData.get("banner")));
          return playerType === "multiple" ? { ...b, enabled: false } : b;
        })();

        const mergedData = isPaidCredits(user?.cardits)
          ? { ...proOptionData, ...multiVideoData }
          : { ...multiVideoData };

        updateVideo = await prisma.video.update({
          where: { id: formData.get("id") },
          data: {
            title: sanitizeSettings(
              String(formData.get("title") ?? ""),
              "title",
            ),
            videoType: cssValue(formData.get("videoType") ?? ""),
            url: safeUrl(String(formData.get("url") ?? "")),
            vimeo: safeUrl(String(formData.get("vimeo") ?? "")),
            youtube: safeUrl(String(formData.get("youtube") ?? "")),
            resetOnEnd: formData.get("resetOnEnd") === "true" ? true : false,
            poster: safeUrl(String(formData.get("poster") ?? "")),
            autoPlay: formData.get("autoPlay") === "true" ? true : false,
            repeat: formData.get("repeat") === "true" ? true : false,
            controls: parseSettings(formData.get("controls")),
            styles: parseSettings(formData.get("styles")),
            options: (() => {
              // Social share is whitelisted like popup / banner: only known
              // values are stored (utils/shareSettings.js).
              const o = parseSettings(formData.get("options"));
              return { ...o, share: normalizeShare(o.share) };
            })(),
            data: mergedData,
          },
        });
        saveStatus = "saved";
      } catch (error) {
        saveStatus = "error";
        console.error("Error updating video:", error);
        // throw new Error("Error",error);
      }
    }
  } else if (request.method === "PATCH") {
    const poster = formData.get("poster");
    if (poster && poster.length > 0) {
      const response = await admin.graphql(
        `#graphql
        mutation fileCreate($files: [FileCreateInput!]!) {
          fileCreate(files: $files) {
            files {
              id
            }
          }
        }`,
        {
          variables: {
            files: {
              alt: "IMAGE",
              contentType: "IMAGE",
              originalSource: poster,
            },
          },
        },
      );
      const responseJson = await response.json();

      const getUrlPromise = new Promise((resolve, reject) => {
        setTimeout(async () => {
          const responsevideoUrl = await admin.graphql(
            `#graphql
      query {
      node(id: "${responseJson?.data?.fileCreate?.files[0]?.id}") {
          ... on GenericFile {
              id
              url
          }
      }
  }
      `,
          );
          const responsevideoUrlJson = await responsevideoUrl.json();
          resolve({ responsevideoUrlJson });
        }, [1000]);
      });

      const { responsevideoUrlJson } = await getUrlPromise;

      if (responsevideoUrlJson.data.node.url) {
        updateUrl = await prisma.video.update({
          where: {
            id: formData.get("id"),
          },
          data: { poster: responsevideoUrlJson.data.node.url },
        });
      }
    } else {
      console.error("Invalid poster URL");
      return {
        error: getServerT(request, "customize")("errors.invalidPosterUrl"),
      };
    }
  }

  return {
    updateUrl,
    saveStatus,
    saveId: saveStatus ? Date.now() : undefined,
    allFiles,
    videoFiles: videoFiles?.files,
    imageFiles: imageFiles?.files,
    pageInfoImage,
    pageInfoVideo,
    user,
  };
};

const Customize = () => {
  const t = useT("customize");
  const tNav = useT("nav");
  // Settings search keywords for sections drawn by custom components: the
  // search only sees labels passed as props, so feed it their own strings.
  // Popup, Lightbox and Viewer Style each get the popup.* strings of their
  // own controls.
  const popupSearch = {
    popup: useSearchText("customize", [
      "popup.popup.",
      "popup.trigger",
      "popup.button.",
      "popup.thumb.",
      "popup.align",
      "popup.selector",
      "popup.link.",
      "popup.size",
      "popup.shape",
      "popup.auto",
      "popup.position",
      "popup.background",
      "popup.overlay",
      "popup.closing",
      "popup.showClose",
      "popup.closeOn",
    ]),
    lightbox: useSearchText("customize", [
      "popup.lightbox.",
      "popup.size",
      "popup.shape",
      "popup.auto",
      "popup.lbButtons",
      "popup.gallery",
      "popup.background",
      "popup.overlay",
      "popup.closing",
      "popup.showClose",
      "popup.closeOn",
    ]),
    viewer: useSearchText("customize", [
      "popup.viewer",
      "popup.swipe",
      "popup.animation",
      "popup.cta.",
      "popup.controls",
    ]),
  };
  const searchWords = {
    videoItems: useSearchText("multiVideo", ["item."]),
    gridLayout: useSearchText("multiVideo", ["grid."]),
    popupLightbox: [
      popupSearch.popup,
      popupSearch.lightbox,
      popupSearch.viewer,
    ].join(" \u0001 "),
    banner: useSearchText("customize", ["banner."]),
    shoppable: useSearchText("customize", ["shoppable."]),
    share: useSearchText("customize", ["share."]),
  };
  const tc = useT("common");
  const tctl = useT("controls");
  const locale = useLocale();
  const nav = useNavigation();

  // A finished Save (the PUT going back to idle) is a completed task — the
  // moment to maybe ask for a review. requestReviewAfterTask applies the rules.
  const savingRef = useRef(false);
  useEffect(() => {
    if (nav.state === "submitting" && nav.formMethod === "PUT") {
      savingRef.current = true;
    } else if (nav.state === "idle" && savingRef.current) {
      savingRef.current = false;
      requestReviewAfterTask();
    }
  }, [nav.state, nav.formMethod]);
  const submit = useSubmit();
  const actionData = useActionData();
  const location = useLocation();
  const navigate = useNavigate();
  // Player Settings sits under Videos: back returns to wherever the merchant
  // came from, or to the Videos list when the page was opened directly.
  const goBack = useGoBack("/app/videos");
  const loaderData = useLoaderData({ data: location?.pathname?.split("/")[3] });
  const [isVideoReady, setIsVideoReady] = useState(false);
  // Mobile only: the settings sidebar fills the screen (hiding the preview),
  // so it starts minimized to an icon rail with the preview beside it. The toggle is hidden on
  // wider screens, and the rail only applies there (CSS media query).
  const [sidebarMini, setSidebarMini] = useState(true);
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const sidebarCompact = isNarrow && sidebarMini;

  const isPremium = resolvePlan({
    plans: loaderData?.allPlans || [],
    user: loaderData?.user || actionData?.user,
  }).isPaid;


  // useEffect(() => {
  //   if (actionData?.allFiles?.length > 0) {
  //     setFiles(actionData?.allFiles);
  //   }
  // }, [actionData]);

  const defaultPasswordProtected = {
    enabled: false,
    title: "Enter Password",
    message: "Wrong Password !!!",
    buttonText: "Access",
    password: "12345",
  };

  const [passwordProtect, setPasswordProtect] = useState(
    loaderData?.video?.data?.passwordProtected || defaultPasswordProtected,
  );

  // Password rules: 4-10 characters, letters, numbers and symbols, but no
  // whitespace anywhere. A leading or trailing space is invisible in a masked
  // field and would be silently lost on the storefront side, so it is rejected
  // rather than trimmed.
  const PASSWORD_MIN_LENGTH = 4;
  const PASSWORD_MAX_LENGTH = 10;

  // Keeps typing inside the rules: drop whitespace (\s covers the tab and the
  // non-breaking space a paste can carry in) and never let the value grow past
  // the maximum.
  const sanitizePassword = (value) =>
    String(value ?? "")
      .replace(/\s/g, "")
      .slice(0, PASSWORD_MAX_LENGTH);

  // Returns the message to show, or false when the password is valid.
  const getPasswordError = (value) => {
    const password = String(value ?? "");
    if (!password) return t("password.required");
    if (/\s/.test(password)) return t("password.noSpaces");
    if (password.length < PASSWORD_MIN_LENGTH)
      return t("password.minLength", { min: PASSWORD_MIN_LENGTH });
    if (password.length > PASSWORD_MAX_LENGTH)
      return t("password.maxLength", { max: PASSWORD_MAX_LENGTH });
    return false;
  };
  const defaultOverlay = {
    enabled: false,
    text: "Video Player by bPlugins",
    opacity: 1,
    fontSize: "16px",
    color: "#ffffffff",
    backgroundColor: "#00000080",
    position: "top_right",
    type: "text",
    url: "https://bplugins.com",
  };

  const [overlay, setOverlay] = useState(
    loaderData?.video?.data?.overlay || defaultOverlay,
  );
  const defaultWatermark = {
    enabled: false,
    text: "Video Player by bPlugins",
    color: "#ff0000ff",
    type: "domain",
  };

  const [watermark, setWatermark] = useState(
    loaderData?.video?.data?.watermark || defaultWatermark,
  );

  // Popup & Lightbox display mode (Pro). Missing on older players, so it
  // starts from the defaults ("inline", i.e. exactly what they had before).
  // A grid player that was set to stories through the popup panel (the old
  // place for it) opens with the Stories view mode instead.
  const [initialLayout] = useState(() => {
    const d = loaderData?.video?.data || {};
    return migrateLegacyStories(
      normalizePopup(d.popup || DEFAULT_POPUP),
      d.gridSettings
        ? normalizeGridSettings(d.gridSettings)
        : DEFAULT_GRID_SETTINGS,
      d.playerType === "multiple",
    );
  });
  // Popup (a window over the page), Lightbox (a full-screen viewer) and
  // Viewer Style (how the video is presented) all edit this one object.
  // Popup and Lightbox each have their own on / off; one at a time.
  const [popup, setPopup] = useState(() => popupLayout(initialLayout.popup));

  // Video banner (Pro, single players). Missing on older players, so it
  // starts switched off and they keep the look they had.
  const [banner, setBanner] = useState(() =>
    normalizeBanner(loaderData?.video?.data?.banner || DEFAULT_BANNER),
  );

  // Shoppable video (Pro): product tags inside the video. Missing on older
  // players, so it starts switched off with no products.
  // Social share button (options.share): off by default.
  const [share, setShare] = useState(() =>
    normalizeShare(loaderData?.video?.options?.share),
  );
  const shareLabel = useShareLabel();
  const [shoppable, setShoppable] = useState(() =>
    normalizeShoppable(loaderData?.video?.data?.shoppable || DEFAULT_SHOPPABLE),
  );
  // The grid video and the product being edited in the Shoppable panel (the
  // preview shows that product's card / hotspot even outside its time).
  const [shopItem, setShopItem] = useState("");
  const [shopTag, setShopTag] = useState("");

  // The merchant's translations of the password screen, overlay and watermark
  // text, by storefront locale (utils/playerTranslations.js). `textLocale` is
  // the language those fields are editing; "" edits the base text.
  const [translations, setTranslations] = useState(
    loaderData?.video?.data?.translations || {},
  );
  const [textLocale, setTextLocale] = useState("");
  const shopLocales = loaderData?.shopLocales || [];
  const textMax = (key) =>
    PLAYER_TEXT_FIELDS.find((f) => f.key === key)?.maxLength;
  const setTranslation = (key, value) =>
    setTranslations((prev) => {
      const forLocale = { ...prev[textLocale], [key]: value };
      if (!value.trim()) delete forLocale[key];
      const next = { ...prev, [textLocale]: forLocale };
      if (!Object.keys(forLocale).length) delete next[textLocale];
      return next;
    });
  // Props for one translatable field: base text, or textLocale's translation.
  const textFieldProps = (key, base, onBaseChange) => ({
    base,
    onBaseChange,
    locale: textLocale,
    translation: translations[textLocale]?.[key],
    onTranslationChange: (value) => setTranslation(key, value),
    maxLength: textMax(key),
  });
  const languageSwitcher = (
    <PlayerLanguageSwitcher
      shopLocales={shopLocales}
      value={textLocale}
      onChange={setTextLocale}
    />
  );

  // ── Captions / subtitles (Pro) ──────────────────────────────────────────
  // Tracks hold WebVTT content inline rather than a file URL: SRT is not a
  // format any browser understands, so uploads are converted to VTT here and
  // stored as text. That also sidesteps cross-origin fetch failures at
  // playback, since the storefront builds a same-origin blob URL from it.
  const defaultCaptions = { enabled: false, tracks: [] };
  const [captions, setCaptions] = useState(
    loaderData?.video?.data?.captions || defaultCaptions,
  );
  const [captionError, setCaptionError] = useState("");
  // Language picker options, named in the dashboard's language.
  const captionLanguageOptions = useMemo(
    () => buildCaptionLanguageOptions(locale),
    [locale],
  );

  // Blob URLs for the preview player's <track> elements.
  //
  // Cached BY VTT CONTENT: editing a track's label or language must not mint a
  // new blob URL, because a changed `src` tears down and rebuilds the preview
  // player (see captionTrackKey below) — which made the preview flicker and
  // break on every keystroke while typing a label.
  const captionBlobCache = useRef(new Map());
  const previewCaptionTracks = useMemo(() => {
    if (typeof window === "undefined") return [];
    const usable =
      captions?.enabled && Array.isArray(captions?.tracks)
        ? captions.tracks.filter((tr) => tr?.content)
        : [];
    const cache = captionBlobCache.current;
    return usable.map((tr, i) => {
      let src = cache.get(tr.content);
      if (!src) {
        src = URL.createObjectURL(new Blob([tr.content], { type: "text/vtt" }));
        cache.set(tr.content, src);
      }
      return {
        label: tr.label || tr.srclang || "Captions",
        srclang: tr.srclang || "en",
        // Only the first default-flagged track keeps `default`.
        default: !!tr.default && usable.findIndex((x) => x.default) === i,
        src,
      };
    });
  }, [captions]);

  // Revoke only on unmount. Revoking mid-edit would leave the <track> elements
  // that are still on screen pointing at dead URLs.
  useEffect(
    () => () => {
      captionBlobCache.current.forEach((url) => URL.revokeObjectURL(url));
      captionBlobCache.current.clear();
    },
    [],
  );

  // Stable dependency for the player effect: changes only when something the
  // player actually needs to be rebuilt for changes (a file added/removed, a
  // language switched, or a different default track) — NOT when a label is
  // being typed.
  const captionTrackKey = previewCaptionTracks
    .map((tr) => `${tr.srclang}|${tr.default ? 1 : 0}|${tr.src}`)
    .join("~");

  // Plyr's captions LANGUAGE picker lives inside the settings menu, so the
  // preview has to force the "settings" control on when there is more than one
  // track to choose between — and ONLY then. It used to be forced on for every
  // premium HTML5 video, which meant switching Settings off in the control list
  // did nothing in the preview even though the storefront hid it correctly.
  // Same rule as extensions/star-video-player/assets/svp-player.js.
  const previewNeedsSettingsForCaptions = previewCaptionTracks.length > 1;

  const updateCaptionTrack = (index, patch) =>
    setCaptions((prev) => ({
      ...prev,
      tracks: prev.tracks.map((tr, i) =>
        i === index ? { ...tr, ...patch } : tr,
      ),
    }));

  const removeCaptionTrack = (index) => {
    setCaptions((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((_, i) => i !== index),
    }));
    setCapOpen((o) => o.filter((_, i) => i !== index));
  };

  // Which track cards are expanded, in the same order as captions.tracks.
  // Saved tracks start collapsed; newly added ones open.
  const [capOpen, setCapOpen] = useState([]);
  const toggleCaptionCard = (index) =>
    setCapOpen((o) => {
      const next = [...o];
      next[index] = !o[index];
      return next;
    });

  // Only one track can be the browser default, so setting one clears the rest.
  const setDefaultCaptionTrack = (index) =>
    setCaptions((prev) => ({
      ...prev,
      tracks: prev.tracks.map((tr, i) => ({ ...tr, default: i === index })),
    }));

  // ── Reorder caption tracks by dragging the language chips ────────────────
  // Track order is meaningful: <track> elements are emitted in this order, and
  // the player's language menu lists them in that same order.
  //
  // State is a single INSERTION INDEX (0..length) rather than a hovered index
  // plus a side — it's what both the drop and the on-screen indicator need, so
  // there's one source of truth and no off-by-one drift between them.
  const [capDragIndex, setCapDragIndex] = useState(null);
  const [capInsertAt, setCapInsertAt] = useState(null);
  // A completed drag can be followed by a click on some browsers; this stops
  // that stray click from also re-assigning the default track.
  const capDraggedRef = useRef(false);

  const moveCaptionTrack = (from, to) => {
    const total = (captions?.tracks || []).length;
    if (from < 0 || from >= total) return;
    const reorder = (list) => {
      const arr = [...list];
      const [moved] = arr.splice(from, 1);
      // Account for the removed item shifting later positions left by one.
      const target = from < to ? to - 1 : to;
      arr.splice(Math.max(0, Math.min(target, arr.length)), 0, moved);
      return arr;
    };
    setCaptions((prev) => ({ ...prev, tracks: reorder(prev.tracks || []) }));
    // The open / closed state moves with its card.
    setCapOpen((o) => reorder(Array.from({ length: total }, (_, i) => !!o[i])));
  };

  const capDragReset = () => {
    setCapDragIndex(null);
    setCapInsertAt(null);
  };

  const capDnd = {
    start: (e, i) => {
      capDraggedRef.current = false;
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(i));
        // Use the card itself as the drag ghost (dragged by its handle),
        // grabbed at the cursor, so the image tracks the pointer instead of
        // the browser's washed-out default.
        const ghost =
          e.currentTarget.closest(".vp-cap-track") || e.currentTarget;
        const rect = ghost.getBoundingClientRect();
        e.dataTransfer.setDragImage(
          ghost,
          e.clientX - rect.left,
          e.clientY - rect.top,
        );
      } catch (err) {
        /* setData/setDragImage unsupported — fall back to default ghost */
      }
      // Defer so the browser doesn't abort the drag when the source restyles.
      setTimeout(() => {
        setCapDragIndex(i);
        setCapInsertAt(i);
      }, 0);
    },
    // Cards stack vertically, so the drop side follows the cursor's Y.
    over: (e, i) => {
      if (capDragIndex === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const rect = e.currentTarget.getBoundingClientRect();
      const at = e.clientY - rect.top > rect.height / 2 ? i + 1 : i;
      if (at !== capInsertAt) setCapInsertAt(at);
    },
    // Dropping on the container's empty space appends to the end.
    overContainer: (e) => {
      if (capDragIndex === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    },
    drop: (e) => {
      e.preventDefault();
      e.stopPropagation();
      capDraggedRef.current = true;
      if (capDragIndex !== null && capInsertAt !== null) {
        moveCaptionTrack(capDragIndex, capInsertAt);
      }
      capDragReset();
    },
    end: () => {
      capDragReset();
      // Release the click guard after the browser's post-drag click would fire.
      setTimeout(() => {
        capDraggedRef.current = false;
      }, 0);
    },
    // Move a card with the keyboard (focus its handle) so reordering isn't
    // mouse-only.
    keyDown: (e, i) => {
      const total = (captions?.tracks || []).length;
      if (e.key === "ArrowUp" && i > 0) {
        e.preventDefault();
        moveCaptionTrack(i, i - 1);
      } else if (e.key === "ArrowDown" && i < total - 1) {
        e.preventDefault();
        moveCaptionTrack(i, i + 2);
      }
    },
  };

  // Tracks chosen in the subtitle picker (new uploads or files reused from
  // other players) are appended in the order picked. The first track overall
  // becomes the default shown on play.
  const insertCaptionTracks = (added) => {
    if (!added?.length) return;
    setCaptionError("");
    const before = (captions?.tracks || []).length;
    setCapOpen((o) => [
      ...Array.from({ length: before }, (_, i) => !!o[i]),
      ...added.map(() => true),
    ]);
    setCaptions((prev) => {
      const existing = prev.tracks || [];
      const tracks = [...existing, ...added];
      const hasDefault = tracks.some((tr) => tr.default);
      return {
        enabled: true,
        tracks: tracks.map((tr, i) => ({
          ...tr,
          default: hasDefault ? !!tr.default : i === 0,
        })),
      };
    });
  };

  // Languages already used, so the UI can flag a duplicate (two tracks with the
  // same srclang make Plyr's language menu ambiguous).
  const duplicateCaptionLangs = (() => {
    const seen = new Map();
    (captions?.tracks || []).forEach((tr) => {
      const k = (tr.srclang || "").toLowerCase();
      seen.set(k, (seen.get(k) || 0) + 1);
    });
    return new Set(
      [...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k),
    );
  })();

  // Multi-video player state
  const playerType = loaderData?.video?.data?.playerType || "single";
  const isMultiplePlayer = playerType === "multiple";

  const passwordError =
    !isMultiplePlayer && passwordProtect?.enabled && !banner.enabled
      ? getPasswordError(passwordProtect?.password)
      : false;

  const [multiItems, setMultiItems] = useState(
    loaderData?.video?.data?.items || [{ video: "", poster: "" }],
  );

  const [gridSettings, setGridSettings] = useState(initialLayout.gridSettings);
  // Stories (circle bubbles) view: Pro, and it replaces the popup panel — the
  // bubbles always open their own full-screen story viewer.
  const storiesView =
    isMultiplePlayer && isPremium && gridSettings?.viewMode === "stories";

  // Track which item index the upload modal should target for multi-video
  const [activeItemIndex, setActiveItemIndex] = useState(null);

  const [videoFiles, setVideoFiles] = useState(
    actionData?.videoFiles || [],
  );
  const [imageFiles, setImageFiles] = useState(
    actionData?.imageFiles || [],
  );
  const [videoPageInfo, setVideoPageInfo] = useState(
    actionData?.pageInfoVideo,
  );
  const [imagePageInfo, setImagePageInfo] = useState(
    actionData?.pageInfoImage,
  );

  // The first page of each list, once it has streamed in. Only the first
  // delivery counts, and never over a list an action has already returned
  // (an upload or a page turn made while this was still loading).
  const mediaAppliedRef = useRef(false);
  const actionListsRef = useRef({ video: false, image: false });
  useEffect(() => {
    let stale = false;
    Promise.resolve(loaderData?.media).then((media) => {
      if (stale || !media || mediaAppliedRef.current) return;
      mediaAppliedRef.current = true;
      if (!actionListsRef.current.video) {
        setVideoFiles(media.videoFiles || []);
        setVideoPageInfo(media.pageInfoVideo);
      }
      if (!actionListsRef.current.image) {
        setImageFiles(media.imageFiles || []);
        setImagePageInfo(media.pageInfoImage);
      }
    }, () => {});
    return () => {
      stale = true;
    };
  }, [loaderData?.media]);

  useEffect(() => {
    const timer = setTimeout(
      () => LAZY_PANELS.forEach((panel) => panel.preload()),
      300,
    );
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (actionData?.videoFiles?.length > 0) actionListsRef.current.video = true;
    if (actionData?.imageFiles?.length > 0) actionListsRef.current.image = true;
    if (actionData?.refreshed) {
      // Fresh file list after a completed upload — update state and select the newest file
      setVideoFiles(actionData?.videoFiles);
      setImageFiles(actionData?.imageFiles);
      setVideoPageInfo(actionData?.pageInfoVideo);
      setImagePageInfo(actionData?.pageInfoImage);
      toggleFileSelection(
        actionData?.videoFiles?.[0]?.node ?? actionData?.videoFiles?.[0],
      );
      toggleImgSelection(
        actionData?.imageFiles?.[0]?.node ?? actionData?.imageFiles?.[0],
      );
      return;
    }
    if (actionData?.videoFiles?.length > 0) {
      setVideoFiles(actionData?.videoFiles);
      setVideoPageInfo(actionData?.pageInfoVideo);
    }
    if (actionData?.imageFiles?.length > 0) {
      setImageFiles(actionData?.imageFiles);
      setImagePageInfo(actionData?.pageInfoImage);
    }
  }, [loaderData, actionData]);

  const isLoading =
    (["loading", "submitting"].includes(nav.state) &&
      nav.formMethod === "POST") ||
    nav.formMethod === "PUT" ||
    nav.formMethod === "DELETE";
  const [file, setFile] = useState([]);
  const [uploadedAndSelectedFile, setUploadedAndSelectedFile] = useState([]);
  const [uploadedAndSelectedImg, setUploadedAndSelectedImg] = useState([]);
  // What the shared image picker ("upload-img") is choosing for: the
  // poster (default) or the popup's custom thumbnail.
  const imgTargetRef = useRef("poster");
  const [uploadedAndSelectedLogo, setUploadedAndSelectedLogo] = useState([]);
  const loading =
    ["loading", "submitting"]?.includes(nav.state) && nav.formMethod === "PUT";

  const controlsData = loaderData?.video?.controls;

  // Controls that earn their place on a desktop control bar but not on a phone.
  // Volume is dead weight on mobile whatever the player type — iOS ignores
  // programmatic volume entirely, so the slider renders and does nothing. For a
  // single player, picture-in-picture and the settings menu go too: PiP out of a
  // full-width phone video has nowhere to float to, and the settings menu's
  // quality/speed lists open as an overlay that swallows most of the frame. A
  // multiple player only drops volume, since its cells are already narrow and
  // its global defaults keep PiP off anyway.
  //
  // These are only a starting point: desktop and tablet keep whatever the
  // player's global controls say, the merchant can switch any of them back on
  // per device, and once the choice is saved this default never runs again.
  const mobileControlDefaults = isMultiplePlayer
    ? { volume: false }
    : { volume: false, pip: false, settings: false };

  const defaultControlsByDevice = {
    enabled: false,
    desktop: { ...controlsData },
    tablet: { ...controlsData },
    mobile: { ...controlsData, ...mobileControlDefaults },
  };

  const [controlsByDevice, setControlsByDevice] = useState(
    loaderData?.video?.data?.controlsByDevice || defaultControlsByDevice,
  );

  const stylesData = loaderData?.video?.styles;
  const [title, setTitle] = useState(loaderData?.video?.title);
  const [videoType, setVideoType] = useState(loaderData?.video?.videoType);
  const [url, setUrl] = useState(loaderData?.video?.url);

  // A video can look perfect here and be blank for most of the store's
  // visitors: H.265/HEVC (an iPhone's default recording format, and what
  // Shopify serves untranscoded for clips added under Content > Files) plays
  // in Safari but not in Chrome or Firefox. The merchant previewing it is the
  // least likely person to hit that, so read the codec out of the file rather
  // than trusting this browser, and say so before the video goes live.
  const [codecWarning, setCodecWarning] = useState(null);
  useEffect(() => {
    setCodecWarning(null);
    if (!url) return;
    const controller = new AbortController();
    detectVideoCodec(url, { signal: controller.signal }).then((codec) => {
      if (codec && !codec.universal) setCodecWarning(codec);
    });
    return () => controller.abort();
  }, [url]);

  // A WebM with H.264 inside (most screen recordings) plays in Chrome and
  // Firefox but not in Safari or on any iPhone. One click fixes it, all in
  // this browser: copy the video into an MP4, upload it to Shopify, and use
  // Shopify's copy from then on (utils/safariFix.client.js). null = idle,
  // a number = percent done.
  const [safariFix, setSafariFix] = useState(null);
  const [safariFixFailed, setSafariFixFailed] = useState(false);
  const fixForSafari = async () => {
    const from = url;
    setSafariFixFailed(false);
    setSafariFix(0);
    try {
      const { makeSafariFriendly } = await import("../utils/safariFix.client");
      const mp4 = await makeSafariFriendly(from, {
        name: title,
        onProgress: (percent) => setSafariFix(percent),
      });
      setUrl(mp4);
      setVideoType(detectVideoType(mp4));
      showToast(t("codec.webmDone"));
    } catch (err) {
      console.error("[safari fix]", err);
      setSafariFixFailed(true);
    } finally {
      setSafariFix(null);
    }
  };

  // Captions render from <track> elements inside an HTML5 <video>. YouTube and
  // Vimeo play through their own iframe embeds, which have no <video> to attach
  // tracks to (they serve their own captions), so the feature doesn't apply to
  // them. Must stay below the videoType/url declarations it reads.
  const isEmbeddedProvider =
    videoType === "youtube" ||
    videoType === "vimeo" ||
    videoType === "tiktok" ||
    videoType === "instagram" ||
    isTikTokUrl(url) ||
    isInstagramUrl(url) ||
    /youtube\.com|youtu\.be|vimeo\.com/i.test(url || "");

  // Which provider a URL belongs to. The video field accepts a pasted link, so
  // this must be re-derived whenever the URL changes — otherwise videoType
  // keeps its previous value and the storefront picks the wrong player type
  // (a YouTube link saved as "html5" renders an HTML5 <video>, which can't
  // play a YouTube page URL).
  const detectVideoType = (value) => {
    const v = String(value || "").toLowerCase();
    if (isTikTokUrl(v)) return "tiktok";
    if (isInstagramUrl(value)) return "instagram";
    if (v.includes("youtu")) return "youtube";
    if (v.includes("vimeo.com")) return "vimeo";
    return "html5";
  };

  const [vimeo, setVimeo] = useState(loaderData?.video?.vimeo);
  const [youtube, setYoutube] = useState(loaderData?.video?.youtube);
  const [poster, setPoster] = useState(loaderData?.video?.poster || "");
  const [repeat, setRepeat] = useState(loaderData?.video?.repeat);
  const [autoPlay, setAutoPlay] = useState(loaderData?.video?.autoPlay);
  const [muted, setMuted] = useState(controlsData?.muted);
  const [mutedOptions, setMutedOptions] = useState(
    loaderData?.video?.options?.muted,
  );
  const [resetOnEnd, setResetOnEnd] = useState(loaderData?.video?.resetOnEnd);
  // Saved as options.autoHideControls (see save handler); it used to always
  // load as true, so turning it off didn't survive a reload.
  const [hideControls, setHideControls] = useState(
    loaderData?.video?.options?.autoHideControls ?? true,
  );
  // Hide YouTube/Vimeo's own UI (title bar, logo, hover overlays, end screen).
  // Stored in options.hideEmbedUi; applied by CSS in the preview and in
  // svp-player.js on the storefront.
  const [hideEmbedUi, setHideEmbedUi] = useState(
    !!loaderData?.video?.options?.hideEmbedUi,
  );
  const [playLarge, setPlayLarge] = useState(controlsData?.playLarge);
  const [restart, setRestart] = useState(controlsData?.restart);
  const [rewind, setRewind] = useState(controlsData?.rewind);
  const [play, setPlay] = useState(controlsData?.play);
  const [fastForward, setFastForward] = useState(controlsData?.fastForward);
  const [progress, setProgress] = useState(controlsData?.progress);
  const [currentTime, setCurrentTime] = useState(controlsData?.currentTime);
  const [duration, setDuration] = useState(controlsData?.duration);
  // const [mute, setMute] = useState(true);
  const [activeDevice, setActiveDevice] = useState("desktop");

  const [volume, setVolume] = useState(controlsData?.volume);
  const [pip, setPip] = useState(controlsData?.pip);
  const [airplay, setAirplay] = useState(controlsData?.airplay);
  const [settings, setSettings] = useState(controlsData?.settings);
  const [download, setDownload] = useState(controlsData?.download);
  const [fullscreen, setFullscreen] = useState(controlsData?.fullscreen);
  const [player, setPlayer] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [width, setWidth] = useState(stylesData?.width || "100%");
  const [brandColor, setBrandColor] = useState(
    stylesData?.brandColor || "#00b3ff",
  );
  const [round, setRound] = useState(stylesData?.borderRadius || "0px");

  useEffect(() => {
    if (
      url !== actionData?.updateUrl?.url &&
      actionData?.updateUrl?.controls !== "undefined"
    ) {
      setUrl(actionData?.updateUrl?.url || url);

      const videoControls = actionData?.updateUrl?.controls;
    }
    if (
      poster !== actionData?.updateUrl?.poster &&
      actionData !== "undefined"
    ) {
      setPoster(actionData?.updateUrl?.poster || poster);
    }
  }, [actionData, url, poster]);

  const playerRef = useRef(null);

  // The customize screen is a fixed, app-like layout: header + a sidebar and a
  // preview that each fill the viewport and scroll on their own. A few stray
  // pixels (borders, Polaris Frame) made the PAGE scrollable too, so scrolling
  // past the end of the sidebar dragged the whole screen. Lock the document
  // while this page is open; the sidebar and preview keep their own scroll.
  // Scoped by class and removed on unmount, so other pages are unaffected.
  useEffect(() => {
    const els = [document.documentElement, document.body];
    els.forEach((el) => el.classList.add("svp-no-page-scroll"));
    // overflow:hidden stops the merchant scrolling the page, not code: in
    // Safari and Firefox, focusing a field, a select closing or any
    // scrollIntoView can still scroll the document (or a wrapper above
    // .main-container), shifting the whole editor up with no way to scroll
    // back. Only the sidebar and the preview may scroll, so any other scroll
    // that reaches the page is put straight back.
    const pin = (e) => {
      const t = e.target;
      if (
        t === document ||
        t === document.documentElement ||
        t === document.body
      ) {
        if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
        return;
      }
      if (
        t instanceof Element &&
        t.querySelector?.(".main-container") &&
        (t.scrollTop || t.scrollLeft)
      ) {
        t.scrollTop = 0;
        t.scrollLeft = 0;
      }
    };
    document.addEventListener("scroll", pin, { capture: true, passive: true });
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    return () => {
      document.removeEventListener("scroll", pin, { capture: true });
      els.forEach((el) => el.classList.remove("svp-no-page-scroll"));
    };
  }, []);

  let controls = [];

  const controlsObject = {
    playLarge,
    restart,
    rewind,
    play,
    fastForward,
    progress,
    currentTime,
    duration,
    muted,
    volume,
    pip,
    airplay,
    settings,
    download,
    fullscreen,
  };

  Object.keys(controlsByDevice?.[activeDevice])?.map((control, index) => {
    if (controlsByDevice?.[activeDevice]?.[control]) {
      if (control === "fastForward") {
        return controls.push("fast-forward");
      }
      return controls.push(control);
    }
  });

  // useEffect(() => {
  //   if (poster !== loaderData?.video?.poster) {
  //     submit(
  //       { poster: poster, id: location?.pathname?.split("/")[3] },
  //       { method: "PATCH" },
  //     );
  //   }
  // }, [poster]);

  const [isValidVideo, setIsValidVideo] = useState(false);
  // Tracks the currently active device (global for all groups)

  // Helper function to validate the video URL

  const prevControlsRef = useRef([]);
  const prevControlsByDeviceEnabledRef = useRef(null);
  let playerOptions = "";

  useEffect(() => {
    if (!player || !poster) return;

    if (player?.elements?.poster) {
      const el = player.elements.poster;
      el.style.backgroundImage = `url(${poster})`;
      el.style.backgroundSize = "cover";
      el.style.opacity = "1";
    }

    document.querySelectorAll(".plyr__poster").forEach((el) => {
      el.style.backgroundImage = `url(${poster})`;
      el.style.backgroundSize = "cover";
      el.style.opacity = "1";
    });
  }, [player, poster]);

  useEffect(() => {
    if (!uploadedAndSelectedFile || Array.isArray(uploadedAndSelectedFile))
      return;

    // Extract URL from any Shopify file node shape:
    // - Video: has sources[] array (no direct .url, no mediaContentType from refreshFiles query)
    // - GenericFile: has .url directly
    // - ExternalVideo: has .embedUrl or .originUrl
    const f = uploadedAndSelectedFile;
    const isVideo =
      f?.mediaContentType === "VIDEO" ||
      f?.__typename === "Video" ||
      (Array.isArray(f?.sources) && f.sources.length > 0);

    const currentUrl = isVideo
      ? f?.sources?.find((a) => a.format?.toLowerCase() === "mp4")?.url ||
        f?.sources?.[0]?.url
      : f?.url || // GenericFile
        f?.embedUrl || // ExternalVideo (legacy)
        f?.originUrl; // ExternalVideo

    // If multi-video mode and an item index is active, always update that item
    if (isMultiplePlayer && activeItemIndex !== null) {
      if (currentUrl) {
        setMultiItems((prev) =>
          prev.map((item, i) =>
            i === activeItemIndex ? { ...item, video: currentUrl } : item,
          ),
        );
      }
      setActiveItemIndex(null);
      return;
    }

    // Single player: update url
    const singleUrl = currentUrl || url;
    setUrl(singleUrl);
    setVideoType(detectVideoType(singleUrl));
  }, [uploadedAndSelectedFile]);

  useEffect(() => {
    const fileThumb =
      uploadedAndSelectedFile?.preview?.image?.url ||
      uploadedAndSelectedFile?.preview?.image?.src;
    if (fileThumb) {
      // For multi-video, update the active item's poster from video thumbnail
      if (isMultiplePlayer && activeItemIndex !== null) {
        setMultiItems((prev) =>
          prev.map((item, i) =>
            i === activeItemIndex ? { ...item, poster: fileThumb } : item,
          ),
        );
      } else {
        setPoster(fileThumb);
      }
    }
  }, [uploadedAndSelectedFile]);

  useEffect(() => {
    const imgThumb =
      uploadedAndSelectedImg?.preview?.image?.url ||
      uploadedAndSelectedImg?.preview?.image?.src;
    if (imgThumb && imgTargetRef.current === "popupThumb") {
      // Picked for the popup's custom thumbnail (Popup → Thumbnail image).
      imgTargetRef.current = "poster";
      setPopup((p) => ({
        ...p,
        trigger: { ...p.trigger, thumbnailImage: imgThumb },
      }));
    } else if (imgThumb) {
      // For multi-video, update the active item's poster
      if (isMultiplePlayer && activeItemIndex !== null) {
        setMultiItems((prev) =>
          prev.map((item, i) =>
            i === activeItemIndex ? { ...item, poster: imgThumb } : item,
          ),
        );
        setActiveItemIndex(null);
      } else {
        setPoster(imgThumb);
      }
    }
  }, [uploadedAndSelectedImg]);
  useEffect(() => {
    setOverlay((prev) => ({
      ...prev,
      logo:
        uploadedAndSelectedLogo?.preview?.image?.url ||
        uploadedAndSelectedLogo?.preview?.image?.src ||
        overlay.logo,
    }));
  }, [uploadedAndSelectedLogo]);

  // Autoplay Logic for Multiple Video Player
  useEffect(() => {
    if (
      !isMultiplePlayer ||
      !gridSettings.autoplay ||
      gridSettings.slideEffect === "marquee" ||
      gridSettings.viewMode === "grid" ||
      gridSettings.viewMode === "stories"
    ) {
      return;
    }

    const trackId =
      gridSettings.viewMode === "carousel"
        ? "multi-carousel-track"
        : "multi-slider-track";
    let isPaused = false;

    // A video playing in picture-in-picture is detached from the page, so
    // scrolling the track out from under it is never what the merchant wants.
    // Checked per tick rather than via events so Safari's presentation-mode
    // PiP (which reports no standard PiP element) is covered too.
    const isPipActive = () => {
      if (typeof document === "undefined") return false;
      if (document.pictureInPictureElement) return true;
      const track = document.getElementById(trackId);
      if (!track) return false;
      return Array.from(track.querySelectorAll("video")).some(
        (v) => v.webkitPresentationMode === "picture-in-picture",
      );
    };

    const intervalId = setInterval(
      () => {
        if (isPaused || isPipActive() || popupPreviewOpen()) return;

        const track = document.getElementById(trackId);
        if (!track) return;

        if (gridSettings.viewMode === "carousel") {
          carouselMove(
            track,
            gridSettings.carouselStyle || "standard",
            gridSettings.columns[activeDevice] || 1,
            1,
          );
          return;
        }

        const isEnd =
          track.scrollLeft + track.offsetWidth >= track.scrollWidth - 10;

        if (isEnd) {
          track.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          track.scrollBy({ left: track.offsetWidth, behavior: "smooth" });
        }
      },
      (gridSettings.autoplaySpeed || 3) * 1000,
    );

    const handleMouseEnter = () => (isPaused = true);
    const handleMouseLeave = () => (isPaused = false);

    const trackElement = document.getElementById(trackId);
    if (trackElement) {
      trackElement.addEventListener("mouseenter", handleMouseEnter);
      trackElement.addEventListener("mouseleave", handleMouseLeave);
    }

    return () => {
      clearInterval(intervalId);
      if (trackElement) {
        trackElement.removeEventListener("mouseenter", handleMouseEnter);
        trackElement.removeEventListener("mouseleave", handleMouseLeave);
      }
    };
  }, [
    isMultiplePlayer,
    gridSettings.autoplay,
    gridSettings.autoplaySpeed,
    gridSettings.viewMode,
    gridSettings.carouselStyle,
    gridSettings.columns,
    gridSettings.slideEffect,
    activeDevice,
    multiItems.length,
  ]);

  // Centred carousel styles light the middle tile; mark it on first paint and
  // whenever the style, columns or items change (scrolling re-marks it too).
  useEffect(() => {
    if (!isMultiplePlayer || gridSettings.viewMode !== "carousel") return;
    const mark = () =>
      carouselMark(
        document.getElementById("multi-carousel-track"),
        gridSettings.carouselStyle || "standard",
      );
    const raf = requestAnimationFrame(mark);
    const later = setTimeout(mark, 400);
    window.addEventListener("resize", mark);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(later);
      window.removeEventListener("resize", mark);
    };
  }, [
    isMultiplePlayer,
    gridSettings.viewMode,
    gridSettings.carouselStyle,
    gridSettings.columns,
    gridSettings.gap,
    activeDevice,
    multiItems.length,
  ]);

  // Playback in the preview (grid, carousel, slider): the active video plays
  // by itself, a video plays while hovered, or every video in view plays —
  // muted, like the storefront (svp-player.js). Players are rebuilt when
  // settings change, so each is looked up when used.
  useEffect(() => {
    const mode = gridSettings.carouselPlay || "click";
    const view = gridSettings.viewMode;
    const trackId =
      view === "carousel"
        ? "multi-carousel-track"
        : view === "slider"
          ? "multi-slider-track"
          : view === "grid"
            ? "multi-grid-track"
            : "";
    if (!isMultiplePlayer || !trackId || mode === "click") return;
    const track = document.getElementById(trackId);
    if (!track) return;
    const style =
      view === "carousel"
        ? gridSettings.carouselStyle || "standard"
        : "standard";
    const tiles = () => Array.from(track.children);
    const playerAt = (i) =>
      tiles()[i]?.querySelector(".plyr-grid-container")?.__svpPlyr || null;
    const players = () => tiles().map((_, i) => playerAt(i));
    const pauseOne = (p) => {
      try {
        if (p && p.playing) p.pause();
      } catch (e) {}
    };
    const pauseOthers = (keep) =>
      players().forEach((p) => p !== keep && pauseOne(p));
    const playMuted = (p) => {
      // A video the merchant paused from its corner button stays paused.
      if (!p || p.__svpUserPaused) return;
      try {
        p.muted = true;
        const r = p.play();
        if (r && typeof r.catch === "function") r.catch(() => {});
      } catch (e) {}
    };
    // "Products on the playing video only": the rest hide theirs.
    const followProducts =
      (mode === "active" || mode === "hover") &&
      (gridSettings.carouselProducts || "playing") === "playing";
    const showProductsOn = (idx) => {
      if (!followProducts) return;
      tiles().forEach((el, i) => el.classList.toggle("svp-cp-off", i !== idx));
    };
    const cleanups = [
      () => tiles().forEach((el) => el.classList.remove("svp-cp-off")),
    ];
    // How much of each tile is on screen (grid "active", and "all").
    const ratios = new Map();
    const watchTiles = (onChange) => {
      if (typeof IntersectionObserver !== "function") return;
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) =>
            ratios.set(en.target, en.isIntersecting ? en.intersectionRatio : 0),
          );
          onChange();
        },
        { threshold: [0, 0.25, 0.4, 0.6, 0.8, 1] },
      );
      const observeAll = () => tiles().forEach((el) => io.observe(el));
      observeAll();
      // Tiles remount when player settings change.
      const mo = new MutationObserver(observeAll);
      mo.observe(track, { childList: true });
      cleanups.push(() => {
        io.disconnect();
        mo.disconnect();
      });
    };
    const tries = (fn) => {
      // Players load asynchronously (and YouTube / Vimeo get ready later).
      const ids = [600, 1500, 3000].map((ms) => setTimeout(fn, ms));
      cleanups.push(() => ids.forEach(clearTimeout));
    };

    if (mode === "active") {
      const activeIndex = () => {
        if (view !== "grid") return carouselActiveItem(track, style);
        let best = -1;
        let bestR = 0.5;
        tiles().forEach((el, i) => {
          const r = ratios.get(el) || 0;
          if (r > bestR) {
            bestR = r;
            best = i;
          }
        });
        return best;
      };
      const settle = () => {
        const i = activeIndex();
        showProductsOn(i);
        const p = i > -1 ? playerAt(i) : null;
        pauseOthers(p);
        if (p && !p.playing) playMuted(p);
      };
      let timer = null;
      const later = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(settle, ms);
      };
      if (view === "grid") watchTiles(() => later(200));
      else if (gridSettings.slideEffect === "marquee") {
        // Auto scroll never settles: hand over as it moves.
        const id = setInterval(settle, 1200);
        cleanups.push(() => clearInterval(id));
      } else {
        const onScroll = () => later(260);
        track.addEventListener("scroll", onScroll);
        cleanups.push(() => track.removeEventListener("scroll", onScroll));
      }
      tries(settle);
      cleanups.push(() => {
        clearTimeout(timer);
        pauseOthers(null);
      });
    }

    if (mode === "all") {
      const sync = () =>
        tiles().forEach((el, i) => {
          const p = playerAt(i);
          const r = ratios.has(el) ? ratios.get(el) : 1;
          if (r >= 0.4) {
            if (p && !p.playing) playMuted(p);
          } else pauseOne(p);
        });
      watchTiles(sync);
      tries(sync);
      cleanups.push(() => pauseOthers(null));
    }

    if (mode === "hover") {
      // Delegated on the track: tiles remount when player settings change.
      let hovered = -1;
      showProductsOn(-1);
      const leave = () => {
        const p = hovered > -1 ? playerAt(hovered) : null;
        hovered = -1;
        showProductsOn(-1);
        pauseOne(p);
      };
      const onOver = (e) => {
        const tile = tiles().find((el) => el.contains(e.target));
        const i = tile ? tiles().indexOf(tile) : -1;
        if (i === hovered) return;
        leave();
        if (i < 0) return;
        hovered = i;
        showProductsOn(i);
        const p = playerAt(i);
        pauseOthers(p);
        playMuted(p);
      };
      track.addEventListener("mouseover", onOver);
      track.addEventListener("mouseleave", leave);
      cleanups.push(() => {
        track.removeEventListener("mouseover", onOver);
        track.removeEventListener("mouseleave", leave);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  }, [
    isMultiplePlayer,
    gridSettings.viewMode,
    gridSettings.carouselPlay,
    gridSettings.carouselProducts,
    gridSettings.carouselStyle,
    gridSettings.slideEffect,
    gridSettings.columns,
    activeDevice,
    multiItems.length,
  ]);

  // Slide effect in the preview carousel / slider: slide speed, fade, or
  // auto scroll (utils/trackMotion.js, the storefront's svpTrackMotion /
  // svpMarquee).
  useEffect(() => {
    const view = gridSettings.viewMode;
    if (!isMultiplePlayer || (view !== "carousel" && view !== "slider")) return;
    const track = document.getElementById(
      view === "carousel" ? "multi-carousel-track" : "multi-slider-track",
    );
    if (!track) return;
    const effect = gridSettings.slideEffect || "slide";
    const speed = gridSettings.slideSpeed || "normal";
    if (effect === "marquee") {
      const mode = gridSettings.carouselPlay || "click";
      // Holds still while the merchant watches a video they started, and
      // while a tile's popup / lightbox is open (as on the storefront).
      const held = () =>
        popupPreviewOpen() ||
        (mode === "click" &&
          Array.from(track.querySelectorAll(".plyr-grid-container")).some(
            (c) => {
              try {
                return c.__svpPlyr?.playing;
              } catch (e) {
                return false;
              }
            },
          ));
      const m = trackMarquee(track, speed, held);
      return () => m.destroy();
    }
    return trackMotion(track, effect, speed);
  }, [
    isMultiplePlayer,
    gridSettings.viewMode,
    gridSettings.slideEffect,
    gridSettings.slideSpeed,
    gridSettings.carouselPlay,
    gridSettings.columns,
    activeDevice,
    multiItems.length,
  ]);

  // Infinite loop in the preview carousel (see createCarouselLoop). Tiles
  // remount when player settings change; the observer puts their order back.
  useEffect(() => {
    if (
      !isMultiplePlayer ||
      gridSettings.viewMode !== "carousel" ||
      gridSettings.carouselLoop !== true ||
      gridSettings.slideEffect === "marquee"
    )
      return;
    const track = document.getElementById("multi-carousel-track");
    if (!track) return;
    const style = gridSettings.carouselStyle || "standard";
    const cols = gridSettings.columns?.[activeDevice] || 1;
    if (!carouselCanLoop(multiItems.length, carouselTilesInView(style, cols)))
      return;
    const loop = createCarouselLoop(track, style);
    track.__svpLoop = loop;
    const raf = requestAnimationFrame(() => {
      loop.init(cols);
      carouselMark(track, style);
    });
    let timer = null;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => loop.recenter(carouselActiveItem(track, style), cols),
        140,
      );
    };
    track.addEventListener("scroll", onScroll);
    const observer = new MutationObserver(() => loop.reapply());
    observer.observe(track, { childList: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      observer.disconnect();
      track.removeEventListener("scroll", onScroll);
      loop.destroy();
      delete track.__svpLoop;
    };
  }, [
    isMultiplePlayer,
    gridSettings.viewMode,
    gridSettings.carouselLoop,
    gridSettings.carouselStyle,
    gridSettings.slideEffect,
    gridSettings.columns,
    gridSettings.gap,
    activeDevice,
    multiItems.length,
  ]);

  function htmlToElement(html) {
    let temp = document.createElement("template");
    temp.innerHTML = html.trim();
    return temp.content.firstChild;
  }

  const isGridType = ["grid", "carousel", "slider", "stories"].includes(
    gridSettings?.viewMode,
  );

  // The preview's Grid view layout. Stories without Pro plays as a plain grid.
  const previewGridLayout =
    gridSettings?.viewMode === "grid"
      ? gridSettings?.gridLayout || "standard"
      : "standard";
  const previewGridCols = gridSettings?.columns?.[activeDevice] || 1;

  // Shoppable products over each multiple-player tile in the preview (Pro).
  const previewShopProps = (item) => ({
    shoppable: isPremium ? shoppable : null,
    itemId: String(item?._id || ""),
    shopTag,
    onMoveTag: (tagId, x, y) =>
      setShoppable((prev) => ({
        ...prev,
        tags: prev.tags.map((tag) =>
          tag.id === tagId ? { ...tag, x, y } : tag,
        ),
      })),
  });

  // The preview's Carousel style: tile width, dots and paging per style.
  const carouselStyle = gridSettings?.carouselStyle || "standard";
  const carouselCentred = carouselIsCentered(carouselStyle);
  const carouselInView = carouselTilesInView(carouselStyle, previewGridCols);
  const carouselGap = gridSettings?.gap || 16;
  const carouselTile = `calc((100% - ${(carouselInView - 1) * carouselGap}px) / ${carouselInView})`;
  const carouselDots = carouselCentred
    ? multiItems.length
    : Math.ceil(multiItems.length / previewGridCols);
  const previewGridGap = gridSettings?.gap ?? 16;

  let size = 70;

  if (isGridType) {
    if (
      activeDevice === "mobile" ||
      (gridSettings?.viewMode !== "slider" &&
        (gridSettings?.columns?.desktop > 1 ||
          gridSettings?.columns?.tablet > 1))
    ) {
      size = 40;
    }
  }

  const overlayImgStyle = `max-width: ${size}px; max-height: ${size}px;`;

  const applyOverlay = useCallback(() => {
    if (!player?.elements?.container) return;

    const playerContainer = player.elements.container;

    const inject = () => {
      let wrapper = playerContainer.querySelector(".h5vp_overlay_wrapper");

      if (!overlay.enabled) {
        if (wrapper) wrapper.remove();
        return;
      }

      if (!wrapper) {
        wrapper = document.createElement("div");
        wrapper.className = "h5vp_overlay_wrapper";
        playerContainer.appendChild(wrapper);
      }

      // Values are escaped for the context they land in, so overlay text that
      // contains markup shows as text instead of running in the admin.
      const ov = {
        color: cssValue(overlay?.color),
        fontSize: cssValue(overlay?.fontSize),
        backgroundColor: cssValue(overlay?.backgroundColor),
        opacity: cssValue(overlay?.opacity),
        position: cssValue(overlay?.position),
        url: escapeHtml(safeUrl(overlay?.url)),
        logo: escapeHtml(safeUrl(overlay?.logo)),
        text: escapeHtml(overlay?.text),
      };
      const innerContent = `
        <style>
          .h5vp_overlay_customize p {
            padding: 5px 12px;
            cursor: pointer;
            color: ${ov.color || "#ffffff"};
            font-size: ${ov.fontSize || "16px"};
            background-color: ${ov.backgroundColor || "rgba(0, 0, 0, 0.5)"};
            border-radius: 3px;
            opacity: ${ov.opacity || "0.7"};
            overflow: hidden;
            display: block;
          }
          .h5vp_overlay_customize a {
            color: ${ov.color || "#ffffff"};
            font-size: ${ov.fontSize || "16px"};
            text-decoration: none !important;
          }
          .h5vp_overlay_customize p:hover {
            background-color: ${ov.color || "rgba(255, 255, 255, 0.7)"};
            color: ${ov.backgroundColor || "#000000"};
          }
          .h5vp_overlay_customize p:hover a {
            color: ${ov.backgroundColor || "#000000"};
          }
          .h5vp_overlay {
            position: absolute;
            z-index: 99;
          }
          .h5vp_overlay img {
            ${overlayImgStyle}
            width: 100%;
            height: 100%;
            object-fit: cover;
            overflow: hidden;
            border-radius: 3px;
            opacity: ${ov.opacity || "0.7"};
          }
          .h5vp_overlay.bottom_right { bottom: 10px; right: 10px; }
          .h5vp_overlay.top_right { top: 10px; right: 10px; }
          .h5vp_overlay.bottom_left { bottom: 10px; left: 10px; }
          .h5vp_overlay.top_left { top: 10px; left: 10px; }
        </style>
        <div class="h5vp_overlay ${ov.position || "top_right"} h5vp_overlay_customize">
          ${
            overlay?.type === "text"
              ? `
            <p style="margin: 0;">
              ${
                overlay?.url
                  ? `<a href="${ov.url}" rel="noreferrer" target="_blank">${ov.text}</a>`
                  : ov.text
              }
            </p>
          `
              : overlay?.url
                ? `<a href="${ov.url}" rel="noreferrer" target="_blank"><img src="${ov.logo}" alt="${ov.text || ""}" /></a>`
                : `<img src="${ov.logo}" alt="${ov.text || ""}" />`
          }
        </div>
      `;

      wrapper.innerHTML = innerContent;
      // Same collision guard as the storefront: slide the badge clear of the
      // shop button/cards instead of sitting under them.
      guardOverlay(playerContainer);
    };

    // Guarantee injection survives Plyr's asynchronous DOM wipe
    inject();
    player.on("ready", inject);

    // Fallback exactly in sync with Plyr's 500ms poster-loading phase
    const timeout = setTimeout(inject, 550);
    return () => {
      clearTimeout(timeout);
      try {
        player.off("ready", inject);
      } catch (e) {}
    };
  }, [player, overlay, overlayImgStyle]);

  useEffect(() => {
    let watermarkInterval;
    let currentTag = "";
    let onPlay = null;
    let onPause = null;

    const applyWatermark = () => {
      if (!player?.elements?.container || !watermark.enabled) return;

      const playerContainer = player.elements.container;
      const content =
        watermark.type === "domain"
          ? "your-shop.myshopify.com"
          : watermark.text;
      const color = watermark.color || "#ff0000ff";

      const cleanup = () => {
        if (currentTag) {
          const el = playerContainer.querySelector(currentTag);
          if (el) el.remove();
        }
      };

      const showMark = () => {
        cleanup();
        currentTag = "watermark-" + Math.round(Math.random() * 1000);
        const span = document.createElement(currentTag);
        span.innerText = content;
        span.setAttribute(
          "style",
          `position:absolute; display:block !important; opacity:1 !important; z-index: 100; color: ${color}; top: ${Math.round(
            Math.random() * 90,
          )}% !important; left: ${Math.round(
            Math.random() * 70,
          )}% !important; transform: none !important; pointer-events: none;`,
        );
        playerContainer.appendChild(span);
      };

      onPlay = () => {
        clearInterval(watermarkInterval);
        // First mark right away, then move it every 2s like the storefront.
        showMark();
        watermarkInterval = setInterval(showMark, 2000);
      };

      onPause = () => {
        clearInterval(watermarkInterval);
        cleanup(currentTag);
      };
      player.on("play", onPlay);
      player.on("pause", onPause);

      // Enabling (or editing) the watermark doesn't fire a "play" event, so it
      // used to stay invisible until the merchant paused and played again.
      // Start it now if the video is already playing; while paused, show one
      // mark so the change is visible straight away.
      if (player.playing) onPlay();
      else showMark();
    };

    applyOverlay();
    applyWatermark();

    return () => {
      clearInterval(watermarkInterval);
      try {
        if (onPlay) player.off("play", onPlay);
        if (onPause) player.off("pause", onPause);
      } catch (e) {}
      if (player?.elements?.container && currentTag) {
        const el = player.elements.container.querySelector(currentTag);
        if (el) el.remove();
      }
    };
  }, [player, overlay, watermark, applyOverlay]);

  //=====================================================================================================================================//
  //-------------------------File Upload Modal---------------------------//
  //=====================================================================================================================================//

  const [inputValues, setInputValues] = useState({});

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedImgs, setSelectedImgs] = useState([]);
  const [youtubeVimeo, setYoutubeVimeo] = useState(false);
  const [addUrlModalActive, setAddUrlModalActive] = useState(false);
  const [addPosterModalActive, setAddPosterModalActive] = useState(false);
  const [addOverlayLogoModalActive, setAddOverlayLogoModalActive] =
    useState(false);
  const [fileToRename, setFileToRename] = useState(null);
  const [newUrl, setNewUrl] = useState("");
  const [preview, setPreview] = useState(0);
  const [previewImg, setPreviewImg] = useState(0);
  const [toastActive, setToastActive] = useState(false);
  const [isGridView, setIsGridView] = useState("grid_view");

  const [toastContent, setToastContent] = useState({
    content: "",
    error: false,
  });
  const [isHiddenUploadOption, setIsHiddenUploadOption] = useState(false);

  const shopify = useAppBridge();

  const handleScroll = (e) => {
    const scrollTop = e.target.scrollTop;
    if (scrollTop >= 50) {
      setIsHiddenUploadOption(true); // Hide the div
    } else {
      setIsHiddenUploadOption(false); // Show the div
    }
  };

  // --- File validation constants ---
  const MAX_VIDEO_SIZE = 1 * 1024 * 1024 * 1024; // 1GB
  const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20MB
  const VALID_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
  const VALID_VIDEO_EXTENSIONS = ["MP4", "MOV", "WebM"];
  const VALID_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/svg+xml",
  ];
  const VALID_IMAGE_EXTENSIONS = ["JPG", "PNG", "GIF", "WebP", "SVG"];

  const formatFileSize = (bytes) => {
    if (bytes >= 1024 * 1024 * 1024)
      return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
    return t("upload.bytes", { count: bytes });
  };

  const getFileExtension = (filename) => {
    const ext = filename?.split(".")?.pop()?.toUpperCase();
    return ext ? `.${ext}` : t("upload.unknownExt");
  };

  // Map Shopify error codes to user-friendly messages
  const getUploadErrorMessage = (errorCode) => {
    // Shopify error codes with a message of their own (uploadError.<CODE>).
    const knownCodes = [
      "INVALID_SIGNED_URL",
      "INVALID_IMAGE_FILE_SIZE",
      "INVALID_IMAGE_FILE_FORMAT",
      "INVALID_VIDEO_FILE_SIZE",
      "INVALID_VIDEO_FILE_FORMAT",
      "MEDIA_TIMEOUT_ERROR",
      "FILE_STORAGE_LIMIT_EXCEEDED",
      "GENERIC_FILE_DOWNLOAD_FAILURE",
      "EXTERNAL_VIDEO_NOT_FOUND",
      "EXTERNAL_VIDEO_UNLISTED",
      "EXTERNAL_VIDEO_INVALID_ASPECT_RATIO",
      "EXTERNAL_VIDEO_EMBED_DISABLED",
      "EXTERNAL_VIDEO_EMBED_NOT_FOUND_OR_TRANSCODING",
      "MODEL3D_VALIDATION_ERROR",
      "UNKNOWN",
    ];
    return knownCodes.includes(errorCode)
      ? t(`uploadError.${errorCode}`)
      : t("uploadError.generic", { code: errorCode });
  };

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadIntervalRef = useRef(null);

  useEffect(() => {
    const fileId =
      actionData?.createFileResult?.id || actionData?.status?.[0]?.id;
    if (!fileId) return;

    const fileStatus = actionData?.status?.[0]?.fileStatus;

    if (
      fileStatus === "FAILED" ||
      actionData?.status?.[0]?.fileErrors?.length > 0
    ) {
      // Upload failed — clear and show error
      if (uploadIntervalRef.current) {
        clearInterval(uploadIntervalRef.current);
        uploadIntervalRef.current = null;
      }
      toggleFileSelection(null);
      toggleImgSelection(null);
      setIsUploading(false);
      setUploadProgress(0);
      const errorCode =
        actionData?.status?.[0]?.fileErrors?.[0]?.code || "UNKNOWN";
      setToastContent({
        content: getUploadErrorMessage(errorCode),
        error: true,
      });
      setToastActive(true);
    } else if (fileStatus === "READY") {
      // File is ready — stop polling and fetch fresh list
      if (uploadIntervalRef.current) {
        clearInterval(uploadIntervalRef.current);
        uploadIntervalRef.current = null;
      }
      setUploadProgress(100);
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 1500);
      // Fetch fresh file lists so the new file appears without reload
      submit({ refreshFiles: "true" }, { method: "PUT" });
    } else if (!fileStatus || (fileStatus && fileStatus !== "READY")) {
      // Status is still PROCESSING / UPLOADING, or we just got createFileResult with no status yet
      // → start polling
      setUploadProgress((prev) => Math.min(prev + 15, 90));
      if (!uploadIntervalRef.current) {
        uploadIntervalRef.current = setInterval(() => {
          setUploadProgress((prev) => Math.min(prev + 5, 95));
          submit({ ids: [fileId] }, { method: "PUT" });
        }, 2000);
      }
    }

    return () => {
      if (uploadIntervalRef.current) {
        clearInterval(uploadIntervalRef.current);
        uploadIntervalRef.current = null;
      }
    };
  }, [
    actionData?.createFileResult?.id,
    actionData?.status?.[0]?.fileStatus,
    actionData?.status?.[0]?.id,
  ]);

  const toggleFileSelection = useCallback((file) => {
    setSelectedFiles(file);
  }, []);
  const toggleImgSelection = useCallback((img) => {
    setSelectedImgs(img);
  }, []);

  useEffect(() => {
    const youtube = newUrl.startsWith("https://www.youtube.com");
    const vimeo = newUrl.startsWith("https://vimeo.com");
    if (youtube || vimeo) {
      setYoutubeVimeo(true);
    } else {
      setYoutubeVimeo(false);
    }
  }, [newUrl]);

  const confirmNewURL = useCallback(() => {
    if (!newUrl) return;

    // Accepts YouTube videos AND Shorts (youtube.com/shorts/…, incl. the
    // phone app's share links with ?si=…), youtu.be, m.youtube.com, embed
    // links, and Vimeo — cleaned to one form Shopify accepts. The old check
    // only allowed watch?v= / youtu.be / embed, so every Shorts link was
    // refused as an invalid URL.
    const source = normalizeExternalVideoUrl(newUrl);

    if (!source) {
      setToastContent({
        content: t("toast.invalidProviderUrl"),
        error: true,
      });
      setToastActive(true);
      return;
    }

    submit(
      {
        contentType: "EXTERNAL_VIDEO",
        originalSource: source,
      },
      { method: "PUT" },
    );
    setFileToRename(null);
    setToastContent({ content: t("toast.videoUrlAdded"), error: false });
    setToastActive(true);
  }, [newUrl]);

  // Existing setToastContent/setToastActive calls now go to the app-wide top
  // toast (utils/toast). toastMarkup stays as a prop for the media modals but
  // renders nothing.
  useEffect(() => {
    if (!toastActive) return;
    showToast(toastContent.content, { isError: Boolean(toastContent.error) });
    setToastActive(false);
  }, [toastActive, toastContent]);
  const toastMarkup = null;

  const handleDropZoneDrop = useCallback(
    (_dropFiles, acceptedFiles, _rejectedFiles) => {
      // Handle rejected files first
      if (_rejectedFiles && _rejectedFiles.length > 0) {
        const rejected = _rejectedFiles[0];
        const ext = getFileExtension(rejected.name);
        if (!VALID_VIDEO_TYPES.includes(rejected.type)) {
          setToastContent({
            content: t("toast.unsupportedType", {
              ext,
              types: VALID_VIDEO_EXTENSIONS.join(", "),
            }),
            error: true,
          });
        } else {
          setToastContent({
            content: t("toast.fileRejected"),
            error: true,
          });
        }
        setToastActive(true);
        return;
      }

      if (acceptedFiles && acceptedFiles.length > 0) {
        const droppedFile = acceptedFiles[0];

        // Validate file type
        if (!VALID_VIDEO_TYPES.includes(droppedFile.type)) {
          setToastContent({
            content: t("toast.unsupportedType", {
              ext: getFileExtension(droppedFile.name),
              types: VALID_VIDEO_EXTENSIONS.join(", "),
            }),
            error: true,
          });
          setToastActive(true);
          return;
        }

        // Validate file size
        if (droppedFile.size > MAX_VIDEO_SIZE) {
          setToastContent({
            content: t("toast.videoTooLarge", {
              size: formatFileSize(droppedFile.size),
            }),
            error: true,
          });
          setToastActive(true);
          return;
        }

        setFile(droppedFile);
        setIsUploading(true);
        setUploadProgress(10);
        submit(
          {
            name: droppedFile.name,
            type: droppedFile.type,
            size: droppedFile.size,
            file,
          },
          { method: "POST" },
        );
      }
    },
    [],
  );

  const handleImageDrop = useCallback(
    (_dropFiles, acceptedFiles, _rejectedFiles) => {
      // Handle rejected files first
      if (_rejectedFiles && _rejectedFiles.length > 0) {
        const rejected = _rejectedFiles[0];
        const ext = getFileExtension(rejected.name);
        if (!VALID_IMAGE_TYPES.includes(rejected.type)) {
          setToastContent({
            content: t("toast.unsupportedType", {
              ext,
              types: VALID_IMAGE_EXTENSIONS.join(", "),
            }),
            error: true,
          });
        } else {
          setToastContent({
            content: t("toast.fileRejected"),
            error: true,
          });
        }
        setToastActive(true);
        return;
      }

      if (acceptedFiles && acceptedFiles.length > 0) {
        const droppedFile = acceptedFiles[0];

        // Validate file type
        if (!VALID_IMAGE_TYPES.includes(droppedFile.type)) {
          setToastContent({
            content: t("toast.unsupportedType", {
              ext: getFileExtension(droppedFile.name),
              types: VALID_IMAGE_EXTENSIONS.join(", "),
            }),
            error: true,
          });
          setToastActive(true);
          return;
        }

        // Validate file size
        if (droppedFile.size > MAX_IMAGE_SIZE) {
          setToastContent({
            content: t("toast.imageTooLarge", {
              size: formatFileSize(droppedFile.size),
            }),
            error: true,
          });
          setToastActive(true);
          return;
        }

        setFile(droppedFile);
        setIsUploading(true);
        setUploadProgress(10);
        submit(
          {
            name: droppedFile.name,
            type: droppedFile.type,
            size: droppedFile.size,
            file,
          },
          { method: "POST" },
        );
      }
    },
    [],
  );

  useEffect(() => {
    const uploadFile = async () => {
      if (actionData?.stagedUpload?.url && file) {
        const formDataFile = new FormData();
        actionData?.stagedUpload.parameters.forEach(({ name, value }) => {
          formDataFile.append(name, value);
        });
        formDataFile.append("file", file);

        try {
          setUploadProgress(30);
          await fetch(actionData?.stagedUpload?.url, {
            method: "POST",
            mode: "no-cors",
            body: formDataFile,
          });

          setUploadProgress(60);
          submit(
            {
              name: file.name,
              type: file.type,
              resourceUrl: actionData?.stagedUpload?.resourceUrl,
            },
            { method: "PUT" },
          );
          setFile();
          setIsUploading(false);
        } catch (error) {
          setIsUploading(false);
          setUploadProgress(0);
          setToastContent({
            content: t("toast.uploadNetworkError"),
            error: true,
          });
          setToastActive(true);
          console.error("Upload error:", error);
        }
      }
    };

    uploadFile();
  }, [actionData, file]);
  const validImageTypes = ["image/gif", "image/jpeg", "image/png"];

  const fileUpload = (
    <BlockStack gap="150" inlineAlign="center">
      <InlineStack gap="300" blockAlign="center">
        <DropZone.FileUpload />
        <Button
          onClick={(e) => {
            e.stopPropagation();
            setAddUrlModalActive(true);
          }}
          disabled={isLoading}
        >
          {t("upload.fromYoutubeVimeo")}
        </Button>
      </InlineStack>
      <Text as="p" variant="bodySm" tone="subdued" alignment="center">
        {t("upload.videoAccepted")}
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
          disabled={isLoading}
        >
          {t("upload.fromUrl")}
        </Button>
      </InlineStack>
      <Text as="p" variant="bodySm" tone="subdued" alignment="center">
        {t("upload.imageAccepted")}
      </Text>
    </BlockStack>
  );
  const uploadedFile = file && (
    <LegacyStack>
      <Thumbnail
        size="small"
        alt={file.name}
        source={
          validImageTypes.includes(file.type)
            ? window.URL.createObjectURL(file)
            : NoteIcon
        }
      />
      <Box>
        {file.name}{" "}
        <Text variant="bodySm" as="p">
          {t("upload.bytes", { count: file.size })}
        </Text>
      </Box>
    </LegacyStack>
  );

  const options = [
    {
      label: t("upload.gridView"),
      value: "grid_view",
      prefix: <Icon source={DragHandleIcon} />,
    },
    {
      label: t("upload.listView"),
      value: "list_view",
      prefix: <Icon source={ListBulletedIcon} />,
    },
  ];

  const handleSelectChange = useCallback((value) => setIsGridView(value), []);

  // useEffect(() => {
  //   if (addPosterModalActive) {
  //     shopify.modal.hide("upload-img");
  //   }
  // }, [addPosterModalActive]);

  const uploadImage = (f) => {
    submit(
      {
        name: f.name,
        type: f.type,
        resourceUrl: f?.resourceUrl,
      },
      { method: "PUT" },
    );
  };

  const loadNextPage = (fileType) => {
    submit(
      {
        endCursor:
          fileType == "video"
            ? videoPageInfo?.endCursor
            : imagePageInfo?.endCursor,
      },
      { method: "PUT" },
    );
  };
  const loadPrevPage = (fileType) => {
    submit(
      {
        startCursor:
          fileType == "video"
            ? videoPageInfo?.startCursor
            : imagePageInfo?.startCursor,
      },
      { method: "PUT" },
    );
  };

  // Function to handle device switch
  const handleDeviceChange = useCallback((device) => {
    setActiveDevice(device);
  }, []);

  // --- State Initialization: Unit is now stored PER DEVICE ---
  const [paddingState, setPaddingState] = useState(
    loaderData?.video?.styles?.padding || {
      devices: {
        desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
        tablet: null,
        mobile: null,
      },
    },
  );

  const [marginState, setMarginState] = useState(
    loaderData?.video?.styles?.margin || {
      devices: {
        desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
        tablet: null,
        mobile: null,
      },
    },
  );
  function formatBorderRadius(value) {
    if (!value) return null;

    // If value is a string like "5px", "10%", "1.2em", "8rem"
    if (typeof value === "string") {
      // Extract number + unit using regex
      const match = value.match(/^([\d.]+)(px|%|em|rem)$/);

      if (match) {
        const number = parseFloat(match[1]);
        const unit = match[2];

        return {
          devices: {
            desktop: {
              values: [number, number, number, number],
              isLinked: true,
              unit,
            },
            tablet: {
              values: [number, number, number, number],
              isLinked: true,
              unit,
            },
            mobile: {
              values: [number, number, number, number],
              isLinked: true,
              unit,
            },
          },
        };
      }
    }

    // If it's already formatted, just return it
    return value;
  }

  const [roundState, setRoundState] = useState(
    formatBorderRadius(loaderData?.video?.styles?.borderRadius) || {
      devices: {
        desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
        tablet: null,
        mobile: null,
      },
    },
  );

  const [dimensionsState, setDimensionsState] = useState(
    loaderData?.video?.styles?.dimension || {
      devices: {
        desktop: { values: [0, 100], isLinked: false, unit: "%" }, // [Height, Width]
        tablet: { values: [0, 100], isLinked: false, unit: "%" },
        mobile: { values: [0, 100], isLinked: false, unit: "%" }, // Mobile now uses vh
      },
    },
  );
  const [ratioState, setRatioState] = useState(
    loaderData?.video?.styles?.videoRatio || {
      devices: {
        desktop: { values: [16, 9], isLinked: false, unit: "ratio" }, // 16:9
        tablet: { values: [4, 3], isLinked: false, unit: "ratio" }, // 4:3
        mobile: { values: [1, 1], isLinked: false, unit: "ratio" }, // 1:1
      },
    },
  );

  // Video ratio → "Original": the ratio is read from the video (a grid's
  // first video) and saved for every device like a typed one, so the
  // storefront needs nothing new. Read again whenever the video changes.
  const originalRatio = ratioState?.original === true;
  const ratioSource = isMultiplePlayer
    ? multiItems?.find((it) => it?.video)?.video || ""
    : url || "";
  const [ratioRead, setRatioRead] = useState("");
  useEffect(() => {
    if (!originalRatio) return undefined;
    if (!ratioSource) {
      setRatioRead("noVideo");
      return undefined;
    }
    let stale = false;
    setRatioRead("reading");
    detectVideoRatio(ratioSource).then((ratio) => {
      if (stale) return;
      setRatioRead(ratio ? "done" : "failed");
      if (!ratio) return;
      setRatioState((prev) => {
        const names = ["desktop", "tablet", "mobile"];
        const same = names.every((d) => {
          const v = prev.devices?.[d]?.values;
          return Number(v?.[0]) === ratio[0] && Number(v?.[1]) === ratio[1];
        });
        if (same) return prev;
        const devices = { ...prev.devices };
        names.forEach((d) => {
          devices[d] = { isLinked: false, unit: "ratio", ...devices[d], values: [...ratio] };
        });
        return { ...prev, devices };
      });
    });
    return () => {
      stale = true;
    };
  }, [originalRatio, ratioSource]);

  // Generic handler for value change
  const handleValueChange = useCallback(
    (key, index, rawValue) => {
      let value = parseInt(rawValue, 10);
      value = Math.max(0, value || 0); // Enforce non-negative integer

      const setStateMap = {
        padding: setPaddingState,
        margin: setMarginState,
        borderRadius: setRoundState,
        dimensions: setDimensionsState,
        ratio: setRatioState,
      };

      const setState = setStateMap[key];

      // Update the state using the functional form to ensure we have the latest data
      setState((prev) => {
        let deviceData = prev.devices[activeDevice];

        // If device data is null, initialize it from desktop data
        if (!deviceData) {
          deviceData = { ...prev.devices.desktop };
        }

        let newDeviceData = { ...deviceData };

        // 1. Determine new values array
        let newValues = [...newDeviceData.values];

        // Only apply linking logic if it's a padding or margin group AND linked
        if (
          newDeviceData.isLinked &&
          (key === "padding" || key === "margin" || key === "borderRadius")
        ) {
          newValues = newValues.map(() => value); // Set all to the new value
        } else {
          newValues[index] = value; // Update specific index
        }

        newDeviceData.values = newValues;

        // 2. Return the new overall state object, updating only the active device's data
        return {
          ...prev,
          devices: {
            ...prev.devices,
            [activeDevice]: newDeviceData,
          },
        };
      });
    },
    [activeDevice],
  ); // activeDevice is required here

  // Generic handler for unit change (Unit is now defined per device)
  const handleUnitChange = useCallback(
    (key, newUnit) => {
      const setStateMap = {
        padding: setPaddingState,
        margin: setMarginState,
        borderRadius: setRoundState,
        dimensions: setDimensionsState,
        ratio: setRatioState,
      };

      const setState = setStateMap[key];

      setState((prev) => {
        let deviceData = prev.devices[activeDevice];

        // If device data is null, initialize it from desktop data
        if (!deviceData) {
          deviceData = { ...prev.devices.desktop };
        }

        // Update only the unit for the currently active device
        const newDeviceData = { ...deviceData, unit: newUnit };

        return {
          ...prev,
          devices: {
            ...prev.devices,
            [activeDevice]: newDeviceData,
          },
        };
      });
    },
    [activeDevice],
  ); // activeDevice is required here to know which unit to update

  // Generic handler for link toggle (only used for padding/margin)
  const handleLinkToggle = useCallback(
    (key) => {
      const setState =
        key === "padding"
          ? setPaddingState
          : key === "borderRadius"
            ? setRoundState
            : setMarginState;

      setState((prev) => {
        let deviceData = prev.devices[activeDevice];

        // If device data is null, initialize it from desktop data
        if (!deviceData) {
          deviceData = { ...prev.devices.desktop };
        }

        let isNowLinked = !deviceData.isLinked;
        let newDeviceData = { ...deviceData, isLinked: isNowLinked };

        // When linking, set all values to the Top value for consistency
        let newValues = [...newDeviceData.values];
        if (isNowLinked) {
          const topValue = newValues[0];
          newValues = [topValue, topValue, topValue, topValue];
        }

        newDeviceData.values = newValues;

        return {
          ...prev,
          devices: {
            ...prev.devices,
            [activeDevice]: newDeviceData,
          },
        };
      });
    },
    [activeDevice],
  );

  // Get the currently active device's data for each group
  // If tablet/mobile are null, fallback to desktop values
  const currentPaddingData =
    paddingState.devices[activeDevice] || paddingState.devices.desktop;
  const currentMarginData =
    marginState.devices[activeDevice] || marginState.devices.desktop;
  const currentRoundData =
    roundState.devices[activeDevice] || roundState.devices.desktop;
  const currentDimensionsData = dimensionsState.devices[activeDevice];
  const currentRatioData = ratioState.devices[activeDevice];

  // The player's videos and desktop ratio, for the Popup & Lightbox panel
  // (shape detection) and its storefront preview.
  const popupVideos = useMemo(
    () =>
      isMultiplePlayer
        ? (Array.isArray(multiItems) ? multiItems : []).map((it) => ({
            url: it?.video || "",
            poster: it?.poster || "",
            title: it?.label || "",
            videoType: "",
          }))
        : [
            {
              url: url || "",
              poster: poster || "",
              title: title || "",
              videoType: videoType || "",
            },
          ],
    [isMultiplePlayer, multiItems, url, poster, title, videoType],
  );
  const popupRatio = ratioState?.devices?.desktop?.values;
  // Popup / lightbox players get a second preview, "On your store" (the
  // trigger on a store page, opening the popup); "Player" is the usual one.
  // The video banner (single players) wins over the popup settings, as on
  // the storefront (svpBannerMount runs before svpPopupMount).
  const bannerActive = isPremium && !isMultiplePlayer && banner.enabled;
  const popupActive =
    isPremium && popup.mode !== "inline" && !storiesView && !bannerActive;
  // A grid player whose popup opens from its thumbnails keeps its real grid
  // (every Grid / Layout setting applies) and a tile click opens the video in
  // the popup. So there's no separate "On your store" page: the player
  // preview is it, with the dialog drawn over it. Mirrors
  // svpPopupGridOpener in svp-player.js.
  // With "One thumbnail" it shows a single thumbnail instead (the store
  // preview draws it), and the popup still holds every video.
  const gridOpener = popupActive && isGridOpener(popup, isMultiplePlayer);
  // A grid player whose popup opens from a button, the merchant's own
  // element or one thumbnail: that replaces the whole block on the store, so
  // Grid / Layout Settings say so (and offer to open from every thumbnail).
  const gridReplacedBy =
    isMultiplePlayer && popupActive && !gridOpener
      ? popup.trigger?.type === "thumbnail"
        ? "thumbnailOne"
        : popup.trigger?.type === "selector"
          ? "selector"
          : "button"
      : null;
  const showGridLayout = useCallback(
    () =>
      setPopup((prev) => ({
        ...prev,
        trigger: { ...prev.trigger, type: "thumbnail", display: "all" },
      })),
    [],
  );
  // For the Popup and Lightbox sections: the link snippet's id, and the
  // shared image picker for the custom thumbnail (its pick lands on the
  // popup thumbnail, not the poster: see the effect on
  // uploadedAndSelectedImg).
  const popupPlayerId =
    loaderData?.video?.id || location?.pathname?.split("/")[3] || "";
  const pickPopupThumb = () => {
    imgTargetRef.current = "popupThumb";
    setUploadedAndSelectedImg(null);
    openModal(shopify, "upload-img");
  };
  const [gridPopupReq, setGridPopupReq] = useState(null);
  // Its shape comes from the grid / player, not the popup's "Video shape".
  const openGridPopup = useCallback(
    (index, el) => setGridPopupReq({ index, el }),
    [],
  );
  // Hover / active / all playback: corner sound and pause buttons on tiles.
  const cornerProps = useMemo(
    () =>
      (gridSettings?.carouselPlay || "click") === "click"
        ? {}
        : {
            cornerControls: true,
            cornerLabels: {
              mute: t("control.mute"),
              unmute: t("popup.preview.unmute"),
              play: t("popup.preview.play"),
              pause: t("popup.preview.pause"),
            },
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gridSettings?.carouselPlay],
  );
  // PlyrGridItem props that make a grid tile open the popup preview.
  const gridOpenerProps = (idx, item) =>
    gridOpener
      ? {
          onOpen: (el) => openGridPopup(idx, el),
          openLabel:
            item?.label ||
            t("popup.preview.count", {
              n: idx + 1,
              total: Array.isArray(multiItems) ? multiItems.length : 1,
            }),
        }
      : {};
  const [previewTab, setPreviewTab] = useState("store");
  const showStorePreview =
    storiesView ||
    (((popupActive && !gridOpener) || bannerActive) && previewTab === "store");
  const storiesPreviewPopup = useMemo(
    () => storiesPopup(gridSettings?.stories),
    [gridSettings?.stories],
  );
  // Turning popup mode on is when the merchant wants to see it.
  const prevPopupMode = useRef(popup.mode);
  useEffect(() => {
    if (prevPopupMode.current === "inline" && popup.mode !== "inline") {
      setPreviewTab("store");
    }
    prevPopupMode.current = popup.mode;
  }, [popup.mode]);
  // Turning the banner on, likewise.
  const prevBanner = useRef(banner.enabled);
  useEffect(() => {
    if (!prevBanner.current && banner.enabled) setPreviewTab("store");
    prevBanner.current = banner.enabled;
  }, [banner.enabled]);

  // Only the settings Plyr reads at init force a rebuild. Colors, spacing,
  // radius, size, overlay and watermark are applied live (CSS / their own
  // effects), so changing them no longer tears the player down — that teardown
  // is what left the controls dead or needing several clicks after an edit.
  // The key is used BOTH for the React `key` on the player markup and as this
  // effect's only trigger, so Plyr is always built on a fresh, React-owned
  // element (rebuilding on a node Plyr's destroy() had already swapped out is
  // what broke the controls when the two drifted apart).
  const playerRebuildKeyLive = JSON.stringify({
    url,
    videoType,
    poster,
    // Controls and the device are NOT here: the player is built with every
    // control and the unticked ones are hidden by CSS (previewControlsCss), so
    // toggling a control — or switching device — never rebuilds the player.
    // Repeat / autoplay / muted / reset-on-end / auto-hide aren't here either:
    // they're applied to the running player (see the "live global settings"
    // effect below).
  });

  // CSS that hides the controls the merchant turned off for the active device.
  // Equivalent to building Plyr with only those controls (what the storefront
  // does), but applied instantly with no teardown, so the preview doesn't jump
  // or stop playing on every toggle.
  const previewControlsCss = useMemo(() => {
    const c = controlsByDevice?.[activeDevice] || {};
    const P = ".starVideoPlayer .plyr";
    const hide = [];
    if (!c.playLarge)
      hide.push(
        `${P} .plyr__control--overlaid`,
        ".starVideoPlayer .svp-ig-cover .plyr__control--overlaid",
      );
    if (!c.restart) hide.push(`${P} .plyr__controls [data-plyr="restart"]`);
    if (!c.rewind) hide.push(`${P} .plyr__controls [data-plyr="rewind"]`);
    if (!c.play)
      hide.push(
        `${P} .plyr__controls [data-plyr="play"]`,
        '.starVideoPlayer .svp-ig-bar [data-ig="play"]',
        ".starVideoPlayer .svp-ig-cover .plyr__controls > span",
      );
    if (!c.fastForward)
      hide.push(`${P} .plyr__controls [data-plyr="fast-forward"]`);
    if (!c.progress)
      hide.push(`${P} .plyr__controls .plyr__progress__container`);
    if (!c.currentTime) hide.push(`${P} .plyr__controls .plyr__time--current`);
    if (!c.duration) hide.push(`${P} .plyr__controls .plyr__time--duration`);
    if (!c.muted) hide.push(`${P} .plyr__controls [data-plyr="mute"]`);
    if (!c.volume) hide.push(`${P} .plyr__controls input[data-plyr="volume"]`);
    // Mute and the volume slider share one wrapper; drop it when both are off.
    if (!c.muted && !c.volume) hide.push(`${P} .plyr__controls .plyr__volume`);
    if (!c.pip) hide.push(`${P} .plyr__controls [data-plyr="pip"]`);
    if (!c.airplay) hide.push(`${P} .plyr__controls [data-plyr="airplay"]`);
    // The caption language picker lives in the settings menu, so keep it when
    // there are several languages (same override as before).
    if (
      !c.settings &&
      !(isPremium && !isEmbeddedProvider && previewNeedsSettingsForCaptions)
    )
      hide.push(`${P} .plyr__controls .plyr__menu`);
    if (!c.download) hide.push(`${P} .plyr__controls [data-plyr="download"]`);
    if (!c.fullscreen)
      hide.push(`${P} .plyr__controls [data-plyr="fullscreen"]`);
    return hide.length
      ? `${hide.join(",\n")} { display: none !important; }`
      : "";
  }, [
    controlsByDevice,
    activeDevice,
    previewNeedsSettingsForCaptions,
    isPremium,
    isEmbeddedProvider,
  ]);
  // Debounced so toggling several options in a row rebuilds once, not once
  // per click.
  const [playerRebuildKey, setPlayerRebuildKey] =
    useState(playerRebuildKeyLive);
  useEffect(() => {
    if (playerRebuildKeyLive === playerRebuildKey) return;
    const t = setTimeout(() => setPlayerRebuildKey(playerRebuildKeyLive), 250);
    return () => clearTimeout(t);
  }, [playerRebuildKeyLive, playerRebuildKey]);

  useEffect(() => {
    // Every control is built; previewControlsCss hides the unticked ones.
    const controls = [
      "play-large",
      "restart",
      "rewind",
      "play",
      "fast-forward",
      "progress",
      "current-time",
      "duration",
      "mute",
      "volume",
      "pip",
      "airplay",
      "settings",
      "download",
      "fullscreen",
    ];

    const playerOptions = {
      // Never autoplay the preview on load or when the video/poster changes:
      // merchants editing settings don't expect sound to start on page open
      // (it never did — the old `autoPlay` key was simply ignored by Plyr).
      // Flipping the Autoplay switch on still plays it (live effect below).
      autoplay: false,
      resetOnEnd: !!resetOnEnd,
      poster,
      muted: mutedOptions,
      controls: controls,
      debug: false,
      loop: { active: repeat },
      playsInline: true,
      hideControls,
      // Always use Plyr's in-page (CSS) fullscreen in the preview, never the
      // browser's: on the tablet/mobile frames it then fills the device screen
      // and stays inside it, like the real device would (see styles.css).
      fullscreen: { enabled: true, fallback: "force", iosNative: false },
    };

    // Caption support for the preview.
    //
    // Configured UNCONDITIONALLY (whenever captions could apply), not only when
    // tracks already exist. The controls list is fixed at init — Plyr builds its
    // control bar once — so if we only added the "captions" control when tracks
    // were present, the merchant's first upload would need a full player
    // rebuild to get a CC button, and rebuilding is exactly what broke the
    // preview. With the control always present, Plyr hides it by itself until
    // tracks exist, and `update: true` makes Plyr watch media.textTracks so
    // <track> elements React adds later are picked up live.
    // Skipped for YouTube/Vimeo: their embeds have no <video> to attach to.
    if (isPremium && !isEmbeddedProvider) {
      if (!playerOptions.controls.includes("captions")) {
        playerOptions.controls = [...playerOptions.controls, "captions"];
      }
      // The language picker lives in the settings menu, which Plyr only renders
      // when "settings" is among the controls — so override the merchant's
      // choice only when there are several languages to switch between.
      playerOptions.settings = ["captions", "quality", "speed"];
      // Start on the merchant's default track, not Plyr's "auto" (which would
      // follow the admin's own browser language and ignore the chosen default).
      const defaultPreviewTrack =
        previewCaptionTracks.find((tr) => tr.default) ||
        previewCaptionTracks[0];
      playerOptions.captions = {
        active: previewCaptionTracks.some((tr) => tr.default),
        language: (defaultPreviewTrack?.srclang || "en").toLowerCase(),
        update: true,
      };
    }

    let playerInstance = null;
    loadPlyr().catch(() => {});
    const interval = setInterval(() => {
      // Instagram plays in its own embed (rendered below), not Plyr.
      if (videoType === "instagram" || isInstagramUrl(url)) {
        clearInterval(interval);
        setIsVideoReady(true);
        return;
      }
      const media = playerRef.current;
      // Wait for both the element and Plyr (loaded on demand, see loadPlyr).
      if (!media || typeof window.Plyr === "undefined") return;

      if (autoPlay || mutedOptions) {
        try {
          localStorage.removeItem("plyr");
        } catch (e) {}
      }

      const tiktokId = tiktokVideoId(url);
      playerInstance = tiktokId
        ? svpTikTokPlyr(window.Plyr, media, playerOptions, tiktokId)
        : new window.Plyr(media, playerOptions);

      // Plyr re-runs its captions setup() on every language pick from the
      // settings menu, and that re-reads config.captions — with Plyr storage
      // unused here, the merchant's default would be re-applied and override
      // the selection. Keep config in step with the live state so switching
      // language and "Disabled" both stick. (Same fix as the storefront.)
      if (playerOptions.captions) {
        const syncCaptionConfig = () => {
          try {
            if (!playerInstance?.config?.captions) return;
            if (playerInstance.captions?.language) {
              playerInstance.config.captions.language =
                playerInstance.captions.language;
            }
            playerInstance.config.captions.active =
              !!playerInstance.captions?.toggled;
          } catch (e) {}
        };
        playerInstance.on("languagechange", syncCaptionConfig);
        playerInstance.on("captionsenabled", syncCaptionConfig);
        playerInstance.on("captionsdisabled", syncCaptionConfig);
      }

      // For "Hide YouTube/Vimeo UI": cover the provider's end screen with the
      // poster once the video ends (the CSS only acts when the option is on).
      playerInstance.on("ended", () =>
        playerInstance.elements?.container?.classList.add("svp-embed-ended"),
      );
      playerInstance.on("play", () =>
        playerInstance.elements?.container?.classList.remove("svp-embed-ended"),
      );

      setPlayer(playerInstance);
      clearInterval(interval);

      if (
        videoType === "youtube" ||
        videoType === "vimeo" ||
        url?.startsWith("https://youtu") ||
        url?.startsWith("https://vimeo") ||
        url?.startsWith("https://www.youtube") ||
        url?.startsWith("https://player.vimeo.com/video")
      ) {
        setTimeout(() => {
          document.querySelectorAll(".plyr__poster").forEach((el) => {
            el.style.backgroundImage = `url(${poster})`;
            el.style.backgroundSize = "cover";
          });
        }, 600);
      }
      setIsVideoReady(true);
    }, 100);

    return () => {
      clearInterval(interval);
      if (playerInstance) {
        try {
          playerInstance.destroy();
        } catch (e) {}
      }
    };
    // Everything the effect reads is captured in playerRebuildKey (see above).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerRebuildKey]);

  // Live global settings: the five Global Settings switches are applied to the
  // running Plyr instance instead of rebuilding it (a rebuild made the preview
  // jump and reset playback). New players pick the current values up at init
  // (playerOptions above); this only reacts when a switch actually changes.
  const prevGlobalsRef = useRef(null);
  useEffect(() => {
    const next = { repeat, autoPlay, mutedOptions, resetOnEnd, hideControls };
    const prev = prevGlobalsRef.current;
    prevGlobalsRef.current = next;
    if (!player || !prev) return;
    try {
      if (prev.repeat !== repeat) player.loop = !!repeat;
      if (prev.mutedOptions !== mutedOptions) player.muted = !!mutedOptions;
      if (prev.resetOnEnd !== resetOnEnd) {
        // Read by Plyr's "ended" handler each time, so this takes effect live.
        player.config.resetOnEnd = !!resetOnEnd;
      }
      if (prev.hideControls !== hideControls) {
        player.config.hideControls = !!hideControls;
        // Turning it off: bring the bar back if it's currently hidden.
        if (!hideControls) player.toggleControls(true);
      }
      if (prev.autoPlay !== autoPlay) {
        player.autoplay = !!autoPlay;
        // Show the merchant what the switch does: on starts playback (the
        // click is a user gesture, so the browser allows it), off stops it.
        if (autoPlay) {
          const p = player.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
        } else {
          player.stop();
        }
      }
    } catch (e) {
      /* player mid-teardown — the next build reads the current values */
    }
  }, [player, repeat, autoPlay, mutedOptions, resetOnEnd, hideControls]);

  // Apply caption changes to the LIVE preview player rather than rebuilding it.
  // Plyr discovers added/removed <track> elements on its own, so all that's left
  // is selecting whichever track the merchant marked as default (or switching
  // captions off when none is). Deferred a tick so the browser has registered
  // the new <track> in media.textTracks before we index into them.
  useEffect(() => {
    if (!player || !isPremium || isEmbeddedProvider) return;
    const defaultIndex = previewCaptionTracks.findIndex((tr) => tr.default);
    const timer = setTimeout(() => {
      try {
        if (defaultIndex >= 0) {
          // Setting currentTrack also switches captions on.
          player.currentTrack = defaultIndex;
        } else if (player.captions?.toggled) {
          player.toggleCaptions(false);
        }
      } catch (e) {
        /* player torn down mid-timeout — nothing to do */
      }
    }, 120);
    return () => clearTimeout(timer);
    // captionTrackKey is a stable string: it changes when a track is added or
    // removed, its language changes, or a different track becomes default —
    // but NOT while a label is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, captionTrackKey, isPremium, isEmbeddedProvider]);

  // Whether the *saved* player has a video (see isPlayerReady).
  // Copying the ID / embed code is blocked until it does — the storefront
  // renders what's stored, not the unsaved edits on this page.
  const [savedReady, setSavedReady] = useState(() =>
    isPlayerReady(loaderData?.video),
  );
  // Set when a save is submitted; Save only submits once every required
  // field passes, so a successful save always leaves the player ready.
  const pendingSaveReady = useRef(null);

  useEffect(() => {
    if (!actionData?.saveStatus) return;
    if (actionData.saveStatus === "saved") {
      if (pendingSaveReady.current !== null) {
        setSavedReady(pendingSaveReady.current);
      }
      showToast(t("toast.saved"));
    } else {
      showToast(t("toast.saveFailed"), { isError: true });
    }
    pendingSaveReady.current = null;
    // saveId changes on every save, so a repeat save re-fires this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionData?.saveId]);

  // Social share in the preview: the storefront's Share button and menu on
  // the preview player. Its control bar is always built (unticked controls
  // are only hidden by CSS), so with every control off the button floats over
  // the video here too, as it does on the storefront.
  const shareControlsOff = !Object.values(
    controlsByDevice?.[activeDevice] || {},
  ).some(Boolean);
  const previewShare = useMemo(
    () => (shareControlsOff ? { ...share, placement: "overlay" } : share),
    [share, shareControlsOff],
  );
  // The grid tiles' previous / next arrows in full screen (fsNav).
  const fsNavLabels = {
    prev: t("popup.preview.prev"),
    next: t("popup.preview.next"),
  };
  // Grid tiles that hide the control bar (self-playing tiles with corner
  // controls, or tiles that open the popup) float the Share button, as the
  // storefront does (svpShareFloat).
  const tileShare = useMemo(
    () =>
      cornerProps.cornerControls || gridOpener
        ? floatShareForTile(previewShare)
        : previewShare,
    [previewShare, cornerProps, gridOpener],
  );
  useEffect(() => {
    if (!player) return undefined;
    return attachSharePreview(player, previewShare, shareLabel);
    // shareLabel is a new function each render but only reads translations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, previewShare, locale]);

  const save = () => {
    const controls = {
      playLarge,
      restart,
      rewind,
      play,
      fastForward,
      progress,
      currentTime,
      duration,
      muted,
      volume,
      pip,
      airplay,
      settings,
      download,
      fullscreen,
    };
    const styles = {
      width,
      brandColor,
      borderRadius: roundState || round,
      padding: paddingState,
      margin: marginState,
      dimension: dimensionsState,
      videoRatio: ratioState,
    };

    const options = {
      muted: mutedOptions,
      autoHideControls: hideControls,
      hideEmbedUi,
      share,
    };

    const isBlank = (v) => !v || !String(v).trim();

    // Every required input that isn't filled in, as the message to show for
    // it alone. One problem gets its specific message; two or more get a
    // single "fill in all required fields" toast instead of a wall of text.
    const issues = [];

    if (isBlank(title)) issues.push(t("toast.missingTitle"));

    if (isMultiplePlayer) {
      // A grid player needs at least one item with a video. Items without a
      // video are dropped on save (below) rather than blocking it: older grids
      // can hold an empty default item, and refusing to save them would lock
      // existing merchants out of editing players that already work.
      const items = Array.isArray(multiItems) ? multiItems : [];
      if (!items.some((item) => !isBlank(item?.video))) {
        issues.push(t("toast.noVideoItems"));
      }
    } else {
      // Video and poster are both required on a single-video player.
      if (isBlank(url)) issues.push(t("toast.missingVideo"));
      if (isBlank(poster)) issues.push(t("toast.missingPoster"));

      // Password protection is only valid with a 4-10 character alphanumeric
      // password, so block the save rather than storing an unusable one.
      if (passwordProtect?.enabled && !banner.enabled) {
        const passwordIssue = getPasswordError(passwordProtect?.password);
        if (passwordIssue) issues.push(passwordIssue);
      }
    }

    if (issues.length) {
      setToastContent({
        content: issues.length >= 2 ? t("toast.fillRequiredFields") : issues[0],
        error: true,
      });
      setToastActive(true);
      return;
    }

    const canSave = true;

    if (canSave) {
      const saveData = {
        id: location?.pathname?.split("/")[3],
        title,
        videoType,
        url: url || "",
        youtube,
        vimeo,
        resetOnEnd,
        poster: poster || "",
        autoPlay,
        repeat,
        passwordProtected: null,
        watermark: null,
        overlay: null,
        captions: null,
        controls: JSON.stringify(controls),
        controlsByDevice: null,
        styles: JSON.stringify(styles),
        options: JSON.stringify(options),
        playerType: playerType,
      };

      // Include multi-video data
      if (isMultiplePlayer) {
        saveData.multiItems = JSON.stringify(
          (Array.isArray(multiItems) ? multiItems : []).filter(
            (item) => !isBlank(item?.video),
          ),
        );
        saveData.gridSettings = JSON.stringify(gridSettings);
      }

      if (isPremium) {
        // Never save password protection on alongside the video banner.
        saveData.passwordProtected = JSON.stringify(
          !isMultiplePlayer && banner.enabled
            ? { ...passwordProtect, enabled: false }
            : passwordProtect,
        );
        saveData.watermark = JSON.stringify(watermark);
        saveData.overlay = JSON.stringify(overlay);
        saveData.translations = JSON.stringify(translations);
        saveData.captions = JSON.stringify(captions);
        saveData.controlsByDevice = JSON.stringify(controlsByDevice);
        // The banner never opens in a popup / lightbox.
        saveData.popup = JSON.stringify(
          bannerActive && popup.mode !== "inline"
            ? { ...popup, mode: "inline" }
            : popup,
        );
        saveData.shoppable = JSON.stringify(shoppable);
        saveData.banner = JSON.stringify(banner);
      } else {
        saveData.styles = JSON.stringify({
          width,
          brandColor,
          borderRadius: {
            devices: {
              desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              tablet: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              mobile: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
            },
          },
          padding: {
            devices: {
              desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              tablet: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              mobile: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
            },
          },
          margin: {
            devices: {
              desktop: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              tablet: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
              mobile: { values: [0, 0, 0, 0], isLinked: true, unit: "px" },
            },
          },
          dimension: {
            devices: {
              desktop: { values: [0, 100], isLinked: false, unit: "%" },
              tablet: { values: [0, 100], isLinked: false, unit: "%" },
              mobile: { values: [0, 100], isLinked: false, unit: "%" },
            },
          },
          videoRatio: {
            devices: {
              desktop: { values: [16, 9], isLinked: false, unit: "ratio" },
              tablet: { values: [4, 3], isLinked: false, unit: "ratio" },
              mobile: { values: [1, 1], isLinked: false, unit: "ratio" },
            },
          },
        });
      }

      pendingSaveReady.current = true;
      showToast(t("toast.saving"));
      return submit(saveData, { method: "PUT" });
    } else {
      return console.error("Please enter a valid Data", { url: url });
    }
  };

  // ✅ 1. Initialize the ref (this persists across renders)
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!isFirstLoad.current) {
      if (autoPlay) {
        // Autoplay requires muted — force it and clear Plyr's localStorage
        // so it doesn't override the muted state on next init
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
  }, [autoPlay]); // Only re-run when autoPlay changes

  useEffect(() => {
    document.querySelectorAll(".plyr__poster").forEach((el) => {
      el.style.backgroundSize = "cover";
      el.style.opacity = "1";
    });
  });

  const previewGridOptions = useMemo(() => {
    const computedControls = [
      controlsByDevice?.[activeDevice]?.playLarge && "play-large",
      controlsByDevice?.[activeDevice]?.restart && "restart",
      controlsByDevice?.[activeDevice]?.rewind && "rewind",
      controlsByDevice?.[activeDevice]?.play && "play",
      controlsByDevice?.[activeDevice]?.fastForward && "fast-forward",
      controlsByDevice?.[activeDevice]?.progress && "progress",
      controlsByDevice?.[activeDevice]?.currentTime && "current-time",
      controlsByDevice?.[activeDevice]?.duration && "duration",
      controlsByDevice?.[activeDevice]?.muted && "mute",
      controlsByDevice?.[activeDevice]?.volume && "volume",
      controlsByDevice?.[activeDevice]?.pip && "pip",
      controlsByDevice?.[activeDevice]?.airplay && "airplay",
      controlsByDevice?.[activeDevice]?.settings && "settings",
      controlsByDevice?.[activeDevice]?.download && "download",
      controlsByDevice?.[activeDevice]?.fullscreen && "fullscreen",
    ].filter(Boolean);

    return {
      autoPlay,
      muted: mutedOptions,
      controls: computedControls.length ? computedControls : undefined,
      debug: false,
      loop: { active: repeat },
      playsInline: true,
      hideControls,
      // Same as the single preview player: in-page fullscreen only, so it
      // stays inside the tablet/mobile frame.
      fullscreen: { enabled: true, fallback: "force", iosNative: false },
    };
  }, [
    controlsByDevice,
    activeDevice,
    autoPlay,
    mutedOptions,
    repeat,
    hideControls,
  ]);

  const [copying, setCopying] = useState({ embedCode: false, id: false });

  const handleCopy = (type) => {
    setCopying({ ...copying, [type]: true });
    setTimeout(() => {
      setCopying({ ...copying, [type]: false });
    }, 1000);
  };

  const playerReinitKey = JSON.stringify({
    controlsByDevice,
    autoPlay,
    mutedOptions,
    repeat,
    hideControls,
    brandColor,
    roundState,
    paddingState,
    marginState,
    dimensionsState,
    ratioState,
    videoType,
    url,
    poster,
    activeDevice,
    watermark,
    overlay,
  });

  return (
    <Box>
      <AppTitleBar
        title={t("header.title")}
        breadcrumb={{ label: tNav("videos"), to: "/app/videos" }}
      />
      <Frame>
        <div className="header">
          <InlineStack gap="200" blockAlign="center">
            <Button
              icon={ChevronLeftIcon}
              variant="tertiary"
              accessibilityLabel={tc("back")}
              onClick={goBack}
            />
            <span className="svp-sidebar-toggle">
              <Button
                icon={LayoutSidebarLeftIcon}
                variant="tertiary"
                pressed={!sidebarMini}
                aria-pressed={!sidebarMini}
                accessibilityLabel={
                  sidebarMini
                    ? t("header.showSettings")
                    : t("header.hideSettings")
                }
                onClick={() => setSidebarMini((v) => !v)}
              />
            </span>
            <span className="svp-header-title">
              <Text as="h3" variant="headingMd" truncate>
                {t("header.title")}
              </Text>
            </span>
          </InlineStack>

          {/* Device switcher. The bespoke silhouettes stay as inline SVG —
              polaris-1.js has no desktop/tablet/mobile icon. The active state
              is now s-button's primary variant rather than a green top rule,
              because s-button renders into shadow DOM and cannot take the
              brand colour (see app/utils/polarisWebComponents.js). */}
          <InlineStack gap="300" blockAlign="center" wrap={false}>
            {((popupActive && !gridOpener) || bannerActive) && (
              <ButtonGroup variant="segmented">
                <Button
                  size="micro"
                  pressed={previewTab === "store"}
                  aria-pressed={previewTab === "store"}
                  onClick={() => setPreviewTab("store")}
                >
                  {t("popup.preview.tabStore")}
                </Button>
                <Button
                  size="micro"
                  pressed={previewTab === "player"}
                  aria-pressed={previewTab === "player"}
                  onClick={() => setPreviewTab("player")}
                >
                  {t("popup.preview.tabPlayer")}
                </Button>
              </ButtonGroup>
            )}
            <ButtonGroup segmented>
              <Button
                size="micro"
                pressed={activeDevice === "desktop"}
                aria-pressed={activeDevice === "desktop"}
                accessibilityLabel={t("header.desktopPreview")}
                onClick={() => setActiveDevice("desktop")}
              >
                <DesktopIcon active={activeDevice === "desktop"} />
              </Button>
              <Button
                size="micro"
                pressed={activeDevice === "tablet"}
                aria-pressed={activeDevice === "tablet"}
                accessibilityLabel={t("header.tabletPreview")}
                onClick={() => setActiveDevice("tablet")}
              >
                <TabletIcon active={activeDevice === "tablet"} />
              </Button>
              <Button
                size="micro"
                pressed={activeDevice === "mobile"}
                aria-pressed={activeDevice === "mobile"}
                accessibilityLabel={t("header.mobilePreview")}
                onClick={() => setActiveDevice("mobile")}
              >
                <MobileIcon active={activeDevice === "mobile"} />
              </Button>
            </ButtonGroup>
          </InlineStack>

          <ButtonGroup>
            <Button
              icon={copying.embedCode ? CheckIcon : ClipboardIcon}
              onClick={() => {
                if (!savedReady) {
                  showToast(t("toast.addVideoBeforeCopy"), {
                    isError: true,
                  });
                  return;
                }
                handleCopy("embedCode");
                navigator.clipboard.writeText(
                  `<div class="video-plyr-by-bplugins" data-id="${loaderData?.id}"></div>`,
                );
                showToast(t("toast.embedCodeCopied"));
              }}
              accessibilityLabel={t("header.copyEmbedCode")}
            >
              <span className="svp-header-label">
                {t("header.copyEmbedCode")}
              </span>
            </Button>
            <Button
              icon={copying.id ? CheckIcon : ClipboardIcon}
              onClick={() => {
                if (!savedReady) {
                  showToast(t("toast.addVideoBeforeCopy"), {
                    isError: true,
                  });
                  return;
                }
                handleCopy("id");
                navigator.clipboard.writeText(loaderData?.id);
                showToast(t("toast.idCopied"));
              }}
              accessibilityLabel={t("header.copyId")}
            >
              <span className="svp-header-label">{t("header.copyId")}</span>
            </Button>
            <Button variant="primary" loading={flag(loading)} onClick={save}>
              {tc("save")}
            </Button>
          </ButtonGroup>
        </div>
        <div
          // The minimized look is set from the first paint and its styles only
          // apply on small screens. Waiting for the screen width to be known
          // (sidebarCompact) made the page jump on phones.
          className={`main-container${sidebarMini ? " sidebar-mini" : ""}`}
        >
          <div className="sidebar">
            <Accordion
              compact={sidebarCompact}
              compactLook={sidebarMini}
              onCompactPick={() => setSidebarMini(false)}
              defaultOpenId={
                isMultiplePlayer
                  ? t("section.videoItems")
                  : t("section.globalSettings")
              }
            >
              {/* <Text as="h3" variant="headingMd" class="title">Player Settings</Text> */}
              {/* Video Items section - only for Multiple Video Player */}
              {isMultiplePlayer && (
                <Collapse
                  title={t("section.videoItems")}
                  keywords={searchWords.videoItems}
                  height={600}
                  defaultOpen={true}
                  leftIcon={<Icon source={ListBulletedIcon} />}
                >
                  <MultipleVideoItems
                    items={multiItems}
                    setItems={setMultiItems}
                    shopify={shopify}
                    videoFiles={videoFiles}
                    imageFiles={imageFiles}
                    toggleFileSelection={toggleFileSelection}
                    toggleImgSelection={toggleImgSelection}
                    setUploadedAndSelectedFile={setUploadedAndSelectedFile}
                    setUploadedAndSelectedImg={setUploadedAndSelectedImg}
                    activeItemIndex={activeItemIndex}
                    setActiveItemIndex={(i) => {
                      // An item's poster picker: the pick is its poster.
                      imgTargetRef.current = "poster";
                      setActiveItemIndex(i);
                    }}
                    shoppable={shoppable}
                    setShoppable={setShoppable}
                    shopAllowed={isPremium}
                    shopSectionTitle={t("section.shoppable")}
                    onEditShop={(itemId) => {
                      setShopItem(itemId);
                      setShopTag("");
                    }}
                  />
                </Collapse>
              )}

              <Collapse
                title={t("section.globalSettings")}
                height={600}
                defaultOpen={!isMultiplePlayer}
                leftIcon={<Icon source={GlobeIcon} />}
              >
                <TextInput
                  type="text"
                  label={t("global.title")}
                  requiredIndicator
                  position="top"
                  inputStyle={{ maxWidth: "100%", margin: "5px 0 15px 0" }}
                  style={{ display: "grid", padding: "0px" }}
                  value={title}
                  onChange={setTitle}
                />

                {/* Video and Poster inputs - hidden for multiple player */}
                {!isMultiplePlayer && (
                  <>
                    <UploadField
                      label={t("global.addVideo")}
                      required
                      value={url}
                      onChange={(next) => {
                        // Re-derive the provider from the pasted link. Without
                        // this, videoType kept its old value and a YouTube or
                        // Vimeo URL was saved as "html5" — which the storefront
                        // then tried to play as a raw media file.
                        setUrl(next);
                        setVideoType(detectVideoType(next));
                      }}
                      pickLabel={t("global.chooseVideo")}
                      onPick={() => {
                        videoFiles.filter((file) => {
                          const currentUrl =
                            file?.node?.mediaContentType === "VIDEO"
                              ? file?.node?.sources?.find(
                                  (a) => a.format == "mp4",
                                )?.url
                              : file?.node?.url || file?.node?.embedUrl;
                          if (currentUrl === url) {
                            return toggleFileSelection(file?.node);
                          }
                        });
                        openModal(shopify, "upload-video");
                      }}
                    />

                    {codecWarning?.fixable && (
                      <Box paddingBlockEnd="300">
                        <Banner
                          tone="warning"
                          title={t("codec.webmTitle")}
                          action={{
                            content:
                              safariFix === null
                                ? t("codec.webmFix")
                                : t("codec.webmWorking", {
                                    percent: safariFix,
                                  }),
                            onAction: fixForSafari,
                            disabled: safariFix !== null,
                          }}
                        >
                          <BlockStack gap="200">
                            <Text as="p">{t("codec.webmBody")}</Text>
                            {safariFixFailed && (
                              <Text as="p" tone="critical">
                                {t("codec.webmFailed")}
                              </Text>
                            )}
                          </BlockStack>
                        </Banner>
                      </Box>
                    )}

                    {codecWarning && !codecWarning.fixable && (
                      <Box paddingBlockEnd="300">
                        <Banner
                          tone="warning"
                          title={t("codec.title", { codec: codecWarning.name })}
                        >
                          <Text as="p">
                            {t.rich(
                              "codec.body",
                              {
                                b: (c) => (
                                  <Text as="span" fontWeight="bold">
                                    {c}
                                  </Text>
                                ),
                              },
                              { codec: codecWarning.name },
                            )}
                          </Text>
                        </Banner>
                      </Box>
                    )}

                    <UploadField
                      label={t("global.addPoster")}
                      required
                      value={poster}
                      onChange={setPoster}
                      disabled={isLoading}
                      pickLabel={t("global.choosePoster")}
                      onPick={() => {
                        imgTargetRef.current = "poster";
                        openModal(shopify, "upload-img");
                        imageFiles.filter((file) => {
                          const currentUrl =
                            file?.node?.preview?.image?.url ||
                            file?.node?.preview?.image?.src;
                          if (currentUrl === poster) {
                            return toggleImgSelection(file?.node);
                          }
                        });
                      }}
                    />
                  </>
                )}

                <Divider />
                <ColorController
                  label={t("global.brandColor")}
                  value={brandColor}
                  onChange={setBrandColor}
                />
                <Divider />

                {/* The video banner always plays muted, autoplaying and on
                    loop, and a popup always autoplays when it opens (see
                    svpBannerPrepareInline / svpPopupMount). Those toggles
                    show the forced value, locked, without touching the
                    merchant's own setting, which comes back once the banner
                    or popup is off. */}
                <ToggleControl
                  label={t("global.repeat")}
                  value={bannerActive ? true : repeat}
                  disabled={bannerActive}
                  details={bannerActive ? t("global.bannerPlaybackNote") : ""}
                  onChange={setRepeat}
                />
                <ToggleControl
                  label={t("global.autoplay")}
                  value={bannerActive || popupActive ? true : autoPlay}
                  disabled={bannerActive || popupActive}
                  onChange={setAutoPlay}
                  details={
                    bannerActive
                      ? t("global.bannerPlaybackNote")
                      : popupActive
                        ? t("global.popupAutoplayNote")
                        : isMultiplePlayer
                          ? t("global.autoplayDetailsMultiple")
                          : t("global.autoplayDetails")
                  }
                  detailsTone="warning"
                />
                <ToggleControl
                  label={t("global.muted")}
                  value={bannerActive ? true : mutedOptions}
                  disabled={bannerActive}
                  details={bannerActive ? t("global.bannerPlaybackNote") : ""}
                  onChange={setMutedOptions}
                />
                <ToggleControl
                  label={t("global.resetOnEnd")}
                  value={bannerActive ? false : resetOnEnd}
                  disabled={bannerActive}
                  details={bannerActive ? t("global.bannerPlaybackNote") : ""}
                  onChange={setResetOnEnd}
                />
                <ToggleControl
                  label={t("global.autoHideControls")}
                  value={hideControls}
                  onChange={setHideControls}
                />
                <ToggleControl
                  label={t("global.hideEmbedUi")}
                  value={bannerActive || popupActive ? true : hideEmbedUi}
                  disabled={bannerActive || popupActive}
                  onChange={setHideEmbedUi}
                  details={
                    bannerActive
                      ? t("global.bannerPlaybackNote")
                      : popupActive
                        ? t("global.popupEmbedUiNote")
                        : t("global.hideEmbedUiDetails")
                  }
                />
              </Collapse>

              {/* Grid Settings section - only for Multiple Video Player */}
              {isMultiplePlayer && (
                <Collapse
                  title={t("section.gridLayout")}
                  keywords={searchWords.gridLayout}
                  height={600}
                  leftIcon={<Icon source={LayoutBlockIcon} />}
                >
                  <GridSettings
                    gridSettings={gridSettings}
                    setGridSettings={setGridSettings}
                    activeDevice={activeDevice}
                    isPremium={isPremium}
                    brandColor={brandColor || "#202223"}
                    autoPlayOn={!!autoPlay && !bannerActive && !popupActive}
                    onAutoplayOff={() => setAutoPlay(false)}
                    replacedBy={gridReplacedBy}
                    onShowLayout={showGridLayout}
                  />
                </Collapse>
              )}

              <Collapse
                title={t("section.controlsByDevice")}
                height={600}
                pro={!isPremium}
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8" />
                    <path d="M10 19v-3.96 3.15" />
                    <path d="M7 19h5" />
                    <rect width="6" height="10" x="16" y="12" rx="2" />
                  </svg>
                }
              >
                <>
                  {/* A popup in a corner shows only play, progress, sound
                      and full screen (svp-player.js, .svp-pp-corner): the
                      controls chosen here come back in full screen. */}
                  {popupActive && isCornerVideo(popup) && (
                    <Box paddingBlockEnd="200">
                      <s-banner
                        tone="info"
                        heading={t("popup.corner.controlsTitle")}
                      >
                        <s-text>{t("popup.corner.controlsNote")}</s-text>
                      </s-banner>
                    </Box>
                  )}
                  {/* Device switch. Was .sc-dev-switch/.sc-dev-btn, styled from
                    SpacingControl.css — a stylesheet that only reached the page
                    as a side effect of importing a component this route never
                    rendered. It matches the header and GridSettings switchers
                    now, so it no longer depends on that. */}
                  <Box paddingBlockStart="100" paddingBlockEnd="small-300">
                    <ButtonGroup>
                      {["desktop", "tablet", "mobile"].map((d) => (
                        <Button
                          key={d}
                          variant={activeDevice === d ? "primary" : "secondary"}
                          aria-pressed={activeDevice === d}
                          onClick={() => setActiveDevice(d)}
                        >
                          {t(`device.${d}`)}
                        </Button>
                      ))}
                    </ButtonGroup>
                  </Box>

                  <ToggleControl
                    label={t("control.playLarge")}
                    value={controlsByDevice?.[activeDevice]?.playLarge}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          playLarge: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.restart")}
                    value={controlsByDevice?.[activeDevice]?.restart}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          restart: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.rewind")}
                    value={controlsByDevice?.[activeDevice]?.rewind}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          rewind: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.play")}
                    value={controlsByDevice?.[activeDevice]?.play}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          play: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.fastForward")}
                    value={controlsByDevice?.[activeDevice]?.fastForward}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          fastForward: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.progress")}
                    value={controlsByDevice?.[activeDevice]?.progress}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          progress: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.currentTime")}
                    value={controlsByDevice?.[activeDevice]?.currentTime}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          currentTime: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.duration")}
                    value={controlsByDevice?.[activeDevice]?.duration}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          duration: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.mute")}
                    value={controlsByDevice?.[activeDevice]?.muted}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          muted: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.volume")}
                    value={controlsByDevice?.[activeDevice]?.volume}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          volume: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.pip")}
                    value={
                      videoType === "youtube" || videoType === "vimeo"
                        ? false
                        : controlsByDevice?.[activeDevice]?.pip
                    }
                    disabled={videoType === "youtube" || videoType === "vimeo"}
                    details={t("control.pipUnsupported")}
                    detailsTone="warning"
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          pip: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.airplay")}
                    value={controlsByDevice?.[activeDevice]?.airplay}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          airplay: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.settings")}
                    value={controlsByDevice?.[activeDevice]?.settings}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          settings: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.download")}
                    value={controlsByDevice?.[activeDevice]?.download}
                    disabled={videoType === "youtube" || videoType === "vimeo"}
                    details={t("control.downloadUnsupported")}
                    detailsTone="warning"
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          download: newValue,
                        },
                      }))
                    }
                  />
                  <ToggleControl
                    label={t("control.fullscreen")}
                    value={controlsByDevice?.[activeDevice]?.fullscreen}
                    onChange={(newValue) =>
                      setControlsByDevice((prev) => ({
                        ...prev,
                        [activeDevice]: {
                          ...prev[activeDevice],
                          fullscreen: newValue,
                        },
                      }))
                    }
                  />
                </>
                {/* )} */}
              </Collapse>
              {!isMultiplePlayer && (
                <Collapse
                  title={t("section.passwordProtect")}
                  height={600}
                  pro={!isPremium}
                  leftIcon={<Icon source={ShieldCheckMarkIcon} />}
                  activeOption={passwordProtect?.enabled}
                >
                  <ToggleControl
                    label={t("password.enable")}
                    value={passwordProtect?.enabled}
                    // The video banner and password protection can't be on
                    // together; stays clickable if both are already on so the
                    // merchant can still switch password protection off.
                    disabled={banner.enabled && !passwordProtect?.enabled}
                    details={banner.enabled ? t("banner.offFirstNote") : ""}
                    onChange={(newValue) =>
                      setPasswordProtect((prev) => ({
                        ...prev,
                        enabled: newValue,
                      }))
                    }
                  />
                  {passwordProtect?.enabled && (
                    <>
                      <TextInput
                        type="password"
                        label={t("password.label")}
                        requiredIndicator={true}
                        minLength={PASSWORD_MIN_LENGTH}
                        maxLength={PASSWORD_MAX_LENGTH}
                        helpText={t("password.help", {
                          min: PASSWORD_MIN_LENGTH,
                          max: PASSWORD_MAX_LENGTH,
                        })}
                        error={passwordError}
                        position="top"
                        inputStyle={{
                          maxWidth: "100%",
                          margin: "5px 0 15px 0",
                        }}
                        style={{ display: "grid", padding: "0px" }}
                        value={passwordProtect?.password}
                        onChange={(newValue) =>
                          setPasswordProtect((prev) => ({
                            ...prev,
                            password: sanitizePassword(newValue),
                          }))
                        }
                      />
                      {languageSwitcher}
                      <TranslatableTextInput
                        label={t("password.heading")}
                        {...textFieldProps(
                          "passwordTitle",
                          passwordProtect?.title,
                          (newValue) =>
                            setPasswordProtect((prev) => ({
                              ...prev,
                              title: newValue,
                            })),
                        )}
                      />
                      <TranslatableTextInput
                        label={t("password.incorrectMessage")}
                        {...textFieldProps(
                          "passwordMessage",
                          passwordProtect?.message,
                          (newValue) =>
                            setPasswordProtect((prev) => ({
                              ...prev,
                              message: newValue,
                            })),
                        )}
                      />
                      <TranslatableTextInput
                        label={t("password.buttonText")}
                        {...textFieldProps(
                          "passwordButton",
                          passwordProtect?.buttonText,
                          (newValue) =>
                            setPasswordProtect((prev) => ({
                              ...prev,
                              buttonText: newValue,
                            })),
                        )}
                      />
                      <Divider />
                      {/* Off (and on every player saved before this option)
                          the button keeps its brand-colour look; the
                          storefront only restyles it when custom is true
                          (svpPasswordButtonCss in svp-player.js). */}
                      <ToggleControl
                        label={t("password.buttonCustom")}
                        details={t("password.buttonCustomHelp")}
                        value={passwordProtect?.button?.custom === true}
                        onChange={(newValue) =>
                          setPasswordProtect((prev) => ({
                            ...prev,
                            button: {
                              ...PASSWORD_BUTTON_DEFAULTS,
                              ...(prev?.button || {}),
                              custom: newValue,
                            },
                          }))
                        }
                      />
                      {passwordProtect?.button?.custom === true && (
                        <PasswordButtonSettings
                          button={{
                            ...PASSWORD_BUTTON_DEFAULTS,
                            ...passwordProtect.button,
                          }}
                          buttonText={passwordProtect?.buttonText}
                          t={t}
                          onChange={(key, value) =>
                            setPasswordProtect((prev) => ({
                              ...prev,
                              button: {
                                ...PASSWORD_BUTTON_DEFAULTS,
                                ...(prev?.button || {}),
                                [key]: value,
                              },
                            }))
                          }
                        />
                      )}
                    </>
                  )}
                </Collapse>
              )}

              {/* Popup (a window over the page) and Lightbox (a full-screen
                  viewer), one section with three tabs: Popup, Lightbox
                  (each with its own on / off; only one is on at a time)
                  and Style (what both share, and the Viewer Style). */}
              <Collapse
                title={t("section.popupLightbox")}
                keywords={searchWords.popupLightbox}
                pro={!isPremium}
                leftIcon={<Icon source={LayoutPopupIcon} />}
                activeOption={
                  popup.mode !== "inline" && !storiesView && !bannerActive
                }
              >
                {storiesView ? (
                  <Text as="p" tone="subdued">
                    {t("popup.storiesNote")}
                  </Text>
                ) : bannerActive ? (
                  // The video banner plays on the page itself, so it can't
                  // open in a popup or lightbox.
                  <Text as="p" tone="subdued">
                    {t("popup.bannerNote")}
                  </Text>
                ) : (
                  <PopupLightboxTabs
                    popup={popup}
                    onChange={setPopup}
                    isMultiple={isMultiplePlayer}
                    playerId={popupPlayerId}
                    onPickImage={pickPopupThumb}
                  />
                )}
              </Collapse>

              {!isMultiplePlayer && (
                <Collapse
                  title={t("section.banner")}
                  keywords={searchWords.banner}
                  pro={!isPremium}
                  leftIcon={<Icon source={ImageIcon} />}
                  activeOption={banner.enabled}
                >
                  <BannerSettings
                    banner={banner}
                    onChange={(next) => {
                      // Turning the banner on switches off what it can't
                      // show: password protection, the popup / lightbox,
                      // watermark and overlay.
                      if (next.enabled && !banner.enabled) {
                        const off = (prev) =>
                          prev?.enabled ? { ...prev, enabled: false } : prev;
                        setPasswordProtect(off);
                        setPopup((prev) =>
                          prev.mode === "inline"
                            ? prev
                            : { ...prev, mode: "inline" },
                        );
                        setWatermark(off);
                        setOverlay(off);
                        // The banner shows products as cards under its
                        // text: cards, in the last style (the wide bar).
                        setShoppable((prev) => ({
                          ...prev,
                          layout: "card",
                          cardStyle: SHOP_CARD_STYLES[SHOP_CARD_STYLES.length - 1],
                        }));
                      }
                      setBanner(next);
                    }}
                    hasProducts={shoppable.enabled && shoppable.tags.length > 0}
                    cardStyle={shoppable.cardStyle || "card"}
                    onCardStyleChange={(v) =>
                      setShoppable((prev) => ({ ...prev, cardStyle: v }))
                    }
                    popupOn={popup.mode !== "inline"}
                  />
                </Collapse>
              )}

              <Collapse
                title={t("section.shoppable")}
                keywords={searchWords.shoppable}
                pro={!isPremium}
                leftIcon={<Icon source={CartIcon} />}
                activeOption={shoppable.enabled && shoppable.tags.length > 0}
              >
                <ShoppableSettings
                  shoppable={shoppable}
                  onChange={setShoppable}
                  isMultiple={isMultiplePlayer}
                  items={Array.isArray(multiItems) ? multiItems : []}
                  poster={poster || ""}
                  ratio={popupRatio}
                  player={isMultiplePlayer || showStorePreview ? null : player}
                  productInfo={loaderData?.shopProducts || {}}
                  activeItem={shopItem}
                  onActiveItem={setShopItem}
                  activeTag={shopTag}
                  onActiveTag={setShopTag}
                  bannerOn={bannerActive}
                />
              </Collapse>

              <Collapse
                title={t("section.share")}
                keywords={searchWords.share}
                leftIcon={<Icon source={ShareIcon} />}
                activeOption={share.enabled && share.networks.length > 0}
              >
                <ShareSettings
                  share={share}
                  onChange={setShare}
                  controlsOff={shareControlsOff}
                />
              </Collapse>

              <Collapse
                title={t("section.watermark")}
                height={600}
                pro={!isPremium}
                leftIcon={<Icon source={ColorNoneIcon} />}
                activeOption={watermark?.enabled}
              >
                <ToggleControl
                  label={t("watermark.enable")}
                  value={watermark?.enabled}
                  // The video banner doesn't show a watermark; still clickable
                  // if it's already on so it can be switched off.
                  disabled={bannerActive && !watermark?.enabled}
                  details={bannerActive ? t("banner.offFirstNote") : ""}
                  onChange={(newValue) =>
                    setWatermark((prev) => ({ ...prev, enabled: newValue }))
                  }
                />
                {watermark.enabled && (
                  <>
                    <SelectInput
                      position="top"
                      label={t("watermark.type")}
                      options={[
                        { label: t("watermark.typeCustomText"), value: "text" },
                        { label: t("watermark.typeDomain"), value: "domain" },
                      ]}
                      value={watermark?.type}
                      onChange={(newValue) =>
                        setWatermark((prev) => ({ ...prev, type: newValue }))
                      }
                    />
                    {watermark?.type === "text" && (
                      <>
                        {languageSwitcher}
                        <TranslatableTextInput
                          label={t("watermark.customText")}
                          {...textFieldProps(
                            "watermarkText",
                            watermark?.text,
                            (newValue) =>
                              setWatermark((prev) => ({
                                ...prev,
                                text: newValue,
                              })),
                          )}
                        />
                      </>
                    )}

                    <ColorController
                      label={t("watermark.color")}
                      value={watermark.color}
                      onChange={(newValue) =>
                        setWatermark((prev) => ({ ...prev, color: newValue }))
                      }
                    />
                  </>
                )}
              </Collapse>

              {/* Captions are per-video, so they only apply to a single-video
                player. A grid player holds many different videos, which would
                each need their own subtitle file. YouTube and Vimeo are also
                excluded — see isEmbeddedProvider. */}
              {!isMultiplePlayer && !isEmbeddedProvider && (
                <Collapse
                  title={t("section.captions")}
                  height={600}
                  pro={!isPremium}
                  leftIcon={
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="2" y="5" width="20" height="14" rx="2" />
                      <path d="M7 15h4M14 15h3" />
                    </svg>
                  }
                  activeOption={
                    captions?.enabled && captions?.tracks?.length > 0
                  }
                >
                  <ToggleControl
                    label={t("captions.enable")}
                    details={t("captions.enableDetails")}
                    value={captions?.enabled}
                    onChange={(newValue) =>
                      setCaptions((prev) => ({ ...prev, enabled: newValue }))
                    }
                  />

                  {captions?.enabled && (
                    <>
                      {(captions?.tracks || []).length > 1 && (
                        <Box paddingBlockStart="100">
                          <Text as="p" variant="bodyXs" tone="subdued">
                            {t("captions.cardsHelp")}
                          </Text>
                        </Box>
                      )}

                      {/* One card per language: drag its handle (or focus it
                        and press ↑ ↓) to reorder; the header opens it. */}
                      <div
                        className={`vp-cap-list${capDragIndex !== null ? " dragging" : ""}`}
                        onDragOver={capDnd.overContainer}
                        onDrop={capDnd.drop}
                      >
                        {(captions?.tracks || []).map((track, index) => {
                          const open = !!capOpen[index];
                          const langName = languageName(track.srclang, locale);
                          return (
                            <React.Fragment key={index}>
                              {capDragIndex !== null &&
                                capInsertAt === index && (
                                  <div
                                    className="vp-cap-cardbar"
                                    aria-hidden="true"
                                  />
                                )}
                              <div
                                className={`vp-cap-track${
                                  duplicateCaptionLangs.has(
                                    (track.srclang || "").toLowerCase(),
                                  )
                                    ? " is-duplicate"
                                    : ""
                                }${open ? " is-open" : ""}${
                                  capDragIndex === index ? " is-dragging" : ""
                                }`}
                                onDragOver={(e) => capDnd.over(e, index)}
                                onDrop={capDnd.drop}
                              >
                                <div className="vp-cap-head">
                                  <span
                                    className="vp-cap-handle"
                                    role="button"
                                    tabIndex={0}
                                    draggable
                                    aria-label={t("captions.dragHandle", {
                                      language: langName,
                                    })}
                                    title={t("captions.dragHandle", {
                                      language: langName,
                                    })}
                                    onDragStart={(e) => capDnd.start(e, index)}
                                    onDragEnd={capDnd.end}
                                    onKeyDown={(e) => capDnd.keyDown(e, index)}
                                  >
                                    <Icon source={DragHandleIcon} />
                                  </span>
                                  <button
                                    type="button"
                                    className="vp-cap-toggle"
                                    aria-expanded={open}
                                    onClick={() => toggleCaptionCard(index)}
                                  >
                                    <span className="vp-cap-title">
                                      {track.default && (
                                        <span
                                          className="vp-cap-star"
                                          title={t("captions.showByDefault")}
                                        >
                                          ★
                                        </span>
                                      )}
                                      <span className="vp-cap-name">
                                        {track.label || langName}
                                      </span>
                                      <span className="vp-cap-file">
                                        {track?.filename
                                          ? track.filename
                                          : t("captions.unnamedFile")}
                                      </span>
                                    </span>
                                    <span
                                      className="vp-cap-chevron"
                                      aria-hidden="true"
                                    >
                                      <Icon source={ChevronDownIcon} />
                                    </span>
                                  </button>
                                  <Button
                                    tone="critical"
                                    size="slim"
                                    accessibilityLabel={
                                      track.filename
                                        ? t("captions.removeFile", {
                                            name: track.filename,
                                          })
                                        : t("captions.removeTrack")
                                    }
                                    onClick={() => removeCaptionTrack(index)}
                                  >
                                    {tc("remove")}
                                  </Button>
                                </div>

                                {open && (
                                  <div className="vp-cap-body">
                                    <TextInput
                                      type="text"
                                      label={t("captions.trackLabel")}
                                      position="top"
                                      inputStyle={{
                                        maxWidth: "100%",
                                        margin: "5px 0 10px 0",
                                      }}
                                      style={{
                                        display: "grid",
                                        padding: "0px",
                                      }}
                                      value={track.label}
                                      onChange={(newValue) =>
                                        updateCaptionTrack(index, {
                                          label: newValue,
                                        })
                                      }
                                    />

                                    <SelectInput
                                      position="top"
                                      label={t("captions.language")}
                                      options={captionLanguageOptions}
                                      value={track.srclang}
                                      onChange={(newValue) =>
                                        updateCaptionTrack(index, {
                                          srclang: newValue,
                                          // Keep the player label in step with the language
                                          // unless the merchant renamed it themselves.
                                          label:
                                            track.label ===
                                            languageName(track.srclang)
                                              ? languageName(newValue)
                                              : track.label,
                                        })
                                      }
                                    />

                                    {duplicateCaptionLangs.has(
                                      (track.srclang || "").toLowerCase(),
                                    ) && (
                                      <Text as="span" tone="critical">
                                        {t("captions.duplicateLanguage")}
                                      </Text>
                                    )}

                                    <ToggleControl
                                      label={t("captions.showByDefault")}
                                      value={!!track.default}
                                      onChange={(newValue) =>
                                        newValue
                                          ? setDefaultCaptionTrack(index)
                                          : updateCaptionTrack(index, {
                                              default: false,
                                            })
                                      }
                                    />
                                  </div>
                                )}
                              </div>
                            </React.Fragment>
                          );
                        })}
                        {capDragIndex !== null &&
                          capInsertAt === (captions?.tracks || []).length && (
                            <div
                              className="vp-cap-cardbar"
                              aria-hidden="true"
                            />
                          )}
                      </div>

                      {(captions?.tracks || []).length === 0 &&
                        !captionError && (
                          <Box paddingBlockStart="200">
                            <Text as="p" variant="bodySm" tone="subdued">
                              {t.rich("captions.empty", {
                                code: (c) => <code>{c}</code>,
                              })}
                            </Text>
                          </Box>
                        )}

                      {/* Sticky upload bar: stays pinned to the bottom of the
                        Collapse's scroll area, so the add button is reachable
                        no matter how many language tracks are listed above.
                        Negative margins bleed it to the panel edges (the
                        .collapse-content padding is 10px 15px), and `bottom`
                        cancels that bottom padding so it sits flush. */}
                      <CustomBox
                        style={{
                          position: "sticky",
                          bottom: "-10px",
                          zIndex: 2,
                          margin: "10px -15px -10px",
                          padding: "10px 15px",
                          background: "var(--app-bg-surface, #fff)",
                          borderTop: "1px solid var(--app-border, #e1e3e5)",
                        }}
                      >
                        <Button
                          fullWidth
                          onClick={() => shopify.modal.show(SUBTITLE_MODAL_ID)}
                        >
                          {t("captions.addFiles")}
                        </Button>

                        {captionError && (
                          <Box paddingBlockStart="200">
                            <Text as="p" variant="bodySm" tone="critical">
                              {captionError}
                            </Text>
                          </Box>
                        )}
                      </CustomBox>
                    </>
                  )}
                </Collapse>
              )}

              <Collapse
                title={t("section.overlay")}
                height={1000}
                pro={!isPremium}
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="9" r="7" />
                    <circle cx="15" cy="15" r="7" />
                  </svg>
                }
                activeOption={overlay?.enabled}
              >
                <ToggleControl
                  label={t("overlay.enable")}
                  value={overlay?.enabled}
                  // The video banner doesn't show an overlay; still clickable
                  // if it's already on so it can be switched off.
                  disabled={bannerActive && !overlay?.enabled}
                  details={bannerActive ? t("banner.offFirstNote") : ""}
                  onChange={(newValue) =>
                    setOverlay((prev) => ({ ...prev, enabled: newValue }))
                  }
                />

                {overlay.enabled && (
                  <>
                    <SelectInput
                      position="top"
                      label={t("overlay.position")}
                      options={[
                        { label: t("overlay.topRight"), value: "top_right" },
                        { label: t("overlay.topLeft"), value: "top_left" },
                        {
                          label: t("overlay.bottomRight"),
                          value: "bottom_right",
                          disabled: true,
                        },
                        {
                          label: t("overlay.bottomLeft"),
                          value: "bottom_left",
                          disabled: true,
                        },
                      ]}
                      value={overlay.position}
                      onChange={(newValue) =>
                        setOverlay((prev) => ({ ...prev, position: newValue }))
                      }
                    />
                    <SelectInput
                      position="top"
                      label={t("overlay.type")}
                      options={[
                        { label: t("overlay.typeCustomText"), value: "text" },
                        { label: t("overlay.typeLogo"), value: "logo" },
                      ]}
                      value={overlay.type}
                      onChange={(newValue) =>
                        setOverlay((prev) => ({ ...prev, type: newValue }))
                      }
                    />

                    {overlay.type === "text" ? (
                      <>
                        {languageSwitcher}
                        <TranslatableTextInput
                          label={t("overlay.text")}
                          {...textFieldProps(
                            "overlayText",
                            overlay.text,
                            (newValue) =>
                              setOverlay((prev) => ({
                                ...prev,
                                text: newValue,
                              })),
                          )}
                        />
                      </>
                    ) : (
                      <>
                        <UploadField
                          label={t("overlay.logo")}
                          value={overlay.logo}
                          onChange={(next) =>
                            setOverlay((prev) => ({ ...prev, logo: next }))
                          }
                          disabled={isLoading}
                          pickLabel={t("overlay.chooseLogo")}
                          onPick={() => openModal(shopify, "upload-img-logo")}
                        />
                      </>
                    )}
                    <TextInput
                      type="url"
                      label={t("overlay.link")}
                      position="top"
                      inputStyle={{ maxWidth: "100%", margin: "5px 0 15px 0" }}
                      style={{ display: "grid", padding: "0px" }}
                      value={overlay.url}
                      onChange={(newValue) =>
                        setOverlay((prev) => ({ ...prev, url: newValue }))
                      }
                    />
                    {overlay.type === "text" && (
                      <>
                        <NumberUnit
                          label={t("overlay.fontSize")}
                          position="top"
                          options={[
                            { value: "px", label: "PX" },
                            { value: "rem", label: "REM" },
                            { value: "em", label: "EM" },
                          ]}
                          value={overlay.fontSize}
                          onChange={(newValue) =>
                            setOverlay((prev) => ({
                              ...prev,
                              fontSize: newValue,
                            }))
                          }
                          max={100}
                          min={0}
                        />
                        <ColorController
                          label={t("overlay.color")}
                          value={overlay.color}
                          onChange={(newValue) =>
                            setOverlay((prev) => ({ ...prev, color: newValue }))
                          }
                        />
                        <ColorController
                          label={t("overlay.backgroundColor")}
                          value={overlay.backgroundColor}
                          onChange={(newValue) =>
                            setOverlay((prev) => ({
                              ...prev,
                              backgroundColor: newValue,
                            }))
                          }
                        />
                      </>
                    )}

                    <RangeSlider
                      label={t("overlay.opacity")}
                      min={0}
                      max={1}
                      step={0.1}
                      value={overlay.opacity}
                      onChange={(newValue) =>
                        setOverlay((prev) => ({ ...prev, opacity: newValue }))
                      }
                    />
                  </>
                )}
              </Collapse>
              <Collapse
                title={t("section.advanced")}
                height={1500}
                pro={!isPremium}
                leftIcon={<Icon source={SunIcon} />}
              >
                <SpacingGroup
                  type="PADDING"
                  label={tctl("spacing.padding")}
                  values={currentPaddingData.values}
                  unit={currentPaddingData.unit} // <-- Unit is now device-specific
                  isLinked={currentPaddingData.isLinked}
                  activeDevice={activeDevice}
                  onValueChange={(i, v) => handleValueChange("padding", i, v)}
                  onUnitChange={(u) => handleUnitChange("padding", u)}
                  onLinkToggle={() => handleLinkToggle("padding")}
                  onDeviceChange={handleDeviceChange}
                />

                {/* MARGIN GROUP: Passes active device's data */}
                <SpacingGroup
                  type="MARGIN"
                  label={tctl("spacing.margin")}
                  values={currentMarginData.values}
                  unit={currentMarginData.unit} // <-- Unit is now device-specific
                  isLinked={currentMarginData.isLinked}
                  activeDevice={activeDevice}
                  onValueChange={(i, v) => handleValueChange("margin", i, v)}
                  onUnitChange={(u) => handleUnitChange("margin", u)}
                  onLinkToggle={() => handleLinkToggle("margin")}
                  onDeviceChange={handleDeviceChange}
                />
                <SpacingGroup
                  type="Round Corner"
                  label={tctl("spacing.roundCorner")}
                  values={currentRoundData.values}
                  unit={currentRoundData.unit} // <-- Unit is now device-specific
                  isLinked={currentRoundData.isLinked}
                  activeDevice={activeDevice}
                  onValueChange={(i, v) =>
                    handleValueChange("borderRadius", i, v)
                  }
                  onUnitChange={(u) => handleUnitChange("borderRadius", u)}
                  onLinkToggle={() => handleLinkToggle("borderRadius")}
                  onDeviceChange={handleDeviceChange}
                />

                {/* DIMENSIONS GROUP: Passes active device's data */}
                <SpacingGroup
                  type="DIMENSIONS"
                  label={tctl("spacing.dimensions")}
                  values={currentDimensionsData.values}
                  unit={currentDimensionsData.unit} // <-- Unit is now device-specific
                  isLinked={currentDimensionsData.isLinked}
                  activeDevice={activeDevice}
                  onValueChange={(i, v) =>
                    handleValueChange("dimensions", i, v)
                  }
                  onUnitChange={(u) => handleUnitChange("dimensions", u)}
                  onLinkToggle={() => {}}
                  onDeviceChange={handleDeviceChange}
                />
                <SpacingGroup
                  type="VIDEO_RATIO"
                  label={tctl("spacing.videoRatio")}
                  values={currentRatioData.values}
                  unit={currentRatioData.unit} // <-- Unit is now device-specific
                  isLinked={currentRatioData.isLinked}
                  activeDevice={activeDevice}
                  onValueChange={(i, v) => handleValueChange("ratio", i, v)}
                  onUnitChange={(u) => handleUnitChange("ratio", u)}
                  ratioMode={originalRatio ? "original" : "custom"}
                  onRatioModeChange={(mode) =>
                    setRatioState((prev) => ({
                      ...prev,
                      original: mode === "original",
                    }))
                  }
                  ratioNote={
                    originalRatio && ratioRead
                      ? tctl(`spacing.ratioNote.${ratioRead}`, {
                          ratio: currentRatioData.values.join(":"),
                        })
                      : undefined
                  }
                  onLinkToggle={() => {}}
                  onDeviceChange={handleDeviceChange}
                />
              </Collapse>
            </Accordion>
          </div>
          <div className="content">
            <Box
              dangerouslySetInnerHTML={{
                __html: `<style>
             :root {
             --plyr-color-main: ${cssValue(brandColor)};
             }
             ${previewControlsCss}
             .svp-hide-embed-ui .plyr--youtube .plyr__video-embed,
             .svp-hide-embed-ui .plyr--vimeo .plyr__video-embed { overflow: hidden; position: relative; }
             .svp-hide-embed-ui .plyr--youtube .plyr__video-embed iframe,
             .svp-hide-embed-ui .plyr--vimeo .plyr__video-embed iframe { top: -50% !important; height: 200% !important; pointer-events: none !important; }
             .svp-hide-embed-ui .plyr.svp-embed-ended .plyr__poster { opacity: 1 !important; pointer-events: none; }
             :root {
              .starVideoPlayer {
                border-radius: ${cssValue(currentRoundData || round)};
                overflow: hidden;
                aspect-ratio: ${cssValue(currentRatioData.values[0])}/${cssValue(currentRatioData.values[1])};
                width: 100%;
              }
              }
               .starVideoPlayer .plyr--video {
                  height: 100% !important;
                  width: 100% !important;
                  border-radius: ${[0, 1, 2, 3].map((i) => `${cssValue(currentRoundData.values[i])}${cssValue(currentRoundData.unit)}`).join(" ")} !important;
                }
          </style>`,
              }}
            />
            <div
              className={
                activeDevice == "mobile"
                  ? "smartphone"
                  : activeDevice == "tablet"
                    ? "tablet"
                    : "desktop"
              }
            >
              {/* svp-hide-embed-ui here (not on the single player) so the
                  grid/carousel/slider preview gets it too. */}
              <div
                className={`content${hideEmbedUi ? " svp-hide-embed-ui" : ""}${showStorePreview ? " ppv-on" : ""}`}
              >
                {/* Popup / lightbox: the store page with the trigger, inside
                    this device frame. The player preview below stays mounted
                    (hidden by .ppv-on) so switching back is instant. */}
                {/* Shoppable video: the product cards / hotspots over the
                    single player's preview (portalled into Plyr). */}
                {isPremium &&
                  !isMultiplePlayer &&
                  !showStorePreview &&
                  player && (
                    <ShoppablePreview
                      shoppable={shoppable}
                      player={player}
                      activeTag={shopTag}
                      onMoveTag={(id, x, y) =>
                        setShoppable((prev) => ({
                          ...prev,
                          tags: prev.tags.map((tag) =>
                            tag.id === id ? { ...tag, x, y } : tag,
                          ),
                        }))
                      }
                    />
                  )}
                {showStorePreview && bannerActive && (
                  <BannerPreview
                    banner={banner}
                    video={popupVideos[0]}
                    shoppable={shoppable}
                    device={activeDevice}
                    ratio={ratioState}
                  />
                )}
                {showStorePreview && !bannerActive && (
                  <PopupPreview
                    share={previewShare}
                    shareLabel={shareLabel}
                    popup={storiesView ? storiesPreviewPopup : popup}
                    videos={popupVideos}
                    ratio={popupRatio}
                    isMultiple={isMultiplePlayer}
                    captionTracks={previewCaptionTracks}
                    gridColumns={gridSettings?.columns}
                    gridGap={gridSettings?.gap}
                    gridViewMode={gridSettings?.viewMode}
                    playerControls={previewGridOptions.controls}
                    storiesWrap={
                      storiesView && gridSettings?.stories?.layout === "wrap"
                    }
                    device={activeDevice}
                  />
                )}
                {gridOpener && !showStorePreview && (
                  <PopupPreview
                    dialogOnly
                    share={previewShare}
                    shareLabel={shareLabel}
                    requestOpen={gridPopupReq}
                    playerControls={previewGridOptions.controls}
                    popup={popup}
                    videos={popupVideos}
                    ratio={popupRatio}
                    isMultiple={isMultiplePlayer}
                    captionTracks={previewCaptionTracks}
                    device={activeDevice}
                  />
                )}
                {(() => {
                  const skeletonLoaderJSX = (
                    <CustomBox
                      className="wrapper"
                      style={{
                        padding: "0px",
                        width: "100%",
                        aspectRatio: `${currentRatioData.values[0]}/${currentRatioData.values[1]}`,
                      }}
                    >
                      <div
                        aria-busy="true"
                        aria-label={t("preview.loadingVideo")}
                        style={{
                          width: "100%",
                          height: "100%",
                          backgroundColor: "rgba(0,0,0,0.05)",
                          animation: "pulse 1.5s infinite ease-in-out",
                          borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                        }}
                      ></div>
                      <style>{`
                        @keyframes pulse {
                          0% { opacity: 1; }
                          50% { opacity: 0.5; }
                          100% { opacity: 1; }
                        }
                      `}</style>
                    </CustomBox>
                  );

                  {
                    /* ===== MULTIPLE VIDEO GRID PREVIEW ===== */
                  }
                  return isMultiplePlayer ? (
                    <CustomBox
                      style={{
                        // Full width: edge to edge, like svpFullBleed on the store.
                        width: gridSettings?.fullWidth
                          ? "100%"
                          : currentDimensionsData.values[1] +
                            currentDimensionsData.unit,
                        maxWidth: "100%", // ensuring it doesn't break out of the preview area
                        padding: gridSettings?.fullWidth ? "20px 0" : "20px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        maxHeight: "calc(100vh - 60px)",
                        overflowY: "auto",
                        margin: "0 auto", // center the container if it's smaller than full width
                      }}
                    >
                      {/* Stories normally shows its own preview (above);
                          without Pro it plays inline as a grid. */}
                      {gridSettings?.viewMode === "grid" ||
                      gridSettings?.viewMode === "stories" ? (
                        /* ===== GRID VIEW =====
                           Standard, featured and mosaic are a CSS grid (dense,
                           so small tiles fill round the big ones); masonry is
                           CSS columns of mixed-height tiles. Mirrors
                           svpGridLayoutCss in svp-player.js. */
                        <div
                          id="multi-grid-track"
                          style={
                            previewGridLayout === "masonry"
                              ? {
                                  columnCount: previewGridCols,
                                  columnGap: `${previewGridGap}px`,
                                }
                              : {
                                  display: "grid",
                                  gridTemplateColumns: `repeat(${previewGridCols}, minmax(0, 1fr))`,
                                  gridAutoFlow: "row dense",
                                  gap: `${previewGridGap}px`,
                                }
                          }
                        >
                          {multiItems.map((item, idx) => {
                            const tile = gridTile(
                              previewGridLayout,
                              idx,
                              previewGridCols,
                            );
                            return (
                              <div
                                key={`grid-${idx}-${item.video}-${playerReinitKey}`}
                                style={
                                  previewGridLayout === "masonry"
                                    ? {
                                        breakInside: "avoid",
                                        marginBottom: `${previewGridGap}px`,
                                      }
                                    : tile.big
                                      ? {
                                          // Its own 16:9 shape (about two rows
                                          // tall), stretched to the rows it
                                          // spans; the player covers it.
                                          gridColumn: tile.col,
                                          gridRow: tile.row,
                                          position: "relative",
                                          aspectRatio: "16 / 9",
                                          alignSelf: "stretch",
                                          minWidth: 0,
                                        }
                                      : {
                                          gridColumn: tile.col || undefined,
                                          gridRow: tile.row || undefined,
                                          alignSelf: "start",
                                          minWidth: 0,
                                        }
                                }
                              >
                                {nav.state === "loading" ? (
                                  skeletonLoaderJSX
                                ) : (
                                  <ClientOnly fallback={skeletonLoaderJSX}>
                                    {() => (
                                      <PlyrGridItem
                                        share={tileShare}
                                        fsGroup="preview"
                                        fsLabels={fsNavLabels}
                                        shareLabel={shareLabel}
                                        video={item.video}
                                        poster={item.poster}
                                        borderRadius={`${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`}
                                        options={{
                                          ...previewGridOptions,
                                          autoPlay:
                                            idx === 0 ? autoPlay : false,
                                        }}
                                        overlay={overlay}
                                        watermark={watermark}
                                        columns={gridSettings?.columns}
                                        viewMode={gridSettings?.viewMode}
                                        activeDevice={activeDevice}
                                        aspectRatio={tile.ratio || undefined}
                                        fill={tile.big}
                                        {...previewShopProps(item)}
                                        {...gridOpenerProps(idx, item)}
                                        {...cornerProps}
                                        ratio={currentRatioData?.values}
                                      />
                                    )}
                                  </ClientOnly>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : gridSettings?.viewMode === "carousel" ? (
                        /* ===== CAROUSEL VIEW ===== */
                        <CustomBox
                          className={NAV_SCOPE}
                          style={{ position: "relative", width: "100%" }}
                        >
                          <style>{CAROUSEL_PREVIEW_CSS}</style>
                          <CustomBox
                            id="multi-carousel-track"
                            className={`svp-cs-${carouselStyle} svp-nav-track`}
                            onScroll={(e) => {
                              const track = e.currentTarget;
                              carouselMark(track, carouselStyle);
                              const index = carouselActiveDot(
                                track,
                                carouselStyle,
                                previewGridCols,
                                carouselDots,
                              );
                              markNavDots(track.parentElement, index);
                            }}
                            style={{
                              "--svp-cs-tile": carouselTile,
                              "--svp-cs-gap": `${carouselGap}px`,
                              display: "flex",
                              gap: `${gridSettings?.gap || 16}px`,
                              overflowX: "auto",
                              scrollSnapType: "x mandatory",
                              scrollBehavior: "smooth",
                              WebkitOverflowScrolling: "touch",
                              scrollbarWidth: "none",
                              msOverflowStyle: "none",
                              paddingBottom: "4px",
                            }}
                          >
                            {multiItems.map((item, idx) => (
                              <CustomBox
                                key={`carousel-${idx}-${item.video}-${playerReinitKey}`}
                                style={{
                                  flex: `0 0 ${carouselTile}`,
                                  scrollSnapAlign: "start",
                                  minWidth: 0,
                                }}
                              >
                                {nav.state === "loading" ? (
                                  skeletonLoaderJSX
                                ) : (
                                  <ClientOnly fallback={skeletonLoaderJSX}>
                                    {() => (
                                      <PlyrGridItem
                                        share={tileShare}
                                        fsGroup="preview"
                                        fsLabels={fsNavLabels}
                                        shareLabel={shareLabel}
                                        video={item.video}
                                        poster={item.poster}
                                        borderRadius={`${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`}
                                        options={{
                                          ...previewGridOptions,
                                          autoPlay:
                                            idx === 0 ? autoPlay : false,
                                        }}
                                        overlay={overlay}
                                        watermark={watermark}
                                        columns={gridSettings?.columns}
                                        viewMode={gridSettings?.viewMode}
                                        activeDevice={activeDevice}
                                        {...previewShopProps(item)}
                                        {...gridOpenerProps(idx, item)}
                                        {...cornerProps}
                                        ratio={currentRatioData?.values}
                                      />
                                    )}
                                  </ClientOnly>
                                )}
                              </CustomBox>
                            ))}
                          </CustomBox>
                          {/* Arrows and dots: Grid / Layout → Arrows & dots. */}
                          {carouselDots > 1 &&
                            gridSettings?.slideEffect !== "marquee" && (
                              <CarouselNav
                                nav={gridSettings?.nav}
                                brand={brandColor}
                                count={carouselDots}
                                prevLabel={t("popup.preview.prev")}
                                nextLabel={t("popup.preview.next")}
                                dotLabel={(i) =>
                                  t("popup.preview.count", {
                                    n: i + 1,
                                    total: carouselDots,
                                  })
                                }
                                onPrev={() =>
                                  carouselMove(
                                    document.getElementById(
                                      "multi-carousel-track",
                                    ),
                                    carouselStyle,
                                    previewGridCols,
                                    -1,
                                  )
                                }
                                onNext={() =>
                                  carouselMove(
                                    document.getElementById(
                                      "multi-carousel-track",
                                    ),
                                    carouselStyle,
                                    previewGridCols,
                                    1,
                                  )
                                }
                                onDot={(i) =>
                                  carouselGoTo(
                                    document.getElementById(
                                      "multi-carousel-track",
                                    ),
                                    carouselStyle,
                                    previewGridCols,
                                    i,
                                  )
                                }
                              />
                            )}
                        </CustomBox>
                      ) : (
                        /* ===== SLIDER VIEW =====
                           Drawn as the storefront draws it: the player's
                           width (the container above), one slide per view,
                           the grid's gap between slides (seen as they move
                           and in auto scroll). Mirrors the .slider-view
                           rules in svp-player.js. */
                        <CustomBox
                          className={NAV_SCOPE}
                          style={{
                            position: "relative",
                            width: "100%",
                          }}
                        >
                          <CustomBox
                            id="multi-slider-track"
                            className="svp-nav-track"
                            onScroll={(e) => {
                              const track = e.currentTarget;
                              const index = Math.round(
                                Math.abs(track.scrollLeft) /
                                  (track.offsetWidth + previewGridGap),
                              );
                              markNavDots(track.parentElement, index);
                            }}
                            style={{
                              display: "flex",
                              gap: `${previewGridGap}px`,
                              alignItems: "flex-start",
                              overflowX: "auto",
                              scrollSnapType: "x mandatory",
                              scrollBehavior: "smooth",
                              WebkitOverflowScrolling: "touch",
                              scrollbarWidth: "none",
                              msOverflowStyle: "none",
                              paddingBottom: "4px",
                              width: "100%",
                              maxWidth: "100%",
                            }}
                          >
                            {multiItems.map((item, idx) => (
                              <CustomBox
                                key={`slider-${idx}-${item.video}-${playerReinitKey}`}
                                style={{
                                  flex: "0 0 100%",
                                  scrollSnapAlign: "start",
                                  minWidth: 0,
                                }}
                              >
                                {nav.state === "loading" ? (
                                  skeletonLoaderJSX
                                ) : (
                                  <ClientOnly fallback={skeletonLoaderJSX}>
                                    {() => (
                                      <PlyrGridItem
                                        share={tileShare}
                                        fsGroup="preview"
                                        fsLabels={fsNavLabels}
                                        shareLabel={shareLabel}
                                        video={item.video}
                                        poster={item.poster}
                                        borderRadius={`${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`}
                                        options={{
                                          ...previewGridOptions,
                                          autoPlay:
                                            idx === 0 ? autoPlay : false,
                                        }}
                                        overlay={overlay}
                                        watermark={watermark}
                                        columns={gridSettings?.columns}
                                        viewMode={gridSettings?.viewMode}
                                        activeDevice={activeDevice}
                                        {...previewShopProps(item)}
                                        {...gridOpenerProps(idx, item)}
                                        {...cornerProps}
                                        ratio={currentRatioData?.values}
                                      />
                                    )}
                                  </ClientOnly>
                                )}
                              </CustomBox>
                            ))}
                          </CustomBox>

                          {/* Arrows and dots: Grid / Layout → Arrows & dots. */}
                          {multiItems.length > 1 &&
                            gridSettings?.slideEffect !== "marquee" && (
                              <CarouselNav
                                nav={gridSettings?.nav}
                                brand={brandColor}
                                count={multiItems.length}
                                prevLabel={t("popup.preview.prev")}
                                nextLabel={t("popup.preview.next")}
                                dotLabel={(i) =>
                                  t("popup.preview.count", {
                                    n: i + 1,
                                    total: multiItems.length,
                                  })
                                }
                                onPrev={() => {
                                  const track =
                                    document.getElementById(
                                      "multi-slider-track",
                                    );
                                  if (!track) return;
                                  if (track.scrollLeft <= 0) {
                                    // At the first slide: go to the last.
                                    track.scrollTo({
                                      left:
                                        track.scrollWidth - track.clientWidth,
                                      behavior: "smooth",
                                    });
                                  } else {
                                    track.scrollBy({
                                      left: -track.offsetWidth,
                                      behavior: "smooth",
                                    });
                                  }
                                }}
                                onNext={() => {
                                  const track =
                                    document.getElementById(
                                      "multi-slider-track",
                                    );
                                  if (!track) return;
                                  if (
                                    Math.ceil(
                                      track.scrollLeft + track.clientWidth,
                                    ) >=
                                    track.scrollWidth - 10
                                  ) {
                                    // At the last slide: back to the first.
                                    track.scrollTo({
                                      left: 0,
                                      behavior: "smooth",
                                    });
                                  } else {
                                    track.scrollBy({
                                      left: track.offsetWidth,
                                      behavior: "smooth",
                                    });
                                  }
                                }}
                                onDot={(i) => {
                                  const track =
                                    document.getElementById(
                                      "multi-slider-track",
                                    );
                                  track?.scrollTo({
                                    left:
                                      (track.offsetWidth + previewGridGap) * i,
                                    behavior: "smooth",
                                  });
                                }}
                              />
                            )}
                        </CustomBox>
                      )}
                    </CustomBox>
                  ) : (
                    <>
                      {!isVideoReady || nav.state == "loading" ? (
                        <CustomBox
                          style={{
                            width:
                              currentDimensionsData.values[1] +
                              currentDimensionsData.unit,
                            aspectRatio:
                              currentRatioData.values[0] +
                              "/" +
                              currentRatioData.values[1],
                            maxWidth: "calc(100% - 20%)",
                            margin: `${currentMarginData.values[0]}${currentMarginData.unit} ${currentMarginData.values[1]}${currentMarginData.unit} ${currentMarginData.values[2]}${currentMarginData.unit} ${currentMarginData.values[3]}${currentMarginData.unit}`,
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          {skeletonLoaderJSX}
                        </CustomBox>
                      ) : null}
                      {/* Not keyed: only the inner player remounts on a
                          rebuild, so the frame keeps its size and position. */}
                      <CustomBox
                        className={`starVideoPlayer${gridOpener ? " ppv-opener" : ""}`}
                        style={{
                          // A visible-overflow box with aspect-ratio grows to
                          // fit taller content, so the raw <video>/<iframe>
                          // shown for a moment before Plyr wraps it made the
                          // preview jump. Hidden overflow pins the ratio.
                          overflow: "hidden",
                          minHeight: 0,
                          width:
                            currentDimensionsData.values[1] +
                            currentDimensionsData.unit,
                          aspectRatio:
                            currentRatioData.values[0] +
                            "/" +
                            currentRatioData.values[1],
                          maxWidth: "calc(100% - 20%)",
                          position: "relative",
                          display:
                            isVideoReady && nav.state != "loading"
                              ? "block"
                              : "none",
                          padding: `${currentPaddingData.values[0]}${currentPaddingData.unit} ${currentPaddingData.values[1]}${currentPaddingData.unit} ${currentPaddingData.values[2]}${currentPaddingData.unit} ${currentPaddingData.values[3]}${currentPaddingData.unit}`,
                          margin: `${currentMarginData.values[0]}${currentMarginData.unit} ${currentMarginData.values[1]}${currentMarginData.unit} ${currentMarginData.values[2]}${currentMarginData.unit} ${currentMarginData.values[3]}${currentMarginData.unit}`,
                          borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                        }}
                      >
                        {instagramShortcode(url) ? (
                          // Instagram: the video of the official embed. Plyr
                          // controls don't apply to it.
                          <InstagramVideo
                            key={`instagram-${instagramShortcode(url)}-${playerReinitKey}`}
                            code={instagramShortcode(url)}
                            poster={poster}
                            title={title || "Instagram"}
                            style={{
                              borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                            }}
                          />
                        ) : tiktokVideoId(url) ? (
                          // TikTok: Plyr over TikTok's official player, which
                          // svpTikTokPlyr adds in the build effect above.
                          <CustomBox
                            key={`tiktok-${playerRebuildKey}`}
                            style={{
                              overflow: "hidden",
                              width: "100%",
                              height: "100%",
                              borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                            }}
                          >
                            <video
                              playsInline
                              ref={playerRef}
                              data-poster={poster || ""}
                            />
                          </CustomBox>
                        ) : videoType == "youtube" ||
                        videoType == "vimeo" ||
                        url?.startsWith("https://youtu") ||
                        url?.startsWith("https://vimeo") ||
                        url?.startsWith("https://www.youtube") ||
                        url?.startsWith("https://player.vimeo.com/video") ? (
                          <>
                            <CustomBox
                              key={`yt-vimeo-${playerRebuildKey}`}
                              className="plyr__video-embed"
                              id="player"
                              ref={playerRef}
                              data-poster={poster || ""}
                              style={{
                                overflow: "hidden",
                                width: "100%",
                                height: "100%",
                                borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                                aspectRatio:
                                  currentRatioData.values[0] +
                                  "/" +
                                  currentRatioData.values[1],
                              }}
                            >
                              <iframe
                                /* No `origin=` param. It used to say
                                   `origin=https://admin.shopify.com`, which is
                                   the TOP frame — this document's real origin
                                   is the app's own host. YouTube cross-checks
                                   that value against the actual embedder and
                                   refuses to start the player when they
                                   disagree ("Error 153"). Omitting it is
                                   supported; the YT IFrame API works it out. */
                                src={`https://${videoType == "youtube" || url?.startsWith("https://www.youtu") || url?.startsWith("https://youtu") ? "www.youtube.com/embed" : "player.vimeo.com/video"}/${url?.split("/")[4] || url?.split("/")[3]}?iv_load_policy=3&modestbranding=1&playsinline=1&showinfo=0&rel=0&enablejsapi=1`}
                                allowtransparency="true"
                                /* Only covers the moment before Plyr swaps this
                                   element out — the player Plyr ends up with is
                                   built by the YT API and takes no such
                                   attribute, so it relies on the document-level
                                   meta in app/root.jsx instead. */
                                referrerPolicy="strict-origin-when-cross-origin"
                                style={{
                                  display: "block",
                                  width: "100%",
                                  height: "100%",
                                  border: 0,
                                }}
                              ></iframe>
                            </CustomBox>
                          </>
                        ) : (
                          <CustomBox
                            key={`html5-${playerRebuildKey}`}
                            style={{
                              overflow: "hidden",
                              width: "100%",
                              height: "100%",
                              borderRadius: `${currentRoundData.values[0]}${currentRoundData.unit} ${currentRoundData.values[1]}${currentRoundData.unit} ${currentRoundData.values[2]}${currentRoundData.unit} ${currentRoundData.values[3]}${currentRoundData.unit}`,
                              aspectRatio:
                                currentRatioData.values[0] +
                                "/" +
                                currentRatioData.values[1],
                            }}
                          >
                            <video
                              id="player-html5"
                              playsInline
                              ref={playerRef}
                              poster={poster || ""}
                              style={{
                                display: "block",
                                width: "100%",
                                height: "100%",
                              }}
                            >
                              <source src={url} type="video/mp4" />
                              {isPremium &&
                                previewCaptionTracks.map((tr, i) => (
                                  <track
                                    key={`${tr.srclang}-${i}`}
                                    kind="captions"
                                    label={tr.label}
                                    srcLang={tr.srclang}
                                    src={tr.src}
                                    default={tr.default}
                                  />
                                ))}
                            </video>
                          </CustomBox>
                        )}
                        {/* Lightbox: the player stays as it is and a click
                            on it opens the video in the lightbox, as on the
                            store (svpPopupGridOpener). */}
                        {gridOpener && (
                          <button
                            type="button"
                            className="ppv-single-open"
                            aria-haspopup="dialog"
                            aria-label={t("popup.preview.play")}
                            onClick={(e) => {
                              try {
                                player?.pause?.();
                              } catch {
                                // not ready
                              }
                              openGridPopup(0, e.currentTarget);
                            }}
                          />
                        )}
                      </CustomBox>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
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
          uploadedFile={uploadedFile}
          fileUpload={fileUpload}
          filteredFiles={videoFiles}
          // filteredFiles={filteredFiles.filter(
          //   (file) =>
          //     file?.node?.mimeType?.includes("video") === true ||
          //     file.node.mediaContentType === "EXTERNAL_VIDEO" ||
          //     file.node.mediaContentType === "VIDEO",
          // )}
          selectedFiles={selectedFiles}
          toggleFileSelection={toggleFileSelection}
          addUrlModalActive={addUrlModalActive}
          confirmNewURL={confirmNewURL}
          newUrl={newUrl}
          setNewUrl={setNewUrl}
          toastMarkup={toastMarkup}
          isLoading={isLoading}
          setPreview={setPreview}
          actionData={actionData}
          files={videoFiles}
          uploadedAndSelectedFile={uploadedAndSelectedFile}
          setUploadedAndSelectedFile={setUploadedAndSelectedFile}
          loadNextPage={loadNextPage}
          loadPrevPage={loadPrevPage}
          pageInfo={videoPageInfo}
          uploadProgress={uploadProgress}
        />
        <ClientOnly fallback={null}>
          {() => (
            <ImgUploadModal
              inputValues={inputValues}
              setInputValues={setInputValues}
              isHiddenUploadOption={isHiddenUploadOption}
              setAddUrlModalActive={setAddUrlModalActive}
              options={options}
              handleSelectChange={handleSelectChange}
              isGridView={isGridView}
              previewImg={previewImg}
              handleScroll={handleScroll}
              handleDropZoneDrop={handleImageDrop}
              isUploading={isUploading}
              uploadedFile={uploadedFile}
              fileUpload={imgUpload}
              filteredFiles={imageFiles}
              selectedImgs={selectedImgs}
              toggleImgSelection={toggleImgSelection}
              addPosterModalActive={addPosterModalActive}
              setAddPosterModalActive={setAddPosterModalActive}
              addOverlayLogoModalActive={addOverlayLogoModalActive}
              setAddOverlayLogoModalActive={setAddOverlayLogoModalActive}
              confirmNewURL={confirmNewURL}
              newUrl={newUrl}
              setNewUrl={setNewUrl}
              toastMarkup={toastMarkup}
              isLoading={isLoading}
              setPreviewImg={setPreviewImg}
              actionData={actionData}
              files={imageFiles}
              uploadedAndSelectedImg={uploadedAndSelectedImg}
              setUploadedAndSelectedImg={setUploadedAndSelectedImg}
              uploadedAndSelectedLogo={uploadedAndSelectedLogo}
              setUploadedAndSelectedLogo={setUploadedAndSelectedLogo}
              uploadImage={uploadImage}
              loaderData={loaderData}
              loadNextPage={loadNextPage}
              loadPrevPage={loadPrevPage}
              pageInfo={imagePageInfo}
              uploadProgress={uploadProgress}
            />
          )}
        </ClientOnly>
        <ClientOnly fallback={null}>
          {() => (
            <SubtitleModal
              existingTracks={captions?.tracks || []}
              onInsert={insertCaptionTracks}
              locale={locale}
            />
          )}
        </ClientOnly>
      </Frame>
    </Box>
  );
};

export default Customize;
