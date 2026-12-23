/**
 * BannerPreview — the "On your store" preview of a video banner.
 *
 * Drawn inside the customizer's device frame as a store page with the banner
 * on it, the way svpBannerMount in svp-player.js draws it: the video muted
 * and looping behind the text, the shoppable product cards under the text and
 * the sound button in the corner. The cards use the storefront's markup and
 * stylesheet in the chosen card style, with the product details cached on
 * each tag; the storefront reads them live from the theme.
 */
import { useEffect, useRef, useState } from "react";
import { useT } from "../../i18n";
import { videoSource, youTubeId, vimeoId, fallbackPoster } from "../../utils/popupSettings";
import { tagsForItem } from "../../utils/shoppable";
import { SHOP_CSS } from "../ShoppableSettings/shopCss";

// Mirrors svpBannerInjectCss (storefront). Scoped under .bnp so nothing
// leaks into the admin.
const BANNER_CSS = `
.bnp-wrap{padding:16px 20px}
.bnp,.bnp *{box-sizing:border-box}
.bnp{position:relative;width:100%;height:var(--bn-h);border-radius:var(--bn-r);background:#111;color:var(--bn-fg);isolation:isolate;display:flex;align-items:center}
.bnp-ratio.bnp{height:auto;aspect-ratio:var(--bn-ar)}
.bnp-media{position:absolute;inset:0;z-index:0;overflow:hidden;border-radius:inherit;pointer-events:none;background:#111 center/cover no-repeat}
.bnp-media video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.bnp-media iframe{position:absolute;top:50%;left:50%;width:var(--bn-ifw);height:var(--bn-ifh);transform:translate(-50%,-50%);border:0;pointer-events:none}
.bnp-shade{position:absolute;inset:0;z-index:1;border-radius:inherit;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,var(--bn-ov)) 0%,rgba(0,0,0,calc(var(--bn-ov) * .5)) 45%,rgba(0,0,0,0) 75%)}
.bnp-a-right .bnp-shade{background:linear-gradient(270deg,rgba(0,0,0,var(--bn-ov)) 0%,rgba(0,0,0,calc(var(--bn-ov) * .5)) 45%,rgba(0,0,0,0) 75%)}
.bnp-a-center .bnp-shade{background:rgba(0,0,0,var(--bn-ov))}
.bnp-content{position:relative;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:10px;width:min(520px,100%);padding:40px 56px;text-align:left}
.bnp-a-right .bnp-content{margin-left:auto;align-items:flex-end;text-align:right}
.bnp-a-center .bnp-content{margin:0 auto;align-items:center;text-align:center;width:min(640px,100%)}
.bnp-eyebrow{margin:0;font-size:12px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;line-height:1.4;opacity:.9}
.bnp-title{margin:0;font-size:32px;font-weight:700;line-height:1.15;text-shadow:0 1px 12px rgba(0,0,0,.25)}
.bnp-body{margin:0;font-size:15px;line-height:1.5;opacity:.95}
.bnp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:6px;padding:0 22px;border-radius:999px;background:var(--bn-bbg);color:var(--bn-bfg);font-size:14px;font-weight:600;text-decoration:none}
.bnp-shop{position:relative;width:min(328px,100%);margin-top:8px}
.bnp-a-right .bnp-shop{align-self:flex-end}
.bnp-shop .svp-shop{position:relative;inset:auto;z-index:auto}
.bnp-shop .svp-shop-cards{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:100%;flex-direction:column;overflow:visible;scroll-snap-type:none}
.bnp-shop .svp-shop:not(.svp-shop-full) .svp-shop-cards{align-items:flex-start;top:auto!important;bottom:auto!important;left:auto!important;right:auto!important;transform:none}
.bnp-shop .svp-shop-st-card:not(.svp-shop-full) .svp-shop-card,.bnp-shop .svp-shop-st-bar:not(.svp-shop-full) .svp-shop-card{width:100%}
.bnp-shop .svp-shop-st-card:not(.svp-shop-full) .svp-shop-card-title{max-width:none}
.bnp-shop .svp-shop-card-text{text-align:left}
.bnp-ctrl{position:absolute;z-index:3;display:flex;gap:8px}
.bnp-cp-top-right{top:16px;right:16px}.bnp-cp-top-left{top:16px;left:16px}
.bnp-cp-bottom-right{bottom:16px;right:16px}.bnp-cp-bottom-left{bottom:16px;left:16px}
.bnp-cbtn{all:unset;box-sizing:border-box;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer}
.bnp-ct-light .bnp-cbtn{background:rgba(255,255,255,.9);color:#111;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.bnp-ct-dark .bnp-cbtn{background:rgba(0,0,0,.45);color:#fff;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.bnp-cbtn svg{width:18px;height:18px;fill:currentColor}
.bnp-empty{position:relative;z-index:2;opacity:.6;font-size:13px}
.bnp-m.bnp{align-items:flex-end}
.bnp-m .bnp-shade{background:linear-gradient(0deg,rgba(0,0,0,calc(var(--bn-ov) + .2)) 0%,rgba(0,0,0,0) 70%)}
.bnp-m .bnp-content{width:100%;padding:24px 20px 28px}
.bnp-m .bnp-title{font-size:24px}
.bnp-t .bnp-content{padding:32px 40px}
.bnp-t .bnp-title{font-size:28px}
.ppv-dev-mobile .bnp-wrap{padding:12px}
`;

