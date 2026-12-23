import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  let initialRender = true;
  return createRouter({
    routeTree,
    scrollRestoration: ({ location }) => {
      if (typeof window === "undefined" || !initialRender) return true;
      initialRender = false;
      // A preview may already have scrolled to a chapter link before hydration.
      // Resetting to the top between pointerdown and click loses that activation.
      return !location.pathname.startsWith("/admin/preview/")
        || Boolean(location.hash)
        || window.scrollY === 0;
    },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
