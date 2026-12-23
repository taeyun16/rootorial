import { expect, test, type Locator } from "@playwright/test";
import { completionButton, expectCompletionClosedInPreview, previewAddress, publicAddress, signInAsAdminIfConfigured } from "./helpers";

const previewPath = previewAddress("/admin/preview/curricula/infrastructure-design/chapters/availability-and-failure-domains");
const publicPath = "/curricula/infrastructure-design/chapters/availability-and-failure-domains";
type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];
async function signInAsAdmin(page: TestPage) { await signInAsAdminIfConfigured(page); }

function watchConsoleErrors(page: TestPage) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

async function choose(lab: Locator, controlId: string, value: string) {
  await lab.locator(`[data-control-id="${controlId}"] [data-choice-value="${value}"]`).click();
}

async function completeMode(lab: Locator, locale: "ko" | "en", mode: "placement" | "recovery") {
  const ko = locale === "ko";
  await expect(lab).toHaveAttribute("data-interactive-ready", "true", {
    timeout: 20_000,
  });
  await lab.getByRole("button", { name: mode === "placement" ? /DOMAIN PLACEMENT/ : /DEPENDENCY RECOVERY/ }).click();
  if (mode === "placement") {
    await choose(lab, "gateway-placement", "split-zones");
    await choose(lab, "replica-placement", "split-zones");
    await choose(lab, "database-placement", "cross-zone-standby");
  } else {
    await choose(lab, "database-placement", "cross-zone-standby");
    const dependency = lab.locator('[data-control-id="optional-dependency-policy"]');
    if (await dependency.getAttribute("aria-checked") !== "true") await dependency.click();
    await lab.locator('[data-control-id="recovery-seconds"]').fill("20");
  }
  await choose(lab, "availability-prediction", "target-met");
  const visual = lab.getByTestId("availability-failure-domain-visualization");
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await lab.getByRole("button", { name: ko ? "10,000 request failure trace 실행" : "Run the 10,000-request failure trace" }).click();
  await expect(visual).toHaveAttribute("data-grade-state", "passed");
  await expect(visual.locator('[data-availability-state="target-met"]')).toBeVisible();
}

async function repairIncidents(page: TestPage) {
  const repairs = ["spread-replicas-across-zones", "split-gateways-across-zones", "move-standby-to-zone-b", "degrade-optional-dependency"];
  const cards = page.locator(".availability-incident-grid article"); await expect(cards).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) { const card = cards.nth(index); await card.locator(`[data-control-id^="availability-incident-"] [data-choice-value="${repairs[index]}"]`).click(); await card.getByRole("button", { name: /failure trace/ }).click(); await expect(card.locator(".availability-feedback")).toHaveClass(/is-success/); }
}

async function answerConcepts(page: TestPage, locale: "ko" | "en", retryFirst = false) {
  const questions = page.locator(".concept-question");
  const answers = locale === "ko"
    ? [/replica가 서로 다른 failure domain/, /진입점 동시 장애/, /recovery 시간과 request loss/, /추천 없이 핵심 응답 제공/, /served \/ total = 99\.6%/]
    : [/replicas must span failure domains/, /Shared gateway failure/, /explicitly bound recovery time/, /Serve without recommendations/, /served \/ total = 99\.6%/];
  for (let index = 0; index < answers.length; index += 1) {
    await questions.nth(index).getByRole("button", { name: answers[index] }).click();
  }
  const submit = page.getByRole("button", {
    name: locale === "ko" ? "가용성 판단 확인" : "Check availability decisions",
  });
  if (retryFirst) {
    await questions.nth(0).getByRole("button", {
      name: locale === "ko" ? /replica 수만큼 서로 독립적이 된다/ : /independence grows with the replica count/,
    }).click();
    await submit.click();
    await expect(questions.nth(0)).toContainText(
      locale === "ko" ? "zone 장애는 그 zone 안의 replica를" : "A zone failure removes every replica",
    );
    await questions.nth(0).getByRole("button", { name: answers[0] }).click();
  }
  await submit.click();
}

function availabilityOverflow(page: TestPage) {
  return page.locator(
    ".availability-chapter-shell, .availability-principle, .availability-lab, .infrastructure-workspace, .infrastructure-workspace-stage, .infrastructure-workspace-inspector, .availability-visual, .availability-map, .availability-zone, .availability-placement-controls, .availability-recovery-control, .availability-meter, .availability-checks, .availability-run, .infrastructure-choice-rail, .availability-incident-lab, .availability-incident-grid, .availability-incident-grid article, .network-completion-checklist",
  ).evaluateAll((elements) => elements
    .filter((element) => element.scrollWidth - element.clientWidth > 1)
    .map((element) => ({ className: element.className, overflow: element.scrollWidth - element.clientWidth })));
}