// The storefront's sound icons (SVP_PP_ICON.sound / .muted).
const ICON_SOUND = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L7 9H4c-.55 0-1 .45-1 1zm13.5 2A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 4.45v.2c0 .38.25.71.6.85C17.18 6.53 19 9.06 19 12s-1.82 5.47-4.4 6.5c-.36.14-.6.47-.6.85v.2c0 .63.63 1.07 1.21.85C18.6 19.11 21 15.84 21 12s-2.4-7.11-5.79-8.4c-.58-.23-1.21.22-1.21.85z" />
  </svg>
);
const ICON_MUTED = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.63 3.63a.996.996 0 0 0 0 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34a.996.996 0 1 0 1.41-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0zM19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-3.83-2.4-7.11-5.78-8.4-.59-.23-1.22.23-1.22.86v.19c0 .38.25.71.61.85C17.18 6.54 19 9.06 19 12zm-8.71-6.29-.17.17L12 7.76V6.41c0-.89-1.08-1.33-1.71-.7zM16.5 12A4.5 4.5 0 0 0 14 7.97v1.79l2.48 2.48c.01-.08.02-.16.02-.24z" />
  </svg>
);

const icon = (d) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON_PLAY = icon("M8 5v14l11-7z");
const ICON_PLUS = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const ICON_PAUSE = icon("M7 5h3.5v14H7zM13.5 5H17v14h-3.5z");
const ICON_FS = icon("M6 14c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-2c0-.55-.45-1-1-1zm0-4c.55 0 1-.45 1-1V7h2c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1zm11 7h-2c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1s-1 .45-1 1v2zM14 6c0 .55.45 1 1 1h2v2c0 .55.45 1 1 1s1-.45 1-1V6c0-.55-.45-1-1-1h-3c-.55 0-1 .45-1 1z");

/**
 * @param {object} props.banner     full banner settings
 * @param {object} props.video      { url, videoType, poster, title }
 * @param {object} props.shoppable  full shoppable settings
 * @param {string} props.device     "desktop" | "tablet" | "mobile"
 * @param {object} props.ratio      the player's video ratio per device
 *   ({ devices: { desktop: { values: [w, h] }, … } }, Advanced)
 */
