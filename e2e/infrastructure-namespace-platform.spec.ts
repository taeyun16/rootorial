import { expect, test, type Locator } from "@playwright/test";
import { completionButton, expectCompletionClosedInPreview, previewAddress, publicAddress, signInAsAdminIfConfigured } from "./helpers";

const previewPath = previewAddress("/admin/preview/curricula/infrastructure-design/chapters/assemble-a-namespace-platform");
const publicPath = "/curricula/infrastructure-design/chapters/assemble-a-namespace-platform";

type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];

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
      || path.includes("/unkernel/")
      || path.includes("d3")
      || path.includes("sigma")
      || /\.(?:wasm|onnx|safetensors|gguf)$/.test(path)
      || /\/(?:models?|webgpu)\//.test(path)
    ) requests.push(request.url());
  });
  return requests;
}

function watchConsoleErrors(page: TestPage) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

async function choose(controlRoot: Locator, controlId: string, value: string) {
  const option = controlRoot.locator(`[data-control-id="${controlId}"] [data-choice-value="${value}"]`);
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
}

async function assembleEvidence(lab: Locator, locale: "ko" | "en") {
  await lab.getByRole("button", {
    name: locale === "ko" ? "7개 검사기 실행" : "Run seven checkers",
  }).click();
  const visual = lab.getByTestId("namespace-platform-visualization");
  await expect(visual).toHaveAttribute("data-evidence-state", "verified");
  await expect(visual.locator('[data-receipt-status="verified"]')).toHaveCount(7);
}

async function loadNetworkExample(lab: Locator, locale: "ko" | "en") {
  await lab.getByRole("button", {
    name: locale === "ko" ? "네트워크 예시 불러오기" : "Load network example",
  }).click();
}

async function repairScaffoldThroughControls(lab: Locator) {
  await choose(lab, "platform-public-ingress", "edge-443-only");
  await choose(lab, "platform-app-exposure", "private");
  await choose(lab, "platform-data-exposure", "private");
  await choose(lab, "platform-edge-app-route", "correct");
  await choose(lab, "platform-edge-app-listener", "correct");
  await choose(lab, "platform-edge-app-discovery", "correct");
  await choose(lab, "platform-edge-app-policy", "correct");
  await choose(lab, "platform-app-data-route", "correct");
  await choose(lab, "platform-app-data-listener", "correct");
  await choose(lab, "platform-app-data-discovery", "correct");
  await choose(lab, "platform-app-data-policy", "correct");
  await choose(lab, "platform-private-egress", "edge-nat-conntrack");
  await choose(lab, "platform-placement", "split-zones");
  await choose(lab, "platform-capacity", "c");
}

