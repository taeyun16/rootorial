import { expect, test, type Locator } from "@playwright/test";
import { expectCompletionClosedInPreview, previewAddress, previewBanner, publicAddress, signInAsAdminIfConfigured, withoutClosedPageNotice } from "./helpers";
import { openAllOptionalDepth } from "./optional-depth";

const previewPath = previewAddress("/admin/preview/curricula/transformer-from-zero/chapters/sequences");
const publicPath = "/curricula/transformer-from-zero/chapters/sequences";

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

test("completes memory evidence, four repairs, and concepts in the Korean draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 06. 순서가 있는 데이터 · Rootorial");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "RNN을 시간축으로 펼쳐 hidden state와 같은 cell의 recurrence를 직접 다루고, 시간축 gradient와 LSTM cell update를 계산하며, 앞부분이 미래를 보지 않는지 디버깅합니다.",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(previewBanner(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "순서가 있는 데이터" })).toBeVisible();
  await expect(page.getByText("필수 LAB · ORDER → STATE → MEMORY", { exact: true })).toBeVisible();
  await expect(page.getByText("별도 활동 · SEQUENCE RULE DEBUGGER", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "시간축 recurrence와 gradient 경로를 실제 NumPy로 다시 펼칩니다" })).toBeVisible();
  await expect(page.getByText("batch에서 순서 민감성 증명", { exact: true })).toBeVisible();
  await expect(page.getByText("긴 recurrent 경로의 gradient 고치기", { exact: true })).toBeVisible();
  await expect(page.locator(".sequences-python-bridge .notebook-cell")).toHaveCount(2);

  const lab = page.locator(".sequences-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });

  const prediction = choiceGroup(lab, "마지막 기억 예측");
  const run = lab.getByRole("button", { name: "기억 변화 계산하기" });
  const gain = lab.getByLabel("RNN recurrent gain");

  await gain.fill("0");
  await choose(lab, "마지막 기억 예측", "faded");
  await run.click();
  await expect(lab.locator(".sequences-runtime-fallback")).toContainText("브라우저에서 sequence 계산을 실행하지 못했습니다");
  const safeReset = lab.getByRole("button", { name: "안전하게 초기화" });
  await safeReset.click();
  await expect(prediction.getByRole("button").first()).toBeFocused();
  await expect(gain).toHaveValue("0.5");
  await expect(lab.locator(".sequences-runtime-fallback")).toHaveCount(0);

  await gain.fill("0.35");
  await choose(lab, "마지막 기억 예측", "retained");
  await run.click();
  await expect(run).toBeFocused();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("예측 수정 필요");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(0);

  await lab.getByRole("button", { name: "현재 실행 다시 예측" }).click();
  await choose(lab, "마지막 기억 예측", "faded");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("연습 기록");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(0);

  await lab.getByRole("button", { name: "현재 실행 다시 예측" }).click();
  await gain.fill("0.5");
  await choose(lab, "마지막 기억 예측", "faded");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("예측 확인");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(1);
  const firstStep = lab.locator(".sequences-timestep-picker button").first();
  const lastStep = lab.locator(".sequences-timestep-picker button").last();
  await firstStep.click();
  await expect(firstStep).toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator(".sequences-step-panel")).toContainText("입력 t0을 읽은 뒤의 기억은 h[1]");
  await expect(lab.locator(".sequences-step-panel")).toContainText("∂h[1]/∂x[0]");
  await expect(lab.locator(".sequences-live-feedback")).toContainText("다른 timestep 하나");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(1);
  await lastStep.click();
  await expect(lastStep).toHaveAttribute("aria-pressed", "true");
  const length = await lab.locator(".sequences-timestep-picker button").count();
  await expect(lab.locator(".sequences-step-panel")).toContainText(`입력 t${length - 1}을 읽은 뒤의 기억은 h[${length}]`);
  await expect(lab.locator(".sequences-live-feedback")).toContainText("두 timestep 비교");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(2);

  const resetLab = lab.getByRole("button", { name: "실습 전체 초기화" });
  await resetLab.click();
  await expect(resetLab).toBeFocused();
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(0);
  await gain.fill("0.4");
  await choose(lab, "마지막 기억 예측", "faded");
  await run.click();
  await lab.locator(".sequences-timestep-picker button").first().click();
  await lab.locator(".sequences-timestep-picker button").last().click();
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(2);

  await lab.getByRole("radio", { name: "LSTM" }).check();
  await choose(lab, "마지막 기억 예측", "faded");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("예측 수정 필요");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(2);
  await lab.getByRole("button", { name: "현재 실행 다시 예측" }).click();
  await choose(lab, "마지막 기억 예측", "retained");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("연습 기록");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(2);
  await lab.getByRole("button", { name: "짧은 간격" }).click();
  await choose(lab, "마지막 기억 예측", "retained");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("예측 확인");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(3);
  await expect(lab.locator(".sequences-trace-workspace > header")).toContainText("∂c_final/∂x_signal");
  await lab.locator(".sequences-timestep-picker button").nth(1).click();
  await expect(lab.locator(".sequences-step-panel")).toContainText("cell에 남은 신호의 민감도");
  await expect(lab.locator(".sequences-step-panel")).toContainText("∂c[2]/∂x[0]");
  await expect(lab.locator(".sequences-step-panel")).toContainText("hidden에 드러난 신호의 민감도");

  const reversedPreset = lab.getByRole("button", { name: "순서 뒤집기" });
  await reversedPreset.click();
  await expect(reversedPreset).toHaveAttribute("aria-pressed", "true");
  await choose(lab, "마지막 기억 예측", "reversed");
  await run.click();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("예측 확인");
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(4);
  await firstStep.click();
  await expect(lab.locator(".sequences-step-panel")).toContainText("∂h[1]/∂x[2]");
  await expect(lab.locator(".sequences-step-panel dt").filter({ hasText: "∂h[1]/∂x[2]" }).locator("..").locator("dd")).toHaveText("0");
  await lastStep.click();
  await expect(lab.locator(".sequences-step-panel")).toContainText("∂h[3]/∂x[2]");

  const incidents = page.locator(".sequences-debug-card");
  await expect(incidents).toHaveCount(4);
  const orderIncident = incidents.nth(0);
  await choose(orderIncident, "1번 sequence 사례 수리", "mean-pooling");
  await orderIncident.getByRole("button", { name: "수리 적용·규칙 확인" }).click();
  await expect(orderIncident).toHaveClass(/is-incorrect/);
  await expect(orderIncident.locator(".sequences-debug-feedback")).toContainText("평균은 교환법칙");

  const repairs = [
    "ordered-recurrence",
    "prefix-only",
    "forget-old-plus-input-candidate",
    "output-gates-hidden",
  ] as const;
  for (let index = 0; index < repairs.length; index += 1) {
    const incident = incidents.nth(index);
    await choose(incident, `${index + 1}번 sequence 사례 수리`, repairs[index]);
    const applyRepair = incident.getByRole("button", { name: "수리 적용·규칙 확인" });
    await applyRepair.click();
    await expect(applyRepair).toBeFocused();
    await expect(incident).toHaveClass(/is-correct/);
    await expect(incident.getByText("규칙 복구", { exact: true })).toBeVisible();
  }
  await expect(page.locator(".sequences-debug-progress strong")).toHaveText("4 / 4");

  await page.locator('[data-question-id="hidden-shape"] [data-option-value="hidden-is-bh-trace-is-bth"]').click();
  await page.locator('[data-question-id="shared-recurrence"] [data-option-value="same-cell-updates-ordered-state"]').click();
  await page.locator('[data-question-id="temporal-gradient"] [data-option-value="product-of-local-jacobians"]').click();
  await page.locator('[data-question-id="lstm-cell-update"] [data-option-value="forget-carry-plus-input-candidate"]').click();
  await page.locator('[data-question-id="causal-prefix"] [data-option-value="state-uses-current-and-past-only"]').click();
  await page.getByRole("button", { name: "시퀀스 규칙 확인하기" }).click();
  await expect(page.getByText("이해 확인 완료 — 필수 기억 실습도 끝났는지 확인하세요.")).toBeVisible();

  await expect(page.locator(".sequences-completion-checklist .is-complete")).toHaveCount(3);
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("keeps the English draft keyboard-usable at 390px with reduced motion and no heavy runtime", async ({ page }) => {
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
  await expect(page).toHaveTitle("[Preview] 06. Sequential Data · Rootorial");
  await expect(page.getByRole("heading", { name: "Sequential Data" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Unroll the recurrence and its gradient path again in real NumPy" })).toBeVisible();
  await expect(page.getByText("Prove order sensitivity in a batch", { exact: true })).toBeVisible();
  await expect(page.getByText("Fix the gradient through a long recurrent path", { exact: true })).toBeVisible();
  await expect(page.locator(".sequences-python-bridge .notebook-cell")).toHaveCount(2);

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

  const lab = page.locator(".sequences-memory-lab");
  const prediction = choiceGroup(lab, "Final-state prediction");
  const run = lab.getByRole("button", { name: "Calculate memory changes" });
  await lab.getByRole("radio", { name: "LSTM" }).check();
  await lab.getByRole("button", { name: "Short gap" }).click();
  await choose(lab, "Final-state prediction", "retained");
  await run.click();
  await expect(lab.locator(".sequences-evidence .is-complete")).toHaveCount(0);
  await lab.getByRole("button", { name: "Reset lab" }).click();

  const reversedPreset = lab.getByRole("button", { name: "Reverse order" });
  await reversedPreset.focus();
  await reversedPreset.press("Enter");
  await expect(reversedPreset).toBeFocused();
  await expect(reversedPreset).toHaveAttribute("aria-pressed", "true");
  expect(await reversedPreset.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");

  await choose(lab, "Final-state prediction", "reversed");
  await run.focus();
  await run.press("Enter");
  await expect(run).toBeFocused();
  await expect(lab.locator(".sequences-live-feedback")).toContainText("Prediction confirmed");
  const firstTimestep = lab.locator(".sequences-timestep-picker button").first();
  const timestep = lab.locator(".sequences-timestep-picker button").last();
  await firstTimestep.focus();
  await firstTimestep.press("Enter");
  await expect(firstTimestep).toBeFocused();
  await expect(firstTimestep).toHaveAttribute("aria-pressed", "true");
  await timestep.focus();
  await timestep.press("Enter");
  await expect(timestep).toBeFocused();
  await expect(timestep).toHaveAttribute("aria-pressed", "true");

  const targets = [
    reversedPreset,
    lab.getByLabel("RNN recurrent gain"),
    prediction,
    run,
    timestep,
  ];
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  const overflowingSurfaces = await page.locator(
    ".sequences-memory-lab, .sequences-run-grid, .sequences-trace-workspace, .sequences-step-panel, .sequences-debugger-lab, .sequences-debug-grid, .sequences-order-pair, .sequences-gate-roles, .sequences-chapter-shell .math-formula-display",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({
      className: element.className,
      overflow: element.scrollWidth - element.clientWidth,
    })));
  expect(overflowingSurfaces).toEqual([]);
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

  const firstIncident = page.locator(".sequences-debug-card").first();
  await choose(firstIncident, "Repair for sequence incident 1", "mean-pooling");
  const applyRepair = firstIncident.getByRole("button", { name: "Apply repair and run rule" });
  await applyRepair.focus();
  await applyRepair.press("Enter");
  await expect(applyRepair).toBeFocused();
  await expect(firstIncident).toHaveClass(/is-incorrect/);
  await expect(firstIncident.locator(".sequences-debug-feedback")).toContainText("commutative mean");
  const resetDebugger = page.getByRole("button", { name: "Reset debugger" });
  await resetDebugger.focus();
  await resetDebugger.press("Enter");
  await expect(choiceGroup(firstIncident, "Repair for sequence incident 1").locator('[aria-pressed="true"]')).toHaveCount(0);

  expect(heavyRuntimeRequests).toEqual([]);
  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("retries and completes the independent Sequences practice on fresh examples", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);

  const practice = page.locator(".sequences-practice-deck");
  await expect(practice.getByRole("heading", {
    name: "Can you rebuild state over time on new sequences?",
  })).toBeVisible();

  await choose(practice, "Predict the state trace for both sequences", "final-state-only");
  await choose(practice, "learnerRecurrence", "input-only");
  await practice.getByRole("button", { name: "Run both recurrence examples" }).click();
  await expect(practice.getByText("Inspect the first failed rule, then run the same challenge again.")).toBeVisible();

  await choose(practice, "Predict the state trace for both sequences", "state-per-timestep");
  await choose(practice, "learnerRecurrence", "shared-recurrence");
  await practice.getByRole("button", { name: "Run both recurrence examples" }).click();
  await expect(practice.getByText("1 / 3", { exact: true })).toBeVisible();

  const gradientChallenge = practice.getByRole("button", {
    name: "02 · Several steps ∂hT/∂x0",
  });
  await gradientChallenge.focus();
  await gradientChallenge.press("Enter");
  await choose(practice, "Predict the x0→hT gradient path", "all-local-edges");
  await choose(practice, "learnerTemporalPath", "include-recurrent-gains");
  await practice.getByRole("button", { name: "Run both temporal-gradient rules" }).click();

  const carryChallenge = practice.getByRole("button", {
    name: "03 · Transfer c / h",
  });
  await carryChallenge.focus();
  await carryChallenge.press("Space");
  await choose(practice, "Predict cell and hidden when o=0", "cell-survives-closed-output");
  await choose(practice, "learnerCellReveal", "output-erases-cell");
  await practice.getByRole("button", { name: "Run both gated-carry transfers" }).click();
  await expect(practice.locator("article.is-failed")).toHaveCount(1);
  await expect(practice.locator("article.is-failed")).toContainText("Visible gates");
  await expect(practice.locator("article.is-passed").filter({ hasText: "Second gates" })).toBeVisible();
  await expect(practice.getByText("2 / 3", { exact: true })).toBeVisible();
  await choose(practice, "learnerCellReveal", "carry-write-reveal");
  await practice.getByRole("button", { name: "Run both gated-carry transfers" }).click();
  await expect(practice.getByText("3 / 3", { exact: true })).toBeVisible();

  await expectCompletionClosedInPreview(page);
  expect(await practice.locator("select").count()).toBe(0);
  const undersized = await practice.locator("button:not(:disabled)").evaluateAll(
    (buttons) => buttons.filter((button) => {
      const box = button.getBoundingClientRect();
      return box.width < 44 || box.height < 44;
    }).map((button) => button.textContent),
  );
  expect(undersized).toEqual([]);

  await practice.getByRole("button", { name: "Reset all three challenges" }).click();
  await expect(practice.getByText("0 / 3", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("full reset reopens LSTM predictions after both intervals were revealed", async ({ page }) => {
  await signInAsAdminIfConfigured(page);
  await page.goto(previewPath + "?lang=en");
  const lab = page.locator(".sequences-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  const run = lab.getByRole("button", { name: "Calculate memory changes" });
  const lstm = lab.getByRole("radio", { name: "LSTM" });
  const progress = lab.locator(".sequences-evidence .is-complete");
  await lstm.check();
  for (const gap of ["Long gap", "Short gap"]) {
    await lab.getByRole("button", { name: gap }).click();
    await choose(lab, "Final-state prediction", "faded");
    await run.click();
    await expect(progress).toHaveCount(0);
  }
  await lab.getByRole("button", { name: "Retry current setup" }).click();
  await choose(lab, "Final-state prediction", "retained");
  await run.click();
  await expect(progress).toHaveCount(0);
  await lab.getByRole("button", { name: "Reset lab" }).click();
  await lstm.check();
  await choose(lab, "Final-state prediction", "retained");
  await run.click();
  await expect(progress).toHaveCount(1);
  await expect(progress).toContainText("LSTM retention");
});
