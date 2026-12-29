import { useEffect, useRef, useState } from "react";
import { safeUrl } from "../../utils/sanitize";
import {
  INSTAGRAM_START_MS,
  clockTime,
  instagramCoverHtml,
  instagramCrop,
  instagramEmbedHeight,
  instagramEmbedUrl,
  instagramLengthUrl,
  instagramPlayBar,
  instagramProbe,
  instagramTaps,
  instagramUnderCover,
  isInstagramCover,
} from "../../utils/instagram";

// Which controls to show: those in `controls` (Plyr's names), or every one,
// when the editor hides those turned off with CSS. "bare" (a tile that opens
// the popup) has no bar.
const shown = (controls, bare) => {
  const on = (name) => !Array.isArray(controls) || controls.includes(name);
  return {
    button: on("play-large"),
    play: !bare && on("play"),
    progress: !bare && on("progress"),
    currentTime: !bare && on("current-time"),
    duration: !bare && on("duration"),
    fullscreen: !bare && on("fullscreen"),
  };
};

/**
 * An Instagram video in Instagram's official embed, showing only the video
 * (see instagramCrop). With a poster it looks like the other players until it
 * plays: the poster and our large play button lie over Instagram's, and
 * clicks go through them. Fills its parent; svpInstagramMount on the store.
 */
export default function InstagramVideo({ code, title = "Instagram", poster, bare = false, controls, style, onLoad }) {
  // Fixed for the life of the component: callers remount it with a key.
  const [show] = useState(() => shown(controls, bare));
  const [cover] = useState(() => ({ __html: instagramCoverHtml(show) }));
  const box = useRef(null);
  const frame = useRef(null);
  const bar = useRef(null);
  const playBar = useRef(null);
  const [seconds, setSeconds] = useState(0);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [real, setReal] = useState(0);
  const [size, setSize] = useState([0, 0]);
  const [embed, setEmbed] = useState({ width: 600, area: undefined });

  useEffect(() => {
    // The media modal renders in its own iframe: use that window.
    const win = box.current.ownerDocument.defaultView;
    const measure = () => setSize([box.current?.clientWidth || 0, box.current?.clientHeight || 0]);
    const probe = instagramProbe((width, area) => setEmbed({ width, area }));
    const onMessage = (e) => {
      const h = instagramEmbedHeight(e, frame.current);
      if (h) probe.heard(h);
    };
    measure();
    const observer = new win.ResizeObserver(measure);
    observer.observe(box.current);
    win.addEventListener("message", onMessage);
    // A click into the embed is the only sign that it plays or pauses.
    let start = 0;
    const live = bare
      ? null
      : instagramPlayBar(box.current, {
          show,
          replay: () => {
            frame.current.src = instagramEmbedUrl(code);
            live.reset();
            win.clearTimeout(start);
            start = 0;
            setPlaying(false);
          },
        });
    playBar.current = live;
    setCanFullscreen(!!live?.canFullscreen);
    const taps = instagramTaps(frame.current);
    const check = () => {
      if (win.document.activeElement !== frame.current) return;
      const seen = taps.seen();
      if (live && seen === "tap") live.tap();
      if (!start && seen && seen !== "miss") start = win.setTimeout(() => setPlaying(true), INSTAGRAM_START_MS);
    };
    const onBlur = () => win.setTimeout(check, 0);
    win.addEventListener("blur", onBlur);
    const watch = win.setInterval(check, 250);
    return () => {
      win.clearInterval(watch);
      win.clearTimeout(start);
      win.removeEventListener("blur", onBlur);
      taps.destroy();
      live?.destroy();
      playBar.current = null;
      probe.stop();
      observer.disconnect();
      win.removeEventListener("message", onMessage);
    };
  }, [code, bare, show]);

  // Our own covers have the video's real shape.
  useEffect(() => {
    setReal(0);
    if (!isInstagramCover(poster)) return undefined;
    const img = new Image();
    img.onload = () => setReal(img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0);
    img.src = poster;
    return () => {
      img.onload = null;
    };
  }, [poster]);

  useEffect(() => {
    let live = true;
    setSeconds(0);
    const url = instagramLengthUrl(poster, code);
    if (url) {
      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => live && setSeconds(Number(body?.seconds) || 0))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [poster, code]);

  // The markup is static, so the length is written into it.
  useEffect(() => {
    const time = bar.current?.querySelector(".plyr__time--duration");
    if (!time) return;
    time.textContent = seconds ? clockTime(seconds) : "";
    time.style.display = seconds ? "" : "none";
  });

  const crop = instagramCrop(size[0], size[1], embed.width, embed.area, real);
  const covered = !!poster && !!crop && !playing;
  useEffect(() => playBar.current?.length(seconds), [seconds, code, bare]);
  // After every render: under the cover it stays hidden.
  useEffect(() => playBar.current?.place(crop && !covered ? crop.clip : null, size[0]));

  const onBarClick = (e) => {
    if (e.target.closest?.('[data-plyr="fullscreen"]')) playBar.current?.fullscreen();
  };

  const image = poster
    ? {
        backgroundImage: `url("${safeUrl(poster)}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : null;
  // Where the embed lies: under the whole cover, or showing the video.
  const place = covered ? instagramUnderCover(size[0], size[1], embed.width, embed.area) : crop;
  const { scale, ...frameBox } = place?.frame || { left: 0, top: 0, width: "100%", height: "100%", scale: 1 };
  return (
    <div
      ref={box}
      style={{ position: "relative", overflow: "hidden", width: "100%", height: "100%", background: "#000", isolation: "isolate", ...style }}
    >
      {image ? (
        // Covers the embed until it plays. The embed itself must stay opaque:
        // Chrome loses taps on a transparent iframe in a rounded box.
        <div
          style={{
            position: "absolute",
            inset: -24,
            zIndex: covered ? 1 : 0,
            pointerEvents: "none",
            backgroundColor: "#000",
            filter: "blur(18px) brightness(.45)",
            ...image,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          overflow: "hidden",
          ...(place?.clip || { left: 0, top: 0, width: "100%", height: "100%" }),
        }}
      >
        <iframe
          ref={frame}
          src={instagramEmbedUrl(code)}
          title={title}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          scrolling={crop ? "no" : "yes"}
          onLoad={onLoad}
          style={{
            position: "absolute",
            display: "block",
            maxWidth: "none",
            border: 0,
            background: "#000",
            transformOrigin: "0 0",
            transform: `scale(${scale})`,
            ...frameBox,
          }}
        />
      </div>
      {covered ? (
        <div
          className={`svp-ig-cover plyr plyr--full-ui plyr--video${canFullscreen ? " plyr--fullscreen-enabled" : ""}`}
          style={{ position: "absolute", inset: 0, zIndex: 2, minWidth: 0, height: "auto", background: "none", pointerEvents: "none" }}
        >
          <div style={{ position: "absolute", ...crop.clip, ...image }} />
          {/* Fixed markup of ours, shared with the storefront. */}
          <div ref={bar} onClick={onBarClick} dangerouslySetInnerHTML={cover} />
        </div>
      ) : null}
    </div>
  );
}
