import type { ReactNode } from "react";

/** Lesson strings mark commands and values with backticks; draw those spans as code instead of showing the marks. */
export function withInlineCode(text: string): ReactNode {
  const parts = text.split("`");
  if (parts.length < 3 || parts.length % 2 === 0) return text;
  const pieces: ReactNode[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    // A split string's pieces never move, so their position is their identity. Children.toArray did not
    // satisfy React's key check here (the dev build still warned on every chapter that used this helper).
    pieces.push(index % 2 === 1 ? <code key={`code-${index}`}>{parts[index]}</code> : parts[index]);
  }
  return pieces;
}
