import { useCallback, useEffect, useRef, useState } from "react";

/** Plays a figure from 0 to 1. Learners who ask for reduced motion go straight to the final state. */
export function usePlayback(duration = 1500) {
  const [progress, setProgress] = useState(1);
  const frame = useRef(0);
  const settle = useCallback(() => { cancelAnimationFrame(frame.current); setProgress(1); }, []);
  const play = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setProgress(1); return; }
    setProgress(0);
    const start = performance.now();
    const step = (now: number) => {
      const next = Math.max(0, Math.min(1, (now - start) / duration));
      setProgress(next);
      if (next < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [duration]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { progress, play, settle };
}
