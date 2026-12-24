import { transformerLearningGuideSlugs } from "../src/data/transformerLearningGuide";
import { expect, test } from "@playwright/test";

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const route = (slug: string, lang = "en") => preview + "/admin/preview/curricula/transformer-from-zero/chapters/" + slug + "?lang=" + lang;

test("returning from the example preserves focus moved to quick review before the next paint", async ({ page }) => {
  await page.goto(route("embeddings", "ko"));
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator("#lookup-lab");
  await page.locator(".lesson-first-action").first().press("Enter");
  await expect(lab).toBeFocused();
  const summary = lab.locator(".lab-recall summary");
  await summary.press("Enter");
  await lab.locator(".lab-recall-link").press("Enter");
  const back = page.locator(".number-example").getByRole("link");
  await expect(page.locator(".article-section:focus .number-example")).toBeVisible();
  // Keep both actions in one frame so even a fast browser exercises the focus race.
  await back.evaluate(async (link: HTMLElement) => {
    link.click();
    const review = document.querySelector<HTMLElement>("#lookup-lab .lab-recall summary");
    if (!review) throw new Error("Missing quick review control");
    review.focus();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  });
  await expect(summary).toBeFocused();
  await page.keyboard.press("Space");
  await expect(lab.locator(".lab-recall")).toHaveJSProperty("open", false);
});

for (const width of [360, 390, 1440]) {
  test("foundation transfer: hidden answers, keyboard retry, stale grading and resume at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [slug, correct, wrong] of [["vectors", "[0.6, -0.3]", "[0.2, −0.1]"], ["optimization", "[0.1, 0.05]", "[−0.1, −0.05]"], ["neural-networks", "[5,4] · [4,3] · [5,3]", "[5,4] · [4,1] · [5,1]"]]) {
      await page.goto(route(slug));
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      await page.locator("details.optional-learning-section").filter({ has: page.locator(".learning-guide-prerequisites") }).locator(":scope > summary").click();
      await expect(page.locator(".learning-guide-prerequisites")).toBeVisible();
      const transfer = page.locator(".foundation-transfer-check");
      await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
      await expect(transfer.locator("svg, .foundation-transfer-result, .foundation-transfer-shapes")).toHaveCount(0);
      await expect(transfer.getByRole("button", { name: "Check my prediction" })).toBeDisabled();
      await transfer.getByRole("button", { name: wrong, exact: true }).click();
      const submit = transfer.getByRole("button", { name: "Check my prediction" });
      await submit.focus(); await submit.press("Enter");
      await expect(transfer.locator(".concept-feedback-incorrect")).toBeVisible();
      const review = transfer.locator(".concept-review-link");
      const href = await review.getAttribute("href");
      await review.click();
      await expect(page.locator(href!)).toBeVisible();
      const option = transfer.getByRole("button", { name: correct, exact: true });
      await option.focus(); await option.press("Space");
      await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
      await submit.focus(); await submit.press("Space");
      await expect(transfer.locator(".concept-feedback-correct")).toBeVisible();
      const next = transfer.getByRole("link", { name: "Go to the concept check" });
      await next.focus();
      await next.press("Enter");
      const check = page.locator("#check");
      await expect(check).toBeFocused();
      await expect(check).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(check.locator("button:not([disabled])").first()).toBeFocused();
      await expect(page.getByRole("button", { name: /Complete this chapter/ })).toBeDisabled();
      // An edited answer revokes the successful handoff until re-submitted.
      await transfer.getByRole("button", { name: wrong, exact: true }).click();
      await expect(next).toHaveCount(0);
      await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
      // Stop and return: keep the section; do not claim the answer was saved.
      await page.goto(preview + "/admin/preview/curricula/");
      await page.goto(route(slug));
      const resume = page.getByRole("link", { name: "Continue from your saved section" });
      await expect(resume).toHaveAttribute("href", "#check");
      await resume.click();
      await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
      await page.getByRole("button", { name: "Reset practice progress", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: /모든 연습 기록 지우기|Clear all practice records/ }).click();
      await expect(resume).toHaveCount(0);
    }
  });

  test("vector wrong prediction can be corrected with unchanged inputs at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route("vectors"));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const lab = page.locator(".vector-basics-lab");
    const inputs = lab.locator(".vector-basics-inputs input");
    await expect(inputs).toHaveCount(4);
    const before = await inputs.evaluateAll(nodes => nodes.map(node => (node as HTMLInputElement).value));
    await lab.getByRole("spinbutton", { name: "Predicted x" }).fill("0");
    await lab.getByRole("spinbutton", { name: "Predicted y" }).fill("0");
    await lab.getByRole("button", { name: "Check my prediction", exact: true }).click();
    await expect(lab.locator(".vector-prediction-feedback")).toContainText("x is 1 + 5 = 6 and y is 2 + (−4) = −2");
    const retry = lab.getByRole("button", { name: "Predict again" });
    await retry.focus(); await retry.press("Enter");
    await expect(lab.getByRole("spinbutton", { name: "Predicted x" })).toBeFocused();
    expect(await inputs.evaluateAll(nodes => nodes.map(node => (node as HTMLInputElement).value))).toEqual(before);
    await expect(lab.locator(".stage-r, .vector-column-result")).toHaveCount(0);
    await lab.getByRole("spinbutton", { name: "Predicted x" }).fill("6");
    await lab.getByRole("spinbutton", { name: "Predicted y" }).fill("-2");
    await lab.getByRole("button", { name: "Check my prediction", exact: true }).click();
    await expect(lab.locator(".vector-prediction-feedback")).toContainText("Your prediction matches");
    await inputs.first().fill("2");
    await expect(lab).toHaveAttribute("data-evidence", "explore");
    await expect(lab.locator(".vector-column-result output")).toHaveText(["7", "−2"]);
  });
}

