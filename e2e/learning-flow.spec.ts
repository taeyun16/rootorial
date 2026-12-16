import { expect, test, type Page } from "@playwright/test";
import { findUndersizedVisibleTouchTargets } from "./helpers/touch-targets";

function watchConsoleErrors(page: Page) {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return consoleErrors;
}

test("starts the localized Three.js lesson preview from the landing page", async ({ page }) => {
  await page.goto("/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

  const stage = page.getByTestId("rootorial-learning-scene").first();
  const canvas = stage.locator("canvas");
  await expect(page.getByRole("button", { name: "Try a 60-second lesson" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start the first chapter" })).toHaveAttribute(
    "href",
    "/curricula/transformer-from-zero/chapters/vectors?lang=en",
  );
  await expect(canvas).toHaveAttribute("data-ready", "true");

  await page.getByRole("button", { name: "Try a 60-second lesson" }).click();
  await expect(canvas).toBeFocused();

  await page.getByRole("button", { name: "Pause motion" }).click();
  const vectorValue = stage.locator(".concept-stage-metrics dd").first();
  const before = await vectorValue.textContent();
  await canvas.press("ArrowRight");
  await expect(vectorValue).not.toHaveText(before ?? "");
});

test("keeps the English chapter free of untranslated Korean UI", async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  await page.goto("/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("link", { name: "Transformers from the Ground Up" }).click();
  await page.getByRole("link", { name: "Start chapter one" }).click();
  await expect(page.getByRole("heading", { name: "Vectors and Tensors" })).toBeVisible();
  await expect(page).toHaveTitle("01. Vectors and Tensors · Rootorial");

  const untranslated = await page.locator(".lesson-article").evaluate((root) => {
    const rows: string[] = [];
    for (const element of Array.from(root.querySelectorAll("*"))) {
      if (element.closest(".discussion-post-body")) continue;
      const ownText = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const attributes = ["aria-label", "title", "placeholder"]
        .map((name) => element.getAttribute(name))
        .filter(Boolean)
        .join(" | ");
      const value = [ownText, attributes].filter(Boolean).join(" | ");
      if (/[가-힣]/.test(value)) rows.push(value);
    }
    return rows;
  });

  expect(untranslated).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("runs Python and persists anonymous chapter progress", async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  await page.goto("/curricula/transformer-from-zero/chapters/vectors");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

  const firstCell = page.locator(".notebook-cell").first();
  await firstCell.getByRole("button", { name: /코드 실행: 벡터를 만들고 크기와 방향 확인하기$/ }).click();
  await expect(firstCell.locator(".notebook-cell-output-text")).toContainText(
    "shape: (2,)",
    { timeout: 90_000 },
  );
  await expect(firstCell.locator(".notebook-cell-figure img")).toBeVisible();

  const cosineCell = page.locator(".notebook-cell").nth(1);
  await cosineCell.getByRole("button", { name: /코드 실행: 각도를 코사인 유사도로 바꾸기$/ }).click();
  await expect(cosineCell.locator(".notebook-cell-output-text")).toContainText(
    /90° -> cosine\s+0\.000/,
    { timeout: 90_000 },
  );
  await expect(cosineCell.locator(".notebook-cell-figure img")).toBeVisible();

  const finishButton = page.getByRole("button", { name: /이 챕터 완료하기/ });
  await expect(finishButton).toBeDisabled();

  const shapeLab = page.locator(".shape-debug-lab");
  const shapeAnswers = ["(3,)", "(3, 3)", "[2, 3, 4]"];
  for (let index = 0; index < shapeAnswers.length; index += 1) {
    const mission = shapeLab.locator(".shape-debug-mission").nth(index);
    await mission.getByRole("button", { name: shapeAnswers[index], exact: true }).click();
    await mission.getByRole("button", { name: "예측 확인하기" }).click();
    await expect(mission).toHaveClass(/is-correct/);
  }
  await expect(shapeLab.getByText(/세 가지 shape 함정을 모두 해결했습니다/)).toBeVisible();
  await expect(finishButton).toBeDisabled();

  const axisLab = page.locator(".axis-builder-lab");
  const axisMissions = [
    { stage: "새 축 만들기", answer: "(2, 3)" },
    { stage: "기존 축 늘리기", answer: "(6,)" },
    { stage: "축 없애기", answer: "(3,)" },
  ];
  for (const mission of axisMissions) {
    await axisLab.getByRole("tab", { name: new RegExp(mission.stage) }).click();
    await axisLab.getByRole("radio", { name: mission.answer, exact: true }).check();
    await axisLab.getByRole("button", { name: "예측 확인", exact: true }).click();
    await expect(axisLab.getByText(/정확해요/)).toBeVisible();
  }
  await expect(axisLab.getByText("세 가지 축 연산을 모두 예측했습니다.")).toBeVisible();
  await expect(finishButton).toBeDisabled();

  for (const [id, answer] of [["orientation", "(3, 3)"], ["normalization", "정의되지 않는다"], ["tensor-shape", "[2, 4, 8]"], ["broadcast-shape", "[2, 4, 8]"], ["dot-product", "둘 다 0"]]) {
    await page.locator('[data-question-id="' + id + '"]').getByRole("button", { name: answer, exact: true }).click();
  }
  await page.locator('[data-check-purpose="core"]').getByRole("button", { name: "답 확인하기", exact: true }).click();
  await expect(page.getByText(/이해 확인 완료.*모든 필수 실습/)).toBeVisible();
  await expect(page.locator('[data-check-purpose="core"] .concept-question')).toHaveCount(5);
  await expect(page.locator('input[name="attention-context"]')).toHaveCount(0);
  await expect(page.locator('[data-check-purpose="core"] .answer-visual')).toHaveCount(5);
  await expect(page.locator('[data-check-purpose="core"]').getByText("그림으로 확인")).toHaveCount(5);
  await expect(finishButton).toBeEnabled();

  await finishButton.click();
  await expect(page.getByText("진도가 이 브라우저에 저장되었습니다.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress")))
    .toBe('["transformer-from-zero/vectors"]');

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByText("챕터 완료", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("keeps the vectors practice usable on a 390px reduced-motion viewport", async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/curricula/transformer-from-zero/chapters/vectors?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

  await expect(page.getByRole("heading", { name: "Vectors and Tensors" })).toBeVisible();
  const pageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(pageOverflow).toBeLessThanOrEqual(1);

  const notationSummaries = page.locator(".notation-quick-check summary");
  await expect(notationSummaries).toHaveCount(2);
  const undersizedNotationSummaries = await notationSummaries.evaluateAll((summaries) =>
    summaries.map((summary) => {
      const rect = summary.getBoundingClientRect();
      return {
        text: summary.textContent?.trim() ?? "",
        width: rect.width,
        height: rect.height,
      };
    }).filter(({ width, height }) => width < 44 || height < 44)
  );
  expect(undersizedNotationSummaries).toEqual([]);
  expect(await findUndersizedVisibleTouchTargets(page.locator(".lesson-article"))).toEqual([]);

  const firstMission = page.locator(".shape-debug-mission").first();
  await firstMission.getByRole("button", { name: "(1, 3)", exact: true }).click();
  await firstMission.getByRole("button", { name: "Check prediction" }).click();
  await expect(firstMission).toHaveClass(/is-incorrect/);
  await expect(firstMission.getByText("Trace the axes once more", { exact: true })).toBeVisible();

  await firstMission.getByRole("button", { name: "(3,)", exact: true }).click();
  await firstMission.getByRole("button", { name: "Check prediction" }).click();
  await expect(firstMission).toHaveClass(/is-correct/);
  await expect(firstMission.getByText("Correct", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Reset missions" }).click();
  await expect(firstMission).not.toHaveClass(/is-correct|is-incorrect/);
  await expect(page.locator(".shape-debug-progress strong")).toHaveText("0 / 3");
  expect(consoleErrors).toEqual([]);
});

test("retries and completes the independent vector practice without hidden choices", async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/curricula/transformer-from-zero/chapters/vectors?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

  // Independent practice is optional depth and starts folded; open it the way a learner does.
  await page.getByRole("link", { name: "06 Optional · Independent practice" }).click();
  await expect(page.locator("details.optional-learning-section").filter({ has: page.locator("#practice") }))
    .toHaveJSProperty("open", true);

  const practice = page.getByRole("region", {
    name: "Can you rebuild the shape rules with new inputs?",
  });
  await expect(practice).toBeVisible();

  await practice.getByRole("button", { name: "(3, 4) · ShapeError", exact: true }).click();
  await practice.getByRole("button", { name: "4", exact: true }).click();
  await practice.getByRole("button", { name: "Run both reshape tests" }).click();
  await expect(practice.getByText("Inspect the first failed rule, then run the same challenge again."))
    .toBeVisible();
  await expect(practice.locator(".practice-check-list article").first()).toHaveClass(/is-failed/);
  await expect(practice.locator(".practice-first-failure"))
    .toHaveText("FIX THIS RULE FIRST");
  await expect(practice.getByText("ShapeError", { exact: true })).toBeVisible();

  const correction = practice.locator(".practice-retry");
  await expect(correction).toHaveCount(2);
  await correction.first().press("Enter");
  await expect(practice.getByRole("button", { name: "(3, 4) · ShapeError", exact: true })).toBeFocused();
  await practice.getByRole("button", { name: "(3, 4) · (3, 6)", exact: true }).click();
  await expect(practice.getByRole("button", { name: "4", exact: true })).toHaveAttribute("aria-pressed", "true");
  await practice.getByRole("button", { name: "Run both reshape tests" }).click();
  await expect(correction).toHaveCount(1);
  await correction.press("Space");
  const four = practice.getByRole("button", { name: "4", exact: true });
  await expect(four).toBeFocused();
  await expect(four).toBeInViewport({ ratio: 1 });
  await four.press("Enter");
  await expect(correction).toBeVisible();
  await practice.getByRole("button", { name: "-1", exact: true }).click();
  await practice.getByRole("button", { name: "Run both reshape tests" }).click();
  await expect(correction).toHaveCount(0);
  await expect(practice.locator("span.is-complete").filter({ hasText: "✓ reshape(3, ?)" })).toBeVisible();

  await practice.getByRole("button", {
    name: "Next incomplete challenge Broadcast boundary",
  }).click();
  await expect(practice.getByRole("button", {
    name: "02 · Several steps Broadcast boundary",
  })).toHaveAttribute("aria-pressed", "true");
  await expect(practice.getByRole("button", { name: "Broadcast succeeds", exact: true }))
    .toBeFocused();
  await practice.getByRole("button", { name: "ShapeError", exact: true }).click();
  await practice.getByRole("button", { name: "Feature axis", exact: true }).click();
  await practice.getByRole("button", { name: "(1, 4, 1)", exact: true }).click();
  await practice.getByRole("button", { name: "Run and inspect the first failure" }).click();
  await expect(practice.locator("span.is-complete").filter({ hasText: "✓ Broadcast boundary" })).toBeVisible();

  const transfer = practice.getByRole("button", {
    name: "03 · Transfer QKᵀ shape",
  });
  await practice.getByRole("button", {
    name: "Next incomplete challenge QKᵀ shape",
  }).press("Enter");
  await expect(transfer).toHaveAttribute("aria-pressed", "true");
  await practice.getByRole("button", { name: "Queries × keys", exact: true }).press(" ");
  await practice.getByRole("button", { name: "Q @ K.T", exact: true }).click();
  await practice.getByRole("button", { name: "Run both Attention tests" }).click();
  await expect(practice.locator("span.is-complete").filter({ hasText: "✓ QKᵀ shape" })).toBeVisible();

  await expect(practice.getByText("3 / 3", { exact: true })).toBeVisible();
  await expect(
    practice.locator(".practice-deck-footer-actions .button-primary"),
  ).toHaveCount(0);
  expect(await page.locator("select").count()).toBe(0);
  expect(await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )).toBeLessThanOrEqual(1);
  const undersized = await practice.locator("button:enabled").evaluateAll((buttons) =>
    buttons.filter((button) => {
      const rect = button.getBoundingClientRect();
      return rect.width < 44 || rect.height < 44;
    }).map((button) => button.textContent?.trim() ?? "")
  );
  expect(undersized).toEqual([]);

  await practice.getByRole("button", { name: "Reset all three challenges" }).click();
  await expect(practice.getByText("0 / 3", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("incorrect guesses get specific hints and only the edited question loses its grade", async ({ page }) => {
  await page.goto("/curricula/transformer-from-zero/chapters/vectors?lang=ko");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const check = page.locator('[data-check-purpose="core"]');
  const first = check.locator('[data-question-id="orientation"]');
  for (const field of await check.locator("fieldset").all()) {
    await field.locator(".concept-option").last().click();
  }
  const submit = check.locator('button[type="submit"]');
  await submit.click();
  await expect(check.locator(".concept-feedback")).toHaveCount(5);
  await expect(first.locator('[data-verdict="incorrect"] > span')).toHaveText("×");
  await expect(first.getByText("각 축의 길이가 서로 같거나 한쪽이 1인지 확인하세요.")).toBeVisible();
  await expect(first.locator("details > strong")).toBeHidden();
  const example = first.locator(".concept-hint-example");
  await expect(example.locator("summary")).toHaveText("예제로 한 걸음 더");
  await expect(example.locator("p")).toBeHidden();
  await example.locator("summary").click();
  await expect(example.locator("p")).toBeVisible();
  await expect(first.locator("details > strong")).toBeHidden();
  await first.getByText("정답과 풀이 보기").click();
  await expect(first.locator("details > strong")).toBeVisible();
  await expect(first.locator("details > strong")).toContainText("(3, 3)");
  await first.locator('[data-option-value="flat"]').click();
  await expect(check.locator(".concept-feedback")).toHaveCount(4);
  await submit.click();
  await expect(first.getByText(/두 입력 모두 축이 두 개/)).toBeVisible();
  await expect(example.locator("p")).toBeHidden();
  await expect(first.locator("details > strong")).toBeHidden();
  await first.locator(".concept-review-link").click();
  await expect(page.locator("#orientation")).toBeInViewport();
});
