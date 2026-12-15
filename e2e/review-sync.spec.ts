import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteTestUser, signInTestUser } from "./helpers";

const chapter = "/curricula/transformer-from-zero/chapters/vectors";
const book = (page: Page) => page.locator("details.review-notebook");
const stored = async (page: Page) => {
  await expect(book(page)).toHaveAttribute("data-sync", "synced", { timeout: 20_000 });
};
const cacheReady = async (page: Page) => {
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
    .some(key => key.startsWith("rootorial-progress:account:") && key.endsWith(":reviews:v2")))).toBe(true);
};

test("account review sync isolates guests, retries offline, and shares review and clear across browsers", async ({page, browser, baseURL}) => {
  test.setTimeout(150_000);
  const learner = await createTestUser("review");
  const second = await browser.newPage({baseURL, viewport: {width: 360, height: 800}});
  try {
    await page.addInitScript(() => {
      localStorage.setItem("rootorial-progress:reviews:v1", JSON.stringify([{
        chapterId: "transformer-from-zero/vectors", questionId: "@apply", version: 1, misses: 7, pending: true,
      }]));
    });
    await signInTestUser(page, learner.email);
    await cacheReady(page);
    await expect(book(page)).toHaveCount(0);
    const quiz = page.locator('[data-check-purpose="core"]');
    for (const [i, answer] of ["flat", "undefined", "2-4-8", "shape-kept", "zero"].entries()) {
      await quiz.locator("fieldset").nth(i).locator(`[data-option-value="${answer}"]`).click();
    }
    await page.context().setOffline(true);
    await quiz.locator('button[type="submit"]').click();
    await expect(book(page)).toHaveAttribute("data-sync", "error");
    await book(page).locator("summary").click();
    await expect(book(page).getByRole("button", {name: "동기화 다시 시도"})).toBeVisible();
    await page.context().setOffline(false);
    await stored(page);
    await expect(book(page).locator("[data-review]")).toHaveCount(1);
    await expect(book(page).locator("[data-review]")).toContainText("오답 1회");

    // The same browser retains its guest notebook and both account caches.
    // Signing out or switching identities must not show another learner's work.
    await clerk.signOut({page});
    await page.goto(chapter);
    await clerk.loaded({page});
    await expect(book(page).locator("[data-review]")).toHaveAttribute("data-review", "@apply");
    const admin = process.env.E2E_ADMIN_EMAIL;
    if (admin) {
      await signInTestUser(page, admin);
      await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
        .filter(key => key.endsWith(":reviews:v2")).length)).toBe(2);
      await expect(book(page)).toHaveCount(0);
      await clerk.signOut({page});
    }
    await signInTestUser(page, learner.email);
    await stored(page);
    await expect(book(page).locator("[data-review]")).toHaveAttribute("data-review", "orientation");
    await signInTestUser(second, learner.email);
    await stored(second);
    await second.goto("/curricula/transformer-from-zero?lang=en");
    await second.locator(".review-notebook a").click();
    await stored(second);
    await expect(second.locator("#review-notebook")).toBeFocused();
    await book(second).locator('[data-review="orientation"]').click();
    await second.locator('#review-retry [value="row-column"]').check();
    await second.locator('#review-retry button[type="submit"]').click();
    await stored(second);
    await expect(book(second).locator("[data-review]")).toHaveCount(0);

    await page.goto(chapter);
    await stored(page);
    await expect(book(page).locator("[data-review]")).toHaveCount(0);
    await book(page).locator("summary").click();
    await book(page).getByRole("button", {name: "이 장의 오답 기록 지우기"}).click();
    await expect(book(page)).toContainText("모든 기기");
    await book(page).getByRole("button", {name: "지우기", exact: true}).click();
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
      .filter(key => key.endsWith(":reviews:v2")).every(key => !JSON.parse(localStorage.getItem(key) ?? "{}").changes.length))).toBe(true);
    await second.goto(chapter);
    await cacheReady(second);
    await expect(book(second)).toHaveCount(0);
    await expect(page.locator('[data-check-purpose="core"] [aria-pressed="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("rootorial-progress:reviews:v1"))).toContain("@apply");
  } finally {
    await page.context().setOffline(false);
    await second.close();
    await deleteTestUser(learner.userId);
  }
});