test("three chapters navigate consecutively and Korean transfer remains actionable", async ({ page }) => {
  await page.goto(route("vectors"));
  await page.locator(".chapter-bottom-nav").getByRole("link", { name: /Next: Learning and Optimization/ }).click();
  await expect(page).toHaveURL(/chapters\/optimization/);
  await page.locator(".chapter-bottom-nav").getByRole("link", { name: /Next: Classification and Neural Networks/ }).click();
  await expect(page).toHaveURL(/chapters\/neural-networks/);
  for (const slug of ["vectors", "optimization", "neural-networks"]) {
    await page.goto(route(slug, "ko"));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const transfer = page.locator(".foundation-transfer-check");
    await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
    const answer = slug === "neural-networks" ? "preserve-rows" : "subtract";
    const option = transfer.locator(`[data-option-value="${answer}"]`);
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await transfer.getByRole("button", { name: "응용 문제 채점하기" }).click();
    const next = transfer.getByRole("link", { name: "이해 확인으로 이동" });
    await next.focus();
    await next.press("Enter");
    const check = page.locator("#check");
    await expect(check).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(check.locator("button:not([disabled])").first()).toBeFocused();
  }
});

test("negative-prefix typing stays editable and Korean operation labels are localized", async ({ page }) => {
  await page.goto(route("vectors", "ko"));
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator(".vector-basics-lab");
  await expect(lab.getByRole("button", { name: "벡터 v와 w 더하기", exact: true })).toBeVisible();
  await expect(lab.getByRole("button", { name: "벡터 v에서 w 빼기", exact: true })).toBeVisible();
  await expect(lab.getByRole("button", { name: "벡터 v에 스칼라 곱하기", exact: true })).toBeVisible();
  await expect(lab.getByRole("button", { name: "벡터 v를 단위벡터로 정규화", exact: true })).toBeVisible();
  const x = lab.locator(".vector-basics-coordinate input").first();
  await x.fill("");
  await x.press("-");
  await expect(x).toHaveAttribute("aria-invalid", "true");
  await expect(lab.locator(".vector-basics-reveal button")).toBeDisabled();
  await x.press("3");
  await expect(x).toHaveValue("-3");
  await expect(x).toHaveAttribute("aria-invalid", "false");
  await x.fill("");
  await lab.getByRole("button", { name: "실험 입력 초기화" }).click();
  await expect(x).toHaveValue("1");
  await expect(x).toHaveAttribute("aria-invalid", "false");
});

