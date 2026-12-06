import { expect, type Page } from "@playwright/test";

/**
 * Navigate and wait until React has hydrated the document.
 * Server-rendered controls are visible before hydration, and clicks on them
 * before that point are silently lost.
 */
export async function gotoHydrated(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}

export async function reloadHydrated(page: Page) {
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}
