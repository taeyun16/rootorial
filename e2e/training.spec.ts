import { expect, test, type Locator } from "@playwright/test";
import { expectCompletionClosedInPreview, previewAddress, previewBanner, publicAddress, signInAsAdminIfConfigured, withoutClosedPageNotice } from "./helpers";
import { openAllOptionalDepth } from "./optional-depth";

const previewPath = previewAddress("/admin/preview/curricula/transformer-from-zero/chapters/training");
const publicPath = "/curricula/transformer-from-zero/chapters/training";

type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];

function choiceGroup(scope: Locator, label: string) {
  return scope.getByRole("group", { name: label });
}

async function choose(scope: Locator, label: string, value: string) {
  const option = choiceGroup(scope, label).locator(`[data-choice-value="${value}"]`);
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
  return option;
}

async function signInAsAdmin(page: TestPage) {
  await signInAsAdminIfConfigured(page);
}

function watchHeavyRuntimeRequests(page: TestPage) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    const path = url.pathname.toLowerCase();
    if (
      path.includes("/pyodide-worker.js")
      || url.hostname === "cdn.jsdelivr.net" && path.includes("/pyodide")
      || path.includes("unkernel")
      || path.includes("/api/workers-ai/")
      || path.includes("/api/ai/")
      || /\.(?:wasm|onnx|safetensors|gguf)$/.test(path)
      || /\/(?:models?|webgpu)\//.test(path)
    ) requests.push(request.url());
  });
  return requests;
}

function watchConsoleErrors(page: TestPage) {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return consoleErrors;
}

async function runBatch(
  lab: ReturnType<TestPage["locator"]>,
  prediction: string,
) {
  await choose(lab, "다음 update 뒤 batch CE와 전체 CE가 움직일 방향", prediction);
  const run = lab.getByRole("button", { name: "다음 묶음 학습하기" });
  await run.click();
  await expect(lab.locator(".training-prediction-fieldset .button-primary")).toBeFocused();
}

