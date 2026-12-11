import { expect, test } from "@playwright/test";
import { previewAddress, signInAsAdminIfConfigured } from "./helpers";

// The server sends the whole lesson. Hydration must adopt that DOM, not throw it away and
// draw "Loading chapter…" while the chapter chunk downloads: a reader who had already
// scrolled, focused something or opened a section would lose it.
for (const path of [
  "/admin/preview/curricula/linux-systems/chapters/shell-and-filesystem",
  "/admin/preview/curricula/transformer-from-zero/chapters/transformer-block",
]) {
  test(`keeps the server-rendered lesson through hydration: ${path.split("/").at(-1)}`, async ({ page }) => {
    await signInAsAdminIfConfigured(page);
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __lessonSwaps: string[] }).__lessonSwaps = seen;
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof Element && node.matches(".chapter-loading-shell")) seen.push("fallback shown");
          }
          for (const node of record.removedNodes) {
            if (node instanceof Element && node.querySelector(".lesson-article")) seen.push(`removed ${node.tagName.toLowerCase()}.${node.className}`);
          }
        }
      }).observe(document, { subtree: true, childList: true });
    });

    const response = await page.goto(previewAddress(path));
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    await expect(page.locator(".lesson-article")).toBeVisible();

    expect(await page.evaluate(() => (window as unknown as { __lessonSwaps: string[] }).__lessonSwaps)).toEqual([]);
  });
}
