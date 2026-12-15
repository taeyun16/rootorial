import { curricula } from "../src/data/curriculum";
import { expect, test } from "@playwright/test";
import { gotoHydrated, reloadHydrated } from "./helpers/hydration";

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const route = (curriculum: string, chapter: string) => `${preview}/admin/preview/curricula/${curriculum}/chapters/${chapter}`;

for (const width of [360, 390, 1440]) {
  test(`first action reaches the task with keyboard focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 800 });
    for (const [curriculum, chapter, target] of [
      ["transformer-from-zero", "vectors", "vector-first-action"],
      ["transformer-from-zero", "optimization", "descent"],
      ["transformer-from-zero", "neural-networks", "xor-lab"],
      ["linux-systems", "shell-and-filesystem", "practice"],
      ["linux-networking", "interfaces-addresses-and-loopback", "required-figure"],
      ["infrastructure-design", "network-namespaces-and-boundaries", "namespace-topology-lab"],
    ]) {
      await page.goto(route(curriculum, chapter));
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      const start = page.locator(".lesson-first-action").first();
      await expect(start).toBeInViewport();
      await start.focus();
      await start.press("Enter");
      await expect(page.locator(`#${target}`)).toBeFocused();
      await expect(page).toHaveURL(new RegExp(`#${target}$`));
    }
  });

  test(`optional NumPy depth preserves code, history and focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [chapter, id] of [["optimization", "numpy-check"], ["neural-networks", "numpy-bridge"]]) {
      await gotoHydrated(page, route("transformer-from-zero", chapter));
      const depth = page.locator("details.optional-learning-section").filter({ has: page.locator(`#${id}`) });
      await expect(depth).toHaveJSProperty("open", false);
      await page.locator(`.article-toc a[href="#${id}"]`).click();
      await expect(page.locator(`#${id}`)).toBeFocused();
      const cell = depth.locator(".notebook-cell").first();
      await cell.getByRole("button", { name: "전체 코드 보기", exact: true }).click();
      await cell.locator(".cm-content").fill('print("kept draft")');
      await depth.locator(":scope > summary").click();
      await page.locator(`.article-toc a[href="#${id}"]`).click();
      await expect(cell.locator(".cm-content")).toHaveText('print("kept draft")');
      await page.locator(".lesson-first-action").click();
      await page.goBack();
      await expect(page.locator(`#${id}`)).toBeFocused();
      await expect(depth).toHaveJSProperty("open", true);
      await page.goForward();
      await page.goBack();
      await expect(cell.locator(".cm-content")).toHaveText('print("kept draft")');
    }
  });

  test(`retry shows submitted inputs and current unexecuted state at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors"));
    const lab = page.locator(".vector-basics-lab");
    await lab.getByLabel("예측 x", { exact: true }).fill("0");
    await lab.getByLabel("예측 y", { exact: true }).fill("0");
    await expect(lab.locator(".attempt-comparison")).toHaveCount(0);
    await lab.getByRole("button", { name: "예측 완료 · 결과 보기" }).click();
    await lab.locator(".vector-basics-coordinate input").nth(2).fill("6");
    await expect(lab).toHaveAttribute("data-evidence", "stale");
    await expect(lab.locator(".attempt-comparison")).toHaveAttribute("data-current-result", "unexecuted");
    await expect(lab.locator(".attempt-comparison")).toContainText("[5, -4]");
    await expect(lab.locator(".attempt-comparison")).toContainText("[6, -4]");
    await lab.getByLabel("예측 x", { exact: true }).fill("7");
    await lab.getByLabel("예측 y", { exact: true }).fill("-2");
    await lab.getByRole("button", { name: "예측 완료 · 결과 보기" }).click();
    await expect(lab.locator(".attempt-comparison")).toContainText("[7, -2]");
    await expect(lab.locator(".attempt-comparison")).toHaveAttribute("data-current-result", "current");
  });

  test(`restored inputs do not invent completion and mobile return link is usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors"));
    await page.locator(".vector-basics-coordinate input").nth(2).fill("6");
    await page.locator('.article-toc a[href="#tensor-shape"]').click();
    await reloadHydrated(page);
    const resume = page.locator(".chapter-resume");
    await expect(resume).toContainText("완료 기록 없음");
    await expect(resume).toContainText("벡터 연산·좌표·스칼라");
    await expect(resume).toContainText("재확인할 답안");
    await expect(page.locator(".vector-basics-lab")).toHaveAttribute("data-evidence", "unexecuted");
    // Fixture represents an existing durable completion, separate from current answers.
    await page.evaluate(() => localStorage.setItem("rootorial-progress:rehearsal:v1", '["infrastructure-design/network-namespaces-and-boundaries"]'));
    await gotoHydrated(page, route("infrastructure-design", "network-namespaces-and-boundaries"));
    const back = page.locator(".completed-return-link");
    await expect(back).toBeVisible();
    const rect = (await back.boundingBox())!;
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.width).toBeGreaterThanOrEqual(44);
    await back.focus();
    await expect(back).toBeFocused();
    await back.press("Enter");
    await expect(page).toHaveURL(/\/curricula\/infrastructure-design$/);
  });

  test(`firewall content stays inside the document at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(route("infrastructure-design", "network-policy-and-firewalls"));
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    for (const id of ["hooks", "policy-lab", "check"]) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

// Exercise every position without importing the answer key. This catches missing
// or duplicated hints when editors replace a distractor or rename a section.
for (const curriculum of curricula) {
  for (const locale of ["ko", "en"] as const) {
    const chapters = curriculum.chapters[locale].filter((chapter) => chapter.status === "available");
    if (!chapters.length) continue;
    test(`each wrong option has its own hint and review target · ${curriculum.slug} · ${locale}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width: 390, height: 844 });
      for (const chapter of chapters) {
        await test.step(chapter.slug, async () => {
          await page.goto(route(curriculum.slug, chapter.slug) + "?lang=" + locale, { waitUntil: "domcontentloaded" });
          await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
          const form = page.locator('[data-check-purpose="core"]');
          const fields = form.locator("[data-question-id]");
          await expect(fields).toHaveCount(5);
          const hints = new Map<string, Set<string>>();
          for (let position = 0; position < 3; position++) {
            await fields.evaluateAll((rows, index) => {
              for (const row of rows) row.querySelectorAll<HTMLButtonElement>(".concept-option")[index].click();
            }, position);
            await form.locator('button[type="submit"]').click();
            await expect(form.locator(".concept-feedback")).toHaveCount(5);
            const results = await fields.evaluateAll((rows) => rows.map((row) => {
              const wrong = row.querySelector(".concept-feedback-incorrect");
              const link = wrong?.querySelector<HTMLAnchorElement>(".concept-review-link");
              return {
                id: row.getAttribute("data-question-id") ?? "",
                anchor: row.id,
                correct: !!row.querySelector(".concept-feedback-correct"),
                hint: wrong?.querySelector(":scope > p")?.textContent?.trim() ?? "",
                review: !!link?.hash && !!document.getElementById(link.hash.slice(1)),
                hidden: !!wrong?.querySelector("details:not([open])"),
              };
            }));
            const retryTargets = await form.locator(".concept-retry-list a").evaluateAll((links) =>
              links.map((link) => link.getAttribute("href")),
            );
            expect(retryTargets).toEqual(results.filter((item) => !item.correct).map((item) => "#" + item.anchor));
            for (const result of results) {
              expect(result.id).not.toBe("");
              if (result.correct) continue;
              expect(result.review && result.hidden, result.id).toBe(true);
              expect(result.hint, result.id).not.toBe("");
              const seen = hints.get(result.id) ?? new Set<string>();
              if (!seen.size) {
                const field = form.locator(`[data-question-id="${result.id}"]`);
                await field.locator(".concept-review-link").evaluate((link: HTMLAnchorElement) => link.click());
                const back = page.locator(".concept-return");
                await expect(back).toHaveAttribute("href", "#" + result.anchor);
                await expect(back).toBeInViewport();
                await back.evaluate((link: HTMLAnchorElement) => link.click());
                await expect(field).toBeFocused();
                await expect(back).toHaveCount(0);
              }
              expect(seen.has(result.hint), result.id).toBe(false);
              hints.set(result.id, seen.add(result.hint));
            }
          }
          expect(hints.size).toBe(5);
          for (const [id, unique] of hints) expect(unique.size, id).toBe(2);
          await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
        });
      }
    });
  }
}