for (const locale of ["ko", "en"]) {
  test(`worked examples are reachable by keyboard in every transformer chapter · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const slug of transformerLearningGuideSlugs) {
      await test.step(slug, async () => {
        await page.goto(route(slug, locale), { waitUntil: "domcontentloaded" });
        await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
        const examples = page.locator(".formula-review-link");
        await expect(examples.first()).toBeVisible();
        for (const link of await examples.all()) {
          const href = await link.getAttribute("href");
          if (!href?.startsWith("#")) throw new Error("Expected an example in this chapter");
          await link.press("Enter");
          await expect(page.locator(href)).toBeFocused();
          await expect(page.locator(href).locator("h2").first()).toBeInViewport();
          const current = page.locator('.article-toc a[aria-current="location"]');
          await expect(current).toHaveAttribute("href", href);
          await expect(current).toBeInViewport();
          for (const label of await page.locator(href).locator(".formula-transition").all()) {
            await expect(label).toHaveCSS("transform", "none");
          }
        }
      });
    }
  });
}

for (const lang of ["ko", "en"]) {
  test(`follow all nine chapter transitions and revisit the example before the lab · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(route("vectors", lang));
    const steps = [
      ["optimization", "descent", "[1, 0]"],
      ["neural-networks", "xor-lab", "0.5"],
      ["training", "batch-lab", "2 × 3"],
      ["embeddings", "lookup-lab", "cat cat runs"],
      ["sequences", "memory-lab", "1, 0, −1"],
      ["attention", "attention-lab", "[1.4, 0.1]"],
      ["self-attention", "self-attention-lab", "the cat sat"],
      ["transformer-block", "transformer-block-lab", "[1, 1, 2, 1]"],
      ["mini-transformer", "mini-transformer-lab", "BOS"],
    ];
    for (const [chapter, id, example] of steps) {
      await test.step(chapter, async () => {
        const next = page.locator('.chapter-bottom-nav').getByRole('link', { name: lang === "ko" ? /^다음:/ : /^Next:/ });
        await next.press("Enter");
        await expect(page).toHaveURL(new RegExp("/chapters/" + chapter + "(?:\\?|$)"));
        await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await page.locator(".lesson-first-action").first().press("Enter");
        const lab = page.locator("#" + id);
        await expect(lab).toBeFocused();
        const reminder = lab.locator(".lab-recall");
        const summary = reminder.locator("summary");
        await expect(reminder).toHaveJSProperty("open", false);
        await expect(summary).toBeInViewport({ ratio: 1 });
        await page.keyboard.press("Tab");
        await expect(summary).toBeFocused();
        await summary.press("Enter");
        await expect(reminder.locator("p")).toContainText(example);
        expect(await reminder.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        if (lang === "en") await expect(reminder).not.toContainText(/[가-힣]/);
        await reminder.getByRole("link").press("Enter");
        await expect(page.locator(".article-section:focus .number-example")).toBeVisible();
        await page.locator(".number-example").getByRole("link").press("Enter");
        await expect(lab).toBeFocused();
        await summary.press("Space");
        await expect(reminder).toHaveJSProperty("open", false);
        await expect(page.locator(".complete-button")).toBeDisabled();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
      });
    }
  });
}

test("axis predictions explain each operation and require reading the choices", async ({ page }) => {
  await page.goto(route("vectors", "ko"));
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator(".axis-builder-lab");
  const check = lab.getByRole("button", { name: "예측 확인", exact: true });
  const positions = [0, 0, 0];
  for (const [index, answers] of [["(2, 3)", "(3, 2)"], ["(6,)", "오류"], ["(3,)", "(2,)"]].entries()) {
    await lab.getByRole("tab").nth(index).click();
    for (const [axis, answer] of answers.entries()) {
      await lab.getByRole("button", { name: "axis=" + axis }).click();
      const labels = await lab.locator(".axis-builder-prediction label").allTextContents();
      const correct = labels.indexOf(answer);
      expect(correct).toBeGreaterThanOrEqual(0);
      positions[correct]++;
      await lab.getByRole("radio").nth((correct + 1) % 3).check();
      await check.click();
      const hint = lab.locator(".axis-builder-prediction .is-incorrect");
      await expect.soft(hint).toContainText(["새 축", "이어", "더하면"][index]);
      await expect.soft(hint).toContainText("axis=" + axis);
      await lab.getByRole("radio", { name: answer, exact: true }).check();
      await check.click();
      await expect(lab.locator(".axis-builder-prediction .is-correct")).toBeVisible();
    }
  }
  expect(positions).toEqual([2, 2, 2]);
});

