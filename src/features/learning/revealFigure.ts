/**
 * After a check, bring the figure back when the button that ran it sits a screen below.
 * It waits for the next frame, because the result makes the figure taller and callers run before it is drawn.
 */
export function revealFigure(figure: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (!figure?.isConnected) return;
    const { top, bottom, height } = figure.getBoundingClientRect();
    if (top >= 0 && bottom <= window.innerHeight) return;
    const fits = height <= window.innerHeight;
    // A figure taller than the screen cannot be shown whole, so one that already starts high enough stays put.
    if (!fits && top >= 0 && top < window.innerHeight * 0.4) return;
    // Under the sticky header a tall figure would lose its last line, the verdict: align its end instead.
    const header = Number.parseFloat(getComputedStyle(figure).scrollMarginTop) || 0;
    const block = fits && (top >= 0 || header + height > window.innerHeight) ? "end" : "start";
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    figure.scrollIntoView({ block, behavior: still ? "instant" : "smooth" });
  });
}
