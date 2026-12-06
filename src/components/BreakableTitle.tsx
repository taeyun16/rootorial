import { Fragment } from "react";

/**
 * A chapter title that may wrap after a middle dot ("veth·bridge·routing으로 …").
 * Without the break opportunity a long compound is one unbreakable word and gets split mid-word on narrow screens.
 */
export function BreakableTitle({ text }: { text: string }) {
  const parts = text.split("·");
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && <>·<wbr /></>}
        </Fragment>
      ))}
    </>
  );
}
