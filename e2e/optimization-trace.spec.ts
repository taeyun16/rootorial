import { expect, test } from "@playwright/test";

const rehearsal = process.env.E2E_REHEARSAL_URL ?? "http://localhost:3101";
const path = "/admin/preview/curricula/transformer-from-zero/chapters/optimization?lang=en";

for (const width of [1440, 390]) {
  test(`connects loss points, selected weights and numeric evidence at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(rehearsal + path);
    const lab = page.locator(".optimization-descent-lab");
    await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
    const predict = (value: string) => lab.getByRole("group", { name: "Predicted loss trace" }).locator(`[data-choice-value="${value}"]`).click();
    const run = lab.getByRole("button", { name: "Run 12 updates", exact: true });
    await expect(run).toBeDisabled();
    await expect(lab.locator(".optimization-trace-explorer")).toHaveCount(0);
    await predict("diverging");
    await run.click();
    const selected = lab.locator(".optimization-selected-snapshot");
    const step = lab.getByRole("spinbutton", { name: "Selected update" });
    await expect(step).toHaveValue("12");
    await expect(lab.locator(".optimization-selectable-trace")).toContainText("log10(1 + loss)");
    await expect(lab.locator('[data-final-line-state="off-scale-below"]')).toHaveCount(1);

    // Numeric selection, keyboard buttons and chart taps share the same snapshot.
    await step.fill("0");
    await expect(selected).toContainText("W = [-2, -1]");
    await expect(selected).toContainText("∇L(W) = [-6, -4]");
    await expect(selected).toContainText("loss = 15");
    await expect(lab.getByRole("button", { name: "Previous update" })).toBeDisabled();
    await lab.getByRole("button", { name: "Next update" }).focus();
    await page.keyboard.press("Enter");
    await expect(step).toHaveValue("1");
    await expect(selected).toContainText("W = [4.6, 3.4]");
    await expect(selected).toContainText("∇L(W) = [7.2, 1.867]");
    await expect(selected).toContainText("loss = 14.267");
    await expect(lab.locator('svg[data-selected-step="1"]')).toContainText("solid · step 1");
    const chart = lab.locator(".optimization-selectable-trace");
    await chart.scrollIntoViewIfNeeded();
    for (const index of [12, 5, 0]) {
      await chart.locator(".optimization-loss-point").nth(index).click();
      await expect(step).toHaveValue(String(index));
    }

    await lab.getByText("Numeric table of every update", { exact: true }).click();
    await expect(lab.locator(".optimization-numeric-trace tbody tr")).toHaveCount(13);
    await lab.getByRole("button", { name: "Select update 6", exact: true }).click();
    await expect(step).toHaveValue("6");
    await expect(lab.locator('svg[data-selected-step="6"]')).toHaveCount(1);
    await expect(lab.getByRole("button", { name: "Select update 6", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await lab.getByText("Numeric table of every update", { exact: true }).click();
    await lab.locator(".optimization-trace-explorer").evaluate((element) => {
      window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 120);
    });
    await lab.locator(".optimization-trace-explorer").screenshot({ path: test.info().outputPath(`optimization-trace-${width}.png`) });

    // Selecting a calculated step does not change mastery; changing input does.
    await lab.getByRole("button", { name: "η 0.30" }).click();
    await expect(lab.locator(".optimization-trace-explorer")).toHaveCount(0);
    await expect(run).toBeDisabled();
    await predict("converging");
    await run.click();
    await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(3);
    await step.fill("0");
    await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(3);

    // Exact solution keeps zero loss finite on the log10(1 + loss) axis.
    await lab.getByRole("spinbutton", { name: "Starting bias" }).fill("1");
    await lab.getByRole("spinbutton", { name: "Starting slope" }).fill("2");
    await expect(lab.locator(".optimization-trace-explorer")).toHaveCount(0);
    await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(2);
    await predict("converging");
    await run.click();
    await expect(selected).toContainText("loss = 0");
    expect(await chart.locator(".optimization-loss-line").getAttribute("points")).not.toMatch(/NaN|Infinity/);
    await lab.getByRole("button", { name: "Reset lab", exact: true }).click();
    await expect(lab.locator(".optimization-trace-explorer")).toHaveCount(0);
    await expect(run).toBeDisabled();
    expect(errors).toEqual([]);
  });
}

test("shows the flat loss when the intercept oscillates across the target", async ({ page }) => {
  await page.goto(rehearsal + path);
  const lab = page.locator(".optimization-descent-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1);
  await lab.getByLabel("Starting bias").fill("0");
  await lab.getByLabel("Starting slope").fill("2");
  await lab.getByRole("slider", { name: "Learning rate" }).fill("1");
  await lab.locator('[data-choice-value="4"]').click();
  await lab.locator('[data-choice-value="slow"]').click();
  await lab.getByRole("button", { name: "Run 4 updates" }).click();
  const summary = lab.locator(".optimization-live-summary");
  await expect(summary.locator("strong")).toHaveText("Loss levels off");
  await expect(summary).toContainText("0 → 2 → 0");
  await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(0);
  await lab.locator('[data-choice-value="stalled"]').click();
  await lab.getByRole("button", { name: "Run 4 updates" }).click();
  await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(1);
  await lab.getByRole("slider", { name: "Learning rate" }).fill("0.5");
  await lab.locator('[data-choice-value="converging"]').click();
  await lab.getByRole("button", { name: "Run 4 updates" }).click();
  await expect(lab.locator(".optimization-trace-summary")).toContainText("Final loss0");
  await expect(lab.locator(".optimization-evidence .is-complete")).toHaveCount(3);
});

test("η 1.10 keeps 12-step results and readable plots after resize", async ({ page }, info) => {
  await page.setViewportSize({ width: 443, height: 900 });
  await page.goto((process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101") + "/admin/preview/curricula/transformer-from-zero/chapters/optimization");
  const lab = page.locator(".optimization-descent-lab");
  await expect(lab.locator('[data-interactive-ready=true]')).toHaveCount(1);
  await lab.getByRole("button", {name:"η 1.10"}).press("Enter");
  await lab.locator('[data-choice-value="diverging"]').press("Space");
  await lab.getByRole("button", {name:"12회 실행"}).press("Enter");
  const summary = lab.locator(".optimization-trace-summary");
  const result = (await summary.textContent()) ?? "";
  console.log(result);
  for (const width of [320,390,442,443,444,460,466,480,493,499,500,501,540,687,782,1440]) {
    await page.setViewportSize({width, height:900});
    await expect(summary).toHaveText(result);
    const choices = lab.locator(".optimization-prediction-row [data-choice-value]");
    const charts = lab.locator(".optimization-chart-grid svg");
    // CSS font-size alone misses scaling by the SVG viewBox.
    await expect.poll(() => charts.locator("text").evaluateAll(nodes => nodes.every(node => {
      const text = node as SVGTextElement;
      const bounds = text.getBoundingClientRect();
      const frame = text.ownerSVGElement!.getBoundingClientRect();
      return parseFloat(getComputedStyle(text).fontSize) * (text.getScreenCTM()?.a ?? 0) >= 14
        && bounds.left >= frame.left - 1 && bounds.right <= frame.right + 1;
    }))).toBe(true);
    const [a,b] = await charts.evaluateAll(items => items.map(item => item.getBoundingClientRect()));
    await charts.first().scrollIntoViewIfNeeded();
    const layout = await lab.evaluate(root => ({
      viewport: innerWidth, container: root.clientWidth,
      choices: Array.from(root.querySelectorAll(".optimization-prediction-row [data-choice-value] strong"), text => {
        const rect = text.getBoundingClientRect();
        const style = getComputedStyle(text);
        return [text.parentElement?.clientWidth ?? 0, Math.round(rect.height / parseFloat(style.lineHeight)), parseFloat(style.fontSize)];
      }),
    }));
    console.log(JSON.stringify({...layout, plot: a.width, vertical: b.top >= a.bottom}));
    expect.soft(layout.viewport).toBe(width);
    if (width <= 540) {
      expect.soft(layout.choices.every(([w, lines, font]) => w >= layout.container * .72 && lines <= 2 && font >= 15)).toBe(true);
      expect.soft(a.width).toBeGreaterThan(layout.container * .82);
    }
    if (width === 466) {
      await choices.first().evaluate(el => el.scrollIntoView({block:"center", behavior:"instant"}));
      await expect(choices.last()).toBeInViewport({ratio:1});
      await page.screenshot({path: info.outputPath("choices-466.png")});
      await charts.first().scrollIntoViewIfNeeded();
    }
    await page.screenshot({path: info.outputPath("loss-" + width + ".png")});
    expect.soft(await choices.evaluateAll(items => items.every(item => item.clientHeight >= 42 && item.clientWidth >= 106))).toBe(true);
    expect.soft(a.width).toBeGreaterThan(230);
    expect.soft(width <= 687 ? b.top >= a.bottom : width !== 1440 || b.top === a.top).toBe(true);
  }
});

for (const ratio of [1, 2, 0.5]) {
  test.describe("pixel density " + ratio, () => {
    test.use({deviceScaleFactor:ratio});
    test("fresh learning rate layout by CSS width and raster scale", async ({page}, info) => {
      const width = ratio === 0.5 ? 986 : 493;
      await page.setViewportSize({width, height:1000});
      await page.goto((process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101") + "/admin/preview/curricula/transformer-from-zero/chapters/optimization");
      const lab = page.locator(".optimization-descent-lab");
      await expect(lab.locator("[data-interactive-ready=true]")).toHaveCount(1, {timeout:30000});
      await lab.getByRole("button", {name:"η 1.10"}).press("Enter");
      await lab.locator('[data-choice-value="diverging"]').press("Space");
      await lab.getByRole("button", {name:"12회 실행"}).press("Enter");
      const summary = lab.locator(".optimization-trace-summary");
      const result = (await summary.textContent()) ?? "";
      await page.evaluate(() => document.fonts.ready);
      const metrics = await lab.evaluate(root => {
        const labels = Array.from(root.querySelectorAll(".optimization-prediction-row button[data-choice-value]"));
        const plots = Array.from(root.querySelectorAll(".optimization-chart-grid svg"));
        return {
          width:innerWidth, labWidth:root.clientWidth, dpr:devicePixelRatio, scale:visualViewport?.scale,
          columns:new Set(labels.map(item=>item.getBoundingClientRect().left)).size,
          button:labels[0].clientWidth, font:getComputedStyle(labels[0].querySelector("strong") ?? labels[0]).fontSize,
          chartWidth:plots[0].getBoundingClientRect().width,
          stacked:plots[0].getBoundingClientRect().bottom <= plots[1].getBoundingClientRect().top,
        };
      });
      console.log(JSON.stringify(metrics));
      await lab.locator(".optimization-prediction-row").screenshot({path:info.outputPath("predict-" + ratio + ".png")});
      await lab.locator(".ff-stage").screenshot({path:info.outputPath("plot-" + ratio + ".png")});
      expect(metrics.columns).toBe(1);
      const large = lab.locator(".optimization-reading-mode");
      await page.setViewportSize({width:1440, height:1000});
      await large.press("Space");
      const plots = lab.locator(".optimization-chart-grid svg");
      const stacked = () => plots.evaluateAll(([a,b]) => a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top);
      await expect.poll(stacked).toBe(true);
      await expect(lab.locator(".optimization-prediction-row button strong").first()).toHaveCSS("font-size","20px");
      await large.press("Enter");
      await expect.poll(stacked).toBe(false);
      expect(metrics.stacked).toBe(true);
      expect(metrics.chartWidth).toBeGreaterThan(metrics.labWidth * .8);
      await expect(summary).toHaveText(result);
    });
  });
}
