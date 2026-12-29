import { useEffect, useRef, useState } from "react";
import ShoppablePreview from "../ShoppableSettings/ShoppablePreview";
import { loadPlyr } from "../../utils/loadPlyr";
import { tileCtrls } from "../../utils/tileControls";
import { CustomBox } from "../../utils/polarisWebComponents";
import { cssValue, escapeHtml, safeUrl } from "../../utils/sanitize";
import { guardOverlay } from "../../utils/overlayGuard";
import { attachSharePreview } from "../ShareSettings/sharePreview";
import { fsNav } from "../../utils/fsNav";
import InstagramVideo from "../InstagramVideo/InstagramVideo";
import { instagramShortcode } from "../../utils/instagram";
import { tiktokVideoId } from "../../utils/tiktok";
import { svpTikTokPlyr } from "../../utils/tiktokPlyr";

/**
 * A single Plyr.io player for use in the multiple-video grid preview.
 *
 * IMPORTANT: The video/iframe element is created imperatively via DOM APIs,
 * NOT rendered via JSX. This prevents the "removeChild" React error that
 * occurs when Plyr modifies the DOM (wrapping <video> inside .plyr) and
 * then React tries to reconcile after a state change (e.g. drag-and-drop reorder).
 */
const PlyrTile = ({
  video,
  poster,
  borderRadius,
  // Social share: the storefront's Share button on each tile.
  share = null,
  shareLabel,
  options = {},
  overlay,
  watermark,
  columns,
  viewMode,
  activeDevice,
  // Grid layouts (masonry, featured, mosaic): `aspectRatio` draws the tile at
  // another shape, `fill` makes it fill the grid area it spans. Either way
  // the video covers the tile rather than letterboxing in it.
  aspectRatio,
  fill = false,
  // The player's video ratio for the device being previewed, [w, h] (Style →
  // Video ratio). Every tile is drawn at it, as on the store (svpRatio).
  ratio,
  // Shoppable video (Pro): this item's product cards / hotspots over the
  // tile, as on the store. `shoppable` is null when the shop can't use it.
  shoppable = null,
  itemId = "",
  shopTag = "",
  onMoveTag,
  // Popup & Lightbox on a grid player: the tile looks as the grid settings
  // draw it, but a click anywhere on it calls onOpen (which opens the video
  // in the popup preview) instead of playing it in place. Its controls are
  // hidden, since they can't be used. Mirrors svpPopupGridOpener in
  // svp-player.js.
  onOpen,
  openLabel = "",
  // Hover / active / all playback: sound and pause buttons in the top-right
  // corner while the video plays (svpTileCtrls on the store).
  cornerControls = false,
  cornerLabels = null,
  // Previous / next arrows in full screen (svpFsNav on the store): tiles
  // sharing an `fsGroup` step through each other in display order.
  // `fsLabels` = { prev, next }.
  fsGroup = "",
  fsLabels = null,
}) => {
  const fsLabelsRef = useRef(fsLabels);
  fsLabelsRef.current = fsLabels;
  const shareLabelRef = useRef(shareLabel);
  shareLabelRef.current = shareLabel;
  const containerRef = useRef(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const opener = typeof onOpen === "function";
  const rw = Number(ratio?.[0]);
  const rh = Number(ratio?.[1]);
  const hasRatio = rw > 0 && rh > 0;
  // Plyr wants whole numbers ("16:9"); 1.91:1 becomes 191:100.
  const plyrRatio = hasRatio
    ? rw % 1 || rh % 1
      ? `${Math.round(rw * 100)}:${Math.round(rh * 100)}`
      : `${rw}:${rh}`
    : "";
  const ownRatio = hasRatio && !aspectRatio && !fill;
  const plyrRef = useRef(null);
  // The live player, for ShoppablePreview to portal into.
  const [player, setPlayer] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Clean up previous content completely
    if (plyrRef.current) {
      try {
        plyrRef.current.destroy();
      } catch (e) {}
      plyrRef.current = null;
    }
    // Clear any leftover DOM from previous render
    container.innerHTML = "";

    if (!video) {
      // Show empty state
      // Raw HTML string, so these are real <div> tags — CustomBox is a React
      // component and the browser would parse it as an unknown inline element,
      // leaving the container looking like an empty black box.
      container.innerHTML = `
        <div style="width:100%;height:100%;display:flex;justify-content:center;align-items:center;">
          <div style="width:48px;height:48px;border-radius:50%;background:#1a8d5a;display:flex;align-items:center;justify-content:center;">
            <svg width="30" height="30" viewBox="0 0 20 20" fill="#fff"><path d="M6.5 3.5v13l11-6.5z"/></svg>
          </div>
        </div>
      `;
      return;
    }

    const isYoutube = video.includes("youtu");
    const isVimeo = video.includes("vimeo.com");
    const isEmbed = isYoutube || isVimeo;
    const tiktokId = tiktokVideoId(video);

    // Create the media element imperatively
    let mediaEl;

    if (isEmbed) {
      // Build embed URL
      let embedSrc = "";
      if (isYoutube) {
        let vid = "";
        if (video.includes("watch?v=")) {
          vid = video.split("v=")[1]?.split("&")[0];
        } else {
          vid = video.split("/").pop();
        }
        // No `origin=` param. It used to say `origin=https://admin.shopify.com`,
        // which is the TOP frame — this document's real origin is the app's own
        // host. YouTube cross-checks that value against the actual embedder and
        // refuses to start the player when they disagree ("Error 153").
        // Omitting it is supported; the YT IFrame API works it out.
        embedSrc = `https://www.youtube.com/embed/${vid}?iv_load_policy=3&modestbranding=1&playsinline=1&showinfo=0&rel=0&enablejsapi=1`;
      } else {
        // Only the id and the unlisted-video hash. The rest of the URL's
        // query (Shopify's embedUrl carries player params) must not reach the
        // iframe: Plyr reads `autoplay` / `loop` from an iframe's src and
        // turns them on over our options, so every Vimeo tile autoplayed
        // even with Autoplay off.
        const m = video.match(/vimeo\.com\/(?:[\w-]+\/)*?(\d+)(?:\/([\da-f]+))?/i);
        const vid = m ? m[1] : video.split("/").pop().split("?")[0];
        const hash = video.match(/[?&]h=([\da-f]+)/i)?.[1] || m?.[2] || "";
        embedSrc = `https://player.vimeo.com/video/${vid}${hash ? `?h=${hash}` : ""}`;
      }

      mediaEl = document.createElement("div");
      mediaEl.className = "plyr__video-embed";
      mediaEl.style.cssText = "width:100%;height:100%;";

      const iframe = document.createElement("iframe");
      iframe.src = embedSrc;
      iframe.setAttribute("allowtransparency", "true");
      iframe.setAttribute(
        "allow",
        "autoplay; encrypted-media; picture-in-picture",
      );
      iframe.setAttribute("allowfullscreen", "true");
      // Only covers the moment before Plyr swaps this element out — the player
      // Plyr ends up with is built by the YT API and takes no such attribute,
      // so it relies on the document-level meta in app/root.jsx instead.
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      mediaEl.appendChild(iframe);
    } else {
      mediaEl = document.createElement("video");
      mediaEl.playsInline = true;
      mediaEl.muted = true;
      if (options.autoPlay || options.autoplay) {
        mediaEl.autoplay = true;
      }

      if (!tiktokId) {
        const source = document.createElement("source");
        source.src = video;
        source.type = "video/mp4";
        mediaEl.appendChild(source);
      }
    }

    container.appendChild(mediaEl);

    // Fetch Plyr if no page has yet, then poll until it's ready and initialize
    loadPlyr().catch(() => {});
    intervalRef.current = setInterval(() => {
      if (typeof window === "undefined" || !window.Plyr) return;

      clearInterval(intervalRef.current);
      intervalRef.current = null;

      const plyrOptions = {
        controls: [
          "play-large",
          "play",
          "progress",
          "current-time",
          "mute",
          "fullscreen",
        ],
        muted: true,
        autoplay: !!(options.autoPlay || options.autoplay),
        loop: { active: false },
        hideControls: false, // Show controls so they are accessible
        clickToPlay: true,
        ...options,
        ...(ownRatio ? { ratio: plyrRatio } : {}),
      };

      if (
        isEmbed &&
        plyrOptions.controls &&
        Array.isArray(plyrOptions.controls)
      ) {
        plyrOptions.controls = plyrOptions.controls.filter(
          (c) => c !== "pip" && c !== "download",
        );
      }

      if (poster && !isEmbed) {
        plyrOptions.poster = poster;
      }

      try {
        const player = tiktokId
          ? svpTikTokPlyr(window.Plyr, mediaEl, plyrOptions, tiktokId)
          : new window.Plyr(mediaEl, plyrOptions);
        plyrRef.current = player;
        // The customize page's carousel playback modes (active / hover)
        // reach the player through its tile.
        container.__svpPlyr = player;
        setPlayer(player);

        if (cornerControls) tileCtrls(player, cornerLabels);

        if (opener) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pgi-open";
          btn.setAttribute("aria-haspopup", "dialog");
          if (openLabel) btn.setAttribute("aria-label", openLabel);
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
              if (player.playing) player.pause();
            } catch (err) {
              /* not ready */
            }
            onOpenRef.current?.(btn);
          });
          // Inside Plyr's box, so product cards (z-index 4) stay above it.
          (player.elements?.container || container).appendChild(btn);
        }

        // Auto pause when scrolled out of view in carousel mode
        if (typeof window !== "undefined" && "IntersectionObserver" in window) {
          const observer = new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (!entry.isIntersecting && player.playing) {
                  player.pause();
                }
              });
            },
            { threshold: 0.2 },
          );
          if (container) observer.observe(container);
        }

        if (poster) {
          player.on("ready", () => {
            setTimeout(() => {
              const posterEl = container.querySelector(".plyr__poster");
              if (posterEl) {
                posterEl.style.backgroundImage = `url(${poster})`;
                posterEl.style.backgroundSize = "cover";
              }
            }, 500);
          });

          player.on("play", () => {});
        } else {
          player.on("ready", () => {});
        }

        player.on("ready", () => {
          if (overlay && overlay.enabled) {
            let overlayImgStyle = "max-width: 70px; max-height: 70px;";
            const isSmall = (columns?.[activeDevice] || 1) > 1;
            if (activeDevice === "mobile" || isSmall) {
              overlayImgStyle = "max-width: 40px; max-height: 40px;";

              if (viewMode == "slider") {
                if (activeDevice === "mobile") {
                  overlayImgStyle = "max-width: 40px; max-height: 40px;";
                } else {
                  overlayImgStyle = "max-width: 70px; max-height: 70px;";
                }
              }
            }
            // Escaped per context so markup in overlay settings shows as text.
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
            const overlayHtml = `
              <div class="h5vp_overlay_wrapper">
                <style>
                  .h5vp_overlay_customize p { padding: 5px 12px; cursor: pointer; color: ${ov.color || "#ffffff"}; font-size: ${ov.fontSize || "16px"}; background-color: ${ov.backgroundColor || "rgba(0, 0, 0, 0.5)"}; border-radius: 3px; opacity: ${ov.opacity || "0.7"}; overflow: hidden; display: block; }
                  .h5vp_overlay_customize a { color: ${ov.color || "#ffffff"}; font-size: ${ov.fontSize || "16px"}; text-decoration: none !important; }
                  .h5vp_overlay_customize p:hover { background-color: ${ov.color || "rgba(255, 255, 255, 0.7)"}; color: ${ov.backgroundColor || "#000000"}; }
                  .h5vp_overlay { position: absolute; z-index: 99; }
                  .h5vp_overlay img { ${overlayImgStyle} width: 100%; height: 100%; object-fit: cover; border-radius: 3px; opacity: ${ov.opacity || "0.7"}; }
                  .h5vp_overlay.bottom_right { bottom: 10px; right: 10px; }
                  .h5vp_overlay.top_right { top: 10px; right: 10px; }
                  .h5vp_overlay.bottom_left { bottom: 10px; left: 10px; }
                  .h5vp_overlay.top_left { top: 10px; left: 10px; }
                </style>
                <div class="h5vp_overlay ${ov.position || "top_right"} h5vp_overlay_customize">
                  ${overlay?.type === "text" ? `<p>${overlay?.url ? `<a href="${ov.url}" rel="noreferrer" target="_blank">${ov.text}</a>` : ov.text}</p>` : overlay?.url ? `<a href="${ov.url}" rel="noreferrer" target="_blank"><img src="${ov.logo}" alt="${ov.text || ""}" /></a>` : `<img src="${ov.logo}" alt="${ov.text || ""}" />`}
                </div>
              </div>`;
            const temp = document.createElement("template");
            temp.innerHTML = overlayHtml.trim();
            container.appendChild(temp.content.firstChild);
            guardOverlay(container);
          }
        });

        // Simple Watermark handling
        if (watermark && watermark.enabled) {
          player.on("ready", () => {
            const wmContent =
              watermark.type === "domain"
                ? "your-shop.myshopify.com"
                : watermark.text || "";
            const wmColor = watermark.color || "#ff0000ff";
            const wmSpan = document.createElement("span");
            wmSpan.innerText = wmContent;
            wmSpan.setAttribute(
              "style",
              `position:absolute; display:block !important; opacity:0; z-index:100; color:${wmColor}; pointer-events:none; transition: opacity 0.5s;`,
            );
            container.appendChild(wmSpan);

            let wmInterval;
            player.on("play", () => {
              wmSpan.style.opacity = "1";
              wmInterval = setInterval(() => {
                wmSpan.style.top = Math.round(Math.random() * 90) + "%";
                wmSpan.style.left = Math.round(Math.random() * 70) + "%";
              }, 2000);
            });
            player.on("pause", () => {
              clearInterval(wmInterval);
              wmSpan.style.opacity = "0";
            });
          });
        }
      } catch (e) {
        console.warn("PlyrGridItem init error:", e);
      }
    }, 100);

    return () => {
      setPlayer(null);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (plyrRef.current) {
        try {
          plyrRef.current.destroy();
        } catch (e) {}
        plyrRef.current = null;
      }
      // Clear the container so React doesn't try to reconcile Plyr's DOM
      if (container) {
        container.innerHTML = "";
        // No longer a player for the full-screen arrows (fsNav) to step to.
        delete container.__svpPlyr;
      }
    };
  }, [
    video,
    poster,
    JSON.stringify(options),
    JSON.stringify(overlay),
    JSON.stringify(watermark),
    activeDevice,
    JSON.stringify(columns),
    opener,
    openLabel,
    cornerControls,
    ownRatio ? plyrRatio : "",
  ]);

  // Social share in the preview, as svpShareAttach adds it to each grid item
  // on the storefront.
  useEffect(() => {
    if (!player || !share) return undefined;
    return attachSharePreview(player, share, (n) =>
      shareLabelRef.current ? shareLabelRef.current(n) : n,
    );
  }, [player, share]);

  // Previous / next in full screen, among the tiles of the same group.
  useEffect(() => {
    if (!player || !fsGroup) return undefined;
    const getList = () =>
      Array.from(document.querySelectorAll(".plyr-grid-container"))
        .filter((el) => el.getAttribute("data-fs-group") === fsGroup)
        .map((el) => el.__svpPlyr)
        .filter(Boolean);
    return fsNav(player, getList, {
      get prev() {
        return fsLabelsRef.current?.prev;
      },
      get next() {
        return fsLabelsRef.current?.next;
      },
    });
  }, [player, fsGroup]);

  return (
    <>
      <style>
        {`
          @keyframes gradientBG {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          .plyr-grid-container {
            position: relative;
            aspect-ratio: 16/9;
            width: 100%;
            /* Corner controls shrink on narrow tiles (as on the store). */
            container-type: inline-size;
            overflow: hidden;
            background: linear-gradient(-45deg, #424242, #1d1d1d, #0b0b0b, #2a2a2a);
            background-size: 400% 400%;
            animation: gradientBG 10s ease infinite;
          }
          /* Ensure Plyr fills the container */
          .plyr-grid-container .plyr { height: 100%; }
          /* A big tile is laid over the grid area it spans (its parent sets
             the size), so the video's own height never feeds the row sizes. */
          .plyr-grid-container.pgi-fill { position: absolute; inset: 0; aspect-ratio: auto; height: auto; }
          .plyr-grid-container.pgi-cover .plyr__video-wrapper {
            aspect-ratio: auto !important; padding-bottom: 0 !important;
            height: 100% !important; width: 100% !important;
          }
          .plyr-grid-container.pgi-cover .plyr__video-embed iframe {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
          }
          .plyr-grid-container.pgi-cover video { width: 100%; height: 100%; object-fit: cover; }
          .plyr-grid-container.pgi-cover .plyr__poster { background-size: cover !important; }
          .plyr-grid-container.pgi-opener .plyr__controls { display: none !important; }
          .plyr-grid-container .pgi-open {
            position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%;
            margin: 0; padding: 0; border: 0; background: transparent; cursor: pointer;
          }
          .plyr-grid-container .pgi-open:focus-visible { outline: 2px solid #005bd3; outline-offset: -2px; }
        `}
      </style>
      <CustomBox
        ref={containerRef}
        data-fs-group={fsGroup || undefined}
        className={`plyr-grid-container${fill ? " pgi-fill" : ""}${fill || aspectRatio ? " pgi-cover" : ""}${opener ? " pgi-opener" : ""}`}
        style={{
          borderRadius,
          ...(aspectRatio && !fill
            ? { aspectRatio }
            : ownRatio
              ? { aspectRatio: `${rw}/${rh}` }
              : {}),
        }}
      />
      {shoppable?.enabled && player && itemId && (
        <ShoppablePreview
          shoppable={shoppable}
          player={player}
          itemId={itemId}
          activeTag={shopTag}
          onMoveTag={onMoveTag}
        />
      )}
    </>
  );
};

