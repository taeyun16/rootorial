import { expect, test } from "@playwright/test";
import { gotoHydrated } from "./helpers/hydration";

const course = "/curricula/transformer-from-zero";

test("find concepts and independently toggle search details on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await gotoHydrated(page, course);
  const search = page.getByRole("searchbox");
  const details = page.locator(".outline-detail");
  const description = page.locator(".chapter-description").first();
  await expect(description).toBeHidden();
  await search.fill("re shape");
  await expect(page.locator(".chapter-list h3").first()).toContainText("벡터와 텐서");
  await expect(description).toBeVisible();
  await expect(details).toHaveAttribute("aria-pressed", "true");
  await details.click();
  await expect(description).toBeHidden();
  await search.fill("no-results-42896");
  await expect(page.locator(".outline-empty")).toBeVisible();
  await page.locator(".outline-empty button").click();
  await expect(search).toHaveValue("");
  await expect(page.locator(".chapter-row")).toHaveCount(10);
  await expect(description).toBeHidden();
  await details.click();
  await expect(description).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test("jump to a question and track answers, grades and edits", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHydrated(page, `${course}/chapters/vectors`);
  const check = page.locator('[data-check-purpose="core"]');
  const questions = check.locator("fieldset");
  const links = check.locator(".quiz-jump");
  await expect(links).toHaveCount(5);
  await links.nth(3).press("Enter");
  await expect(questions.nth(3)).toBeFocused();
  await expect(questions.nth(3)).toBeInViewport();
  for (const question of await questions.all()) await question.locator(".concept-option").last().click();
  await expect(check.locator(".quiz-jump.is-answered")).toHaveCount(5);
  await check.locator("button[type=submit]").click();
  await expect(links.first()).toHaveClass(/is-retry/);
  await expect(check.locator(".quiz-jump:is(.is-correct,.is-retry)")).toHaveCount(5);
  await links.first().click();
  await questions.first().locator(".concept-option").first().click();
  await expect(links.first()).toHaveClass(/is-answered/);
  await expect(check.locator(".quiz-jump:is(.is-correct,.is-retry)")).toHaveCount(4);
});

test("one grid unit on the home plane has length one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoHydrated(page, "/");
  const stage = page.locator("#hero-learning-preview");
  const canvas = stage.locator("canvas");
  test.skip(await stage.locator(".vector-plane-fallback").isVisible(), "WebGL unavailable");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  await page.locator(".hero-preview-action button").click();
  await expect(stage).toHaveAttribute("data-mission", "move");
  const size = await canvas.evaluate(el => ({ width: el.clientWidth, height: el.clientHeight }));
  const unit = Math.min(size.width, size.height) / 6;
  await canvas.click({ position: { x: size.width / 2 + unit, y: size.height / 2 } });
  await expect(stage).toHaveAttribute("data-mission", "done");
  // Pointer events land on whole CSS pixels. Allow one pixel plus display rounding.
  const reading = (await stage.locator(".concept-stage-mission span").textContent()) ?? "";
  const magnitude = Number(reading.split("=").pop());
  expect(Math.abs(magnitude - 1)).toBeLessThanOrEqual(1 / unit + 0.005);
});
