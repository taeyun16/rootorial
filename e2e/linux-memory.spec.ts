import { expect, test } from "@playwright/test";
import { expectCompletionClosedInPreview, previewAddress, previewBanner, publicAddress, signInAsAdminIfConfigured } from "./helpers";

const previewPath = previewAddress("/admin/preview/curricula/linux-systems/chapters/memory-and-virtual-addresses");
const publicPath = "/curricula/linux-systems/chapters/memory-and-virtual-addresses";

type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];

async function signInAsAdmin(page: TestPage) {
  await signInAsAdminIfConfigured(page);
  // Let the preview index finish routing before WebKit opens the chapter.
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}

function watchHeavyRuntimeRequests(page: TestPage) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url().toLowerCase();
    if (
      url.includes("unkernel")
      || url.includes("/pyodide-worker.js")
      || url.includes("cdn.jsdelivr.net/pyodide")
      || url.includes("/unkernel/")
      || /\.(?:wasm|onnx)(?:\?|$)/.test(url)
    ) requests.push(request.url());
  });
  return requests;
}

function collectConsoleErrors(page: TestPage) {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return consoleErrors;
}

async function completeMemoryLab(page: TestPage) {
  const lab = page.locator(".virtual-memory-lab");
  const prediction = lab.getByRole("group", { name: "결과 예측" });
  const run = lab.getByRole("button", { name: "CPU 접근 실행·확인" });

  await prediction.getByRole("button", { name: "mapped", exact: true }).click();
  await run.click();
  await expect(lab.locator(".memory-live-feedback")).toContainText("예측이 맞았습니다");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(2);

  await lab.getByRole("button", { name: "2. COW 쓰기" }).click();
  await prediction.getByRole("button", { name: "COW copy + resume", exact: true }).click();
  await run.click();
  await expect(lab.locator(".memory-live-feedback")).toContainText("자식 전용 프레임");
  await expect(lab.locator(".memory-isolation-proof")).toContainText("격리 증명");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(4);

  await lab.getByRole("button", { name: "3. demand page" }).click();
  await prediction.getByRole("button", { name: "demand-zero + resume", exact: true }).click();
  await run.click();
  await expect(lab.locator(".memory-live-feedback")).toContainText("0으로 채운 새 전용 페이지를 할당");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(5);
  await expect(lab.getByText("필수 실습 완료", { exact: false })).toBeVisible();
}

async function completeMemoryIncidents(page: TestPage) {
  const incidents = page.locator(".memory-debug-card");
  await expect(incidents).toHaveCount(4);

  const translation = incidents.nth(0);
  await translation.getByRole("textbox", { name: "translation 사례 VPN" }).fill("0x2");
  await translation.getByRole("textbox", { name: "translation 사례 offset" }).fill("0x0");
  await translation.getByRole("textbox", { name: "translation 사례 물리 주소" }).fill("0x9000");
  await translation.getByRole("button", { name: "계산 실행·진단" }).click();
  await expect(translation).toHaveClass(/is-incorrect/);
  await expect(translation.locator(".memory-debug-feedback")).toContainText("0xabc");
  await translation.getByRole("textbox", { name: "translation 사례 offset" }).fill("0xabc");
  await translation.getByRole("textbox", { name: "translation 사례 물리 주소" }).fill("0x9abc");
  await translation.getByRole("button", { name: "계산 실행·진단" }).click();
  await expect(translation).toHaveClass(/is-correct/);

  const tlb = incidents.nth(1);
  await tlb.getByRole("group", { name: "PTE" })
    .getByRole("button", { name: "present", exact: true }).click();
  await tlb.getByRole("group", { name: "다음 동작" })
    .getByRole("button", { name: "page-table walk + fill" }).click();
  await tlb.getByRole("button", { name: "trace 실행·진단" }).click();
  await expect(tlb).toHaveClass(/is-correct/);

  const cow = incidents.nth(2);
  await cow.getByRole("spinbutton", { name: "COW 부모 frame" }).fill("7");
  await cow.getByRole("spinbutton", { name: "COW 자식 frame" }).fill("12");
  await cow.getByRole("spinbutton", { name: "COW 부모 값" }).fill("41");
  await cow.getByRole("spinbutton", { name: "COW 자식 값" }).fill("99");
  await cow.getByRole("button", { name: "PTE 수리·검증" }).click();
  await expect(cow).toHaveClass(/is-correct/);

  const maps = incidents.nth(3);
  await maps.getByRole("spinbutton", { name: "maps 사례 mapped page 수" }).fill("6");
  await maps.getByRole("spinbutton", { name: "maps 사례 resident page 수" }).fill("3");
  await maps.getByRole("group", { name: "결론" })
    .getByRole("button", { name: "mapping과 residency는 별도" }).click();
  await maps.getByRole("button", { name: "수치 감사·진단" }).click();
  await expect(maps).toHaveClass(/is-correct/);
  await expect(page.locator(".memory-debug-progress strong")).toHaveText("4 / 4");
}