/**
 * An Instagram video as a tile: Instagram's own embed, which Plyr can't
 * drive (svpInstagramTile on the store).
 */
const InstagramTile = ({ code, poster, borderRadius, aspectRatio, fill, ratio, options, onOpen, openLabel }) => {
  const controls = options?.controls;
  const own = Number(ratio?.[0]) > 0 && Number(ratio?.[1]) > 0 ? `${ratio[0]}/${ratio[1]}` : "16/9";
  return (
    <div
      style={{
        borderRadius,
        overflow: "hidden",
        ...(fill
          ? { position: "absolute", inset: 0 }
          : { position: "relative", width: "100%", aspectRatio: aspectRatio || own }),
      }}
    >
      <InstagramVideo
        key={String(controls)}
        code={code}
        poster={poster}
        controls={controls}
        bare={typeof onOpen === "function"}
      />
      {typeof onOpen === "function" ? (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={openLabel || "Instagram"}
          onClick={(e) => onOpen(e.currentTarget)}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 3,
            width: "100%",
            border: 0,
            padding: 0,
            background: "transparent",
            cursor: "pointer",
          }}
        />
      ) : null}
    </div>
  );
};

export default function PlyrGridItem(props) {
  const code = instagramShortcode(props.video);
  return code ? <InstagramTile key={code} code={code} {...props} /> : <PlyrTile {...props} />;
}