test("embedding retry explains only the mistaken dimension next to the prediction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(route("embeddings", "ko"));
  const lab = page.locator(".embeddings-lookup-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  const length = lab.getByLabel("T · 조각 수");
  const width = lab.getByLabel("D · 한 행의 숫자 수");
  const run = lab.getByRole("button", { name: "글을 나누고 표에서 찾기" });
  const feedback = lab.locator(".embeddings-live-feedback");
  await length.fill("3");
  await width.fill("3");
  await run.click();
  await expect(feedback).toContainText("D만");
  await expect(feedback).toContainText("한 행");
  await expect(feedback).toBeInViewport();
  await expect(width).toHaveAttribute("aria-invalid", "true");
  await expect(length).not.toHaveAttribute("aria-invalid", "true");
  await length.fill("2");
  await width.fill("2");
  await expect(feedback).not.toContainText("D만");
  await run.click();
  await expect(feedback).toContainText("T만");
  await expect(feedback).toContainText("kit · ##ten · sleeps");
  await expect(lab.locator(".embeddings-evidence .is-complete")).toHaveCount(0);
  await length.fill("3");
  await run.click();
  await expect(feedback).toContainText("예측 확인");
  await expect(lab.locator(".embeddings-evidence .is-complete")).toHaveCount(1);
});

for (const [slug, wrong, correct, question, reason] of [
  ["self-attention", "qkv-identical", "same-x-separate-qkv", "한 단어", "같은 입력"],
  ["transformer-block", "token-axis-normalized", "feature-axis-centered-with-epsilon", "한 행", "평균"],
  ["mini-transformer", "future-token-mixing", "causal-prefix-preserves-shape", "0행 1열", "미래의 ‘the’"],
]) {
  test("first challenge keeps its question above the controls during retry · " + slug, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto(route(slug, "ko"));
    const lab = page.locator("." + slug + "-workbench");
    await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
    const prompt = lab.locator(".challenge-control-summary");
    const feedback = lab.locator("." + slug + "-live-feedback");
    const run = lab.locator("." + slug + "-run-actions .button-primary");
    await expect.soft(prompt).toContainText(question, { timeout: 1000 });
    await lab.locator('[data-choice-value="' + wrong + '"]').click();
    await run.click();
    await expect(feedback).toContainText(reason);
    await expect(prompt).toContainText(question);
    await expect(lab.locator("." + slug + "-evidence .is-complete")).toHaveCount(0);
    await lab.locator('[data-choice-value="' + correct + '"]').click();
    await expect(feedback).not.toHaveClass(/is-incorrect/);
    await run.click();
    if (slug !== "self-attention") {
      await expect(feedback).toHaveClass(/is-incorrect/);
      const setting = slug === "transformer-block" ? "먼저 정규화" : "현재까지만 보기";
      await expect(feedback).toContainText(setting);
      await lab.getByRole("button", { name: setting, exact: true }).click();
      await run.click();
    }
    await expect(feedback).toHaveClass(/is-correct/);
    await expect(lab.locator("." + slug + "-evidence .is-complete")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  });
}

const transferCases = [
  ["vectors", "subtract", "0.2", "smaller"],
  ["optimization", "subtract", "0.5", "bias-only"],
  ["neural-networks", "preserve-rows", "[5,2]", "two-columns"],
  ["training", "cancel", "−3", "same-row"],
  ["embeddings", "same-mean", "8", "both-ten"],
  ["sequences", "four-hops", "5", "five-one"],
  ["attention", "value-width", "3 × 4", "four-wide"],
  ["self-attention", "add-input", "[1, −2, 0, 4]", "heads-unchanged"],
  ["transformer-block", "nine-columns", "54", "six-rows"],
  ["mini-transformer", "shared-prefix", "A", "first-only"],
] as const;