// These are worked out separately from the lesson data. The browser must grade
// both cases, including zero, equal results, exact paths and dotted addresses.
const predictions: Record<string, [string, string]> = {
  vectors: ["8", "6"],
  optimization: ["2", "4"],
  "neural-networks": ["0", "3"],
  training: ["4", "3"],
  embeddings: ["6", "3"],
  sequences: ["5", "7"],
  attention: ["5", "7"],
  "self-attention": ["4", "4"],
  "transformer-block": ["5", "8"],
  "mini-transformer": ["9", "6"],
  "shell-and-filesystem": ["/work/notes.txt", "/work/lab/notes.txt"],
  "boot-to-shell": ["1", "2"],
  "processes-and-signals": ["2", "1"],
  "users-and-permissions": ["0", "2"],
  "memory-and-virtual-addresses": ["4", "8196"],
  "storage-and-filesystems": ["1", "2"],
  "networking-from-a-packet": ["4", "6"],
  "assemble-a-tiny-linux": ["2", "3"],
  "interfaces-addresses-and-loopback": ["0", "1"],
  "subnets-neighbors-and-gateways": ["10.0.0.42", "10.0.0.1"],
  "routes-and-packet-paths": ["2", "1"],
  "sockets-ports-and-tcp": ["5", "1"],
  "dns-and-service-reachability": ["1", "3"],
  "diagnose-a-linux-network": ["2", "3"],
  "network-namespaces-and-boundaries": ["1", "0"],
  "veth-bridges-and-routing": ["1", "0"],
  "egress-nat-and-conntrack": ["4200", "4100"],
  "network-policy-and-firewalls": ["0", "1"],
  "service-discovery-and-load-balancing": ["3", "2"],
  "availability-and-failure-domains": ["0", "2"],
  "network-observability-and-capacity": ["2", "4"],
  "assemble-a-namespace-platform": ["1000", "800"],
};