test("completes mini-batch training, four repairs, and concepts in the Korean admin draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 04. 딥러닝 학습 구조 · Rootorial");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "class 3개의 logits에 Softmax와 Cross Entropy를 적용해 mini-batch와 Adam update로 학습하고, validation과 Dropout이 어디서 달라지는지 실행하며 디버깅합니다.",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(previewBanner(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "딥러닝 학습 구조" })).toBeVisible();
  await expect(page.getByText("필수 LAB · MINI-BATCH → ADAM", { exact: true })).toBeVisible();
  await expect(page.getByText("별도 활동 · TRAINING LOOP DEBUGGER", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "batch 실습에서 틀리기 쉬운 두 곳을 실제 NumPy로 다시 돌려 봅니다" })).toBeVisible();
  await expect(page.getByText("Softmax의 class 축 한 줄 고치기", { exact: true })).toBeVisible();
  await expect(page.getByText("한 epoch 동안의 Adam 상태 추적", { exact: true })).toBeVisible();
  await expect(page.locator(".training-python-bridge .notebook-cell")).toHaveCount(2);
  await expect(page.locator(".training-python-bridge .notebook-cell-support-code")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "핵심 코드 보기" })).toHaveCount(1);

  const lab = page.locator(".training-batch-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
  await choose(lab, "다음 update 뒤 batch CE와 전체 CE가 움직일 방향", "both-down");
  await lab.getByRole("button", { name: "다음 묶음 학습하기" }).click();
  await expect(lab.locator(".training-live-summary")).toContainText("예측 수정 필요");
  await expect(lab.locator(".training-live-summary")).toContainText("현재 batch CE ↓ · 전체 CE ↑");
  await expect(lab.locator(".training-live-summary")).toContainText("나머지 다섯");
  await lab.getByRole("button", { name: "첫 묶음 다시 예측" }).click();
  await expect(lab.locator(".training-prediction-fieldset [data-choice-value]").first()).toBeFocused();
  await expect(lab.locator(".training-prediction-fieldset [aria-pressed=true]")).toHaveCount(0);
  await expect(lab.locator(".training-evidence .is-complete")).toHaveCount(0);

  await expect(lab.locator(".training-batch-scope")).toContainText("1, 2번");
  await runBatch(lab, "batch-down-full-up");
  await expect(lab.locator(".training-batch-scope")).toContainText("3, 4번");
  await expect(lab.locator(".training-live-summary")).toContainText("예측 확인");
  await runBatch(lab, "both-down");
  await lab.getByRole("button", {
    name: /update 2 뒤 W, hidden 1, class 0:/,
  }).click();
  await expect(lab.locator(".training-parameter-trace")).toContainText("m before");
  await runBatch(lab, "both-down");
  await runBatch(lab, "both-down");
  await expect(lab.getByText("Mini-batch 훈련 증거 완성", { exact: true })).toBeVisible();
  await expect(lab.locator(".training-evidence .is-complete")).toHaveCount(6);
  await expect(lab.getByRole("img", { name: "업데이트별 전체 데이터 cross entropy" })).toBeVisible();

  const incidents = page.locator(".training-debug-card");
  await expect(incidents).toHaveCount(4);
  const softmaxIncident = incidents.nth(0);
  await choose(softmaxIncident, "1번 사례 patch", "global-softmax");
  await softmaxIncident.getByRole("button", { name: "patch 적용·규칙 확인" }).click();
  await expect(softmaxIncident).toHaveClass(/is-incorrect/);
  await expect(softmaxIncident.locator(".training-debug-feedback")).toContainText("softmax 분모");

  const repairs = [
    "row-stable",
    "true-class-mean-logits",
    "clear-gradient-keep-moments",
    "inverted-train-eval-off",
  ] as const;
  for (let index = 0; index < repairs.length; index += 1) {
    const incident = incidents.nth(index);
    await choose(incident, `${index + 1}번 사례 patch`, repairs[index]);
    const run = incident.getByRole("button", { name: "patch 적용·규칙 확인" });
    await run.click();
    await expect(run).toBeFocused();
    await expect(incident).toHaveClass(/is-correct/);
    await expect(incident.getByText("규칙 복구", { exact: true })).toBeVisible();
  }
  await expect(page.locator(".training-debug-progress strong")).toHaveText("4 / 4");

  await page.locator('[data-question-id="epoch-update-count"] [data-option-value="ceil-samples-over-batch"]').click();
  await page.locator('[data-question-id="softmax-axis"] [data-option-value="classes-within-each-row"]').click();
  await page.locator('[data-question-id="fused-cross-entropy"] [data-option-value="raw-logits-true-label-mean"]').click();
  await page.locator('[data-question-id="checkpoint-choice"] [data-option-value="minimum-validation-loss"]').click();
  await page.locator('[data-question-id="dropout-mode"] [data-option-value="train-random-eval-off"]').click();
  await page.getByRole("button", { name: "훈련 루프 확인하기" }).click();
  await expect(page.getByText("이해 확인 완료 — 필수 mini-batch 실습도 끝났는지 확인하세요.")).toBeVisible();

  await expect(page.locator(".training-completion-checklist .is-complete")).toHaveCount(3);
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("keeps the English draft keyboard-usable at 390px with no heavy runtime or public access", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);

  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[Preview] 04. Deep Learning Training · Rootorial");
  await expect(page.getByRole("heading", { name: "Deep Learning Training" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rerun two easy-to-miss parts of the batch lab in real NumPy" })).toBeVisible();
  await expect(page.getByText("Fix the Softmax class axis in one line", { exact: true })).toBeVisible();
  await expect(page.getByText("Trace Adam state across one epoch", { exact: true })).toBeVisible();
  await expect(page.locator(".training-python-bridge .notebook-cell")).toHaveCount(2);
  await expect(page.locator(".training-python-bridge .notebook-cell-support-code")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Show learner code" })).toHaveCount(1);

  const untranslated = await page.locator(".lesson-article").evaluate((root) => {
    const rows: string[] = [];
    for (const element of Array.from(root.querySelectorAll("*"))) {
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
      if (/[\uAC00-\uD7A3]/.test(value)) rows.push(value);
    }
    return rows;
  });
  expect(untranslated).toEqual([]);

  const horizontalOverflow = () => page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

  const lab = page.locator(".training-batch-lab");
  const explorePreset = lab.getByRole("button", { name: "Explore · interleaved" });
  await explorePreset.focus();
  await explorePreset.press("Enter");
  await expect(explorePreset).toHaveAttribute("aria-pressed", "true");
  expect(await explorePreset.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");

  const resetLab = lab.getByRole("button", { name: "Reset lab" });
  await resetLab.focus();
  await resetLab.press("Enter");
  await expect(choiceGroup(lab, "Batch and full CE direction for the next update").locator('[aria-pressed="true"]')).toHaveCount(0);

  const requiredPreset = lab.getByRole("button", { name: "Required diagnostic · grouped classes" });
  await requiredPreset.focus();
  await requiredPreset.press("Enter");
  await expect(requiredPreset).toHaveAttribute("aria-pressed", "true");
  const run = lab.getByRole("button", { name: "Next mini-batch forward → Adam" });
  await run.focus();
  await run.press("Enter");
  await expect(lab.locator(".training-live-summary")).toContainText("Choose a prediction before running");
  await choose(lab, "Batch and full CE direction for the next update", "batch-down-full-up");
  await run.focus();
  await run.press("Enter");
  await expect(run).toBeFocused();
  await expect(lab.locator(".training-live-summary")).toContainText("Prediction confirmed");
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
  const overflowingSurfaces = await page.locator(
    ".training-batch-lab, .training-step-workspace, .training-parameter-inspector, .training-python-bridge, .training-python-bridge .notebook-cell, .training-debugger-lab, .training-debug-grid",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({
      className: element.className,
      overflow: element.scrollWidth - element.clientWidth,
    })));
  expect(overflowingSurfaces).toEqual([]);

  const firstIncident = page.locator(".training-debug-card").first();
  await choose(firstIncident, "Patch for incident 1", "column-softmax");
  const runRepair = firstIncident.getByRole("button", { name: "Apply patch and run rule" });
  await runRepair.focus();
  await runRepair.press("Enter");
  await expect(runRepair).toBeFocused();
  await expect(firstIncident).toHaveClass(/is-incorrect/);
  await expect(firstIncident.locator(".training-debug-feedback")).toContainText("softmax denominator");
  const resetDebugger = page.getByRole("button", { name: "Reset debugger" });
  await resetDebugger.focus();
  await resetDebugger.press("Enter");
  await expect(choiceGroup(firstIncident, "Patch for incident 1").locator('[aria-pressed="true"]')).toHaveCount(0);
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

  expect(heavyRuntimeRequests).toEqual([]);
  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("retries and completes the independent Training practice on fresh batches", async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);

  const practice = page.getByRole("region", {
    name: "Can you rebuild a training step on new batches?",
  });
  await expect(practice).toBeVisible();

  await choose(
    practice,
    "Predict the class-gradient sum for both rows",
    "positive-sum-both",
  );
  await choose(practice, "learnerGradient", "probabilities-only");
  await practice.getByRole("button", { name: "Run both class rows" }).click();
  await expect(practice.getByText(
    "Inspect the first failed rule, then run the same challenge again.",
  )).toBeVisible();

  await choose(
    practice,
    "Predict the class-gradient sum for both rows",
    "zero-sum-both",
  );
  await choose(
    practice,
    "learnerGradient",
    "probability-minus-onehot",
  );
  await practice.getByRole("button", { name: "Run both class rows" }).click();
  await expect(practice.locator("footer").getByText("✓ ∂CE/∂logits", { exact: true })).toBeVisible();

  const reductionChallenge = practice.getByRole("button", {
    name: "02 · Several steps Mean reduction",
    exact: true,
  });
  await reductionChallenge.press("Enter");
  await expect(reductionChallenge).toHaveAttribute("aria-pressed", "true");
  await choose(
    practice,
    "Predict the mean gradient after duplicating every sample",
    "same-gradient",
  );
  await choose(practice, "learnerReduction", "mean");
  await practice.getByRole("button", {
    name: "Run both duplicated-batch rules",
  }).click();
  await expect(practice.locator("footer").getByText("✓ Mean reduction", { exact: true })).toBeVisible();

  const adamChallenge = practice.getByRole("button", {
    name: "03 · Transfer Adam memory",
    exact: true,
  });
  await adamChallenge.press(" ");
  await expect(adamChallenge).toHaveAttribute("aria-pressed", "true");
  await choose(
    practice,
    "Predict gradient and state at the new batch boundary",
    "continue-moments",
  );
  await choose(practice, "learnerStatePolicy", "preserve-state");
  await practice.getByRole("button", {
    name: "Run both Adam-state transfers",
  }).click();
  await expect(practice.locator("footer").getByText("✓ Adam memory", { exact: true })).toBeVisible();
  await expect(practice.getByText("3 / 3", { exact: true })).toBeVisible();

  expect(await page.locator("select").count()).toBe(0);
  expect(await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )).toBeLessThanOrEqual(1);
  const undersized = await practice.locator("button:enabled").evaluateAll(
    (buttons) => buttons
      .filter((button) => {
        const rect = button.getBoundingClientRect();
        return rect.width < 44 || rect.height < 44;
      })
      .map((button) => button.textContent?.trim() ?? ""),
  );
  expect(undersized).toEqual([]);

  await practice.getByRole("button", {
    name: "Reset all three challenges",
  }).click();
  await expect(practice.getByText("0 / 3", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