async function runScenario(
  lab: Locator,
  locale: "ko" | "en",
  name: RegExp,
  scenarioId: string,
) {
  const scenarioButton = lab.getByRole("button", { name });
  const wasActive = await scenarioButton.getAttribute("aria-pressed") === "true";
  await scenarioButton.click();
  await expect(scenarioButton).toHaveAttribute("aria-pressed", "true");
  expect(await scenarioButton.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
  const visual = lab.getByTestId("namespace-platform-visualization");
  await expect(visual).toHaveAttribute("data-scenario", scenarioId);
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  if (!wasActive) {
    const feedback = lab.locator(".namespace-platform-feedback");
    await expect(feedback).not.toHaveClass(/is-(?:success|error)/);
    await expect(feedback).toContainText(locale === "ko" ? "아직 실행되지 않았습니다" : "has not run yet");
  }
  await lab.getByRole("button", {
    name: locale === "ko" ? "선택한 상황 실행" : "Run current scenario",
  }).click();
  await expect(visual).toHaveAttribute("data-grade-state", "passed");
  await expect(visual.locator('[data-edge-state="configured"]')).toHaveCount(4);
  await expect(visual.locator(".namespace-platform-screen-reader-summary"))
    .toContainText(locale === "ko" ? "app-egress 구성됨" : "app-egress configured");
  if (locale === "ko" && scenarioId === "normal-request") {
    await expect(visual.locator('[data-path-stage="public-client"]')).toContainText("공개 client → edge tcp/443");
    await expect(visual.locator('[data-path-stage="public-client"]')).not.toContainText("public client");
  }
}

async function runAllScenarios(lab: Locator, locale: "ko" | "en") {
  await runScenario(lab, locale, locale === "ko" ? /^정상 요청/ : /^Normal request/, "normal-request");
  await runScenario(lab, locale, locale === "ko" ? /^사설망에서 외부로/ : /^Private egress/, "private-egress");
  await runScenario(lab, locale, locale === "ko" ? /^A 구역 장애/ : /^Zone A failure/, "zone-a-failure");
  await runScenario(lab, locale, locale === "ko" ? /^초당 요청 900건/ : /^900 rps peak/, "peak-load");
}

async function repairIncidents(page: TestPage, locale: "ko" | "en") {
  const cards = page.locator(".namespace-platform-incident-grid article[data-incident-id]");
  await expect(cards).toHaveCount(4);
  const repairs = [
    "make-app-private",
    "restore-app-data-5432",
    "restore-edge-nat-conntrack",
    "spread-platform-across-zones",
  ] as const;
  for (let index = 0; index < repairs.length; index += 1) {
    const card = cards.nth(index);
    await card.locator(`[data-control-id^="platform-incident-"] [data-choice-value="${repairs[index]}"]`).click();
    await card.getByRole("button", {
      name: locale === "ko" ? "수리 후 전체 규칙 재실행" : "Re-run the full check after repair",
    }).click();
    await expect(card.locator(".namespace-platform-incident-feedback")).toHaveClass(/is-success/);
  }
}

async function answerConcepts(page: TestPage, locale: "ko" | "en", retryFirst = false) {
  const questions = page.locator(".concept-question");
  const answers = locale === "ko"
    ? [/현재 기준 검사기를 재실행/, /edge public tcp\/443 only/, /edge NAT와 conntrack reverse/, /B에도 세 계층을 배치/, /모든 resource가 70% 이하/]
    : [/Re-run the current reference checker/, /edge public tcp\/443 only/, /Use edge NAT and conntrack/, /All three tiers in B/, /Pass because every resource/];
  for (let index = 0; index < answers.length; index += 1) {
    await questions.nth(index).getByRole("button", { name: answers[index] }).click();
  }
  const submit = page.getByRole("button", {
    name: locale === "ko" ? "platform 설계 판단 확인" : "Check platform design decisions",
  });
  if (retryFirst) {
    await questions.nth(0).getByRole("button", {
      name: locale === "ko" ? "저장된 결과를 그대로 신뢰" : "Trust the stored result",
    }).click();
    await submit.click();
    await expect(questions.nth(0)).toContainText(
      locale === "ko"
        ? "stale·변조된 결과를 구분하려면"
        : "Current adapter revisions and checker results are required",
    );
    await questions.nth(0).getByRole("button", { name: answers[0] }).click();
  }
  await submit.click();
}

function namespacePlatformOverflow(page: TestPage) {
  return page.locator(
    ".namespace-platform-chapter-shell, .namespace-platform-requirement-grid, .namespace-platform-path-table, .namespace-platform-lab, .namespace-platform-evidence-workspace, .namespace-platform-design-workspace, .infrastructure-workspace, .infrastructure-choice-rail, .namespace-platform-control-grid, .namespace-platform-scenario-workspace, .namespace-platform-visualization, .namespace-platform-map, .namespace-platform-node-grid, .namespace-platform-edge-grid, .namespace-platform-capacity-grid, .namespace-platform-incident-lab, .namespace-platform-incident-grid, .namespace-platform-completion-checklist",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({ className: element.className, overflow: element.scrollWidth - element.clientWidth })));
}