for (const lang of ["ko", "en"]) {
  test("predict a changed condition after an optional transfer · " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    const positions = [0, 0, 0];
    const followPositions = [0, 0, 0];
    for (const [slug, answer, example, followAnswer] of transferCases) {
      await test.step(slug, async () => {
        await page.goto(route(slug, lang));
        await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
        const transfer = page.locator(".foundation-transfer-check");
        const first = transfer.locator('[data-check-purpose="transfer"]');
        const submit = first.locator('button[type="submit"]');
        const followUp = transfer.locator('[data-check-purpose="follow-up"]');
        const explanation = transfer.locator(".transfer-explain");
        const options = first.locator(".concept-option");
        const core = page.locator('[data-check-purpose="core"]');
        await expect(core.locator("[data-question-id]")).toHaveCount(5);
        await expect(transfer.locator("[data-transfer-question-id]")).toHaveCount(1);
        await expect(submit).toBeDisabled();
        await expect(followUp).toHaveCount(0);
        await expect(transfer.locator(".concept-feedback")).toHaveCount(0);
        const values = await options.evaluateAll(items => items.map(item => item.getAttribute("data-option-value")));
        expect(values).toHaveLength(3);
        const right = values.indexOf(answer);
        expect(right).toBeGreaterThanOrEqual(0);
        positions[right]++;
        const hints = new Set<string>();
        for (const offset of [1, 2]) {
          await options.nth((right + offset) % 3).click();
          await expect(first.locator(".concept-feedback")).toHaveCount(0);
          await submit.click();
          const feedback = first.locator(".concept-feedback-incorrect");
          await expect(feedback.locator("details")).toHaveJSProperty("open", false);
          await expect(followUp).toHaveCount(0);
          const hint = (await feedback.locator(":scope > p").textContent())?.trim() ?? "";
          expect(hint).not.toBe("");
          hints.add(hint);
          if (offset === 1) {
            await first.locator(".concept-review-link").click();
            const note = page.locator(".prediction-review-note");
            await expect(note.locator("p")).toBeVisible();
            if (lang === "en") await expect(note).not.toContainText(/[가-힣]/);
            if (slug === "mini-transformer") {
              await expect(page).toHaveURL(/#transfer$/);
              await expect(note).toContainText(lang === "ko" ? "캐시" : "cache");
            }
            await note.locator(".concept-return").press("Enter");
            await expect(note).toHaveCount(0);
            await expect(transfer.locator("[data-transfer-question-id]")).toBeFocused();
          }
        }
        expect(hints.size).toBe(2);
        await options.nth(right).press("Enter");
        await submit.press("Space");
        await expect(first.locator(".concept-feedback-correct")).toBeVisible();

        // The changed condition is a prediction of its own: no worked answer before an attempt.
        await expect(followUp.locator("[data-follow-up-question-id]")).toHaveCount(1);
        await expect(followUp.locator(".concept-feedback")).toHaveCount(0);
        await expect(explanation).toHaveCount(0);
        await expect(followUp.locator('button[type="submit"]')).toBeDisabled();
        const followOptions = followUp.locator(".concept-option");
        const followValues = await followOptions.evaluateAll(items => items.map(item => item.getAttribute("data-option-value")));
        expect(followValues).toHaveLength(3);
        const followRight = followValues.indexOf(followAnswer);
        expect(followRight).toBeGreaterThanOrEqual(0);
        expect(followRight).not.toBe(right);
        followPositions[followRight]++;
        const followLabel = (await followOptions.nth(followRight).locator("code").textContent())?.trim() ?? "";
        expect(followLabel).not.toBe("");
        const followHints = new Set<string>();
        for (const offset of [1, 2]) {
          await followOptions.nth((followRight + offset) % 3).click();
          await followUp.locator('button[type="submit"]').click();
          const feedback = followUp.locator(".concept-feedback-incorrect");
          await expect(feedback.locator("details")).toHaveJSProperty("open", false);
          await expect(explanation).toHaveCount(0);
          const hint = (await feedback.locator(":scope > p").textContent())?.trim() ?? "";
          expect(hint).not.toBe("");
          expect(hint).not.toContain(followLabel);
          followHints.add(hint);
        }
        expect(followHints.size).toBe(2);
        await followOptions.nth(followRight).press("Enter");
        await expect(followUp.locator(".concept-feedback")).toHaveCount(0);
        await followUp.locator('button[type="submit"]').press("Space");
        await expect(followUp.locator(".concept-feedback-correct")).toContainText(example);
        await explanation.getByRole("textbox").fill("My reasoning");
        if (lang === "en") await expect(transfer).not.toContainText(/[가-힣]/);
        await expect(core.locator('[aria-pressed="true"]')).toHaveCount(0);
        await expect(page.locator(".review-notebook [data-review]")).toHaveCount(0);
        await expect(page.locator(".complete-button")).toBeDisabled();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
        await transfer.locator('a[href="#check"]').press("Enter");
        await expect(page.locator("#check")).toBeFocused();
        await options.nth((right + 1) % 3).click();
        await expect(followUp).toHaveCount(0);
        await expect(explanation).toHaveCount(0);
        await expect(transfer.locator('a[href="#check"]')).toHaveCount(0);
      });
    }
    expect(positions).toEqual([4, 3, 3]);
    expect(followPositions).toEqual([4, 3, 3]);
  });
}

