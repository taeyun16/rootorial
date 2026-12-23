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
  await expect(stage.getByText("Drag the white dot")).toBeVisible();
  const disclosure = stage.getByRole("button", { name: "Vector values and Python code" });
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(stage.locator(".concept-stage-metrics")).toBeHidden();
  await expect(stage.locator(".concept-stage-code")).toBeHidden();
  await disclosure.press("Enter");
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect(stage.getByRole("complementary", { name: "Python code and output" })).toBeVisible();
  await expect(stage.locator(".concept-stage-metrics")).toBeVisible();

  const mission = stage.locator(".concept-stage-mission");
  await expect(mission).toHaveCount(0);
  await page.getByRole("button", { name: "Try a 60-second lesson" }).click();
  await expect(canvas).toBeFocused();
  // The click must change what the learner sees, even when the scene is already on screen.
  await expect(mission).toBeVisible();
  await expect(mission.getByRole("status")).toContainText("1/2");
  await expect(stage.getByRole("button", { name: "Play motion" })).toBeVisible();

  const vectorValue = stage.locator(".concept-stage-metrics dd").first();
  const before = await vectorValue.textContent();
  await canvas.press("ArrowRight");
  await expect(vectorValue).not.toHaveText(before ?? "");
  await expect(mission.getByRole("status")).toContainText("2/2");
  await expect(mission.getByRole("status")).toContainText(/1\.00.*0\.05/);
  await expect(stage).toHaveAttribute("data-mission", "unit");

  // Reset to (1.63, 1.15), then step to (0.63, 0.75): magnitude 0.98, within the 0.05 tolerance of a unit vector.
  await stage.getByRole("button", { name: "Reset" }).click();
  await expect(vectorValue).toHaveText("[1.63, 1.15]");
  await expect(stage).toHaveAttribute("data-mission", "unit");
  for (const key of ["Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowDown", "ArrowUp"]) await canvas.press(key);
  await expect(vectorValue).toHaveText("[0.63, 0.75]");
  await expect(canvas).toHaveAccessibleDescription(/arrow keys/);
  await expect(stage.locator('[aria-live="polite"]')).toContainText("magnitude 0.98");
  await expect(stage).toHaveAttribute("data-mission", "done");
  await expect(mission.getByRole("status")).toContainText("unit vector");
  await expect(mission.getByRole("status")).toContainText("passed with a magnitude of 0.98");
  await canvas.press("ArrowDown");
  await expect(stage.locator(".concept-stage-metrics dd").nth(1)).toHaveText("0.91");
  await expect(mission.getByRole("status")).toContainText("passed with a magnitude of 0.98");
  await disclosure.press("Space");
  await expect(disclosure).toBeFocused();
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
});

test("shows the Korean 60-second mission after the preview button on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const stage = page.getByTestId("rootorial-learning-scene").first();
  await expect(stage.locator("canvas")).toHaveAttribute("data-ready", "true");
  await expect(stage.getByText("흰 점을 끌어 보세요")).toBeVisible();
  await page.getByRole("button", { name: "60초 학습 미리보기" }).click();
  const status = stage.locator(".concept-stage-mission").getByRole("status");
  await expect(status).toBeInViewport();
  await expect(status).toContainText("1/2");
  await expect(stage.locator(".concept-stage-mission")).not.toContainText(/[A-Za-z]{4,}/);

  // Reach (0.03, 0.85) without crossing the target, then return there after passing.
  await stage.getByRole("button", { name: "초기화" }).click();
  const canvas = stage.locator("canvas");
  const magnitude = stage.locator(".concept-stage-mission span");
  for (const key of ["Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowLeft", "ArrowLeft",
    "Shift+ArrowDown", "ArrowUp", "ArrowUp"]) await canvas.press(key);
  await expect(magnitude).toHaveText("지금 ‖v‖ = 0.85");
  await expect(status).toContainText(/2\/2.*1\.00.*0\.05/);
  await canvas.press("Shift+ArrowRight");
  await expect(status).toContainText("통과 당시 크기는 1.00");
  await canvas.press("Shift+ArrowLeft");
  await expect(magnitude).toHaveText("지금 ‖v‖ = 0.85");
  await expect(status).toContainText("통과 당시 크기는 1.00");
});

for (const [width, lang] of [[1440, "ko"], [320, "en"]] as const) {
  test(`keeps a continuous home mission drag stable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/?lang=${lang}`);
    const stage = page.locator("#hero-learning-preview");
    const canvas = stage.locator("canvas");
    await expect(canvas).toHaveAttribute("data-ready", "true");
    await page.getByRole("button", { name: /60초 학습 미리보기|Try a 60-second lesson/ }).click();
    await expect(canvas).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
    await canvas.scrollIntoViewIfNeeded();
    const bounds = await canvas.boundingBox();
    if (!bounds) throw new Error("Missing vector canvas");
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    const x = bounds.x + bounds.width / 2;
    let y = bounds.y + bounds.height * 0.25;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(stage).toHaveAttribute("data-mission", "unit");
    expect(await canvas.boundingBox()).toEqual(bounds);
    // Approach the origin slowly enough to sample the target without relying on an exact camera projection.
    while (y < bounds.y + bounds.height / 2 && await stage.getAttribute("data-mission") === "unit") {
      y += 3;
      await page.mouse.move(x, y);
    }
    await expect(stage).toHaveAttribute("data-mission", "done");
    expect(await canvas.boundingBox()).toEqual(bounds);
    const magnitude = async () => Number((await stage.locator(".concept-stage-mission span").textContent())?.split("= ")[1]);
    const passed = await magnitude();
    await page.mouse.move(x, y + 1);
    expect(Math.abs(await magnitude() - passed)).toBeLessThan(0.05);
    await page.mouse.move(x, y + 10);
    await page.mouse.up();
    expect(await magnitude()).toBeLessThan(passed);
    expect(await canvas.boundingBox()).toEqual(bounds);
  });
}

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