// Solve each separate practice example by value, independently of option order.
const exampleAnswers: Record<string, string | [string, string]> = {
  vectors: "(3, 5)",
  optimization: "13",
  "neural-networks": "0",
  training: "3",
  embeddings: "10",
  sequences: "13",
  attention: "3",
  "self-attention": "7",
  "transformer-block": "4",
  "mini-transformer": "8",
  "shell-and-filesystem": "/home/me/todo",
  "boot-to-shell": ["커널 시작", "Kernel started"],
  "processes-and-signals": "1",
  "users-and-permissions": "x",
  "memory-and-virtual-addresses": "3",
  "storage-and-filesystems": "3",
  "networking-from-a-packet": "9",
  "assemble-a-tiny-linux": "open",
  "interfaces-addresses-and-loopback": "<…UP>",
  "subnets-neighbors-and-gateways": "192.0.2.80",
  "routes-and-packet-paths": "10.2.3.0/24 · metric 50",
  "sockets-ports-and-tcp": "3",
  "dns-and-service-reachability": ["HTTP 응답 수신", "HTTP response received"],
  "diagnose-a-linux-network": ["이웃 주소 확인", "Neighbor lookup"],
  "network-namespaces-and-boundaries": ["각자 따로 찾음", "Separate lookups"],
  "veth-bridges-and-routing": ["노트북", "Laptop"],
  "egress-nat-and-conntrack": "7400",
  "network-policy-and-firewalls": "INPUT",
  "service-discovery-and-load-balancing": "3",
  "availability-and-failure-domains": "0",
  "network-observability-and-capacity": "3",
  "assemble-a-namespace-platform": ["공유 링크", "Shared link"],
};