const transferHeaders = {
  ko: { first: "새 문제에도 적용했습니다", retry: "힌트를 보고 고쳐 맞혔습니다", reveal: "풀이를 본 뒤 맞혔습니다", followFirst: "바뀐 조건에도 적용했습니다" },
  en: { first: "Applied to a new problem", retry: "Correct after a hint", reveal: "Correct after viewing the answer", followFirst: "Applied to the changed condition" },
} as const;

for (const lang of ["ko", "en"] as const) {
  test("transfer feedback says how the answer was reached · " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const copy = transferHeaders[lang];
    for (const [slug, answer, , followAnswer] of transferCases) {
      await test.step(slug, async () => {
        const first = page.locator('.foundation-transfer-check [data-check-purpose="transfer"]');
        const header = first.locator(".concept-feedback-correct .concept-feedback-header strong");
        const status = first.locator(".concept-check-summary");
        const open = async () => {
          await page.goto(route(slug, lang));
          await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
        };
        const wrongValue = () => first.locator(".concept-option").evaluateAll((items, value) =>
          items.map(item => item.getAttribute("data-option-value")).find(item => item !== value) ?? "", answer);
        const submit = () => first.locator('button[type="submit"]').click();

        // 1. First attempt.
        await open();
        await first.locator(`[data-option-value="${answer}"]`).click();
        await submit();
        await expect(header).toHaveText(copy.first);
        const firstStatus = (await status.textContent())?.trim();
        const followUp = page.locator('.foundation-transfer-check [data-check-purpose="follow-up"]');
        await followUp.locator(`[data-option-value="${followAnswer}"]`).click();
        await followUp.locator('button[type="submit"]').click();
        await expect(followUp.locator(".concept-feedback-correct .concept-feedback-header strong")).toHaveText(copy.followFirst);

        // 2. One wrong attempt with its hint, then the answer.
        await open();
        await first.locator(`[data-option-value="${await wrongValue()}"]`).click();
        await submit();
        await expect(first.locator(".concept-feedback-incorrect details")).toHaveJSProperty("open", false);
        await first.locator(`[data-option-value="${answer}"]`).click();
        await submit();
        await expect(header).toHaveText(copy.retry);
        const retryStatus = (await status.textContent())?.trim();
        expect(retryStatus).not.toBe(firstStatus);
        // Changing the answer and returning to it keeps the earlier attempt on record.
        await first.locator(`[data-option-value="${await wrongValue()}"]`).click();
        await first.locator(`[data-option-value="${answer}"]`).click();
        await submit();
        await expect(header).toHaveText(copy.retry);

        // 3. The worked answer was opened before answering.
        await open();
        await first.locator(`[data-option-value="${await wrongValue()}"]`).click();
        await submit();
        await first.locator(".concept-feedback-incorrect summary").click();
        await expect(first.locator(".concept-feedback-incorrect details")).toHaveJSProperty("open", true);
        await first.locator(`[data-option-value="${answer}"]`).click();
        await submit();
        await expect(header).toHaveText(copy.reveal);
        const revealStatus = (await status.textContent())?.trim();
        expect(new Set([firstStatus, retryStatus, revealStatus]).size).toBe(3);
        await expect(followUp).toBeVisible();
        if (lang === "en") await expect(first).not.toContainText(/[가-힣]/);
      });
    }
  });
}
