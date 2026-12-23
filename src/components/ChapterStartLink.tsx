import type { ReactNode } from "react";

// With Safari's default keyboard settings, Tab can skip every button in the
// lab. Only bridge the jump from the programmatically focused section. Once
// inside, leave normal navigation and widget key bindings to the browser.
function enterLab(event: KeyboardEvent) {
  if (event.key !== "Tab" || event.defaultPrevented || event.shiftKey || event.metaKey || event.ctrlKey) return;
  const section = event.currentTarget;
  if (!(section instanceof HTMLElement) || event.target !== section) return;
  const controls = section.querySelectorAll<HTMLElement>(
    "summary, button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], [tabindex='0']",
  );
  for (const control of controls) {
    if (control.tabIndex < 0 || control.closest("[inert], .lab-reset, .shell-reset") || !control.getClientRects().length) continue;
    if (control instanceof HTMLInputElement && control.type === "radio" && !control.checked
      && control.name && Array.from(controls).some(other => other instanceof HTMLInputElement
        && other.type === "radio" && other.name === control.name && other.checked && !other.disabled)) continue;
    control.focus();
    if (document.activeElement !== control) continue;
    event.preventDefault();
    return;
  }
}

export function ChapterStartLink({ href, children, className = "button button-primary lesson-first-action", descriptionId }: { href: string; children: ReactNode; className?: string; descriptionId?: string }) {
  return <a className={className} href={href} aria-describedby={descriptionId} onClick={(event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Let the native fragment navigation scroll. A later focus call can undo the next Tab.
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.addEventListener("keydown", enterLab);
    target.addEventListener("blur", () => target.removeEventListener("keydown", enterLab), { once: true });
    // The browser can resolve a long fragment against the previous layout while
    // fonts or a breakpoint are settling. Correct the position without taking
    // focus back from the first control or overriding a manual scroll.
    const observer = new AbortController();
    const stop = () => observer.abort();
    for (const type of ["pointerdown", "keydown", "wheel", "touchmove", "pagehide"]) {
      window.addEventListener(type, stop, { signal: observer.signal, capture: true, passive: true });
    }
    // A late scroll restoration can move the page again even after fonts.ready.
    // Watch the target until the next interaction, including Tab to the first control.
    const align = () => {
      if (observer.signal.aborted || document.activeElement !== target || location.hash !== href) return;
      const gap = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      if (Math.abs(target.getBoundingClientRect().top - gap) > 2) {
        target.scrollIntoView({ block: "start", behavior: "instant" });
      }
    };
    // The section may be taller than the screen and still intersect it when
    // the prompt has moved entirely out of view. Check the start of the lab.
    window.addEventListener("scroll", () => {
      const top = target.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight / 2) align();
    }, { passive: true, signal: observer.signal });
    const timeout = window.setTimeout(stop, 2500);
    observer.signal.addEventListener("abort", () => window.clearTimeout(timeout), { once: true });
    target.addEventListener("blur", stop, { once: true, signal: observer.signal });
    requestAnimationFrame(() => {
      align();
      void document.fonts.ready.then(() => requestAnimationFrame(align));
    });
  }}>{children}</a>;
}