// One plausible error for each condition, e.g. counting columns instead of
// elements or reporting total losses before subtracting the allowed budget.
const commonMistakes: Record<string, [string, string]> = {
  vectors: ["4", "3"],
  optimization: ["4", "2"],
  "neural-networks": ["-1", "6"],
  training: ["3", "2"],
  embeddings: ["2", "1"],
  sequences: ["4", "4"],
  attention: ["6", "10"],
  "self-attention": ["8", "44"],
  "transformer-block": ["-3", "0"],
  "mini-transformer": ["2", "2"],
  "shell-and-filesystem": ["/notes.txt", "/notes.txt"],
  "boot-to-shell": ["2", "3"],
  "processes-and-signals": ["1", "0"],
  "users-and-permissions": ["2", "0"],
  "memory-and-virtual-addresses": ["0", "8,192"],
  "storage-and-filesystems": ["0", "0"],
  "networking-from-a-packet": ["3", "3"],
  "assemble-a-tiny-linux": ["1", "2"],
  "interfaces-addresses-and-loopback": ["1", "0"],
  "subnets-neighbors-and-gateways": ["10.0.0.1", "10.0.1.42"],
  "routes-and-packet-paths": ["1", "2"],
  "sockets-ports-and-tcp": ["4", "8"],
  "dns-and-service-reachability": ["2", "2"],
  "diagnose-a-linux-network": ["1", "2"],
  "network-namespaces-and-boundaries": ["0", "1"],
  "veth-bridges-and-routing": ["0", "1"],
  "egress-nat-and-conntrack": ["5200", "5100"],
  "network-policy-and-firewalls": ["1", "0"],
  "service-discovery-and-load-balancing": ["0", "1"],
  "availability-and-failure-domains": ["48", "52"],
  "network-observability-and-capacity": ["2000", "4000"],
  "assemble-a-namespace-platform": ["1200", "1000"],
};

