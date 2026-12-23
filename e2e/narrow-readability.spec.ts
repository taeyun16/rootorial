import { expect, test } from "@playwright/test";

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const chapter = (curriculum: string, slug: string, lang: string) =>
  `${preview}/admin/preview/curricula/${curriculum}/chapters/${slug}?lang=${lang}`;

// Chapters whose display formulas used to hide their ends behind a sideways scroll at 320–390px.
const formulaChapters = ["vectors", "optimization", "neural-networks", "embeddings", "transformer-block", "mini-transformer"];

for (const lang of ["ko", "en"]) for (const width of [320, 390]) {
  test(`display formulas wrap instead of hiding their ends · ${lang} · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const hidden: string[] = [];
    for (const slug of formulaChapters) {
      await page.goto(chapter("transformer-from-zero", slug, lang));
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      const rows = await page.locator("main .math-formula-display").evaluateAll((items) =>
        items
          .filter((item) => item.getBoundingClientRect().width > 0 && item.scrollWidth > item.clientWidth + 2)
          .map((item) => `${item.getAttribute("data-latex")?.slice(0, 40)} (${item.clientWidth}/${item.scrollWidth})`));
      hidden.push(...rows.map((row) => `${slug}: ${row}`));
    }
    expect(hidden).toEqual([]);
  });

  test(`reshape steps and arrays stay inside the vectors lab · ${lang} · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(chapter("transformer-from-zero", "vectors", lang));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const explorers = page.locator("main .step-explorer");
    expect(await explorers.count()).toBeGreaterThan(0);
    for (const explorer of await explorers.all()) {
      const overflow = await explorer.evaluate((root) => {
        const box = root.getBoundingClientRect();
        return [...root.querySelectorAll("button")].filter((button) => {
          const rect = button.getBoundingClientRect();
          return rect.right > box.right + 1 || rect.left < box.left - 1;
        }).length + (root.scrollWidth > root.clientWidth + 1 ? 100 : 0);
      });
      expect(overflow).toBe(0);
    }
    if (width === 390) {
      const hiddenArrays = await page.locator("main .array-diagram-scroll").evaluateAll((items) =>
        items.filter((item) => item.scrollWidth > item.clientWidth + 2).map((item) => (item.textContent ?? "").slice(0, 30)));
      expect(hiddenArrays).toEqual([]);
    }
  });
}

test("the last diagnostic node fits inside the network figure on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(chapter("linux-networking", "diagnose-a-linux-network", "ko"));
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const figure = page.getByTestId("diagnose-a-linux-network-figure");
  await figure.locator('[data-choice-value="scope"]').click();
  const cut = await figure.locator(".advanced-network-canvas svg").evaluate((svg) => {
    const box = svg.getBoundingClientRect();
    const node = svg.querySelector('[data-node-id="response"] rect')?.getBoundingClientRect();
    return node ? Math.round(node.right - box.right) : Number.POSITIVE_INFINITY;
  });
  expect(cut).toBeLessThanOrEqual(0);
});

for (const lang of ["ko", "en"]) {
  test(`steep chapters decode their abbreviations and symbols up front · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(chapter("linux-systems", "memory-and-virtual-addresses", lang));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const abbreviations = page.locator(".curriculum-chapter-compass .chapter-abbreviations");
    await expect(abbreviations).toBeVisible();
    await expect(abbreviations.locator("dt", { hasText: "VPN" })).toContainText("virtual page number");
    await expect(abbreviations.locator("dd").first()).toContainText(lang === "ko" ? "가상 주소를 page 크기로 나눈 몫" : "virtual address divided by the page size");
    const overflow = await abbreviations.evaluate((root) => root.scrollWidth - root.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    await page.goto(chapter("transformer-from-zero", "neural-networks", lang));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const key = page.locator("#backprop-lab .neural-backprop-symbol-key");
    await expect(key).toBeVisible();
    await expect(key.locator("li")).toHaveCount(5);
    await expect(key).toContainText(lang === "ko" ? "같은 자리의 값끼리 곱한다" : "multiplies values in the same position");
    // The key comes before the formulas it explains.
    const order = await page.locator("#backprop-lab").evaluate((section) => {
      const keyNode = section.querySelector(".neural-backprop-symbol-key");
      const grid = section.querySelector(".neural-backprop-rule-grid");
      return Boolean(keyNode && grid && keyNode.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(order).toBe(true);
  });
}
