import { useEffect, useRef, useState } from "react";

/** Measured width of an SVG, so a figure can lay itself out in real pixels and keep its text readable. */
export function useFigureWidth(fallback = 760, minimum = 280) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const figure = ref.current;
    if (!figure) return;
    const observer = new ResizeObserver(() => {
      if (figure.clientWidth) setWidth(Math.max(minimum, figure.clientWidth));
    });
    observer.observe(figure);
    return () => observer.disconnect();
  }, [minimum]);
  return { ref, width };
}
