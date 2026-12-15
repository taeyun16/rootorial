import { useEffect, useRef, useState } from "react";
import { useLocale } from "../features/localization/localization";

export type ChapterTocItem = {
  id: string;
  label: string;
};

export function ChapterToc({ items }: { items: ChapterTocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const { locale } = useLocale();
  const toc = useRef<HTMLElement>(null);

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => Boolean(section));

    if (!sections.length) return;

    // Sample just below the anchor offset. A taller band can still include
    // the previous section after a jump below the sticky mobile navigation.
    const article = sections.find(section => section.classList.contains("article-section")) ?? sections[0];
    let observer: IntersectionObserver;
    function observeReadingLine() {
      observer?.disconnect();
      // The viewport can briefly collapse during navigation. Use whole pixels
      // and numeric negation so a margin can never become "--2px".
      const height = Math.max(2, document.documentElement.clientHeight);
      const margin = Number.parseFloat(getComputedStyle(article).scrollMarginTop) || 0;
      const top = Math.min(height - 2, Math.max(104, Math.round(margin) + 8));
      observer = new IntersectionObserver(entries => {
        const current = entries.find(entry => entry.isIntersecting);
        if (current) setActiveId(current.target.id);
      }, { rootMargin: `${-top}px 0px ${top + 2 - height}px 0px` });
      for (const section of sections) observer.observe(section);
    }
    observeReadingLine();
    window.addEventListener("resize", observeReadingLine);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observeReadingLine);
    };
  }, [items]);

  useEffect(() => {
    const strip = toc.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const current = strip.querySelector(`a[href="#${CSS.escape(activeId)}"]`);
    if (!current) return;
    const link = current.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    if (link.left < bounds.left || link.right > bounds.right) {
      strip.scrollLeft += link.left - bounds.left - Math.max(0, (bounds.width - link.width) / 2);
    }
  }, [activeId]);

  return (
    <aside ref={toc} className="article-toc" aria-label={locale === "ko" ? "챕터 목차" : "Chapter contents"}>
      <p>{locale === "ko" ? "이 챕터에서" : "IN THIS CHAPTER"}</p>
      {items.map((item, index) => (
        <a
          href={`#${item.id}`}
          aria-current={activeId === item.id ? "location" : undefined}
          key={item.id}
        >
          <span>{String(index + 1).padStart(2, "0")}</span>
          {item.label}
        </a>
      ))}
    </aside>
  );
}