for (const curriculum of curricula) {
  for (const locale of ["ko", "en"] as const) {
    const chapters = curriculum.chapters[locale].filter((chapter) => chapter.status === "available");
    if (!chapters.length) continue;
    test(`compare two cases · ${curriculum.slug} · ${locale}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width: 360, height: 800 });
      for (const { slug } of chapters) {
        await test.step(slug, async () => {
          const [a, b] = predictions[slug];
          await page.goto(route(curriculum.slug, slug) + "?lang=" + locale, { waitUntil: "domcontentloaded" });
          await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
          const pair = page.locator(".prediction-pair");
          const summary = pair.locator(":scope > summary");
          await expect(summary).toContainText(locale === "ko" ? "선택 실습" : "Optional practice");
          await summary.press("Enter");
          const first = pair.getByRole("textbox").first();
          const second = pair.getByRole("textbox").last();
          const submit = pair.getByRole("button", { name: locale === "ko" ? "두 답 확인" : "Check both answers" });
          await expect(first).toHaveAccessibleName(/^A .+/);
          await expect(second).toHaveAccessibleName(/^B .+/);
          await first.fill(" " + a + " ");
          await second.fill(" ");
          await expect(submit).toBeDisabled();
          const path = slug === "shell-and-filesystem";
          const address = slug === "subnets-neighbors-and-gateways";
          await second.fill(path ? "./notes.txt" : address ? "10.0.0.256" : b + "x");
          await submit.click();
          await expect(second).toBeFocused();
          await expect(pair.locator('[data-verdict="format"]')).toHaveCount(1);
          await expect(pair.locator(".prediction-hint, .prediction-reveal, .prediction-example")).toHaveCount(0);
          const [wrongA, wrongB] = commonMistakes[slug];
          await first.fill(wrongA);
          await second.fill(wrongB);
          await second.press("Enter");
          const specific = pair.locator('.prediction-hint[data-reason="specific"]');
          await expect(specific).toContainText("A · B");
          if (locale === "en") await expect(specific).not.toContainText(/[가-힣]/);
          const specificText = await specific.locator("span").textContent();
          expect(specificText?.trim()).toBeTruthy();
          const example = pair.locator(".prediction-example");
          await expect(example).toHaveJSProperty("open", false);
          await example.locator("summary").press("Enter");
          await expect(example.getByRole("group")).toHaveAccessibleName(/.+/);
          const options = example.locator(".prediction-options button");
          await expect(options).toHaveCount(2);
          const answer = exampleAnswers[slug];
          const label = typeof answer === "string" ? answer : answer[locale === "ko" ? 0 : 1];
          const right = example.getByRole("button", { name: label, exact: true });
          const feedback = example.getByRole("status");
          await expect(right).toHaveCount(1);
          const other = options.nth((await options.first().textContent()) === label ? 1 : 0);
          await other.press("Space");
          await expect(other).toHaveAttribute("data-correct", "false");
          await expect(feedback).toContainText(locale === "ko" ? "다시 생각해 보세요" : "Try again");
          if (locale === "en") await expect(example).not.toContainText(/[가-힣]/);
          await right.press("Enter");
          await expect(right).toHaveAttribute("data-correct", "true");
          await expect(right).toHaveAttribute("aria-pressed", "true");
          await expect(other).toHaveAttribute("aria-pressed", "false");
          await expect(feedback).toContainText(locale === "ko" ? "맞았습니다" : "Correct");
          if (locale === "en") await expect(example).not.toContainText(/[가-힣]/);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
          await expect(first).toHaveValue(wrongA);
          await expect(second).toHaveValue(wrongB);
          await expect(pair.locator(".prediction-solution")).toBeHidden();
          await example.locator(".prediction-return").press("Enter");
          await expect(first).toBeFocused();
          await first.fill(a);
          await second.fill(path ? "/other.txt" : address ? "10.0.0.99" : "99999");
          await second.press("Enter");
          const general = pair.locator('.prediction-hint[data-reason="general"]');
          await expect(general).toBeVisible();
          expect(await general.locator("span").textContent()).not.toBe(specificText);
          await expect(first).toHaveAttribute("aria-invalid", "false");
          await expect(second).toHaveAttribute("aria-invalid", "true");
          const solution = pair.locator(".prediction-solution");
          await expect(solution).toBeHidden();
          await pair.locator(".prediction-reveal summary").click();
          await expect(solution).toBeVisible();
          await second.fill(b);
          await expect(solution).toHaveCount(0);
          await expect(pair.locator('[data-verdict="correct"]')).toHaveCount(1);
          await submit.click();
          await expect(pair.locator('[data-verdict="correct"]')).toHaveCount(2);
          await expect(example).toHaveCount(0);
          await expect(solution).toBeVisible();
          if (locale === "en") await expect(pair).not.toContainText(/[가-힣]/);
          expect(await pair.getByRole("textbox").evaluateAll((fields) =>
            fields.every((field) => field.scrollWidth <= field.clientWidth),
          )).toBe(true);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
          await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
          await pair.getByRole("button", { name: locale === "ko" ? "두 답 모두 지우기" : "Clear both answers" }).click();
          await expect(first).toBeFocused();
          await expect(first).toHaveValue("");
          await expect(second).toHaveValue("");
          await expect(solution).toHaveCount(0);
        });
      }
    });
  }
}

for (const [locale, width] of [["ko", 360], ["en", 1440]] as const) {
  test(`review loop returns to the missed question and keeps the other grades · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const quiz = page.locator('[data-check-purpose="core"]');
    const fields = quiz.locator("fieldset");
    const submit = quiz.locator('button[type="submit"]');
    const misses = quiz.locator(".concept-retry-list");
    await expect(misses).toHaveCount(0);
    for (const [i, value] of ["flat", "undefined", "4-8", "shape-kept", "zero"].entries()) {
      await fields.nth(i).locator(`[data-option-value="${value}"]`).click();
    }
    await submit.click();
    await expect(misses.getByRole("link")).toHaveCount(2);
    await expect(misses).toContainText("01");
    await expect(misses).toContainText("03");
    await misses.getByRole("link").first().press("Enter");
    await expect(fields.first()).toBeFocused();
    await fields.first().locator(".concept-review-link").press("Enter");
    const back = page.locator("#orientation .concept-return");
    await expect(back).toBeInViewport();
    await expect(back).toContainText("01");
    await back.press("Enter");
    await expect(fields.first()).toBeFocused();
    await expect(fields.first().locator('[aria-pressed="true"]')).toHaveAttribute("data-option-value", "flat");
    await expect(back).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(fields.first().locator('[data-option-value="row-column"]')).toBeFocused();
    await page.keyboard.press("Space");
    await expect(misses.getByRole("link")).toHaveCount(1);
    await fields.first().locator(".concept-retry-next").click();
    await expect(fields.nth(2)).toBeFocused();
    await fields.nth(2).locator('[data-option-value="2-4-8"]').click();
    await expect(quiz.locator(".concept-feedback-correct")).toHaveCount(3);
    await expect(misses).toHaveCount(0);
    await fields.nth(2).locator(".concept-retry-next").click();
    await expect(submit).toBeFocused();
    await expect(page.locator('.chapter-resume a[href="#check"]')).toBeVisible();
    await submit.press("Enter");
    await expect(quiz.locator(".concept-feedback-correct")).toHaveCount(5);
    await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });

  test(`review loop retries just the incorrect prediction and retains its hint · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const pair = page.locator(".prediction-pair");
    await pair.locator(":scope > summary").click();
    const first = pair.getByRole("textbox").first();
    const second = pair.getByRole("textbox").last();
    const retry = pair.getByRole("button", { name: locale === "ko" ? "오답만 다시 풀기" : "Retry missed answers" });
    const submit = pair.locator('button[type="submit"]');
    await first.fill("8");
    await second.fill("7");
    await submit.click();
    await pair.locator(".prediction-reveal summary").click();
    await retry.click();
    await expect(second).toBeFocused();
    await expect(second).toHaveValue("");
    await expect(first).toHaveValue("8");
    await expect(second).toHaveAccessibleDescription(locale === "ko" ? /B 힌트/ : /B hint/);
    await expect(pair.locator(".prediction-hint")).toBeVisible();
    await expect(pair.locator(".prediction-solution")).toHaveCount(0);
    await expect(submit).toBeDisabled();
    await second.fill("6");
    await second.press("Enter");
    await expect(pair.locator(".prediction-solution")).toBeVisible();
    await expect(retry).toHaveCount(0);
    await expect(pair.locator(".prediction-hint")).toHaveCount(0);
    await first.fill("1");
    await second.fill("2");
    await submit.click();
    await retry.press("Enter");
    await expect(first).toBeFocused();
    await expect(first).toHaveValue("");
    await expect(second).toHaveValue("");
    await pair.getByRole("button", { name: locale === "ko" ? "두 답 모두 지우기" : "Clear both answers" }).click();
    await expect(pair.locator(".prediction-hint")).toHaveCount(0);
    await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
  });
}

for (const [locale, width] of [["ko", 360], ["en", 1280]] as const) {
  test(`prediction input distinguishes format, reasoning and a corrected answer · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const pair = page.locator(".prediction-pair");
    await pair.locator(":scope > summary").click();
    const [a, b] = await pair.getByRole("textbox").all();
    await a.fill("８");
    await b.fill("6x");
    await b.press("Enter");
    await expect(b).toHaveAccessibleDescription(locale === "ko" ? /정수/ : /whole number/);
    await expect(b).toHaveValue("6x");
    await expect(pair.locator(".prediction-solution, .prediction-hint")).toHaveCount(0);
    await expect(pair.locator('[data-verdict="incorrect"]')).toHaveCount(0);
    await b.fill("3");
    await b.press("Enter");
    await expect(pair.locator('[data-verdict="correct"]')).toHaveCount(1);
    const hint = pair.locator(".prediction-hint");
    await expect(hint).toContainText(locale === "ko" ? "열 수" : "column count");
    const message = await hint.textContent();
    await pair.getByRole("button", { name: locale === "ko" ? "오답만 다시 풀기" : "Retry missed answers" }).click();
    await expect(b).toBeFocused();
    await expect(b).toHaveValue("");
    await expect(a).toHaveValue("８");
    await expect(hint).toHaveText(message ?? "");
    await b.fill("11");
    await b.press("Enter");
    await expect(hint).not.toHaveText(message ?? "");
    await b.fill("6");
    await b.press("Enter");
    await expect(pair.locator(".prediction-solution")).toBeVisible();
    await expect(pair.locator(".prediction-hint")).toHaveCount(0);

    await a.fill("4");
    await b.fill("11");
    await b.press("Enter");
    await expect(hint).toHaveCount(2);
    await expect(a).toHaveAccessibleDescription(locale === "ko" ? /A 힌트.*열 수/ : /A hint.*column count/);
    await expect(b).toHaveAccessibleDescription(locale === "ko" ? /B 힌트.*오른쪽 축/ : /B hint.*axes from the right/);
    await b.fill("3");
    await b.press("Enter");
    await expect(hint).toHaveCount(1);
    for (const field of [a, b]) {
      await expect(field).toHaveAccessibleDescription(locale === "ko" ? /A · B 힌트.*열 수/ : /A · B hint.*column count/);
    }
  });
}