async function expectNoAvailabilityOverflow(page: TestPage) {
  expect(await availabilityOverflow(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test("completes the Korean draft availability lab, incidents, and concepts", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  expect((await page.goto(previewPath))?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page).toHaveTitle("[미리보기] 06. 가용성과 failure domain · Rootorial");

  const completion = completionButton(page);
  await expect(completion).toHaveAttribute("data-completion-ready", "false");
  const lab = page.locator(".availability-lab");
  const visual = lab.getByTestId("availability-failure-domain-visualization");
  await expect(visual.getByRole("group", { name: /zone A·B·C/ })).toBeVisible();
  await expect(lab.locator("select, input[type=checkbox]")).toHaveCount(0);
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(visual.locator('[data-check-status="not-run"]')).toHaveCount(5);

  await completeMode(lab, "ko", "placement");
  await completeMode(lab, "ko", "recovery");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("2 / 2");
  await repairIncidents(page);
  await answerConcepts(page, "ko", true);
  await expect(page.locator(".network-completion-checklist .is-complete")).toHaveCount(4);
  await expect(completion).toHaveAttribute("data-completion-ready", "true");
  await expectCompletionClosedInPreview(page);

  await choose(lab, "availability-prediction", "target-missed");
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("1 / 2");
  await expect(lab.locator(".availability-feedback")).not.toHaveClass(/is-success/);
  await expect(lab.locator(".availability-feedback")).toContainText("예측이 바뀌었습니다.");
  await expect(lab.locator(".availability-recovery-control output")).toHaveText("20s · 초당 요청 2건");
  await lab.getByRole("button", { name: "10,000 request failure trace 실행" }).click();
  await expect(lab.locator(".availability-feedback")).toContainText("99.60%로 목표를 달성했습니다. 예측과 결과가 달랐습니다.");
  await expect(lab.locator(".availability-feedback")).not.toContainText("ready");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("1 / 2");
  await expect(completion).toHaveAttribute("data-completion-ready", "false");

  await choose(lab, "availability-prediction", "target-met");
  await lab.getByRole("button", { name: "10,000 request failure trace 실행" }).click();
  await expect(visual).toHaveAttribute("data-grade-state", "passed");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("2 / 2");
  await expect(completion).toHaveAttribute("data-completion-ready", "true");

  await lab.getByRole("button", { name: "현재 mode 초기화" }).click();
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("1 / 2");
  await expect(lab.locator('[data-control-id="availability-prediction"] [aria-pressed="true"]')).toHaveCount(0);
  await expect(lab.locator(".availability-feedback")).not.toHaveClass(/is-success/);
  await expect(completion).toHaveAttribute("data-completion-ready", "false");

  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(consoleErrors).toEqual([]);
  expect((await page.goto(publicAddress(publicPath)))?.status()).toBe(404);
});

test("keeps the English availability draft usable at 390px", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page).toHaveTitle("[Preview] 06. Availability and Failure Domains · Rootorial");
  await expect(page.locator(".lesson-article")).not.toContainText(/[가-힣]/);

  const lab = page.locator(".availability-lab");
  const visual = lab.getByTestId("availability-failure-domain-visualization");
  await expectNoAvailabilityOverflow(page);

  await completeMode(lab, "en", "placement");
  await expectNoAvailabilityOverflow(page);
  await completeMode(lab, "en", "recovery");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("2 / 2");
  await expectNoAvailabilityOverflow(page);

  const reset = lab.getByRole("button", { name: "Reset current mode" });
  await reset.focus();
  await reset.press("Enter");
  await expect(reset).toBeFocused();
  await expect(visual).toHaveAttribute("data-grade-state", "not-run");
  await expect(lab.locator(".availability-lab-header > strong")).toHaveText("1 / 2");
  await expect(lab.locator('[data-control-id="availability-prediction"] [aria-pressed="true"]')).toHaveCount(0);
  await expectNoAvailabilityOverflow(page);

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

for (const lang of ["ko", "en"]) {
  test("dependency status badges stay whole · " + lang, async ({page},info) => {
    if (process.env.E2E_ADMIN_EMAIL) await signInAsAdmin(page);
    await page.goto(previewPath + "?lang=" + lang + "#zone-placement");
    await expect(page.locator("html")).toHaveAttribute("data-hydrated","true",{timeout:30000});
    const control = page.locator('[data-control-id="optional-dependency-policy"]');
    const badge = control.locator("b");
    const lab = page.locator(".availability-lab");
    const checkLabels = async () => {
      const labels = lab.locator(".availability-checks li > strong");
      await expect(labels).toHaveCount(5);
      expect(await labels.evaluateAll(nodes => nodes.filter(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        if (!el.parentElement) throw new Error("missing check row");
        const row = el.parentElement.getBoundingClientRect();
        return range.getClientRects().length !== 1 || el.getBoundingClientRect().right > row.right + 1;
      }).map(el => el.textContent))).toEqual([]);
    };
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320,360,390,443,1440]) {
      await page.setViewportSize({width,height:844});
      await checkLabels();
      for (const state of ["DEGRADED","REQUIRED"]) {
        await expect(badge).toHaveText(state);
        const geometry = await control.evaluate(el => {
          const label = el.querySelector("b");
          if (!label) throw new Error("missing status label");
          const range = document.createRange();
          range.selectNodeContents(label);
          const rect = label.getBoundingClientRect();
          return [range.getClientRects().length, rect.left >= el.getBoundingClientRect().left, rect.right <= el.getBoundingClientRect().right, label.scrollWidth <= label.clientWidth + 1];
        });
        expect(geometry).toEqual([1,true,true,true]);
        if (width === 320) await control.screenshot({path:info.outputPath(lang + "-" + state + ".png")});
        await control.press("Space");
        await expect(control).toBeFocused();
      }
    }
    await page.setViewportSize({width:320,height:844});
    await choose(lab,"availability-prediction","target-missed");
    await lab.getByRole("button", {name:/10,000/}).press("Enter");
    await expect(lab.locator('[data-check-status="blocked"]')).toBeVisible();
    await checkLabels();
    await completeMode(lab,lang === "ko" ? "ko" : "en","placement");
    await checkLabels();
  });
}
