import { expect, test } from "@playwright/test";

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const examples = [
  ["optimization", "finite-difference"],
  ["neural-networks", "sigmoid-bce"],
  ["embeddings", "cosine-angle"],
  ["transformer-block", "position-wave"],
  ["transformer-block", "layernorm-stages"],
] as const;

for (const width of [1440, 390]) {
  test(`formula explanations keep their numerical alternatives synchronized at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [chapter, id] of examples) {
      await page.goto(`${preview}/admin/preview/curricula/transformer-from-zero/chapters/${chapter}?lang=en`);
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      const example = page.locator(`[data-formula-explorer="${id}"]`);
      // Finite differences are part of the optional NumPy reproduction section.
      if (id === "finite-difference") await page.locator("details.optional-learning-section").filter({ has: example }).locator(":scope > summary").click();
      const status = example.getByRole("status");
      await expect(status).toBeVisible();
      if (id === "layernorm-stages") {
        await expect(status).toContainText("[1, 1, 2, 1]");
        await expect(status).toContainText("μ=1.25");
        await expect(status).toContainText("σ²=0.1875");
      }
      const before = await status.textContent();
      const slider = example.getByRole("slider").first();
      await slider.focus();
      await slider.press("ArrowLeft");
      await expect(status).not.toHaveText(before!);
      const keyboardResult = await status.textContent();
      const bounds = await slider.boundingBox();
      await slider.click({ position: { x: bounds!.width * .8, y: bounds!.height / 2 } });
      await expect(status).not.toHaveText(keyboardResult!);
      if (id === "cosine-angle") {
        await example.getByRole("slider", { name: "‖b‖" }).fill("0");
        await expect(status).toContainText("undefined (zero denominator)");
      }
      if (id === "layernorm-stages") {
        await example.getByRole("checkbox").check();
        await expect(status).toContainText("σ²=0");
        await expect(example.locator("tbody tr").last().locator("td")).toHaveText(["0", "0", "0", "0"]);
      }
      expect(await example.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    }
  });
}

for (const lang of ["ko", "en"]) {
  test("finite differences show verifiable small steps and sign changes · " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto(preview + "/admin/preview/curricula/transformer-from-zero/chapters/optimization?lang=" + lang);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const example = page.locator('[data-formula-explorer="finite-difference"]');
    await page.locator("details.optional-learning-section").filter({ has: example }).locator(":scope > summary").click();
    const result = example.getByRole("status");
    const sliders = example.getByRole("slider");
    await sliders.last().press("Home");
    // (0.65^4 − 0.55^4) / (4 × 0.1)
    await expect.soft(result).toContainText("0.0446265625", { timeout: 1500 });
    await expect.soft(result).toContainText("0.0228765625", { timeout: 1500 });
    await expect(result).toContainText("0.2175");
    const markers = example.locator("circle");
    await expect(markers).toHaveCount(2);
    await expect.poll(() => markers.evaluateAll(([a, b]) =>
      b.getBoundingClientRect().left - a.getBoundingClientRect().right)).toBeGreaterThan(1);
    await sliders.first().fill("-0.6");
    await expect(result).toContainText("-0.2175");
    await expect(result).toContainText("-0.216");
    await sliders.first().fill("0.1");
    const tick = example.locator("svg text").filter({ hasText: /^-0\.004$/ });
    await expect(tick).toBeVisible();
    expect(await tick.evaluate(node =>
      node.getBoundingClientRect().left - (node.closest("svg")?.getBoundingClientRect().left ?? Infinity)
    )).toBeGreaterThanOrEqual(0);
    await sliders.first().fill("0");
    await expect(result).toContainText("0.0000015625");
    await expect(result).toContainText("0 / 0.1 = 0");
    await sliders.first().fill("1");
    await sliders.last().press("End");
    await expect(result).toContainText("4 / 2 = 2");
    await expect(result).not.toContainText("e-");
    expect(await example.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  });

  for (const width of [320, 360, 390, 768, 1440]) {
    test(`plot labels remain readable and separated at ${width}px ${lang}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 });
      const page = await context.newPage();
      try {
        for (const chapter of ["optimization", "neural-networks", "transformer-block"]) {
          await page.goto(preview + "/admin/preview/curricula/transformer-from-zero/chapters/" + chapter + "?lang=" + lang);
          await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
          const plots = page.locator(".formula-explorer-plot svg");
          if (chapter === "optimization") {
            await page.locator("details.optional-learning-section").filter({ has: plots }).locator(":scope > summary").click();
          }
          await expect(plots).toHaveCount(chapter === "optimization" ? 1 : 2);
          await page.evaluate(() => document.fonts.ready);
          for (const svg of await plots.all()) {
            await svg.scrollIntoViewIfNeeded();
            await expect(svg).toBeVisible();
            await expect.poll(() => svg.evaluate(node => {
              const box = node.getBoundingClientRect();
              const labels = [...node.querySelectorAll("text")].map(text => {
                const bounds = text.getBoundingClientRect();
                return { text: text.textContent, x: bounds.left, y: bounds.top, right: bounds.right, bottom: bounds.bottom,
                  fontPx: parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a };
              });
              const clipped = labels.filter(label => label.x < box.left - 1 || label.right > box.right + 1 || label.y < box.top - 1 || label.bottom > box.bottom + 1);
              const overlaps = labels.flatMap((a, index) => labels.slice(index + 1).filter(b => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y).map(b => [a.text, b.text]));
              return { readable: labels.length > 0 && labels.every(label => label.fontPx >= 12), clipped, overlaps };
            }), { message: chapter }).toEqual({ readable: true, clipped: [], overlaps: [] });
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
        }
      } finally { await context.close(); }
    });
  }
}

