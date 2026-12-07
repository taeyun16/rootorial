import { Fragment, type ReactNode } from "react";

/** Lesson strings mark commands and values with backticks; draw those spans as code instead of showing the marks. */
export function withInlineCode(text: string): ReactNode {
  const parts = text.split("`");
  if (parts.length < 3 || parts.length % 2 === 0) return text;
  return parts.map((part, index) => index % 2 === 1
    ? <code key={index}>{part}</code>
    : <Fragment key={index}>{part}</Fragment>);
}
