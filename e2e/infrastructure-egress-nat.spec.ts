import { expect, test, type Locator } from "@playwright/test";
import { completionButton, expectCompletionClosedInPreview, previewAddress, publicAddress, signInAsAdminIfConfigured } from "./helpers";

const previewPath = previewAddress("/admin/preview/curricula/infrastructure-design/chapters/egress-nat-and-conntrack");
const publicPath = "/curricula/infrastructure-design/chapters/egress-nat-and-conntrack";
type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];

async function signInAsAdmin(page: TestPage) {
  await signInAsAdminIfConfigured(page);
}

function watchConsoleErrors(page: TestPage) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

function choiceControl(scope: Locator, controlId: string, value: string) {
  return scope.locator(`[data-control-id="${controlId}"] [data-choice-value="${value}"]`);
}

async function choose(scope: Locator, controlId: string, value: string) {
  const control = choiceControl(scope, controlId, value);
  await control.click();
  await expect(control).toHaveAttribute("aria-pressed", "true");
}

async function chooseWithKeyboard(scope: Locator, controlId: string, value: string) {
  const control = choiceControl(scope, controlId, value);
  await expect(control).toHaveAttribute("aria-pressed", "false");
  await control.focus();
  await control.press("Enter");
  await expect(control).toHaveAttribute("aria-pressed", "true");
  await expect(control).toBeFocused();
}

async function setSwitch(scope: Locator, controlId: string, checked = true) {
  const control = scope.locator(`[data-control-id="${controlId}"][role="switch"]`);
  if (await control.getAttribute("aria-checked") !== String(checked)) await control.click();
  await expect(control).toHaveAttribute("aria-checked", String(checked));
}

async function enableSwitchWithKeyboard(scope: Locator, controlId: string) {
  const control = scope.locator(`[data-control-id="${controlId}"][role="switch"]`);
  await expect(control).toHaveAttribute("aria-checked", "false");
  await control.focus();
  await control.press("Space");
  await expect(control).toHaveAttribute("aria-checked", "true");
  await expect(control).toBeFocused();
}

async function completeMode(lab: Locator, locale: "ko" | "en", mode: "snat" | "masquerade") {
  const ko = locale === "ko";
  await expect(lab).toHaveAttribute("data-interactive-ready", "true", {
    timeout: 20_000,
  });
  if (mode === "snat") {
    await lab.getByRole("button", { name: /^SNAT/ }).click();
    if (ko) {
      await setSwitch(lab, "nat-forwarding");
      await choose(lab, "nat-hook", "postrouting");
    } else {
      await enableSwitchWithKeyboard(lab, "nat-forwarding");
      await chooseWithKeyboard(lab, "nat-hook", "postrouting");
    }
    await choose(lab, "nat-snat-target", "egress-address");
  } else {
    await lab.getByRole("button", { name: /^MASQUERADE/ }).click();
    await choose(lab, "nat-hook", "postrouting");
    await setSwitch(lab, "nat-egress-address-present");
    await choose(lab, "nat-return-router", "same-router");
  }
  const visual = lab.getByTestId("nat-conntrack-visualization");
  const run = lab.getByRole("button", { name: ko ? "forward·return NAT flow 실행" : "Run forward and return NAT flow" });
  await setSwitch(lab, "nat-conntrack", false);
  await choose(lab, "nat-prediction", "round-trip");
  await run.click();
  await expect(visual.locator('[data-flow-stage="source-translation"]')).toHaveAttribute("data-stage-status", "blocked");
  await expect(visual.locator('[data-flow-stage="reverse-translation"]')).toHaveAttribute("data-stage-status", "not-run");
  await expect(visual.locator("div").filter({ hasText: /^RESTORED/ }).last()).toContainText(ko ? "도달하지 않음" : "Not reached");
  await setSwitch(lab, "nat-conntrack");
  await choose(lab, "nat-prediction", "round-trip");
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await lab.getByRole("button", { name: ko ? "forward·return NAT flow 실행" : "Run forward and return NAT flow" }).click();
  await expect(visual).toHaveAttribute("data-grade-state", "passed");
  await lab.locator('.nat-mode-toolbar button[aria-pressed="true"]').press("Enter");
  await expect(visual).toHaveAttribute("data-grade-state", "passed");
}