test("completes the Korean namespace-platform capstone while the public chapter stays hidden", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));

  const response = await page.goto(previewPath);

  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 08. namespace 플랫폼 조립하기 · Rootorial");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "client, edge, app, data namespace를 요구사항에서 조립하고 route, NAT, policy, discovery와 failure 증거로 설계 결정을 검증합니다.",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "namespace 플랫폼 조립하기", exact: true })).toBeVisible();

  const completion = completionButton(page);
  await expectCompletionClosedInPreview(page);
  await expect(completion).toHaveAttribute("data-completion-ready", "false");

  const lab = page.locator(".namespace-platform-lab");
  await expect(lab).toHaveAttribute("data-interactive-ready", "true");
  const visual = lab.getByTestId("namespace-platform-visualization");
  const designWorkspace = lab.locator(".namespace-platform-design-workspace .infrastructure-workspace");
  await expect(designWorkspace.getByTestId("namespace-platform-visualization")).toBeVisible();
  await expect(lab.locator(".namespace-platform-scenario-workspace").getByTestId("namespace-platform-visualization")).toHaveCount(0);
  await expect(visual.getByRole("img", { name: /client, edge, app, data namespace.*443.*8080.*5432/ })).toBeVisible();
  await expect(visual).toHaveAttribute("data-evidence-state", "not-run");
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(visual.locator('[data-edge-state="not-run"]')).toHaveCount(4);
  await expect(lab.locator("select, input[type=checkbox]")).toHaveCount(0);
  await expect(lab.getByLabel("공개 ingress: 준비되지 않음")).toBeVisible();

  await choose(lab, "platform-edge-app-route", "correct");
  await expect(lab.locator('[data-control-id="platform-edge-app-listener"] [data-choice-value="mismatch"]'))
    .toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator('[data-control-id="platform-edge-app-discovery"] [data-choice-value="mismatch"]'))
    .toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator('[data-control-id="platform-edge-app-policy"] [data-choice-value="mismatch"]'))
    .toHaveAttribute("aria-pressed", "true");

  await loadNetworkExample(lab, "ko");
  await choose(lab, "platform-app-exposure", "public");
  await choose(lab, "platform-public-ingress", "edge-443-only");
  await choose(lab, "platform-app-exposure", "private");
  await expect(lab.locator('[data-control-id="platform-edge-app-route"] [data-choice-value="correct"]'))
    .toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator('[data-control-id="platform-edge-app-listener"] [data-choice-value="missing"]'))
    .toHaveAttribute("aria-pressed", "true");

  await choose(lab, "platform-public-ingress", "app-443-only");
  await choose(lab, "platform-app-exposure", "private");
  await expect(lab.locator('[data-control-id="platform-public-ingress"] [aria-pressed="true"]')).toHaveCount(0);
  await expect(lab.getByLabel("공개 ingress: 준비되지 않음")).toBeVisible();
  await lab.getByRole("button", { name: "미완성 설계" }).click();

  await assembleEvidence(lab, "ko");
  await repairScaffoldThroughControls(lab);
  await runAllScenarios(lab, "ko");
  await expect(visual.locator('[data-utilization-state="headroom"]')).toHaveCount(3);
  await expect(visual.locator('[data-capacity-resource="edge-bandwidth"]')).toContainText("54%");
  await expect(visual.locator('[data-capacity-resource="edge-queue"]')).toContainText("63%");
  await expect(visual.locator('[data-capacity-resource="app-connections"]')).toContainText("60%");
  await expect(lab.locator(".namespace-platform-lab-header > strong")).toHaveText("5 / 5");
  const checks = lab.locator(".namespace-platform-scenario-toolbar small");
  await expect(checks).toHaveText(Array(4).fill("✓ 통과"));
  await choose(lab, "platform-app-exposure", "public");
  await expect(checks).toHaveText(Array(4).fill("실행 전"));
  await expect(lab.locator("#platform-checks header strong")).toHaveText("7 / 7");
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(completion).toHaveAttribute("data-completion-ready", "false");
  await choose(lab, "platform-app-exposure", "private");
  await expect(lab.locator('[data-control-id="platform-edge-app-route"] [data-choice-value="correct"]')).toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator('[data-control-id="platform-edge-app-listener"] [data-choice-value="correct"]')).toHaveAttribute("aria-pressed", "true");
  await runAllScenarios(lab, "ko");

  await repairIncidents(page, "ko");
  await answerConcepts(page, "ko", true);
  await expect(page.getByText("개념 확인 완료 — studio와 사례 완료 상태를 확인하세요.", { exact: true })).toBeVisible();
  await expect(page.locator(".namespace-platform-completion-checklist .is-complete")).toHaveCount(7);
  await expect(completion).toHaveAttribute("data-completion-ready", "true");
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
});

