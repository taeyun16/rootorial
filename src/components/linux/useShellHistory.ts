import { useCallback, useRef, type KeyboardEvent } from "react";

// History is local to one running shell. Save the unfinished line while browsing.
export function useShellHistory() {
  const lines = useRef<string[]>([]);
  const cursor = useRef<number | null>(null);
  const draft = useRef("");

  const leave = useCallback(() => {
    cursor.current = null;
    draft.current = "";
  }, []);

  const remember = useCallback(
    (line: string) => {
      leave();
      if (lines.current.at(-1) !== line) lines.current.push(line);
      if (lines.current.length > 100) lines.current.shift();
    },
    [leave],
  );

  const reset = useCallback(() => {
    leave();
    lines.current = [];
  }, [leave]);

  function recall(event: KeyboardEvent<HTMLInputElement>) {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      event.currentTarget.readOnly ||
      !lines.current.length
    )
      return;
    if (event.key === "ArrowUp") {
      if (cursor.current === null) draft.current = event.currentTarget.value;
      cursor.current = Math.max(0, (cursor.current ?? lines.current.length) - 1);
    } else if (event.key === "ArrowDown" && cursor.current !== null) {
      cursor.current++;
    } else return;
    event.preventDefault();
    if (cursor.current < lines.current.length) return lines.current[cursor.current];
    const value = draft.current;
    leave();
    return value;
  }

  return { leave, remember, reset, recall };
}
