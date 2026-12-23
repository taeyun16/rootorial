import { expect, test } from "@playwright/test";
import { gotoHydrated } from "./helpers/hydration";

const vector = "/curricula/transformer-from-zero/chapters/vectors";
const shell = "/curricula/linux-systems/chapters/shell-and-filesystem";

for (const [width, lang] of [[320,"ko"], [1440,"en"]] as const) {
  test(`compare an example and restore the model · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await gotoHydrated(page, vector + "?lang=" + lang);
    const start = page.locator(".chapter-example");
    const scale = start.getByRole("slider");
    const apply = start.locator(".primer-challenge button");
    await expect(scale).toHaveValue("1");
    await apply.click();
    await expect(start).toHaveAttribute("data-reached", "true");
    await expect(scale).toHaveValue("2");
    await expect(start.locator("del")).toContainText("[2, 1]");
    await expect(start.locator(".primer-values b")).toHaveText("[4, 2]");
    await apply.press("Enter");
    await expect(scale).toHaveValue("1");
    await scale.press("ArrowRight");
    await scale.press("ArrowRight");
    await expect(start).toHaveAttribute("data-reached", "true");
    await expect(page.locator(".complete-button")).toBeDisabled();
  });

  test(`single questions preserve edits, grades and retry navigation · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await gotoHydrated(page, vector + "?lang=" + lang);
    const form = page.locator('form[data-check-purpose=core]');
    const active = form.locator("fieldset:visible");
    const toggle = form.locator(".quiz-layout");
    await toggle.click();
    for (let n = 0; n < 5; n++) {
      await expect(active).toHaveCount(1);
      await expect(active).toBeFocused();
      await expect(active.locator("legend")).toBeInViewport();
      await active.locator(".concept-option").last().click();
      if (n < 4) await form.locator(".quiz-pager button").last().press("Enter");
    }
    await form.locator(".concept-check-submit").click();
    await expect(active).toHaveAttribute("data-question-id","orientation");
    await expect(active.locator(".concept-feedback-incorrect")).toBeVisible();
    await expect(form.locator(".quiz-jump[aria-current=step]")).toHaveClass(/is-retry/);
    const rows = await form.locator(".quiz-jump").evaluateAll(buttons =>
      buttons.map(button => Math.round(button.getBoundingClientRect().top)));
    expect(new Set(rows).size).toBe(1);
    await active.locator(".concept-option").first().click();
    await expect(form.locator(".quiz-jump[aria-current=step]")).toHaveClass(/is-answered/);
    await toggle.click();
    await expect(active).toHaveCount(5);
    await expect(form.locator(".concept-feedback")).toHaveCount(4);
    await expect(form.locator(".concept-option[aria-pressed=true]")).toHaveCount(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  test(`build shell commands without running them or overwriting drafts · ${lang}`, async ({page}) => {
    await page.setViewportSize({width, height:850});
    await gotoHydrated(page, shell + "?lang=" + lang);
    const prompt = page.locator(".linux-terminal-form input");
    const build = page.locator(".command-builder");
    const entries = page.locator(".linux-terminal-entry");
    await prompt.fill("my typed draft");
    await build.locator("summary").click();
    await expect(build.locator("button")).toHaveCount(0);
    await expect(prompt).toHaveValue("my typed draft");
    await prompt.fill("");
    for (const [i, count] of [1,2,3,4,4].entries()) {
      if (i) await build.locator("summary").click();
      for (let j=0;j<count;j++) await build.locator("button").click();
      await expect(prompt).toBeFocused();
      await expect(entries).toHaveCount(i);
      await expect(build.locator("li[data-added=true]")).toHaveCount(count);
      await prompt.press("Enter");
      await expect(entries).toHaveCount(i+1);
    }
    await expect(page.locator(".shell-task-guide")).toContainText("5/5");
    await expect(build).toHaveCount(0);
    await expect(page.locator(".checkpoint-link.is-done")).toHaveCount(1);
    const next = page.locator(".checkpoint-link.is-next");
    await expect(next).toHaveAttribute("href", "#check");
    await next.click();
    await expect(page.locator("#check")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}