export default function BannerPreview({ banner, video, shoppable, device = "desktop", ratio }) {
  const t = useT("customize");
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef(null);
  const boxRef = useRef(null);
  const [box, setBox] = useState({ w: 800, h: 450 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver !== "function") return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
  }, [paused]);

  const url = video?.url || "";
  const src = url ? videoSource(url, video?.videoType) : "";
  const poster = video?.poster || fallbackPoster(url, video?.videoType);
  let media = null;
  if (src === "file") {
    media = (
      <video
        ref={videoRef}
        src={url}
        poster={poster || undefined}
        autoPlay
        muted
        loop
        playsInline
      />
    );
  } else if ((src === "youtube" || src === "shorts") && youTubeId(url)) {
    const id = youTubeId(url);
    media = (
      <iframe
        title={video?.title || "video"}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=${muted ? 1 : 0}&loop=1&playlist=${id}&controls=0&modestbranding=1&playsinline=1&rel=0`}
        allow="autoplay; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  } else if (src === "vimeo" && vimeoId(url)) {
    media = (
      <iframe
        title={video?.title || "video"}
        src={`https://player.vimeo.com/video/${vimeoId(url)}?autoplay=1&loop=1&muted=${muted ? 1 : 0}&controls=0&title=0&byline=0&portrait=0`}
        allow="autoplay; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  const cards =
    banner.showProducts && shoppable?.enabled
      ? tagsForItem(shoppable, "").filter((tag) => tag.title)
      : [];
  const phone = device === "mobile";
  const height = phone ? banner.mobileHeight : banner.height;
  const rv = ratio?.devices?.[device]?.values || ratio?.devices?.desktop?.values || [];
  const clampRatio = (v, d) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 1 ? Math.min(100, n) : d;
  };
  const aspect = `${clampRatio(rv[0], 16)} / ${clampRatio(rv[1], 9)}`;
  const c = banner.controls;
  const empty = !banner.eyebrow && !banner.title && !banner.body && !cards.length;

  return (
    <div className={`ppv-stage ppv-dev-${device}`}>
      <style>{SHOP_CSS + BANNER_CSS}</style>
      <div className="ppv-page">
        <div className="ppv-header" aria-hidden="true">
          <span className="ppv-logo" />
          <span className="ppv-nav">
            <i />
            <i />
            <i />
          </span>
        </div>
        <div className="bnp-wrap">
          <div
            ref={boxRef}
            className={`bnp bnp-a-${banner.align}${banner.size === "ratio" ? " bnp-ratio" : ""}${phone ? " bnp-m" : device === "tablet" ? " bnp-t" : ""}`}
            style={{
              "--bn-h": `${height}px`,
              "--bn-ar": aspect,
              "--bn-r": `${banner.radius}px`,
              "--bn-ov": String(banner.overlay / 100),
              "--bn-fg": banner.textColor,
              "--bn-bbg": banner.button.bg,
              "--bn-bfg": banner.button.color,
              // Mirrors the storefront: the 16:9 picture covering the banner,
              // in an iframe twice its height (the provider's title bar and
              // logo fall outside the banner).
              "--bn-ifw": `${Math.ceil(Math.max(box.w, (box.h * 16) / 9))}px`,
              "--bn-ifh": `${Math.ceil(Math.max(box.w, (box.h * 16) / 9) * 1.125)}px`,
            }}
          >
            <div
              className="bnp-media"
              style={poster ? { backgroundImage: `url("${poster}")` } : undefined}
            >
              {media}
            </div>
            <div className="bnp-shade" />
            <div className="bnp-content">
              {empty && <p className="bnp-empty">{t("banner.preview.empty")}</p>}
              {banner.eyebrow && <p className="bnp-eyebrow">{banner.eyebrow}</p>}
              {banner.title && <h2 className="bnp-title">{banner.title}</h2>}
              {banner.body && <p className="bnp-body">{banner.body}</p>}
              {banner.button.text && banner.button.url && (
                <a className="bnp-btn" href={banner.button.url} onClick={(e) => e.preventDefault()}>
                  {banner.button.text}
                </a>
              )}
              {cards.length > 0 && (
                // The storefront's own card markup and styles (svpShopAttach),
                // in the card style picked in Shoppable video. Like the store:
                // always cards, stacked under the text whatever the position.
                <div className="bnp-shop">
                  <div
                    className={`svp-shop svp-shop-l-card svp-shop-pos-bottom-left svp-shop-st-${shoppable.cardStyle || "card"} svp-shop-bare${cards.length > 1 ? " svp-shop-many" : ""}`}
                    style={{
                      "--svp-shop-accent": shoppable.accent,
                      "--svp-shop-accent-text": shoppable.accentText,
                    }}
                  >
                    <div className="svp-shop-cards">
                      {cards.map((tag) => (
                        <div key={tag.id} className="svp-shop-card svp-shop-in">
                          <span className="svp-shop-card-main">
                            {tag.image ? <img src={tag.image} alt="" /> : <span className="svp-shop-card-noimg" />}
                            <span className="svp-shop-card-text">
                              <span className="svp-shop-card-title">{tag.title}</span>
                              <span className="svp-shop-card-price">{tag.price}</span>
                            </span>
                          </span>
                          <span className="svp-shop-card-add">
                            {ICON_PLUS}
                            <span className="svp-shop-card-add-t">{t("shoppable.preview.add")}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            {(c.play || c.sound || c.fullscreen) && (
              <div className={`bnp-ctrl bnp-cp-${c.position} bnp-ct-${c.theme}`}>
                {c.play && (
                  <button
                    type="button"
                    className="bnp-cbtn"
                    aria-label={paused ? t("banner.preview.play") : t("banner.preview.pause")}
                    onClick={() => setPaused((p) => !p)}
                  >
                    {paused ? ICON_PLAY : ICON_PAUSE}
                  </button>
                )}
                {c.sound && (
                  <button
                    type="button"
                    className="bnp-cbtn"
                    aria-label={muted ? t("banner.preview.unmute") : t("banner.preview.mute")}
                    aria-pressed={!muted}
                    onClick={() => setMuted((m) => !m)}
                  >
                    {muted ? ICON_MUTED : ICON_SOUND}
                  </button>
                )}
                {c.fullscreen && (
                  <button
                    type="button"
                    className="bnp-cbtn"
                    aria-label={t("banner.preview.fullscreen")}
                    onClick={() => {
                      const v = videoRef.current;
                      if (v?.requestFullscreen) {
                        setMuted(false);
                        setPaused(false);
                        v.requestFullscreen().catch(() => {});
                      }
                    }}
                  >
                    {ICON_FS}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="ppv-body" aria-hidden="true">
          <div className="ppv-lines">
            <span style={{ width: "92%" }} />
            <span style={{ width: "88%" }} />
            <span style={{ width: "60%" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