test("rounded normalization uses approximation while exact coordinates retain equality", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  for (const lang of ["ko", "en"]) {
    await page.goto(preview + "/admin/preview/curricula/transformer-from-zero/chapters/vectors?lang=" + lang);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const lab = page.locator(".vector-basics-lab");
    await lab.getByRole("button", { name: lang === "ko" ? "벡터 v를 단위벡터로 정규화" : "normalize v to a unit vector", exact: true }).click();
    for (const [input, predicted, relation] of [[[1,1], [0.707,0.707], "approx"], [[3,4], [0.6,0.8], "exact"]] as const) {
      for (const index of [0, 1]) await lab.locator(".vector-basics-coordinate input").nth(index).fill(String(input[index]));
      const again = lab.getByRole("button", { name: lang === "ko" ? "다시 예측하기" : "Predict again", exact: true });
      if (await again.isVisible()) await again.click();
      for (const index of [0, 1]) await lab.locator(".vector-prediction-fields input").nth(index).fill(String(predicted[index]));
      await lab.locator(".vector-basics-reveal button").click();
      const proof = lab.locator(".unit-vector-plot-proof .math-formula");
      if (relation === "approx") {
        await expect(proof).toHaveAttribute("data-latex", /\\approx/);
        await expect(lab.locator(".vector-basics-answer")).toHaveAttribute("data-latex", /\\approx/);
        await expect(lab.locator(".unit-vector-rounding-note")).toBeVisible();
      } else {
        await expect(proof).toHaveAttribute("data-latex", / = 1$/);
        await expect(lab.locator(".vector-basics-answer")).toHaveAttribute("data-latex", /^= /);
        await expect(lab.locator(".unit-vector-rounding-note")).toHaveCount(0);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  }
});

const numberExamples = [
  ["vectors", "vector-length", "orientation"],
  ["optimization", "gradient", "descent"],
  ["neural-networks", "hidden", "xor-lab"],
  ["training", "softmax-ce", "batch-lab"],
  ["sequences", "recurrence", "memory-lab"],
  ["embeddings", "lookup", "lookup-lab"],
  ["attention", "routing", "attention-lab"],
  ["self-attention", "projections", "self-attention-lab"],
  ["transformer-block", "residual", "transformer-block-lab"],
  ["mini-transformer", "shift", "mini-transformer-lab"],
] as const;

for (const lang of ["ko", "en"]) for (const width of [320, 390, 1440]) {
  test(`number examples update the open calculation and lead to practice at ${width}px in ${lang}`, async ({ browser }) => {
    const touch = width < 600;
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch, reducedMotion: "reduce" });
    try {
      for (const [chapter, section, lab] of numberExamples) {
        await page.goto(`${preview}/admin/preview/curricula/transformer-from-zero/chapters/${chapter}?lang=${lang}`);
        await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
        const start = page.locator(`.number-example-link[href="#${section}"]`);
        await start.press("Enter");
        await expect(page.locator("#" + section)).toBeFocused();
        const example = page.locator(".number-example");
        const guide = example.locator(".number-example-practice p");
        await expect(guide).toBeVisible();
        const initialGuide = (await guide.textContent()) ?? "";
        const labLink = example.getByRole("link");
        await expect(labLink).toHaveAccessibleDescription(initialGuide);

        const status = example.getByRole("status");
        const math = example.locator("details");
        await expect(math.locator("code").first()).toBeHidden();
        await math.locator("summary").press("Enter");
        const choose = async (name: string) => {
          const option = example.getByRole("button", { name, exact: true });
          if (touch) await option.tap();
          else await option.press("Space");
          await expect(option).toHaveAttribute("aria-pressed", "true");
        };
        const checkGuide = async (result: string) => {
          await expect(guide).not.toHaveText(initialGuide);
          await expect(guide).toContainText(result);
          await expect(labLink).toHaveAccessibleDescription((await guide.textContent()) ?? "");
        };
        if (chapter === "vectors") {
          const arrow = example.locator("svg line[data-vector]");
          await expect(status).toContainText("[3, 2]");
          await expect(status).toContainText("3.606");
          await expect(math).toContainText("3² + 2² = 13");
          for (const [factor, point, length, squares, direction] of [
            ["2", "[6, 4]", "7.211", "6² + 4² = 52", lang === "ko" ? "방향은 그대로" : "same direction"],
            ["−1", "[-3, -2]", "3.606", "(-3)² + (-2)² = 13", lang === "ko" ? "반대 방향" : "opposite direction"],
            ["0", "[0, 0]", "= 0", "0² + 0² = 0", lang === "ko" ? "방향이 없" : "no direction"],
          ]) {
            await choose(factor);
            await checkGuide(point);
            await expect(status).toContainText(point);
            await expect(status).toContainText(length);
            await expect(status).toContainText(direction);
            await expect(status).toContainText("(2,)");
            await expect(math).toContainText(squares);
            await expect(math.locator(".math-formula")).toHaveAttribute("data-latex", factor === "0"
              ? "\\sqrt{0} = 0" : `\\sqrt{${factor === "2" ? 52 : 13}} \\approx ${length}`);
            const label = example.locator("svg text");
            await expect(label).toHaveText(point);
            expect(await label.evaluate(node => {
              const text = node.getBoundingClientRect();
              const plot = node.closest("svg");
              if (!plot) return false;
              const frame = plot.getBoundingClientRect();
              const line = plot.querySelector("line")?.getBoundingClientRect();
              return text.left >= frame.left && text.right <= frame.right
                && text.top >= frame.top && text.bottom <= frame.bottom
                && (!line || text.bottom < line.top || text.top > line.bottom);
            }), "Endpoint label must fit and stay clear of the arrow").toBe(true);
            if (factor === "0") {
              await expect(arrow).toHaveCount(0);
            } else {
              const [x, y] = JSON.parse(point);
              await expect(arrow).toHaveAttribute("x2", String(x));
              await expect(arrow).toHaveAttribute("y2", String(y));
            }
          }
          await choose("1");
          await expect(arrow).toHaveAttribute("x2", "3");
          await expect(arrow).toHaveAttribute("y2", "2");
        } else if (chapter === "optimization") {
          const losses = example.locator(".number-results b");
          await expect(losses).toHaveText(["15", "3.6", "1.01", "0.00003"]);
          await choose("1.10");
          await checkGuide("1.10");
          await expect(losses).toHaveText(["15", "14.27", "18.95", "715.47"]);
          await expect(math.locator("code")).toHaveText("-2 − 1.10 × (-6) = 4.6");
          await choose("0.02");
          await expect(losses.last()).toHaveText("6.52");
          await expect(math.locator("code")).toContainText("= -1.88");
        } else if (chapter === "neural-networks") {
          const scores = example.locator("tbody td:first-of-type");
          await expect(scores).toHaveText(["52", "52", "52", "52"]);
          await expect(status).toContainText("2/4");
          await expect(status).toContainText("[1, 1] → 1");
          await choose(lang === "ko" ? "시그모이드" : "Sigmoid");
          await checkGuide(lang === "ko" ? "4개" : "4 of 4");
          await expect(scores).toHaveText(["-3.856", "3.712", "3.712", "-3.856"]);
          await expect(status).toContainText("4/4");
          await expect(status).toContainText("[1, 1] → 0");
          await expect(math).toContainText("12 − 8 × 2 = -4");
          await expect(math).toContainText("[12, -4] → [0.999994, 0.017986]");
          await choose("[1, 0]");
          await expect(math).toContainText("[4, 4] → [0.982014, 0.982014]");
          await expect(math).toContainText("≈ 3.712");
          await choose(lang === "ko" ? "그대로" : "Unchanged");
          await expect(math).toContainText("[4, 4] → [4, 4]");
        } else if (chapter === "training") {
          const penalties = example.locator("table").first().locator("tbody td:last-child");
          const probabilities = example.locator("table").last().locator("tbody td");
          await expect(penalties).toHaveText(["0.170", "0.408"]);
          await expect(status).toContainText("0.289");
          await choose("0");
          await checkGuide("0.980");
          await expect(probabilities).toHaveText(["0.212", "0.576", "0.212", "0.090", "0.665", "0.245"]);
          await expect(penalties).toHaveText(["1.551", "0.408"]);
          await expect(math).toContainText("(1.551 + 0.408) ÷ 2 ≈ 0.980");
          await choose("1");
          await expect(probabilities).toHaveText(["0.422", "0.422", "0.155", "0.090", "0.665", "0.245"]);
          await expect(status).toContainText("0.635");
          await expect(math).toContainText("−ln(0.422) ≈ 0.862");
        } else if (chapter === "sequences") {
          const memories = example.locator("tbody td:last-child");
          await expect(memories).toHaveText(["0.762", "0.363", "-0.674"]);
          await choose("-1 → 0 → 1");
          await checkGuide("0.674");
          await expect(memories).toHaveText(["-0.762", "-0.363", "0.674"]);
          await expect(math).toContainText("tanh(0 + 0.5 × (-0.762)) ≈ -0.363");
          await choose("1");
          await expect(memories).toHaveText(["-0.762", "-0.642", "0.343"]);
          await expect(status).toContainText("-0.343");
          await choose("1 → 0 → -1");
          await choose("0.25");
          await expect(memories).toHaveText(["0.762", "0.188", "-0.741"]);
          await expect(math).toContainText("tanh(-1 + 0.25 × (0.188)) ≈ -0.741");
        } else if (chapter === "embeddings") {
          const rows = example.locator(":scope > table tbody tr td:last-child");
          await expect(rows).toHaveText(["[0.9, 0.35]", "[0.9, 0.35]", "[0.18, 0.88]"]);
          await choose("3 · dog");
          await checkGuide("dog");
          await expect(rows.nth(1)).toHaveText("[0.82, 0.42]");
          await expect(math).toContainText("E[3, :] = [0.82, 0.42]");
          await choose("5 · runs");
          await expect(rows).toHaveText(["[0.9, 0.35]", "[0.18, 0.88]", "[0.18, 0.88]"]);
          await expect(status).toContainText("[2, 5, 5]");
          await expect(math.locator("td")).toHaveText(["0", "0", "0", "0", "0", "1", "0", "0", "0", "0", "0"]);
          await expect(math.locator("td[data-active=true]")).toHaveText("1");
        } else if (chapter === "self-attention") {
          const shares = example.locator("tbody td:last-child");
          await expect(shares).toHaveText(["50.0%", "50.0%", "0.0%"]);
          await expect(math).toContainText("K = [0, 1, 0, 1]");
          await choose(lang === "ko" ? "보이기" : "Reveal");
          await checkGuide("the cat sat");
          await expect(shares).toHaveText(["24.8%", "24.8%", "50.3%"]);
          await expect(status).toContainText("the cat sat");
          await choose("the");
          await expect(math).toContainText("V = [2, 0, 1, 0]");
          await choose(lang === "ko" ? "가리기" : "Hide");
          await expect(shares).toHaveText(["100.0%", "0.0%", "0.0%"]);
          await choose("sat");
          await expect(shares).toHaveText(["57.6%", "28.4%", "14.0%"]);
          await choose(lang === "ko" ? "보이기" : "Reveal");
          await expect(shares).toHaveText(["57.6%", "28.4%", "14.0%"]);
        } else if (chapter === "transformer-block") {
          const results = example.locator("tbody td:last-child");
          await expect(results).toHaveText(["2.732", "3.438"]);
          await choose(lang === "ko" ? "1단계 생략" : "Skip 1");
          await checkGuide("2.419");
          await expect(results).toHaveText(["1.732", "2.419"]);
          await expect(math).toContainText("1.732 + (0.687)");
          await choose(lang === "ko" ? "2단계 생략" : "Skip 2");
          await expect(results).toHaveText(["2.732", "0.706"]);
          await choose("cat");
          await expect(status).toContainText("cat → 0.277");
          await choose(lang === "ko" ? "둘 다" : "Both");
          await expect(results).toHaveText(["0.612", "0.889"]);
        } else if (chapter === "mini-transformer") {
          const tops = await example.getByRole("button").evaluateAll(buttons =>
            buttons.map(button => button.getBoundingClientRect().top));
          expect(new Set(tops).size).toBe(1);
          const cells = status.locator("td");
          const pair = math.locator("td[data-current=true]");
          await expect(pair).toHaveText(["the", "cat"]);
          await expect(cells).toHaveText(["cat", "23.0%", "EOS", "24.6%"]);
          await choose("cat");
          await checkGuide("BOS the cat");
          await expect(pair).toHaveText(["cat", "sat"]);
          await expect(status.locator("strong")).toHaveText("BOS the cat");
          await expect(cells).toHaveText(["sat", "38.2%", "sat", "38.2%"]);
          await expect(math).toContainText("≈ 0.963");
          await choose(".");
          await expect(pair).toHaveText([".", "EOS"]);
          await expect(cells).toHaveText(["EOS", "18.4%", "cat", "58.0%"]);
          await choose("BOS");
          await expect(pair).toHaveText(["BOS", "the"]);
          await expect(status.locator("strong")).toHaveText("BOS");
        } else {
          const weights = example.locator("tbody tr td:nth-child(3)");
          await expect(status).toContainText("[0.756, 0.244, 0.263]");
          await choose("[0, 1]");
          await checkGuide("[0, 1]");
          await expect(weights).toHaveText(["0.186", "0.506", "0.307"]);
          await expect(status).toContainText("[0.248, 0.752, 0.395]");
          await choose("2");
          await expect(weights).toHaveText(["0.186", "0.506", "0.307"]);
          await expect(status).toContainText("[0.434, 0.752, 0.395]");
          await expect(math).toContainText("0.186 × 2 + 0.506 × 0 + 0.307 × 0.2 ≈ 0.434");
          await choose("[0, 0]");
          await expect(weights).toHaveText(["0.333", "0.333", "0.333"]);
          await expect(status).toContainText("[0.733, 0.600, 0.433]");
          await expect(status).toContainText(lang === "ko" ? "⅓" : "one third");
        }
        expect(await example.getByRole("button").evaluateAll(buttons =>
          buttons.every(b => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().width >= 44))).toBe(true);
        expect(await example.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
        await example.getByRole("link").press("Enter");
        await expect(page.locator("#" + lab)).toBeFocused();
      }
    } finally {
      await page.close();
    }
  });
}
