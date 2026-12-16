import type { ReactNode } from "react";

export function ChapterStartLink({ href, children, className = "button button-primary lesson-first-action", descriptionId }: { href: string; children: ReactNode; className?: string; descriptionId?: string }) {
  return <a className={className} href={href} aria-describedby={descriptionId} onClick={(event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Let the native fragment navigation scroll. A later focus call can undo the next Tab.
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }}>{children}</a>;
}
