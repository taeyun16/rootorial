import { Children, type ReactNode } from "react";

/** Lesson strings mark commands and values with backticks; draw those spans as code instead of showing the marks. */
export function withInlineCode(text: string): ReactNode {
  const parts = text.split("`");
  if (parts.length < 3 || parts.length % 2 === 0) return text;
  const pieces: ReactNode[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    pieces.push(index % 2 === 1 ? <code>{parts[index]}</code> : parts[index]);
  }
  // Children.toArray keys each piece by its position, which is the identity of a split string.
  return Children.toArray(pieces);
}
