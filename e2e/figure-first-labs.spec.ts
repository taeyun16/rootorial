import { expect, test, type Locator, type Page } from "@playwright/test";

const base = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const open = async (page: Page, lang: "ko" | "en") => {
  await page.goto(`${base}/curricula/transformer-from-zero/chapters/vectors?lang=${lang}`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator(".vector-basics-lab");
  // The section above settles its height after hydration; aim only once the plot stops moving.
  await lab.locator(".vector-stage-frame").evaluate(node => node.scrollIntoView({ block: "nearest", behavior: "instant" }));
  return lab;
};
/** Screen position of plot coordinates, read from the drawn axis so the test does not repeat the scale. */
const at = (lab: Locator, x: number, y: number, limit: number) => lab.locator(".vector-stage svg").evaluate((svg, [x, y, limit]) => {
  const matrix = (svg as SVGSVGElement).getScreenCTM()!;
  const point = new DOMPoint(180 + x * 148 / limit, 180 - y * 148 / limit).matrixTransform(matrix);
  return { x: point.x, y: point.y };
}, [x, y, limit]);

for (const width of [1180, 390]) {
  test(`a guess is placed, corrected and compared on the same plot at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const lab = await open(page, "ko");
    const check = lab.getByRole("button", { name: "예측 확인", exact: true });
    // The figure is there from the start, without the answer.
    await expect(lab.locator(".stage-v, .stage-w")).toHaveCount(2);
    await expect(lab.locator(".stage-r")).toHaveCount(0);
    await expect(check).toBeDisabled();

    const guess = await at(lab, 4, 2, 6);
    await page.mouse.click(guess.x, guess.y);
    await expect(lab.getByLabel("예측 x", { exact: true })).toHaveValue("4");
    await expect(lab.getByLabel("예측 y", { exact: true })).toHaveValue("2");
    const target = await at(lab, 6, 2, 6);
    await page.mouse.move(guess.x, guess.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 6 });
    await page.mouse.up();
    await expect(lab.getByLabel("예측 x", { exact: true })).toHaveValue("6");

    await check.click();
    await expect(lab.locator(".vector-stage")).toHaveAttribute("data-settled", "true");
    await expect(lab.locator(".stage-prediction, .stage-r")).toHaveCount(2);
    await expect(lab.locator(".stage-gap text")).toHaveText(["y −4"]);
    await expect(lab.locator(".vector-prediction-feedback")).toContainText("x는 맞았어요. y는 2 + (−4) = −2입니다.");
    // The comparison and its explanation are on screen together, without scrolling.
    await expect(lab.locator(".vector-stage svg")).toBeInViewport({ ratio: 0.98 });
    await expect(lab.locator(".vector-prediction-feedback")).toBeInViewport({ ratio: 0.98 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("after checking, dragging an input moves the result with it", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 844 });
  const lab = await open(page, "en");
  await lab.getByRole("button", { name: "Just show me", exact: true }).click();
  await expect(lab.locator(".vector-stage")).toHaveAttribute("data-settled", "true");
  await expect(lab).toHaveAttribute("data-evidence", "explore");
  const from = await at(lab, 1, 2, 6), to = await at(lab, -1, 3, 6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await expect(lab.locator(".vector-column-result output")).toHaveText(["4", "−1"]);
  await page.mouse.up();
  await expect(lab.locator(".vector-column-v input")).toHaveCount(2);
  await expect(lab.locator(".vector-column-v input").first()).toHaveValue("-1");
  await expect(lab.locator(".vector-column-result output")).toHaveText(["4", "−1"]);
});

test("a finger drags an arrow tip without scrolling the page, and a swipe places no guess", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    const lab = await open(page, "ko");
    const touch = await context.newCDPSession(page);
    const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      for (let step = 1; step <= 6; step += 1) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (to.x - from.x) * step / 6, y: from.y + (to.y - from.y) * step / 6 }] });
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const before = await page.evaluate(() => scrollY);
    await swipe(await at(lab, 1, 2, 6), await at(lab, 1, 5, 6));
    await expect(lab.locator(".vector-column-v input").nth(1)).toHaveValue("5");
    expect(await page.evaluate(() => scrollY)).toBe(before);
    const start = await at(lab, -4, 0, 10);
    await swipe(start, { x: start.x, y: start.y - 120 });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
    await expect(lab.getByLabel("예측 x", { exact: true })).toHaveValue("");
  } finally { await context.close(); }
});

test("a wrong guess names the mix-up, and reduced motion shows the result at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lab = await open(page, "ko");
  const cases = [
    ["벡터 v에서 w 빼기", ["6", "-2"], "w를 더하면 나오는 자리예요"],
    ["벡터 v에서 w 빼기", ["4", "-6"], "방향이 반대예요"],
    ["벡터 v를 단위벡터로 정규화", ["1", "2"], "길이가 1이 되도록"],
  ] as const;
  for (const [operation, [x, y], message] of cases) {
    await lab.getByRole("button", { name: operation, exact: true }).click();
    await lab.getByLabel("예측 x", { exact: true }).fill(x);
    await lab.getByLabel("예측 y", { exact: true }).fill(y);
    // Enter in the equation checks the guess.
    await lab.getByLabel("예측 y", { exact: true }).press("Enter");
    await expect(lab.locator(".vector-stage")).toHaveAttribute("data-settled", "true", { timeout: 300 });
    await expect(lab.locator(".vector-prediction-feedback")).toContainText(message);
  }
});

/* The eight labs that followed the vector lab. Each keeps the same promise with its own drawing. */
const transformer = "/curricula/transformer-from-zero/chapters/", linux = "/curricula/linux-systems/chapters/";
type FigureLab = { path: string; lab: string; answer: string; spots: string[]; run: string; kept: string; result: string; before?: (lab: Locator) => Promise<void> };
const figureLabs: Record<string, FigureLab> = {
  "learning rate": { path: transformer + "optimization", lab: ".optimization-descent-lab", answer: ".optimization-loss-line",
    spots: ['[data-guess="converging"] .ff-hit'], run: ".optimization-run-actions .button-primary", kept: '[data-guess="converging"] polyline', result: ".optimization-loss-line" },
  XOR: { path: transformer + "neural-networks", lab: ".neural-xor-lab", answer: ".ff-verdict.is-incorrect", spots: [],
    before: async lab => lab.locator('[data-choice-value="four"]').click(), run: ".neural-boundary-run", kept: ".xor-grip", result: ".ff-verdict.is-incorrect" },
  sequences: { path: transformer + "sequences", lab: ".sequences-memory-lab", answer: '[data-spot][data-actual="true"]',
    spots: ['[data-spot="retained"]'], run: ".sequences-run-actions .button-primary", kept: '[data-spot="retained"][data-picked="true"]', result: '[data-spot][data-actual="true"]' },
  attention: { path: transformer + "attention", lab: ".attention-routing-lab", answer: ".attention-key[data-top=true]",
    spots: ['.attention-row[data-slot="place"]'], run: ".attention-run-button", kept: ".attention-guess", result: ".attention-key[data-top=true]" },
  block: { path: transformer + "transformer-block", lab: ".transformer-block-workbench", answer: ".block-card[data-verdict]",
    spots: [".block-card >> nth=0"], run: ".transformer-block-run-actions .button-primary", kept: '.block-card[data-picked="true"]', result: '.block-card[data-verdict="wrong"]' },
  process: { path: linux + "processes-and-signals", lab: ".process-lifecycle-lab", answer: ".process-child", spots: [],
    before: async lab => lab.locator('[data-choice-value="two-child-pids"]').click(), run: ".process-spawn-controls .button-primary", kept: ".process-ghost", result: ".process-child" },
  memory: { path: linux + "memory-and-virtual-addresses", lab: ".virtual-memory-lab", answer: '[data-spot][data-actual="true"]',
    before: async lab => lab.locator(".memory-preset-row button").nth(1).click(), spots: ['[data-spot="mapped"]'], run: ".memory-run-access",
    kept: '[data-spot="mapped"][data-picked="true"]', result: '[data-spot="cow-copy"][data-actual="true"]' },
  packet: { path: linux + "networking-from-a-packet", lab: ".network-journey-lab", answer: ".packet-actual, [data-actual=true]",
    before: async lab => lab.locator('.network-prediction-grid > :last-child button').first().click(),
    spots: ['[data-spot="localRoute:default-gateway"] circle', '[data-spot="remoteRoute:direct-server-rewrite-ip"] circle', '[data-spot="segmentation:mtu-1500-syn-free"] rect >> nth=0', '[data-spot="lossRecovery:skip-gap-new-sequence"] rect'],
    run: ".network-prediction-submit", kept: '[data-spot="segmentation:mtu-1500-syn-free"][data-picked="true"]', result: '[data-spot="segmentation:mss-1460-syn-consumes-one"][data-actual="true"]' },
};

/** Taps a drawn shape on its own outline: the centre of a curve's box is usually not on the curve. */
async function tapShape(page: Page, shape: Locator) {
  await shape.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const point = await shape.evaluate(node => {
    if (!(node instanceof SVGPolylineElement)) {
      const box = node.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }
    const middle = node.getPointAtLength(node.getTotalLength() * 0.8), matrix = node.getScreenCTM()!;
    const { x, y } = new DOMPoint(middle.x, middle.y).matrixTransform(matrix);
    return { x, y };
  });
  await page.mouse.click(point.x, point.y);
}

for (const [name, spec] of Object.entries(figureLabs)) {
  for (const width of [1180, 390]) {
    test(`${name}: a wrong guess stays in the figure and the result is drawn beside it at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${base}/admin/preview${spec.path}?lang=ko`);
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      const lab = page.locator(spec.lab);
      const figure = lab.locator(".ff-stage svg[role=img]").first();
      await expect(figure).toBeVisible();
      await expect(lab.locator(spec.answer)).toHaveCount(0);
      // The figure comes before every control that runs something.
      expect(await lab.locator(spec.run).evaluate((button, svg) => Boolean(svg!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING), await figure.elementHandle())).toBe(true);
      await spec.before?.(lab);
      for (const spot of spec.spots) await tapShape(page, lab.locator(spot));
      await lab.locator(spec.run).click();
      await expect(lab.locator(spec.result).first()).toBeVisible();
      await expect(lab.locator(spec.kept).first()).toBeVisible();
      const verdict = lab.locator(".ff-verdict").first();
      await expect(verdict).toHaveClass(name === "XOR" ? /is-incorrect/ : /./);
      if (name !== "XOR") await expect(verdict).toHaveAttribute("data-tone", "error");
      await expect(verdict).toBeInViewport({ ratio: 0.98 });
      await expect(figure).toBeInViewport({ ratio: width > 700 ? 0.98 : 0.6 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
}

test("the verdict is on screen after a run even when fonts make it taller", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/admin/preview${linux}memory-and-virtual-addresses?lang=ko`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.addStyleTag({ content: ".virtual-memory-lab .ff-verdict { padding-bottom: 60px !important; }" });
  const lab = page.locator(".virtual-memory-lab");
  await lab.locator(".memory-preset-row button").nth(1).click();
  await tapShape(page, lab.locator('[data-spot="mapped"]'));
  await lab.locator(".memory-run-access").click();
  await expect(lab.locator(".ff-verdict").first()).toHaveAttribute("data-tone", "error");
  await expect(lab.locator(".ff-verdict").first()).toBeInViewport({ ratio: 0.98 });
});

test("the packet route can be explored without a prediction, and that does not count as finished", async ({ page }) => {
  await page.goto(`${base}/admin/preview${linux}networking-from-a-packet?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator(".network-journey-lab");
  await lab.getByRole("button", { name: "Just show me", exact: true }).click();
  await expect(lab.locator(".packet-actual")).toHaveCount(3);
  const step = (name: RegExp) => lab.locator(".network-action-grid").getByRole("button", { name }).click();
  for (const name of [/1 ·/, /2 ·/, /3 ·/, /4 ·/, /5 ·/]) await step(name);
  for (const result of ["Deliver", "Drop", "Deliver"]) {
    await lab.locator(".network-disposition-control").getByRole("button", { name: result, exact: true }).click();
    await step(/6–8 ·/);
  }
  await step(/9 ·/);
  for (const layer of ["tcp", "ip"]) await lab.locator(".network-layer-tabs").getByRole("button", { name: layer, exact: true }).click();
  await step(/10 ·/);
  await expect(lab.getByTestId("network-packet-visualization")).toHaveAttribute("data-network-phase", "received");
  await expect(lab.getByText("Required lab complete")).toHaveCount(0);
});

test("opening a memory result without a prediction records no progress", async ({ page }) => {
  await page.goto(`${base}/admin/preview${linux}memory-and-virtual-addresses?lang=ko`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const lab = page.locator(".virtual-memory-lab");
  await lab.locator(".memory-preset-row button").nth(1).click();
  await lab.getByRole("button", { name: "바로 보기", exact: true }).click();
  await expect(lab.locator(".translation-route")).toHaveAttribute("data-outcome", "cow-copy");
  await expect(lab.locator(".memory-live-feedback")).toHaveAttribute("data-tone", "idle");
  await expect(lab.locator(".memory-evidence .is-complete")).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`connecting ${reducedMotion === "reduce" ? "skips" : "shows"} the moving packet with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(`${base}/admin/preview${linux}networking-from-a-packet?lang=ko`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const lab = page.locator(".network-journey-lab");
    await lab.getByRole("button", { name: "바로 보기", exact: true }).click();
    const steps = lab.locator(".network-action-grid .button");
    await steps.nth(0).click();
    await steps.nth(1).click();
    // Look inside the page two frames after the press; the movement itself lasts 1.4 seconds.
    const moving = await steps.nth(2).evaluate(async button => {
      (button as HTMLElement).click();
      for (let frame = 0; frame < 2; frame += 1) await new Promise(resolve => requestAnimationFrame(resolve));
      return document.querySelectorAll("[data-packet-marker]").length;
    });
    expect(moving).toBe(reducedMotion === "reduce" ? 0 : 1);
    await expect(lab.locator("[data-packet-marker]")).toHaveCount(0);
    await expect(lab.getByTestId("network-packet-visualization")).toHaveAttribute("data-network-phase", "accept-queued");
  });
}

for (const [locale, width] of [["ko", 1180], ["en", 390]] as const) {
  test(`the repair lab for one update starts with its curve and moves the ball · ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${base}/admin/preview/curricula/transformer-from-zero/chapters/optimization?lang=${locale}#debug`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const card = page.locator(".optimization-debug-card").first();
    const figure = card.locator(".loss-step-figure");
    const run = card.getByRole("button", { name: locale === "ko" ? "업데이트 실행·확인" : "Run and grade update" });
    await expect(figure).toHaveAttribute("data-tone", "idle");
    await expect(figure.locator(".loss-step-ball")).toHaveCount(0);

    // Uphill first: the figure and the buttons hold one answer.
    await figure.locator('[data-side="right"]').click();
    await expect(card.locator('[data-choice-value="add-gradient"]')).toHaveAttribute("aria-pressed", "true");
    await card.locator('[data-choice-value="0.25"]').click();
    await run.click();
    await expect(figure).toHaveAttribute("data-tone", "error");
    await expect(figure).toContainText("w=4");
    await expect(figure).toContainText("4 → 9");

    // Choosing again clears the old result before the next run.
    await card.locator('[data-choice-value="subtract-gradient"]').click();
    await expect(figure).toHaveAttribute("data-tone", "idle");
    await expect(figure.locator('[data-side="left"]')).toHaveAttribute("data-picked", "true");
    await card.locator('[data-choice-value="0.25"]').click();
    await run.click();
    await expect(figure).toHaveAttribute("data-tone", "correct");
    await expect(figure).toContainText("4 → 1");
    const [gap, together] = await card.locator(".loss-step").evaluate(group => {
      const [stage, verdict] = [".ff-stage", ".ff-verdict"].map(part => group.querySelector(part)?.getBoundingClientRect() ?? new DOMRect());
      return [verdict.top - stage.bottom, verdict.bottom - stage.top];
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(2);
    expect(together).toBeGreaterThan(200);
    expect(together).toBeLessThanOrEqual(844);
  });
}

// One wrong pick per chapter, and a number the figure has to show for it.
const repairLabs = [
  { slug: "neural-networks", scenario: 0, wrong: "3x2", right: "2x2", shown: "2 ≠ 3" },
  { slug: "training", scenario: 0, wrong: "column-softmax", right: "row-stable", shown: "3" },
  { slug: "embeddings", scenario: 0, wrong: "softmax-row", right: "direct-lookup", shown: "0.731" },
  { slug: "sequences", scenario: 2, wrong: "input-old-plus-forget-candidate", right: "forget-old-plus-input-candidate", shown: "-0.3" },
  { slug: "attention", scenario: 0, wrong: "normalize-over-queries-per-key", right: "normalize-over-keys-per-query", shown: "1.025" },
  { slug: "self-attention", scenario: 1, wrong: "leave-unscaled", right: "divide-by-sqrt-head-dimension", shown: "0.665" },
  { slug: "transformer-block", scenario: 0, wrong: "omit-position-signal", right: "add-position-before-norm1", shown: "2.707" },
  { slug: "mini-transformer", scenario: 0, wrong: "character-codepoints", right: "bos-vocabulary-tokenization", shown: "116" },
] as const;

/** Numbers and names in the figures must stay on one line and inside their box. */
async function brokenText(page: Page) {
  return page.locator(".repair-stage").evaluateAll(stages => stages.flatMap(stage => {
    const stageBox = stage.getBoundingClientRect();
    return [...stage.querySelectorAll(".repair-cell, .repair-head, .repair-row-name, .repair-step b, .repair-step small, .repair-bar > span, .repair-bar > b")].filter(part => {
      const text = document.createRange();
      text.selectNodeContents(part);
      const [box, own] = [text.getBoundingClientRect(), (part.closest(".repair-step") ?? part).getBoundingClientRect()];
      const lines = new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size;
      return box.width > own.width + 1 || box.right > stageBox.right || (lines > 1 && !part.textContent?.trim().match(/[\s·]/));
    }).map(part => `${part.className}: ${part.textContent}`);
  }));
}

for (const lab of repairLabs) for (const [locale, width] of [["ko", 1180], ["en", 320]] as const) {
  test(`the ${lab.slug} repair figure shows what each repair produced · ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${base}/admin/preview/curricula/transformer-from-zero/chapters/${lab.slug}?lang=${locale}#debug`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const cards = page.locator("fieldset:has(> .repair-stage)");
    await expect(cards).toHaveCount(4);
    await expect(page.locator(".repair-stage [data-broken]")).toHaveCount(0);
    const card = cards.nth(lab.scenario);
    const stage = card.locator(".repair-stage");
    const figure = stage.getByRole("img");
    const run = card.locator('[class*="debug-actions"] button').first();
    await expect(stage).toHaveAttribute("data-tone", "idle");
    await expect(figure).not.toContainText(lab.shown, { useInnerText: true });

    await card.locator(`[data-choice-value="${lab.wrong}"]`).click();
    await run.click();
    await expect(stage).toHaveAttribute("data-tone", "error");
    await expect(figure.locator("[data-broken]").filter({ hasText: lab.shown }).first()).toBeVisible();
    expect(await brokenText(page)).toEqual([]);
    // Verdana is about as wide as the fonts on Linux, so a tight fit shows here before it shows there.
    await page.addStyleTag({ content: ':root, .chapter-shell { --sans: Verdana, "DejaVu Sans", sans-serif !important; }' });
    expect(await brokenText(page), "with a wide font").toEqual([]);

    // A new pick takes the old numbers away; the working repair leaves no fault mark.
    await card.locator(`[data-choice-value="${lab.right}"]`).click();
    await expect(stage).toHaveAttribute("data-tone", "idle");
    await run.click();
    await expect(stage).toHaveAttribute("data-tone", "correct");
    await expect(figure.locator("[data-broken]")).toHaveCount(0);

    const [gap, together, overflow] = await stage.evaluate(group => {
      const [top, verdict] = [".ff-stage", ".ff-verdict"].map(part => group.querySelector(part)?.getBoundingClientRect() ?? new DOMRect());
      return [verdict.top - top.bottom, verdict.bottom - top.top, document.documentElement.scrollWidth - innerWidth];
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(2);
    expect(together).toBeGreaterThan(200);
    expect(together).toBeLessThanOrEqual(844);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
