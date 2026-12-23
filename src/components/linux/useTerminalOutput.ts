import { useEffect, useRef } from "react";

export function useTerminalOutput<T extends HTMLElement>(output: string | number) {
  const terminal = useRef<T>(null);
  // A narrower column rewraps the entire boot log. Keep the latest prompt in
  // view unless the learner has deliberately scrolled back to an older line.
  useEffect(() => {
    const node = terminal.current;
    if (!node || !output) return;
    let follow = true;
    const onScroll = () => {
      follow = node.scrollHeight - node.scrollTop - node.clientHeight < 3;
    };
    const reveal = () => {
      if (follow) node.scrollTop = node.scrollHeight;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(node);
    node.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", onScroll);
    };
  }, [output]);
  return terminal;
}
