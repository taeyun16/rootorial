import { expect, type Page } from "@playwright/test";

export async function openOptionalDepth(page: Page, sectionId: "debug" | "practice") {
  const details = page.locator("details.optional-learning-section").filter({ has: page.locator(`#${sectionId}`) });
  await expect(details).toHaveCount(1);
  if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await details.locator(":scope > summary").click();
  }
  await expect(page.locator(`#${sectionId}`)).toBeVisible();
}

/**
 * Opens every collapsed optional-depth section the way a reader would (by its summary).
 * Used where a test reads the whole page: the sections are mounted but hidden until opened.
 * Some chapters replace the server-rendered frame when they hydrate, so wait for the article
 * that the reader ends up with before counting what is still closed.
 */
export async function openAllOptionalDepth(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".lesson-article")).toBeVisible();
  const closed = page.locator("details.optional-learning-section:not([open]) > summary");
  for (let remaining = await closed.count(); remaining > 0; remaining = await closed.count()) {
    await closed.first().click();
  }
}