for (const [locale, width] of [["ko", 360], ["en", 1280]] as const) {
  test(`practice example returns to the missed answer without revealing the solution · ${locale}`, async ({ page }) => {
    const ko = locale === "ko";
    await page.setViewportSize({ width, height: 820 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const pair = page.locator(".prediction-pair");
    await pair.locator(":scope > summary").press("Enter");
    const [a, b] = await pair.getByRole("textbox").all();
    const example = pair.locator(".prediction-example");
    const open = example.locator("summary");
    const feedback = example.getByRole("status");
    await expect(example).toHaveCount(0);
    await a.fill("8");
    await b.fill("6x");
    await b.press("Enter");
    await expect(example).toHaveCount(0);
    await b.fill("3");
    await b.press("Enter");
    await expect(open).toHaveText(ko ? "다른 예제로 연습하기" : "Try a different example");
    await open.press("Enter");
    await expect(feedback).toBeEmpty();
    await example.getByRole("button", { name: "(3, 1)", exact: true }).press("Space");
    await expect(feedback).toContainText(ko ? "다시 생각해 보세요" : "Try again");
    await expect(feedback).toContainText(ko ? "열" : "column");
    await example.getByRole("button", { name: "(3, 5)", exact: true }).press("Enter");
    await expect(feedback).toContainText(ko ? "맞았습니다" : "Correct");
    await expect(pair.locator(".prediction-solution")).toBeHidden();
    await expect(pair.locator('[data-verdict="incorrect"] input')).toHaveValue("3");
    await expect(a).toHaveValue("8");
    const back = example.getByRole("button", { name: ko ? "B로 돌아가기" : "Return to B" });
    await back.press("Enter");
    await expect(b).toBeFocused();
    await expect(b).toBeInViewport();
    await pair.getByRole("button", { name: ko ? "오답만 다시 풀기" : "Retry missed answers" }).click();
    await expect(feedback).toContainText(ko ? "맞았습니다" : "Correct");
    await expect(b).toHaveValue("");
    await expect(a).toHaveValue("8");
    await b.fill("6");
    await b.press("Enter");
    await expect(example).toHaveCount(0);
    await expect(pair.locator(".prediction-solution")).toBeVisible();
    await a.fill("4");
    await a.press("Enter");
    await open.press("Enter");
    await expect(feedback).toBeEmpty();
    await example.getByRole("button", { name: ko ? "A로 돌아가기" : "Return to A" }).click();
    await expect(a).toBeFocused();
    await pair.getByRole("button", { name: ko ? "두 답 모두 지우기" : "Clear both answers" }).click();
    await expect(example).toHaveCount(0);
  });
}

test("chapter header keeps its name and progress on one line on small screens", async ({ page }) => {
  await gotoHydrated(page, route("transformer-from-zero", "vectors"));
  for (const width of [360, 320, 390, 430, 480]) {
    await page.setViewportSize({ width, height: 820 });
    for (const label of [".wordmark-name", ".chapter-progress-label > span:last-child"]) {
      const lines = await page.locator(".chapter-topbar " + label).evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.y))).size;
      });
      expect(lines, label + " at " + width).toBe(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
