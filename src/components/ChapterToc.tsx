import { useEffect, useRef, useState } from "react";
import { useLocale } from "../features/localization/localization";
import { navigationHasCurriculum } from "../features/chapters/chapter-navigation";
import { useChapterLocation, useChapterNavigationAccess } from "./ChapterSequenceNavigation";

export type ChapterTocItem = {
  id: string;
  label: string;
};

export function ChapterToc({ items }: { items: ChapterTocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const { locale } = useLocale();
  const toc = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const access = useChapterNavigationAccess();
  const slug = useChapterLocation()?.curriculumSlug;
  const ko = locale === "ko";
  const title = ko ? "챕터 목차" : "Chapter contents";
  const course = slug && navigationHasCurriculum(access, slug) ? (
    <a className="toc-course" href={`${access.preview ? "/admin/preview" : ""}/curricula/${slug}${ko ? "" : "?lang=en"}#curriculum`}>
      ← {ko ? "과정 전체 보기" : "Course outline"}
    </a>
  ) : null;

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => Boolean(section));

    if (!sections.length) return;

    // Several sections can cross the reading line in one frame on a fragment
    // jump. Resolve them in document order, including nested lab anchors.
    let frame = 0;
    const measure = () => {
      frame = 0;
      let current = sections[0];
      let nearest = -Infinity;
      for (const section of sections) {
        const { top, height } = section.getBoundingClientRect();
        if (!height) continue;
        const offset = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
        const atFragment = location.hash === "#" + section.id &&
          top <= Math.max(104, offset + 12, section.contains(document.activeElement) ? window.innerHeight / 2 : 0);
        if ((atFragment || top <= Math.max(104, offset + 8)) && top >= nearest) {
          current = section;
          nearest = top;
        }
      }
      setActiveId(current.id);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(queue);
    for (const section of sections) observer.observe(section);
    const events = ["scroll", "resize", "hashchange", "focusin"];
    for (const event of events) window.addEventListener(event, queue);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const event of events) window.removeEventListener(event, queue);
    };
  }, [items]);

  useEffect(() => {
    const strip = toc.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const current = strip.querySelector(`a[href="#${CSS.escape(activeId)}"]`);
    if (!current) return;
    const link = current.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    const inset = (strip.querySelector("button")?.offsetWidth ?? 0) + 18;
    if (link.left < bounds.left + inset || link.right > bounds.right) {
      strip.scrollLeft += link.left - bounds.left - inset;
    }
  }, [activeId]);

  const links = items.map(({ id, label }, index) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={id === activeId ? "location" : undefined}
      onClick={event => {
        if (!dialog.current?.open || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        dialog.current.close();
        const target = document.getElementById(id);
        if (!target) return;
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }}
    >
      <span>{String(index + 1).padStart(2, "0")}</span>
      {label}
    </a>
  ));

  return (
    <>
      <aside ref={toc} className="article-toc" aria-label={title}>
        <button className="toc-open" type="button" aria-haspopup="dialog" onClick={(event) => {
          // WebKit may leave pointer-activated buttons unfocused. Record the opener
          // before showModal so closing the dialog restores keyboard navigation.
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
        }}>
          <span aria-hidden="true">☰</span> {ko ? "목차" : "Contents"}
        </button>
        {course}
        <p>
          {ko ? "이 챕터에서" : "IN THIS CHAPTER"}
          <span>{items.findIndex(item => item.id === activeId) + 1} / {items.length}</span>
        </p>
        {links}
      </aside>
      <dialog className="toc-sheet" ref={dialog} aria-label={title}>
        <header>
          <strong>{title}</strong>
          <button type="button" onClick={() => dialog.current?.close()}>{ko ? "닫기" : "Close"} ×</button>
        </header>
        {course}
        {links}
      </dialog>
    </>
  );
}