test("keeps the English capstone keyboard-usable at 390px with reduced motion", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  const response = await page.goto(previewPath);

  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page.locator(".namespace-platform-lab")).toHaveAttribute("data-interactive-ready", "true", { timeout: 20_000 });
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page).toHaveURL(`${previewPath}?lang=en`);
  await expect(page).toHaveTitle("[Preview] 08. Assemble a Namespace Platform · Rootorial");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Assemble client, edge, app, and data namespaces from requirements, then verify design decisions with route, NAT, policy, discovery, and failure evidence.",
  );
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "Assemble a Namespace Platform", exact: true })).toBeVisible();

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

  const documentOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await namespacePlatformOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);

  const lab = page.locator(".namespace-platform-lab");
  const visual = lab.getByTestId("namespace-platform-visualization");
  await expect(visual.getByRole("img", { name: /Platform map showing client, edge, app, and data namespaces/ })).toBeVisible();
  await expect(visual.locator(".namespace-platform-map > svg")).toBeHidden();
  await expect(lab.getByLabel("Public ingress: not ready")).toBeVisible();
  const disabledIncidentButton = page.locator(".namespace-platform-incident-grid article").first()
    .getByRole("button", { name: "Re-run the full check after repair" });
  await expect(disabledIncidentButton).toBeDisabled();
  await expect(disabledIncidentButton).toHaveCSS("opacity", "0.48");
  await assembleEvidence(lab, "en");
  await loadNetworkExample(lab, "en");
  await expect(lab.getByLabel("Public ingress: ready")).toBeVisible();
  await runScenario(lab, "en", /^Normal request/, "normal-request");
  await runScenario(lab, "en", /^Private egress/, "private-egress");
  await runScenario(lab, "en", /^Zone A failure/, "zone-a-failure");
  await lab.getByRole("button", { name: /^900 rps peak/ }).click();
  const run = lab.getByRole("button", { name: "Run current scenario" });
  await run.click();
  await expect(lab.locator(".namespace-platform-lab-header > strong")).toHaveText("4 / 5");
  await expect(lab.locator(".namespace-platform-feedback")).toContainText("queue 100 / 128");
  await choose(lab, "platform-capacity", "d");
  await expect(lab.locator(".namespace-platform-lab-header > strong")).toHaveText("1 / 5");
  await run.click();
  await expect(lab.locator(".namespace-platform-feedback")).toContainText("connections 180 / 240");
  await choose(lab, "platform-capacity", "c");
  await runAllScenarios(lab, "en");
  await expect(lab.locator(".namespace-platform-lab-header > strong")).toHaveText("5 / 5");
  await expect(visual.locator('[data-utilization-state="headroom"]')).toHaveCount(3);
  expect(await namespacePlatformOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);

  const resetEvidence = lab.getByRole("button", { name: "Reset evidence" });
  await resetEvidence.focus();
  await resetEvidence.press("Enter");
  await expect(resetEvidence).toBeFocused();
  await expect(visual).toHaveAttribute("data-evidence-state", "not-run");
  await expect(visual.locator('[data-receipt-status="not-run"]')).toHaveCount(7);
  const transitionSeconds = await visual
    .locator(".namespace-platform-capacity-grid article > div span")
    .first()
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).transitionDuration));
  expect(transitionSeconds).toBeLessThan(0.001);

  const firstIncident = page.locator('.namespace-platform-incident-grid article[data-incident-id="app-publicly-exposed"]');
  await firstIncident.locator('[data-control-id^="platform-incident-"] [data-choice-value="make-app-private"]').click();
  const runIncident = firstIncident.getByRole("button", { name: "Re-run the full check after repair" });
  await runIncident.focus();
  await runIncident.press("Enter");
  await expect(runIncident).toBeFocused();
  await expect(firstIncident.locator(".namespace-platform-incident-feedback")).toHaveClass(/is-success/);

  await answerConcepts(page, "en");
  await expect(page.getByText("Concept check complete — now make sure the studio and the incidents are done.", { exact: true })).toBeVisible();
  await expect(completionButton(page))
    .toHaveAttribute("data-completion-ready", "false");
  const undersizedTargets = await page
    .locator('.lesson-article button:not([disabled]), .lesson-article a[href], .lesson-article summary, .lesson-article input:not([disabled]), .lesson-article textarea:not([disabled])')
    .evaluateAll((elements) => elements
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return style.visibility !== "hidden"
          && style.display !== "none"
          && rect.width > 0
          && rect.height > 0
          && (rect.width < 44 || rect.height < 44);
      })
      .map((element) => ({
        label: element.textContent?.trim() || element.getAttribute("aria-label"),
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })));
  expect(undersizedTargets).toEqual([]);
  expect(await namespacePlatformOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);

  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
});
