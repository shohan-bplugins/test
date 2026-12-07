import { navCss, navIconPaths, normalizeNav } from "../../utils/popupSettings";

/**
 * The arrows and dots of the customizer's carousel / slider preview, drawn
 * from gridSettings.nav with the same stylesheet the store uses (navCss in
 * utils/popupSettings.js, svpNavCss in svp-player.js). Render it inside the
 * preview's relative box that has NAV_SCOPE as a class; the track in it
 * takes the class "svp-nav-track".
 */
export const NAV_SCOPE = "svp-nav-pv";

/** Mark the active dot (and those before it, for the progress bar). */
export function markNavDots(root, active) {
  const dotsEl = root?.querySelector?.(".svp-nav-dots");
  if (!dotsEl) return;
  const dots = dotsEl.querySelectorAll(".svp-nav-dot");
  dots.forEach((d, i) => {
    d.classList.toggle("active", i === active);
    d.classList.toggle("is-done", i < active);
    d.setAttribute("aria-current", i === active ? "true" : "false");
  });
  const count = dotsEl.querySelector(".svp-nav-count");
  if (count && dots.length) count.textContent = `${Math.min(dots.length, active + 1)} / ${dots.length}`;
}

const Arrow = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default function CarouselNav({
  nav,
  brand,
  count = 0,
  prevLabel,
  nextLabel,
  dotLabel,
  onPrev,
  onNext,
  onDot,
}) {
  const n = normalizeNav(nav);
  const [prevPath, nextPath] = navIconPaths(n.arrowIcon);
  return (
    <>
      <style>{navCss(`.${NAV_SCOPE}`, n, brand)}</style>
      <button type="button" className="svp-nav-arrow svp-nav-prev" aria-label={prevLabel} onClick={onPrev}>
        <Arrow d={prevPath} />
      </button>
      <button type="button" className="svp-nav-arrow svp-nav-next" aria-label={nextLabel} onClick={onNext}>
        <Arrow d={nextPath} />
      </button>
      <div className="svp-nav-dots">
        {Array.from({ length: count }).map((_, i) => (
          <button
            key={i}
            type="button"
            className={`svp-nav-dot${i === 0 ? " active" : ""}`}
            aria-label={dotLabel?.(i)}
            aria-current={i === 0 ? "true" : "false"}
            onClick={() => onDot?.(i)}
          />
        ))}
        <span className="svp-nav-count" aria-hidden="true">
          {count ? `1 / ${count}` : ""}
        </span>
      </div>
    </>
  );
}
