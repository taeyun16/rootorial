import { expect, test, type Page } from "@playwright/test";

const rehearsal = process.env.ROOTORIAL_REHEARSAL_URL ?? "http://localhost:3101";
const vectorPath = "/admin/preview/curricula/transformer-from-zero/chapters/vectors";

async function solveQuiz(page: Page) {
  for (const [id, answer] of [["orientation", "(3, 3)"], ["normalization", "정의되지 않는다"], ["tensor-shape", "[2, 4, 8]"], ["broadcast-shape", "[2, 4, 8]"], ["dot-product", "둘 다 0"]]) {
    await page.locator(`[data-question-id="${id}"]`).getByRole("button", { name: answer, exact: true }).click();
  }
  await page.getByRole("button", { name: "답 확인하기", exact: true }).click();
}

test("rehearses completion, invalidation, refresh and reset without account or analytics writes", async ({ page, request }) => {
  const writes: string[] = [];
  const identityRequests: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") writes.push(req.url());
    if (/clerk\.(accounts|com|dev)|clerk\./.test(req.url())) identityRequests.push(req.url());
  });
  await page.goto(`${rehearsal}/`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.evaluate(() => {
    localStorage.setItem("rootorial-progress", '["linux-systems/shell-and-filesystem"]');
    localStorage.setItem("rootorial-progress:account:test-user", '["transformer-from-zero/training"]');
  });
  await page.getByRole("link", { name: "로컬 학습 · 전체 커리큘럼" }).click();
  await expect(page.locator(".local-preview-chapters .is-ready")).toHaveCount(32);
  await expect(page.locator(".local-preview-chapters .is-planned")).toHaveCount(8);
  await page.goto(rehearsal + vectorPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const complete = page.getByRole("button", { name: /이 챕터 완료하기/ });
  await solveQuiz(page);
  await expect(page.locator('[data-check-purpose="core"] .concept-check-summary')).toContainText("남은 조건: 축 조립 세 연산 · shape 탐정 세 미션");
  await expect(complete).toBeDisabled();
  const shape = page.locator(".shape-debug-lab");
  for (const [i, answer] of ["(3,)", "(3, 3)", "[2, 3, 4]"].entries()) {
    const mission = shape.locator(".shape-debug-mission").nth(i);
    await mission.getByRole("button", { name: answer, exact: true }).click();
    await mission.getByRole("button", { name: "예측 확인하기" }).click();
  }
  const axis = page.locator(".axis-builder-lab");
  for (const [stage, answer] of [["새 축 만들기", "(2, 3)"], ["기존 축 늘리기", "(6,)"], ["축 없애기", "(3,)"]]) {
    await axis.getByRole("tab", { name: new RegExp(stage) }).click();
    await axis.getByRole("radio", { name: answer, exact: true }).check();
    await axis.getByRole("button", { name: "예측 확인", exact: true }).click();
  }
  await expect(complete).toBeEnabled();
  await page.locator('[data-question-id="orientation"]').getByRole("button", { name: "(3,)", exact: true }).click();
  await expect(complete).toBeDisabled();
  await solveQuiz(page);
  await expect(complete).toBeEnabled();
  await complete.click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByText("챕터 완료", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress:rehearsal:v1"))).toBe('["transformer-from-zero/vectors"]');
  const reset = page.getByRole("button", { name: "연습 진도 초기화", exact: true });
  await reset.click();
  const confirm = page.getByRole("dialog");
  await expect(confirm).toContainText("모든 과정");
  await expect(confirm.getByRole("button", { name: "취소" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(reset).toBeFocused();
  await reset.click();
  await confirm.getByRole("button", { name: "취소" }).click();
  await expect(reset).toBeFocused();
  await expect(page.getByText("챕터 완료", { exact: true })).toBeVisible();
  await reset.click();
  await page.getByRole("dialog").getByRole("button", { name: /모든 연습 기록 지우기|Clear all practice records/ }).click();
  await expect(complete).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBe('["linux-systems/shell-and-filesystem"]');
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress:account:test-user"))).toBe('["transformer-from-zero/training"]');
  expect(writes).toEqual([]);
  expect(identityRequests).toEqual([]);
  expect((await request.post(`${rehearsal}/`, { data: {} })).status()).toBe(403);
});

test("public routes keep drafts and preview protected", async ({ request, page, baseURL }, testInfo) => {
  const timings: Array<{ path: string; status: number; bytes: number; elapsedMs: number }> = [];
  const consoleMessages: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (req) => failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`));
  async function retrieve(path: string) {
    const began = performance.now();
    const response = await request.get(path, { timeout: 30_000 });
    const body = await response.text();
    timings.push({ path, status: response.status(), bytes: Buffer.byteLength(body), elapsedMs: Math.round(performance.now() - began) });
    return { response, body };
  }
  try {
    // Keep the denied routes first: a cold 404 on the shared chapter route must
    // not strand a component preload and block the next published chapter.
    for (const path of ["/admin/preview/curricula/", vectorPath, "/curricula/transformer-from-zero/chapters/optimization", "/curricula/system-architecture/chapters/requirements-and-quality-attributes"]) {
      expect((await retrieve(path)).response.status(), path).toBe(404);
    }
    const publicPath = "/curricula/transformer-from-zero/chapters/vectors";
    const { response, body } = await retrieve(publicPath);
    expect(response.status()).toBe(200);
    expect(body).toContain("vectors-chapter-shell");
    const browserResponse = await page.goto(new URL(publicPath, baseURL).href);
    expect(browserResponse?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    await expect(page.locator(".vectors-chapter-shell")).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    await testInfo.attach("public-route-evidence.json", {
      body: JSON.stringify({ timings, consoleMessages, pageErrors, failedRequests }, null, 2),
      contentType: "application/json",
    });
  }
});

test("notebook compares a prediction, marks edits stale, stops, restarts and resets", async ({ page }) => {
  await page.goto(rehearsal + vectorPath + "?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const cell = page.locator(".notebook-cell").first();
  await cell.getByLabel(/Predict before running/).fill("2");
  await cell.getByRole("button", { name: "Show full code", exact: true }).click();
  const editor = cell.locator(".cm-content");
  await editor.fill("print(2)");
  const run = cell.getByRole("button", { name: /^Run code:/ });
  await run.click();
  await expect(cell.locator(".notebook-cell-output-text")).toHaveText("2", { timeout: 90_000 });
  await expect(cell.locator(".notebook-cell-comparison")).toContainText("My prediction before this run: 2");
  await editor.fill("print(3)");
  await expect(cell).toHaveAttribute("data-evidence", "stale");
  await expect(cell.getByText("Previous output", { exact: true })).toBeVisible();
  await run.click();
  await expect(cell.locator(".notebook-cell-output-text")).toHaveText("3");
  await expect(cell).toHaveAttribute("data-evidence", "current");
  await editor.fill("while True: pass");
  await run.click();
  await cell.getByRole("button", { name: /^Stop code:/ }).click();
  await expect(cell).toHaveAttribute("data-status", "stopped");
  await editor.fill("print(4)");
  await run.click();
  await expect(cell.locator(".notebook-cell-output-text")).toHaveText("4", { timeout: 90_000 });
  await cell.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(cell).toHaveAttribute("data-evidence", "unexecuted");
  await expect(cell.locator(".notebook-cell-output-text")).toHaveCount(0);
});

test("restores a saved section without restoring quiz evidence", async ({ page }) => {
  await page.goto(rehearsal + vectorPath + "?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.locator('.article-toc a[href="#tensor-shape"]').click();
  await expect(page.getByRole("link", { name: "Continue from your saved section" })).toHaveAttribute("href", "#tensor-shape");
  await page.reload();
  await expect(page.getByRole("link", { name: "Continue from your saved section" })).toHaveAttribute("href", "#tensor-shape");
  await expect(page.getByRole("button", { name: /Complete this chapter/ })).toBeDisabled();
  await page.getByRole("button", { name: "Reset practice progress" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /모든 연습 기록 지우기|Clear all practice records/ }).click();
  await expect(page.getByRole("link", { name: "Continue from your saved section" })).toHaveCount(0);
});

test("reports unavailable browser storage instead of claiming a durable save", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("rootorial-progress:rehearsal:v1", '["transformer-from-zero/vectors"]');
    Storage.prototype.setItem = () => { throw new DOMException("Storage disabled", "QuotaExceededError"); };
  });
  await page.goto(rehearsal + vectorPath + "?lang=en");
  await expect(page.getByText("Browser storage is unavailable. Progress lasts only on this page.")).toBeVisible();
  await expect(page.getByText("Progress saved in this browser.", { exact: true })).toHaveCount(0);
});

test("full preview index links every implemented chapter and preserves English navigation", async ({ page, request }) => {
  await page.goto(rehearsal + "/admin/preview/curricula/?lang=en");
  const links = page.locator(".local-preview-chapters a");
  await expect(links).toHaveCount(32);
  await expect(page.locator(".local-preview-chapters .is-planned a")).toHaveCount(0);
  const paths = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  expect(new Set(paths).size).toBe(32);
  for (const path of paths) expect(path).toMatch(/^\/admin\/preview\/curricula\/.+\/chapters\/.+\?lang=en$/);
  await page.locator(".local-preview-curriculum-actions a").first().click();
  await page.locator("a.chapter-row-active").nth(1).click();
  await expect(page).toHaveURL(/optimization\?lang=en$/);
  await expect(page.getByText("Local learning rehearsal", { exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const unavailable = await request.get(rehearsal + "/admin/preview/curricula/system-architecture/chapters/requirements-and-quality-attributes");
  expect(unavailable.status()).toBe(404);
});

test("course plan distinguishes a finished sample from the next open preview chapter", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("rootorial-progress:rehearsal:v1", '["transformer-from-zero/vectors"]');
  });
  const course = "/curricula/transformer-from-zero";
  const start = page.locator(".hero-actions .button-primary");
  await page.goto(`${rehearsal}${course}?lang=en`);
  await expect(start).toHaveAccessibleName("Review the first chapter");
  await expect(start).toHaveAttribute("href", `${course}/chapters/vectors?lang=en`);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10");
  await page.goto(`${rehearsal}/admin/preview${course}?lang=en`);
  await expect(start).toHaveAccessibleName("Continue to the next chapter");
  await expect(start).toHaveAttribute("href", `/admin/preview${course}/chapters/optimization?lang=en`);
  await expect(page.locator(".course-destination strong")).toContainText("02");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10");
});

for (const locale of ["ko","en"]) {
  test(`local course scope, Linux return path and final infrastructure destination · ${locale}`, async ({ page }) => {
    const lang = locale === "en" ? "?lang=en" : "";
    const root = "/admin/preview/curricula/";
    const linux = root + "linux-systems";
    const second = linux + "/chapters/boot-to-shell" + lang;
    const infra = root + "infrastructure-design";
    await page.goto(rehearsal + (lang ? root.slice(0, -1) + lang : root));
    await expect(page.locator(".local-preview-state").first()).toHaveText(locale === "ko" ? "전체 미리보기" : "Full preview");
    await expect(page.locator('.local-preview-index a[href*="/system-architecture"]')).toHaveCount(0);
    await page.locator(`.local-preview-curriculum-actions a[href="${linux + lang}"]`).click();
    await expect(page).toHaveURL(rehearsal + linux + lang);
    await expect(page.locator(".course-counts")).toContainText(locale === "ko" ? "8 미리보기 가능" : "8 in preview");
    const secondLink = page.locator("a.chapter-row-active").nth(1);
    await expect(secondLink).toHaveAttribute("href", second);
    await secondLink.click();
    await expect(page).toHaveURL(rehearsal + second);
    const previous = page.locator("#backward .previous-chapter-link");
    await expect(previous).toHaveAttribute("href", linux + "/chapters/shell-and-filesystem" + lang);
    await previous.click();
    const next = page.locator(".continuous-chapter-nav a").last();
    await expect(next).toHaveAttribute("href", second);
    await next.click();
    await expect(page).toHaveURL(rehearsal + second);
    const index = page.locator(".publication-preview-banner").getByRole("link", { name: /전체 감사 인덱스|All-curriculum audit/ });
    await expect(index).toHaveAttribute("href", lang ? root.slice(0, -1) + lang : root);
    await index.click();
    await page.locator(`.local-preview-chapters a[href="${infra}/chapters/assemble-a-namespace-platform${lang}"]`).click();
    await expect(page.locator(".continuous-chapter-nav a").last()).toHaveAttribute("href", infra + lang);
    await expect(page.locator('.continuous-chapter-nav [href*="/system-architecture"]')).toHaveCount(0);
    await page.locator(".continuous-chapter-nav a").last().click();
    await expect(page).toHaveURL(rehearsal + infra + lang);
    await expect(page.locator(".curriculum-continuation")).toHaveCount(0);
  });
}

test("clearing local practice reports a storage failure without touching public progress", async ({ page }) => {
  await page.goto(rehearsal + "/admin/preview/curricula/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.evaluate(() => {
    const remove = Storage.prototype.removeItem;
    localStorage.setItem("rootorial-progress", "[]");
    Storage.prototype.removeItem = function(key) {
      if (key === "rootorial-progress:rehearsal:v1:drafts:v1") throw new DOMException("Unavailable", "SecurityError");
      return remove.call(this,key);
    };
  });
  await page.getByRole("button",{name:"Reset practice progress"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Clear all practice records"}).press("Enter");
  await expect(page.getByRole("alert")).toContainText("could not be cleared");
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBe("[]");
});