test("memory feedback follows the language without replaying access or grading edited inputs", async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto(previewPath);
  const lab = page.locator(".virtual-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  const feedback = lab.locator(".memory-live-feedback");
  const run = lab.locator(".memory-run-access");
  const result = lab.locator(".memory-translation-strip");
  const prediction = lab.locator(".memory-prediction-control");
  const choose = (name: string) => prediction.getByRole("button", { name, exact: true });
  const switchTo = (lang: "ko" | "en") => page.locator(`.language-switcher button[lang="${lang}"]:visible`).first().click();

  await choose("mapped").click();
  await run.click();
  await expect(feedback).toContainText("예측이 맞았습니다");
  await switchTo("en");
  await expect(feedback).toContainText("Prediction correct. The page table entry");
  await expect(result).toContainText("Byte read 41");

  await lab.getByRole("button", { name: "2. COW write" }).click();
  const cow = choose("COW copy + resume");
  await cow.click();
  await run.click();
  await expect(feedback).toContainText("private child frame F12");
  await switchTo("ko");
  await expect(feedback).toContainText("자식 전용 프레임 F12");
  await expect(feedback).toHaveClass(/is-correct/);
  await expect(cow).toHaveAttribute("aria-pressed", "true");
  await expect(result).toContainText("12 × 4096 + 24 = 49176");
  await expect(result).toContainText("쓴 값 99");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(4);
  await switchTo("en");
  await expect(feedback).toContainText("private child frame F12");
  await expect(lab.locator(".memory-isolation-proof")).toContainText("F7 · 41 → F12 · 99");
  await expect(lab.locator(".memory-result-provenance")).toHaveAttribute("data-evidence", "current");

  await lab.getByRole("button", { name: "Compare protection fault" }).click();
  await choose("mapped").click();
  await run.click();
  await choose("protection fault").click();
  await switchTo("ko");
  await expect(feedback).toContainText("예측은 mapped였지만 실제 결과는 protection-fault");
  await expect(feedback).toHaveClass(/is-incorrect/);
  await expect(choose("protection fault")).toHaveAttribute("aria-pressed", "true");
  await expect(lab.locator(".memory-result-provenance")).toHaveAttribute("data-evidence", "stale");
  await expect(result).toContainText("접근 차단");
  await run.click();
  await switchTo("en");
  await expect(feedback).toContainText("Prediction correct. This memory region");
  await lab.getByRole("button", { name: "Reset lab" }).click();
  await expect(result).toHaveCount(0);
  await expect(prediction.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(0);
  await expect(feedback).toContainText("Predict examples 1 through 3");
  await run.click();
  await switchTo("ko");
  await expect(feedback).toContainText("먼저 CPU 접근의 결과를 예측하세요");
});

test("memory translation keeps the executed offset and explains blocked access at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await signInAsAdmin(page);
  await page.goto(previewPath);
  const lab = page.locator(".virtual-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  const address = lab.getByRole("textbox", { name: "가상 주소 입력" });
  const result = lab.locator(".memory-translation-strip");
  const predict = lab.getByRole("group", { name: "결과 예측" });
  const run = lab.getByRole("button", { name: "CPU 접근 실행·확인" });
  await address.fill("16408");
  await expect(result).toHaveCount(0);
  await predict.getByRole("button", { name: "mapped", exact: true }).click();
  await run.click();
  await expect(result).toContainText("0x4018");
  await expect(result).toContainText("4 × 4096 + 24 = 16408");
  await expect(result).toContainText("7 × 4096 + 24 = 28696");
  await expect(result).toContainText("0x7018");
  await expect(result).toContainText("읽은 값 41");
  const equations = result.locator("code");
  await expect(equations).toHaveCount(2);
  for (const equation of await equations.all()) {
    const metrics = await equation.evaluate((element) => ({
      overflow: element.scrollWidth - element.clientWidth,
      fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
    }));
    expect(metrics.overflow).toBeLessThanOrEqual(1);
    expect(metrics.fontSize).toBeGreaterThanOrEqual(14);
  }
  await address.fill("0x5000");
  await expect(result).toContainText("7 × 4096 + 24 = 28696");
  await expect(lab.locator(".memory-address-parts")).toContainText("20480 = 5 × 4096 + 0");
  await predict.getByRole("button", { name: "demand-zero + resume" }).click();
  await run.click();
  await expect(result).toContainText("0 × 4096 + 0 = 0");
  await expect(result).toContainText("0x0000");
  await expect(result).toContainText("읽은 값 0");
  await lab.getByRole("button", { name: "보호 fault 비교" }).click();
  await predict.getByRole("button", { name: "protection fault" }).click();
  await run.click();
  await expect(result).toContainText("접근 차단");
  await expect(result).not.toContainText("0x7018");
  await expect(result).not.toContainText("읽은 값");
});

test("empty write leaves memory shared until an explicit zero is submitted", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signInAsAdmin(page);
  await page.goto(`${previewPath}?lang=en`);
  const lab = page.locator(".virtual-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  await lab.getByRole("button", { name: "2. COW write" }).click();
  const byte = lab.getByRole("spinbutton", { name: "Byte value to write" });
  const run = lab.getByRole("button", { name: "Run and evaluate CPU access" });
  await lab.getByRole("button", { name: "COW copy + resume", exact: true }).click();
  await byte.fill("");
  await run.click();
  await expect(lab.locator(".memory-live-feedback")).toContainText("integer from 0 through 255");
  await expect(lab.locator(".memory-isolation-proof")).toContainText("STILL SHARED");
  await expect(lab.locator(".memory-result-provenance")).toHaveCount(0);
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(0);
  await byte.fill("0");
  await run.click();
  const result = lab.locator(".memory-translation-strip");
  await expect(result).toContainText("12 × 4096 + 24 = 49176");
  await expect(result).toContainText("0xc018");
  await expect(result).toContainText("Byte written 0");
  await expect(lab.locator(".memory-isolation-proof")).toContainText("ISOLATION PROVED");
});

test("completes translation, four incidents, and concepts in the Korean admin draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = collectConsoleErrors(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 05. 메모리와 가상 주소 · Rootorial");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(previewBanner(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.locator(".lesson-article").getByRole("heading", { name: "메모리와 가상 주소" })).toBeVisible();
  await expect(page.getByText("필수 실습 · PAGE TABLE + COW", { exact: true })).toBeVisible();
  await expect(page.getByText("별도 활동 · MEMORY INCIDENTS", { exact: true })).toBeVisible();

  const lab = page.locator(".virtual-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  const address = lab.getByRole("textbox", { name: "가상 주소 입력" });
  const parts = lab.locator(".memory-address-parts");
  await expect(parts).toContainText("16408 = 4 × 4096 + 24");
  await address.fill("4100");
  await expect(parts).toContainText("4100 = 1 × 4096 + 4");
  await address.fill("0x");
  await expect(parts).toContainText("65535");
  await expect(lab.locator(".memory-result-provenance")).toHaveCount(0);
  await address.fill("0x4018");
  await lab.getByRole("group", { name: "결과 예측" })
    .getByRole("button", { name: "protection fault" }).click();
  await lab.getByRole("button", { name: "CPU 접근 실행·확인" }).click();
  await expect(lab.locator(".memory-live-feedback")).toHaveClass(/is-incorrect/);
  await expect(lab.locator(".memory-live-feedback")).toContainText("실제 결과는 mapped");
  await lab.getByRole("button", { name: "실습 초기화" }).click();
  await expect(lab.getByRole("group", { name: "결과 예측" })
    .getByRole("button", { name: "mapped", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(lab.getByRole("group", { name: "결과 예측" })
    .getByRole("button", { name: "protection fault" })).toHaveAttribute("aria-pressed", "false");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(0);
  await completeMemoryLab(page);

  await completeMemoryIncidents(page);

  for (const answer of [
    "가상 주소 전체가 frame 번호로 바뀜",
    "페이지 표에 따라 다른 프레임 가능",
    "페이지 표 조회 후 TLB 채움",
    "각 page가 지금 물리 RAM에 올라와 있는지",
    "그 page만 복사하고 자식의 PTE가 새 frame을 가리키게 함",
  ]) {
    await page.getByRole("button", { name: answer, exact: true }).click();
  }
  await page.getByRole("button", { name: "메모리 판단 확인하기" }).click();
  await expect(page.locator(".concept-check-summary")).toContainText(
    "주소 공간, VPN·offset, PTE present·권한, frame 순서로 다시 분리하세요",
  );
  await expect(page.locator(".concept-feedback-incorrect")).toContainText(
    "VA를 page 크기로 나눠 VPN과 offset을 먼저 분리하세요",
  );
  await page.getByRole("button", {
    name: "VPN을 frame으로 바꾸고 page offset은 유지",
    exact: true,
  }).click();
  await page.getByRole("button", { name: "메모리 판단 확인하기" }).click();
  await expect(page.getByText("이해 확인 완료 — 두 활동의 완료 상태를 확인하세요.")).toBeVisible();

  await expect(page.locator(".chapter-finish .is-complete")).toHaveCount(3);
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
});

test("keeps the English draft keyboard-usable at 390px without heavy runtime or public access", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = collectConsoleErrors(page);

  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[Preview] 05. Memory and Virtual Addresses · Rootorial");
  await expect(page.getByRole("heading", { name: "Memory and Virtual Addresses" })).toBeVisible();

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
      if (/[가-힣]/.test(value)) rows.push(value);
    }
    return rows;
  });
  expect(untranslated).toEqual([]);

  const horizontalOverflow = () => page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
  await expect(page.locator("select")).toHaveCount(0);

  const targetSizes = await page.locator(
    ".lesson-article button:not([disabled]), .lesson-article a[href], .lesson-article summary, .lesson-article input:not([disabled])",
  ).evaluateAll((elements) => elements
    .map((element) => element.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
    .map(({ width, height }) => ({ width, height })));
  expect(targetSizes.length).toBeGreaterThan(0);
  expect(targetSizes.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);

  const lab = page.locator(".virtual-memory-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  const cowPreset = lab.getByRole("button", { name: "2. COW write" });
  expect(await cowPreset.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");
  await cowPreset.focus();
  await cowPreset.press("Enter");
  await expect(lab.getByRole("group", { name: "Operation" })
    .getByRole("button", { name: "write", exact: true })).toHaveAttribute("aria-pressed", "true");
  await lab.getByRole("group", { name: "Predict result" })
    .getByRole("button", { name: "COW copy + resume", exact: true }).click();
  const run = lab.getByRole("button", { name: "Run and evaluate CPU access" });
  await run.focus();
  await run.press("Enter");
  await expect(run).toBeFocused();
  await expect(lab.locator(".memory-live-feedback")).toContainText("Prediction correct");
  const reset = lab.getByRole("button", { name: "Reset lab" });
  await reset.focus();
  await reset.press("Enter");
  await expect(lab.getByRole("group", { name: "Predict result" })
    .getByRole("button", { name: "mapped", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(lab.getByRole("group", { name: "Predict result" })
    .getByRole("button", { name: "COW copy + resume", exact: true })).toHaveAttribute("aria-pressed", "false");

  const debuggerLab = page.locator(".memory-debugger-lab");
  const resetIncidents = debuggerLab.getByRole("button", { name: "Reset all incidents" });
  await resetIncidents.focus();
  await resetIncidents.press("Enter");
  await expect(debuggerLab.locator(".memory-debug-progress strong")).toHaveText("0 / 4");
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
  const overflowingMemorySurfaces = await page.locator('[class*="memory-"]').evaluateAll(
    (elements) => elements
      .filter((element) => element.scrollWidth - element.clientWidth > 1)
      .map((element) => element.className),
  );
  expect(overflowingMemorySurfaces).toEqual([]);

  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
});

for (const delayed of [false, true]) {
  test("first COW choice after a fresh Start · " + (delayed ? "scripts paused" : "normal load"), async ({ page, browserName }, info) => {
    if (process.env.E2E_ADMIN_EMAIL) await signInAsAdmin(page);
    await page.setViewportSize({width:443,height:840});
    let release = () => {};
    const scripts = new Promise<void>(resolve => { release = resolve; });
    if (delayed) {
      await page.route("**/*", async route => {
        if (route.request().resourceType() === "script") await scripts;
        await route.continue();
      });
    }
    const lab = page.locator(".virtual-memory-lab");
    const ready = lab.locator("[data-interactive-ready]");
    const cow = lab.getByRole("button", {name:/^2\. COW/});
    const start = page.locator(".lesson-first-action").first();
    try {
      await page.goto(previewPath, {waitUntil:"commit"});
      await start.click({timeout:20000});
      await expect(cow).toBeVisible({timeout:15000});
      console.log("after Start", await ready.getAttribute("data-interactive-ready"), "enabled", await cow.isEnabled());
      if (delayed) {
        await expect(ready).toHaveAttribute("data-interactive-ready","false");
        await expect(ready).toContainText("실습 준비 중");
        await expect(cow).toBeDisabled();
        await expect(lab.locator(".memory-control-grid input").first()).toBeDisabled();
        await expect(lab.locator(".lab-reset button")).toBeDisabled();
      }
    } finally { release(); }
    await cow.click({timeout:30000});
    await expect(ready).toHaveAttribute("data-interactive-ready", "true");
    await expect(ready).toContainText("실습 준비 완료");
    await page.screenshot({path:info.outputPath("cow-first-click.jpg")});
    await expect(cow).toHaveAttribute("aria-pressed", "true");
    await expect(lab.getByRole("spinbutton")).toBeEnabled();
    await expect(lab.locator(".translation-route")).toContainText("write");
    await lab.getByRole("button", {name:"COW copy + resume", exact:true}).press("Space");
    await lab.locator(".memory-run-access").press("Enter");
    await expect(lab.locator(".translation-route")).toHaveAttribute("data-outcome", "cow-copy");
    await start.press("Enter");
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(lab.locator(".memory-preset-row button").first()).toBeFocused();
  });
}
