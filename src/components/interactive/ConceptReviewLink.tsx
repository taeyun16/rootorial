import { useEffect, useState } from "react";

// The destination is part of the lesson, outside the form. Keep the return
// link local to this visit, even when several questions share one section.
export function ConceptReviewLink({ review, returnTo, returnLabel }: {
  review: { href: string; label: string; example?: string };
  returnTo: string;
  returnLabel: string;
}) {
  const [visiting, setVisiting] = useState(false);
  useEffect(() => {
    if (!visiting) return;
    const section = document.getElementById(review.href.slice(1));
    if (!section) return;
    const back = document.createElement("a");
    back.className = "concept-return";
    back.href = returnTo;
    back.textContent = returnLabel;
    let entry: HTMLElement = back;
    if (review.example) {
      const note = document.createElement("div");
      note.className = "prediction-review-note";
      const example = document.createElement("p");
      example.textContent = review.example;
      note.appendChild(example);
      note.appendChild(back);
      entry = note;
    }
    section.insertBefore(entry, section.firstChild);
    // The return control is inserted after native fragment navigation. A late
    // layout change above the review section can put it outside the viewport.
    const frame = requestAnimationFrame(() => {
      if (window.location.hash !== review.href || !entry.isConnected) return;
      const rect = back.getBoundingClientRect();
      const top = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      if (rect.top < top - 1 || rect.bottom > innerHeight) {
        section.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
    const leave = () => setVisiting(false);
    const onHashChange = () => {
      if (window.location.hash === review.href) return;
      // Native fragment navigation scrolls before the example disappears.
      // Removing it changes the height above the field, especially on mobile.
      if (review.example && window.location.hash === returnTo) {
        entry.remove();
        const field = document.getElementById(returnTo.slice(1));
        field?.scrollIntoView({ block: "center", behavior: "instant" });
      }
      leave();
    };
    const onReview = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(".concept-review-link")) leave();
    };
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onReview, true);
    return () => {
      cancelAnimationFrame(frame);
      entry.remove();
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onReview, true);
    };
  }, [visiting, review.href, review.example, returnLabel, returnTo]);

  return <a className="concept-review-link" href={review.href} onClick={(event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setVisiting(true);
  }}>{review.label} →</a>;
}
