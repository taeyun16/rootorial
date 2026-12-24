/** After a check, bring the figure back when the button that ran it sits a screen below. */
export function revealFigure(figure: HTMLElement | null) {
  if (!figure) return;
  const { top, bottom } = figure.getBoundingClientRect();
  if (top >= 0 && bottom <= window.innerHeight) return;
  if (top >= 0 && top < window.innerHeight * 0.4) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  figure.scrollIntoView({ block: "start", behavior: still ? "instant" : "smooth" });
}