async function repairIncidents(page: TestPage) {
  const repairs = ["move-rule-to-postrouting", "use-egress-owned-address", "return-through-original-router", "use-masquerade-for-dynamic-egress"];
  const incidents = ["wrong-nat-hook", "unowned-snat-address", "asymmetric-return", "dynamic-egress-stale-snat"];
  const cards = page.locator(".nat-incident-card");
  await expect(cards).toHaveCount(4);
  for (let index = 0; index < repairs.length; index += 1) {
    const card = cards.nth(index);
    await choose(card, `nat-incident-${incidents[index]}-repair`, repairs[index]);
    await card.locator(".button-primary").click();
    await expect(card.locator(".nat-feedback")).toHaveClass(/is-success/);
  }
}

async function answerConcepts(page: TestPage, locale: "ko" | "en", retryFirst = false) {
  const questions = page.locator(".concept-question");
  const answers = locale === "ko"
    ? [/경로를 먼저 선택/, /고정 주소는 SNAT, 동적 주소는 MASQUERADE/, /응답이 저장한 튜플과 일치/, /route와 IP forwarding은 별도 규칙/, /reply가 처음 NAT한 router를 지나간다/]
    : [/Route first/, /SNAT for fixed addresses; masquerade for dynamic ones/, /A matching reply tuple/, /routes and IP forwarding remain separate requirements/, /reply passes through the router that did the NAT/];
  for (let index = 0; index < answers.length; index += 1) {
    await questions.nth(index).getByRole("button", { name: answers[index] }).click();
  }
  const submit = page.getByRole("button", {
    name: locale === "ko" ? "egress 판단 확인" : "Check egress decisions",
  });
  if (retryFirst) {
    await questions.nth(0).getByRole("button", {
      name: locale === "ko" ? /NAT가 빠진 route를 생성/ : /NAT creates a missing route/,
    }).click();
    await submit.click();
    await expect(questions.nth(0)).toContainText(
      locale === "ko" ? "route, 주소가 바뀌는지, reply의 state를 다시 확인하세요" : "Recheck the routes, whether the address changes, and the reply state",
    );
    await questions.nth(0).getByRole("button", { name: answers[0] }).click();
  }
  await submit.click();
  await expect(questions.nth(4)).toContainText(locale === "ko" ? "상태를 동기화" : "synchronized state");
  await expect(page.locator("#reply-path")).toContainText(locale === "ko" ? "변환 기록을 동기화" : "synchronized mappings");
}

function natOverflow(page: TestPage) {
  return page.locator(
    ".egress-nat-chapter-shell, .nat-conntrack-lab, .nat-flow-visualization, .nat-topology-map, .nat-node, .nat-node-controls, .nat-node-control-stack, .nat-node-switch-grid, .nat-run-row, .nat-conntrack-lab .infrastructure-choice-rail, .nat-conntrack-lab .infrastructure-state-switch, .nat-incident-grid, .nat-incident-card",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({ className: element.className, overflow: element.scrollWidth - element.clientWidth })));
}

test("completes both NAT modes, incidents, and concepts in the Korean draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 03. egress, NAT, conntrack · Rootorial");
  const completion = completionButton(page);
  await expect(completion).toHaveAttribute("data-completion-ready", "false");
  const lab = page.locator(".nat-conntrack-lab");
  await expect(lab.locator('select, input[type="checkbox"]')).toHaveCount(0);
  const visual = lab.getByTestId("nat-conntrack-visualization");
  await expect(visual.getByRole("group", { name: /private client, NAT router, 바깥 service의 연결 지도/ })).toBeVisible();
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(visual.locator('[data-stage-status="not-run"]')).toHaveCount(10);
  await completeMode(lab, "ko", "snat");
  await completeMode(lab, "ko", "masquerade");
  await expect(lab.locator(".nat-lab-header > strong")).toHaveText("2 / 2");
  await repairIncidents(page);
  await answerConcepts(page, "ko", true);
  await expect(page.locator(".network-completion-checklist .is-complete")).toHaveCount(4);
  await expect(completion).toHaveAttribute("data-completion-ready", "true");
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(consoleErrors).toEqual([]);
  expect((await page.goto(publicAddress(publicPath)))?.status()).toBe(404);
});

