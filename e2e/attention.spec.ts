import { expect, test, type Locator } from "@playwright/test";
import { completionButton, expectCompletionClosedInPreview, previewAddress, previewBanner, publicAddress, signInAsAdminIfConfigured, withoutClosedPageNotice } from "./helpers";
import { openAllOptionalDepth } from "./optional-depth";

const previewPath = previewAddress("/admin/preview/curricula/transformer-from-zero/chapters/attention");
const publicPath = "/curricula/transformer-from-zero/chapters/attention";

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

async function attentionOverflow(page: TestPage) {
  return page.locator(
    ".attention-routing-lab, .attention-prediction-workspace, .attention-query-controls, .attention-prediction-controls, .attention-pipeline-workspace, .attention-memory-stage, .attention-stage-visual, .attention-contribution-stage, .attention-slot-inspections, .attention-counterfactual, .attention-evidence, .attention-causal-ledger, .attention-ledger-example, .attention-python-bridge, .attention-python-bridge .notebook-cell, .attention-debugger-lab, .attention-debug-grid, .attention-debug-card, .attention-chapter-shell .math-formula-display",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({
      className: element.className,
      overflow: element.scrollWidth - element.clientWidth,
    })));
}

test("completes routing evidence, four repairs, and concepts in the Korean draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 07. Attention · Rootorial");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "query 하나와 따로 둔 Key·Value로 점수를 계산하고, key 축 Softmax와 value를 비율대로 섞은 문맥을 실행하며 잘못된 Attention 규칙을 디버깅합니다.",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(previewBanner(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "Attention", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("필수 LAB · PREDICT → ROUTE → INSPECT", { exact: true })).toBeVisible();
  await expect(page.getByText("별도 활동 · ATTENTION ROUTING DEBUGGER", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "역할 하나만 바꾸고 score, weight, context가 어떻게 움직이는지 봅니다" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "세 query의 weight 계산과 value 읽기를 실제 NumPy로 이어 봅니다" })).toBeVisible();
  await expect(page.getByText("세 query의 Attention 계산 추적", { exact: true })).toBeVisible();
  await expect(page.getByText("weights·V로 context를 만드는 한 줄 고치기", { exact: true })).toBeVisible();
  await expect(page.locator(".attention-python-bridge .notebook-cell")).toHaveCount(2);

  const completion = completionButton(page);
  await expect(completion).toHaveAttribute("data-completion-ready", "false");
  await expectCompletionClosedInPreview(page);

  const lab = page.locator(".attention-routing-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  const prediction = choiceGroup(lab, "가장 큰 비중을 받을 단서 예측");
  const run = lab.getByRole("button", { name: "Attention 실행" });
  const query0 = lab.getByLabel("query 성분 q0");
  const query1 = lab.getByLabel("query 성분 q1");

  const weightsBeforeRun = lab.getByRole("tab", { name: /key축 Softmax/ });
  await weightsBeforeRun.click();
  await expect(weightsBeforeRun).toHaveAttribute("aria-selected", "false");
  await expect(lab.locator(".attention-live-feedback")).toContainText("실행해야 보입니다");

  await query0.fill("1.79e308");
  await query1.fill("1.79e308");
  await choose(lab, "가장 큰 비중을 받을 단서 예측", "subject");
  await run.click();
  await expect(lab.locator(".attention-runtime-fallback")).toContainText("브라우저에서 Attention을 실행하지 못했습니다");
  const recover = lab.getByRole("button", { name: "고정 예시로 되돌리기" });
  await recover.click();
  await expect(prediction.getByRole("button").first()).toBeFocused();
  await expect(query0).toHaveValue("1.4");
  await expect(query1).toHaveValue("0.1");
  await expect(lab.locator(".attention-runtime-fallback")).toHaveCount(0);

  await choose(lab, "가장 큰 비중을 받을 단서 예측", "place");
  await run.click();
  await expect(run).toBeFocused();
  await expect(lab.locator(".attention-live-feedback")).toContainText("실제 top은 주체 단서");
  await expect(lab.locator(".attention-live-feedback")).toContainText("0.100");
  await expect(lab.locator(".attention-live-feedback")).toContainText("1.400");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(0);
  await expect(lab.locator(".attention-evidence")).toHaveAttribute("data-mastered", "false");

  await lab.getByRole("button", { name: "현재 설정 다시 예측" }).click();
  await choose(lab, "가장 큰 비중을 받을 단서 예측", "subject");
  await run.click();
  await expect(lab.locator(".attention-live-feedback")).toContainText("예측이 맞았습니다");
  await expect(lab.locator(".attention-live-feedback")).toContainText("연습용");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(0);
  await expect(lab.locator(".attention-evidence")).toHaveAttribute("data-mastered", "false");

  const placePreset = lab.locator('[data-attention-preset="find-place"]');
  await placePreset.click();
  await expect(placePreset).toHaveAttribute("aria-pressed", "true");
  await choose(lab, "가장 큰 비중을 받을 단서 예측", "place");
  await run.click();
  await expect(lab.locator(".attention-live-feedback")).toContainText("예측이 맞았습니다");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(0);

  await lab.getByRole("tab", { name: /αⱼvⱼ 기여/ }).click();
  const subjectContribution = lab.locator('.attention-slot-inspect[data-slot="subject"]');
  const placeContribution = lab.locator('.attention-slot-inspect[data-slot="place"]');
  await subjectContribution.click();
  await expect(subjectContribution).toHaveAttribute("aria-pressed", "true");
  await placeContribution.click();
  await expect(placeContribution).toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(1);

  await expect(lab.locator(".attention-counterfactual")).toContainText("0.2는 0.8");
  await choose(lab, "값(V)만 바꿨을 때의 결과 예측", "scores-and-weights-stay-context-changes");
  const runCounterfactual = lab.getByRole("button", { name: "값(V)만 바꿔 실행" });
  await runCounterfactual.click();
  await expect(runCounterfactual).toBeFocused();
  await expect(lab.locator(".attention-live-feedback")).toContainText("score·weight는 같고");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(2);
  await expect(lab.locator(".attention-evidence")).toHaveAttribute("data-mastered", "false");

  const actionPreset = lab.locator('[data-attention-preset="find-action"]');
  await actionPreset.click();
  await choose(lab, "가장 큰 비중을 받을 단서 예측", "action");
  await run.click();
  await expect(lab.locator(".attention-live-feedback")).toContainText("예측이 맞았습니다");
  await expect(lab.locator(".attention-evidence")).toHaveAttribute("data-mastered", "true");
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(3);

  const incidents = page.locator(".attention-debug-card");
  await expect(incidents).toHaveCount(4);
  const softmaxIncident = incidents.nth(0);
  await choose(softmaxIncident, "1번 Attention 사례 수리", "normalize-values-by-feature");
  await softmaxIncident.getByRole("button", { name: "1번 Attention 사례 수리 적용 및 규칙 실행" }).click();
  await expect(softmaxIncident).toHaveClass(/is-incorrect/);
  await expect(softmaxIncident.locator(".attention-debug-feedback")).toContainText("value의 feature를 정규화");

  const repairs = [
    "normalize-over-keys-per-query",
    "combine-values-with-weights",
    "queries-times-keys-transposed",
    "run-each-query-row-independently",
  ] as const;
  for (let index = 0; index < repairs.length; index += 1) {
    const incident = incidents.nth(index);
    await choose(incident, `${index + 1}번 Attention 사례 수리`, repairs[index]);
    const applyRepair = incident.getByRole("button", { name: `${index + 1}번 Attention 사례 수리 적용 및 규칙 실행` });
    await applyRepair.click();
    await expect(applyRepair).toBeFocused();
    await expect(incident).toHaveClass(/is-correct/);
    await expect(incident.getByText("규칙 복구", { exact: true })).toBeVisible();
  }
  await expect(page.locator(".attention-debug-progress strong")).toHaveText("4 / 4");

  await page.locator('[data-question-id="qk-roles"] [data-option-value="query-compares-keys"]').click();
  await page.locator('[data-question-id="score-shape"] [data-option-value="scores-nq-nk"]').click();
  await page.locator('[data-question-id="softmax-axis"] [data-option-value="keys-within-each-query"]').click();
  await page.locator('[data-question-id="value-context"] [data-option-value="weights-mix-values"]').click();
  await page.locator('[data-question-id="attention-boundary"] [data-option-value="single-query-cross-attention-first"]').click();
  await page.getByRole("button", { name: "Attention 규칙 확인하기" }).click();
  await expect(page.getByText("이해 확인 완료 — 필수 Attention 실습도 끝났는지 확인하세요.")).toBeVisible();

  await expect(page.locator(".attention-completion-checklist .is-complete")).toHaveCount(3);
  await expect(completion).toHaveAttribute("data-completion-ready", "true");
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("keeps the English draft keyboard-usable at 390px with reduced motion and no overflow", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[Preview] 07. Attention · Rootorial");
  await expect(page.getByRole("heading", { name: "Attention", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Change one role at a time and trace scores, weights, and context" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connect three-query routing to value reads in real NumPy" })).toBeVisible();
  await expect(page.getByText("Trace Attention routing for three queries", { exact: true })).toBeVisible();
  await expect(page.getByText("Fix the weights-times-V context in one line", { exact: true })).toBeVisible();
  await expect(page.locator(".attention-python-bridge .notebook-cell")).toHaveCount(2);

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

  const documentOverflow = () => page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(await documentOverflow()).toBeLessThanOrEqual(1);

  const lab = page.locator(".attention-routing-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  const actionPreset = lab.locator('[data-attention-preset="find-action"]');
  await actionPreset.focus();
  await actionPreset.press("Enter");
  await expect(actionPreset).toBeFocused();
  await expect(actionPreset).toHaveAttribute("aria-pressed", "true");
  expect(await actionPreset.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");

  const prediction = choiceGroup(lab, "Top source row prediction");
  await choose(lab, "Top source row prediction", "action");
  const run = lab.getByRole("button", { name: "Run Attention" });
  await run.evaluate(button => button.scrollIntoView({ block: "center" }));
  await run.focus();
  await run.press("Enter");
  await expect(run).toBeFocused();
  await expect(lab.locator(".attention-live-feedback")).toContainText("Correct");
  await expect(lab.locator(".attention-live-feedback")).toBeInViewport({ ratio: 1 });

  const contributionStage = lab.getByRole("tab", { name: /αⱼvⱼ contributions/ });
  await contributionStage.focus();
  await contributionStage.press("Enter");
  await expect(contributionStage).toBeFocused();
  await expect(contributionStage).toHaveAttribute("aria-selected", "true");
  const inspectSubject = lab.locator('.attention-slot-inspect[data-slot="subject"]');
  await inspectSubject.focus();
  await inspectSubject.press("Enter");
  await expect(inspectSubject).toBeFocused();
  await expect(inspectSubject).toHaveAttribute("aria-pressed", "true");

  const coreControls = [
    actionPreset,
    lab.getByLabel("Query component q0"),
    prediction,
    run,
    contributionStage,
    inspectSubject,
  ];
  for (const target of coreControls) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  }
  expect(await attentionOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);

  await choose(lab, "Predict the effect of changing only V", "scores-change");
  await lab.getByRole("button", { name: "Run with only V changed" }).click();
  await expect(lab.locator(".attention-live-feedback")).toContainText("choose an unrevealed preset or reset the entire lab");

  const resetLab = lab.getByRole("button", { name: "Reset the Attention lab", exact: true });
  await expect(resetLab).toHaveCount(1);
  await resetLab.focus();
  await resetLab.press("Enter");
  await expect(resetLab).toBeFocused();
  await expect(prediction.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(lab.locator(".attention-evidence .is-complete")).toHaveCount(0);

  const firstIncident = page.locator(".attention-debug-card").first();
  const repairSelect = choiceGroup(firstIncident, "Repair for Attention incident 1");
  await choose(firstIncident, "Repair for Attention incident 1", "normalize-values-by-feature");
  const applyRepair = firstIncident.getByRole("button", { name: "Apply repair and run rule for Attention incident 1" });
  await applyRepair.focus();
  await applyRepair.press("Enter");
  await expect(applyRepair).toBeFocused();
  await expect(firstIncident).toHaveClass(/is-incorrect/);
  await expect(firstIncident.locator(".attention-debug-feedback")).toContainText("normalizes value features");
  for (const target of [repairSelect, applyRepair]) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  }

  const resetDebugger = page.getByRole("button", { name: "Reset the entire Attention debugger", exact: true });
  await expect(resetDebugger).toHaveCount(1);
  await resetDebugger.focus();
  await resetDebugger.press("Enter");
  await expect(resetDebugger).toBeFocused();
  await expect(repairSelect.locator('[aria-pressed="true"]')).toHaveCount(0);

  expect(await attentionOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);

  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("retries and completes the independent Attention practice on fresh examples", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await openAllOptionalDepth(page);

  const practice = page.locator(".attention-practice-deck");
  await expect(practice.getByRole("heading", {
    name: "Can you route Attention correctly without the guided lab?",
  })).toBeVisible();

  await choose(
    practice,
    "Predict routing output shape and meaning",
    "context-in-key-space",
  );
  await choose(
    practice,
    "learnerNormalize + learnerRead",
    "stable-softmax-keys",
  );
  await practice.getByRole("button", {
    name: "Run both Attention routing examples",
  }).click();
  await expect(practice.getByText(
    "Inspect the first failed rule, then run the same challenge again.",
  )).toBeVisible();

  await choose(
    practice,
    "Predict routing output shape and meaning",
    "weights-per-key-context-in-value-space",
  );
  await choose(
    practice,
    "learnerNormalize + learnerRead",
    "stable-softmax-values",
  );
  await practice.getByRole("button", {
    name: "Run both Attention routing examples",
  }).click();
  await expect(practice.getByText("1 / 3", { exact: true })).toBeVisible();

  const pairingChallenge = practice.getByRole("button", {
    name: "02 · Several steps K ↔ V rows",
  });
  await pairingChallenge.focus();
  await pairingChallenge.press("Enter");
  await choose(
    practice,
    "Predict the paired-row permutation result",
    "context-and-top-label-stable",
  );
  await choose(
    practice,
    "learnerReorder",
    "reorder-paired-rows",
  );
  await practice.getByRole("button", {
    name: "Run both row-pairing rules",
  }).click();

  const shiftChallenge = practice.getByRole("button", {
    name: "03 · Transfer softmax(s+c)",
  });
  await shiftChallenge.focus();
  await shiftChallenge.press("Space");
  await choose(
    practice,
    "Predict the shared score-offset result",
    "weights-context-invariant",
  );
  await choose(practice, "learnerSoftmax", "subtract-row-max");
  await practice.getByRole("button", {
    name: "Run both score-shift transfers",
  }).click();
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

  await practice.getByRole("button", {
    name: "Reset all three challenges",
  }).click();
  await expect(practice.getByText("0 / 3", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