test("keeps the English draft usable at 390px without untranslated text or overflow", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page).toHaveTitle("[Preview] 03. Egress, NAT, and Conntrack · Rootorial");
  await expect(page.locator(".lesson-article")).not.toContainText(/[가-힣]/);
  const documentOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await natOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  const lab = page.locator(".nat-conntrack-lab");
  const connectors = lab.locator(".nat-connector");
  await expect(connectors).toHaveCount(2);
  const labelsFit = await connectors.evaluateAll(elements => elements.every(element => {
    const label = element.querySelector("span")?.getBoundingClientRect();
    const before = element.previousElementSibling?.getBoundingClientRect();
    const after = element.nextElementSibling?.getBoundingClientRect();
    return label && before && after && label.top >= before.bottom && label.bottom <= after.top;
  }));
  expect(labelsFit).toBe(true);
  await completeMode(lab, "en", "snat");
  expect(await natOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  await completeMode(lab, "en", "masquerade");
  expect(await natOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  const reset = lab.getByRole("button", { name: "Reset current mode" });
  await reset.focus();
  await reset.press("Enter");
  await expect(reset).toBeFocused();
  await expect(lab.getByTestId("nat-conntrack-visualization")).toHaveAttribute("data-grade-state", "not-run");
  await expect(lab.locator('[data-control-id="nat-prediction"] [aria-pressed="true"]')).toHaveCount(0);
  expect(await natOverflow(page)).toEqual([]);
  expect(await documentOverflow()).toBeLessThanOrEqual(1);
  await answerConcepts(page, "en");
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
  expect(consoleErrors).toEqual([]);
  expect((await page.goto(publicAddress(`${publicPath}?lang=en`)))?.status()).toBe(404);
});

test("starting NAT twice keeps the lab heading and mode controls together", async ({ page, browserName }, info) => {
  if (process.env.E2E_ADMIN_EMAIL) await signInAsAdmin(page);
  await page.goto(previewPath);
  const lab = page.locator(".nat-conntrack-lab");
  await expect(lab).toHaveAttribute("data-interactive-ready","true", {timeout:30000});
  const start = page.locator(".lesson-first-action");
  const title = lab.locator("h3").first();
  const modes = lab.locator(".nat-mode-toolbar button");
  for (const width of [754, 377, 320, 390, 443, 782, 1440]) {
    await page.setViewportSize({width, height:width < 500 ? 760 : 844});
    for (let pass=0;pass<2;pass++) {
      await page.evaluate(() => window.scrollTo({ top:0, behavior:"instant" }));
      if (pass === 1 && width !== 754) await start.press("Enter");
      else await start.click();
      await expect(page.locator(await start.getAttribute("href") as string)).toBeFocused();
      if (width === 754 && pass === 1) await page.waitForTimeout(2200);
      else await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const geometry = await lab.evaluate(root => ({
        viewport: innerWidth,
        width: root.getBoundingClientRect().width,
        sticky: Math.max(...Array.from(document.querySelectorAll(".article-toc,.chapter-header"))
          .filter(el => {
            const box = el.getBoundingClientRect();
            const labBox = root.getBoundingClientRect();
            return ["fixed","sticky"].includes(getComputedStyle(el).position) &&
              box.left < labBox.right && box.right > labBox.left;
          }).map(el => el.getBoundingClientRect().bottom),0),
        heading: root.querySelector("h3")?.getBoundingClientRect().top ?? -1,
        modes: root.querySelector(".nat-mode-toolbar")?.getBoundingClientRect().bottom ?? -1,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      console.log(JSON.stringify(geometry));
      if (pass) await page.screenshot({path:info.outputPath("nat-" + width + ".jpg")});
      expect.soft(geometry.heading).toBeGreaterThanOrEqual(geometry.sticky);
      expect.soft(geometry.modes).toBeGreaterThan(geometry.heading);
      expect.soft(geometry.overflow).toBeLessThanOrEqual(1);
      await expect(lab).toBeFocused();
      await expect(title).toBeInViewport({ratio:1});
      await expect(modes.nth(1)).toBeInViewport({ratio:1});
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
      await expect(modes.first()).toBeFocused();
    }
    await modes.nth(1).press("Space");
    await expect(lab).toHaveAttribute("data-active-mode", "masquerade");
    await modes.first().press("Enter");
    await expect(lab).toHaveAttribute("data-active-mode", "snat");
  }
});
