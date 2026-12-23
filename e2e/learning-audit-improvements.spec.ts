import { curricula } from "../src/data/curriculum";
import { expect, test, type Locator } from "@playwright/test";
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
      if (chapter === "interfaces-addresses-and-loopback") {
        await expect(page.locator(".network-figure-prediction button").last()).toBeInViewport({ ratio: 1 });
      }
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
          const start = page.locator(".lesson-first-action");
          await expect(start).toBeInViewport();
          const target = await start.getAttribute("href");
          expect(target).toMatch(/^#[\w-]+$/);
          await start.press("Enter");
          const task = page.locator(target ?? "");
          await expect(task).toBeFocused();
          if (curriculum.slug === "linux-networking") {
            await expect(task.locator(".network-figure-prediction button").last()).toBeInViewport({ ratio: 1 });
          }
          if (curriculum.slug === "infrastructure-design") {
            await expect(task.locator("button:enabled").first()).toBeInViewport({ ratio: 1 });
          }
          const form = page.locator('[data-check-purpose="core"]');
          const fields = form.locator("[data-question-id]");
          await expect(fields).toHaveCount(5);
          const hints = new Map<string, Set<string>>();
          const feedbackLabels = new Map<string, Set<string>>();
          for (let position = 0; position < 3; position++) {
            await fields.evaluateAll((rows, index) => {
              for (const row of rows) row.querySelectorAll<HTMLButtonElement>(".concept-option")[index].click();
            }, position);
            await form.locator('button[type="submit"]').click();
            await expect(form.locator(".concept-feedback")).toHaveCount(5);
            const results = await fields.evaluateAll((rows) => rows.map((row) => {
              const wrong = row.querySelector(".concept-feedback-incorrect");
              const link = wrong?.querySelector<HTMLAnchorElement>(".concept-review-link");
              const example = wrong?.querySelector<HTMLDetailsElement>(".concept-hint-example");
              const step = example?.querySelector("p");
              const collapsed = example && !example.open;
              example?.querySelector("summary")?.click();
              return {
                id: row.getAttribute("data-question-id") ?? "",
                anchor: row.id,
                correct: !!row.querySelector(".concept-feedback-correct"),
                choice: row.querySelector('[aria-pressed="true"] code')?.textContent?.trim(),
                answer: row.querySelector(".concept-feedback-header span, details > strong")?.textContent?.trim(),
                hint: wrong?.querySelector(":scope > p")?.textContent?.trim() ?? "",
                example: collapsed && step?.getClientRects().length ? step.textContent?.trim() : "",
                review: !!link?.hash && !!document.getElementById(link.hash.slice(1)),
                hidden: !!wrong?.querySelector("details:not([open]) > strong"),
              };
            }));
            const recorded = await page.locator(".review-notebook [data-review]").evaluateAll(items =>
              items.map(item => item.getAttribute("data-review")).sort());
            expect(recorded).toEqual(results.filter(item => !item.correct).map(item => item.id).sort());
            // A fixed letter must never solve a majority of the chapter.
            const hits = results.filter((item) => item.correct).length;
            expect(hits).toBeGreaterThanOrEqual(1);
            expect(hits).toBeLessThanOrEqual(2);
            const retryTargets = await form.locator(".concept-retry-list a").evaluateAll((links) =>
              links.map((link) => link.getAttribute("href")),
            );
            expect(retryTargets).toEqual(results.filter((item) => !item.correct).map((item) => "#" + item.anchor));
            for (const result of results) {
              expect(result.id).not.toBe("");
              if (curriculum.slug === "transformer-from-zero") {
                const labels = feedbackLabels.get(result.id) ?? new Set<string>();
                const answer = result.answer ?? "";
                if (result.correct) expect(answer).toBe(String.fromCharCode(65 + position) + " · " + result.choice);
                feedbackLabels.set(result.id, labels.add(answer));
              }
              if (result.correct) continue;
              expect(result.review && result.hidden, result.id).toBe(true);
              expect(result.hint, result.id).not.toBe("");
              if (curriculum.slug === "transformer-from-zero") {
                expect(result.example, result.id).toMatch(locale === "ko" ? /[가-힣]/ : /[a-z]/i);
                expect(result.example, result.id).not.toBe(result.hint);
              }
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
          for (const [id, labels] of feedbackLabels) expect(labels.size, id).toBe(1);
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
  "egress-nat-and-conntrack": ["7300", "5100"],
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
          if (slug === "egress-nat-and-conntrack") {
            const ports = await pair.getByRole("textbox").evaluateAll(inputs =>
              inputs.map(input => Number((input as HTMLInputElement).labels?.[0]?.textContent?.match(/\d{4}/)?.[0])),
            );
            expect(ports).toEqual([7300, 5100]);
            expect(ports[0] - Number(a)).not.toBe(ports[1] - Number(b));
          }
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
    const example = fields.first().locator(".concept-hint-example");
    await example.locator("summary").press("Enter");
    await expect(example.locator("p")).toBeVisible();
    await fields.first().locator(".concept-review-link").press("Enter");
    const back = page.locator("#orientation .concept-return");
    await expect(back).toBeInViewport();
    await expect(back).toContainText("01");
    await back.press("Enter");
    await expect(fields.first()).toBeFocused();
    await expect(fields.first().locator('[aria-pressed="true"]')).toHaveAttribute("data-option-value", "flat");
    await expect(example.locator("p")).toBeVisible();
    await expect(fields.first().locator("details > strong")).toBeHidden();
    await expect(back).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(fields.first().locator('[data-option-value="row-column"]')).toBeFocused();
    await page.keyboard.press("Space");
    await expect(example).toHaveCount(0);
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

// Come back to the exact control that needs work, even if the same section
// was just visited from a different question.
async function reviewPrediction(form: Locator, control: Locator, locale: string) {
  const link = form.locator(".concept-review-link");
  const href = await link.getAttribute("href", { timeout: 5000 });
  expect(href).toMatch(/^#[a-z][a-z-]*$/);
  await link.press("Enter");
  const section = form.page().locator(href as string);
  const note = section.locator(".prediction-review-note");
  const back = note.locator(".concept-return");
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect(note.locator("p")).not.toBeEmpty();
  if (locale === "en") await expect(note).not.toContainText(/[가-힣]/);
  await expect(form.page().locator(".concept-return")).toHaveCount(1);
  await back.press("Enter");
  await expect(control).toBeFocused();
  await expect(control).toBeInViewport({ ratio: 1 });
  await expect(note).toHaveCount(0);
  // A sticky header can cover an input that is technically in the viewport.
  await expect.poll(() => control.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) === node;
  })).toBe(true);
}

// New cases change a premise. Neither original answer can solve the new case.
// Each expectation pairs the result with the zero-based index of its rationale.
const applications: Record<string, [string, number]> = {
  vectors: ["12", 1],
  optimization: ["7", 0],
  "neural-networks": ["5", 0],
  training: ["2", 1],
  embeddings: ["5", 1],
  sequences: ["11", 0],
  attention: ["9", 1],
  "self-attention": ["6", 0],
  "transformer-block": ["11", 0],
  "mini-transformer": ["7", 1],
  "shell-and-filesystem": ["/work/out/log", 0],
  "boot-to-shell": ["3", 1],
  "processes-and-signals": ["3", 0],
  "users-and-permissions": ["1", 1],
  "memory-and-virtual-addresses": ["8201", 1],
  "storage-and-filesystems": ["0", 0],
  "networking-from-a-packet": ["8", 1],
  "assemble-a-tiny-linux": ["1", 0],
  "interfaces-addresses-and-loopback": ["3", 1],
  "subnets-neighbors-and-gateways": ["192.0.2.129", 0],
  "routes-and-packet-paths": ["3", 1],
  "sockets-ports-and-tcp": ["6", 0],
  "dns-and-service-reachability": ["2", 0],
  "diagnose-a-linux-network": ["1", 1],
  "network-namespaces-and-boundaries": ["2", 0],
  "veth-bridges-and-routing": ["2", 1],
  "egress-nat-and-conntrack": ["6100", 1],
  "network-policy-and-firewalls": ["2", 0],
  "service-discovery-and-load-balancing": ["1", 0],
  "availability-and-failure-domains": ["5", 1],
  "network-observability-and-capacity": ["8", 0],
  "assemble-a-namespace-platform": ["900", 1],
};

for (const curriculum of curricula) {
  for (const locale of ["ko", "en"] as const) {
    const chapters = curriculum.chapters[locale].filter((chapter) => chapter.status === "available");
    if (!chapters.length) continue;
    test(`apply a changed condition · ${curriculum.slug} · ${locale}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width: 360, height: 800 });
      for (const { slug } of chapters) {
        await test.step(slug, async () => {
          const [a, b] = predictions[slug];
          const [value, reason] = applications[slug];
          expect([a, b]).not.toContain(value);
          await gotoHydrated(page, route(curriculum.slug, slug) + "?lang=" + locale);
          const pair = page.locator(".prediction-pair");
          await pair.locator(":scope > summary").press("Enter");
          const app = pair.locator(".prediction-application");
          const cases = pair.locator(".prediction-case input");
          await expect(app).toHaveCount(0);
          await cases.first().fill(a);
          await cases.last().fill(commonMistakes[slug][1]);
          await cases.last().press("Enter");
          const pending = page.locator(".review-notebook [data-review]");
          await expect(pending).toHaveAttribute("data-review", "@compare");
          await reviewPrediction(pair, cases.last(), locale);
          await expect(cases.first()).toHaveValue(a);
          await expect(cases.last()).toHaveValue(commonMistakes[slug][1]);
          await expect(pair.locator(".prediction-reveal")).toHaveJSProperty("open", false);
          await cases.last().fill(b);
          await cases.last().press("Enter");
          await expect(pending).toHaveCount(0);
          await expect(app.locator("summary")).toBeVisible();
          await app.locator("summary").press("Enter");
          const response = app.getByRole("textbox");
          const reasons = app.getByRole("radio");
          const check = app.locator('button[type="submit"]');
          const feedback = app.getByRole("status");
          await expect(response).toHaveAccessibleName(/.+/);
          await response.fill(a);
          await expect(check).toBeDisabled();
          await reasons.nth(reason).check();
          for (const old of [a, b]) {
            await response.fill(old);
            await response.press("Enter");
            await expect(feedback).toHaveAttribute("data-result", "value");
            await expect(response).toHaveAttribute("aria-invalid", "true");
            await expect(app.locator("details")).toHaveJSProperty("open", false);
          }
          await expect(pending).toHaveAttribute("data-review", "@apply");
          await reviewPrediction(app, response, locale);
          await expect(response).toHaveValue(b);
          await expect(reasons.nth(reason)).toBeChecked();
          await response.fill(value);
          await reasons.nth(1 - reason).check();
          await check.click();
          await expect(feedback).toHaveAttribute("data-result", "reason");
          await reviewPrediction(app, reasons.nth(1 - reason), locale);
          await expect(reasons.nth(1 - reason)).toBeChecked();
          await expect(app.locator(".prediction-reveal")).toHaveJSProperty("open", false);
          await expect(response).toHaveAttribute("aria-invalid", "false");
          await reasons.nth(reason).check();
          await expect(response).toHaveValue(value);
          await expect(feedback).toBeEmpty();
          await check.press("Enter");
          await expect(feedback).toHaveAttribute("data-result", "correct");
          await expect(pending).toHaveCount(0);
          await expect(feedback).toContainText(value);
          await expect(pair.locator(".concept-review-link")).toHaveCount(0);
          if (locale === "en") await expect(app).not.toContainText(/[가-힣]/);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
          await response.fill(a);
          await expect(feedback).toBeEmpty();
          await expect(cases.first()).toHaveValue(a);
          await expect(cases.last()).toHaveValue(b);
          await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
          await cases.first().fill("");
          await expect(app).toHaveCount(0);
        });
      }
    });
  }
}

for (const locale of ["ko", "en"]) {
  test(`review notebook keeps only changed attempts and retries independently · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const chapter = route("transformer-from-zero", "vectors") + "?lang=" + locale;
    await gotoHydrated(page, chapter);
    const quiz = page.locator('[data-check-purpose="core"]');
    const book = page.locator(".review-notebook");
    const submit = quiz.locator('button[type="submit"]');
    await expect(book).toHaveCount(0);
    for (const [i, value] of ["flat", "zero", "2-4-8", "shape-kept", "zero"].entries()) {
      await quiz.locator("fieldset").nth(i).locator(`[data-option-value="${value}"]`).click();
    }
    await submit.click();
    await submit.click();
    await quiz.locator('[data-question-id="orientation"] [data-option-value="error"]').click();
    await submit.click();
    const items = book.locator("[data-review]");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText(locale === "ko" ? "오답 2회" : "Missed 2×");
    await expect(items.last()).toContainText(locale === "ko" ? "오답 1회" : "Missed 1×");
    await gotoHydrated(page, preview + "/admin/preview/curricula/transformer-from-zero?lang=" + locale);
    await book.locator("a").click();
    await expect(page.locator("#review-notebook")).toBeFocused();
    await expect(book).toHaveJSProperty("open", true);
    await items.first().press("Enter");
    const form = page.locator("#review-retry");
    await expect(form).toBeFocused();
    await form.locator('[value="flat"]').check();
    await form.locator('[type="submit"]').click();
    const example = form.locator(".concept-hint-example");
    await expect(example.locator("summary")).toHaveText(locale === "ko" ? "예제로 한 걸음 더" : "Try a small example");
    await example.locator("summary").press("Space");
    await expect(example.locator("p")).toContainText("10+1");
    await form.locator(".concept-review-link").press("Enter");
    await page.locator("#orientation .concept-return").press("Enter");
    await expect(form).toBeFocused();
    await expect(example.locator("p")).toBeVisible();
    await expect(page.locator('.chapter-resume a[href="#check"]')).toBeVisible();
    await expect(items.first()).toContainText(locale === "ko" ? "오답 3회" : "Missed 3×");
    await form.locator('[value="row-column"]').check();
    await expect(example).toHaveCount(0);
    await form.locator('[type="submit"]').click();
    await expect(form.locator('[data-correct="true"]')).toBeVisible();
    await expect(items).toHaveCount(1);
    await form.locator("button").click();
    await form.locator('[value="undefined"]').check();
    await form.locator('[type="submit"]').click();
    await expect(items).toHaveCount(0);
    await expect(quiz.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(submit).toBeDisabled();
    await expect(page.locator(".complete-button")).toHaveAttribute("data-completion-ready", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await expect(page).toHaveURL(/#review-retry$/);
    await reloadHydrated(page);
    await expect(page.locator("#review-notebook")).toBeFocused();
    await expect(book).toHaveJSProperty("open", true);
    await expect(items).toHaveCount(0);
    await book.locator(":scope > button").click();
    await book.locator("button").last().click();
    await expect(book).toHaveCount(0);
  });
}

test("review notebook opens the prerequisite after refresh and ignores formatting errors", async ({ page }) => {
  await gotoHydrated(page, route("transformer-from-zero", "vectors"));
  const pair = page.locator(".prediction-pair");
  await pair.locator(":scope > summary").click();
  const cases = pair.locator(".prediction-case input");
  const book = page.locator(".review-notebook");
  const app = pair.locator(".prediction-application");
  await cases.first().fill("?");
  await cases.last().fill("6");
  await cases.last().press("Enter");
  await expect(book).toHaveCount(0);
  async function solve() {
    await cases.first().fill("8");
    await cases.last().fill("6");
    await cases.last().press("Enter");
    await expect(app).toHaveCount(1);
  }
  await solve();
  await app.locator("summary").click();
  await app.getByRole("radio").first().check();
  await app.getByRole("textbox").fill("12");
  await app.getByRole("textbox").press("Enter");
  await app.getByRole("textbox").press("Enter");
  await reloadHydrated(page);
  await book.locator("summary").click();
  const retry = book.locator('[data-review="@apply"]');
  await expect(retry).toContainText("오답 1회");
  await retry.click();
  await expect(cases.first()).toBeFocused();
  await solve();
  await retry.click();
  await expect(app.getByRole("textbox")).toBeFocused();
  await page.getByRole("button", { name: "연습 진도 초기화" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /모든 연습 기록 지우기|Clear all practice records/ }).click();
  await expect(book).toHaveCount(0);
  await reloadHydrated(page);
  await expect(book).toHaveCount(0);
});

test("review notebook limits anonymous links to published chapters in this course", async ({ page }) => {
  await page.addInitScript(() => {
    const rows = ["transformer-from-zero/vectors", "transformer-from-zero/optimization", "linux-systems/shell-and-filesystem"]
      .map(chapterId => ({ chapterId, questionId: "@compare", version: 1, misses: 2, pending: true }));
    localStorage.setItem("rootorial-progress:reviews:v1", JSON.stringify(rows));
  });
  await gotoHydrated(page, "/curricula/transformer-from-zero");
  const links = page.locator(".review-notebook a");
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute("href", "/curricula/transformer-from-zero/chapters/vectors#review-notebook");
});

for (const locale of ["ko", "en"]) {
  test(`first lesson connects feedback and home notation to actual results · ${locale}`, async ({page}) => {
    await page.setViewportSize({width: 360, height: 800});
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const warmup = page.locator("#vector-first-action");
    for (const [value, ko, en] of [
      ["[5, 4]", "2를 더한", "adds 2"],
      ["[3, 2]", "처음 화살표", "original endpoint"],
      ["[6, 4]", "맞았어요", "Correct."],
    ]) {
      await warmup.getByRole("radio", {name: value}).check();
      await expect(warmup.getByRole("status")).toHaveCount(0);
      await warmup.getByRole("button").click();
      await expect(warmup.getByRole("status")).toContainText(locale === "ko" ? ko : en);
      await expect(warmup.getByRole("status")).toContainText("3 × 2 = 6");
      await expect(warmup.locator(".vector-shape-bridge")).toContainText("(2, 2)");
    }
    await expect(page.locator(".review-notebook")).toHaveCount(0);
    await gotoHydrated(page, route("linux-systems", "shell-and-filesystem") + "?lang=" + locale);
    await expect(page.locator(".linux-prompt-anatomy")).toContainText(locale === "ko" ? "홈 폴더" : "home folder");
    const input = page.locator(".linux-terminal-form input");
    const location = page.locator(".linux-terminal-toolbar .shell-location code");
    for (const [command, output] of [
      ["pwd", "/home/student"], ["cd /etc", ""], ["pwd", "/etc"], ["whoami", "student"],
      ["cd ~", ""], ["pwd", "/home/student"],
    ]) {
      await input.fill(command);
      await input.press("Enter");
      if (output) await expect(page.locator(".linux-terminal-entry").last().locator("pre")).toHaveText(output);
      if (command === "cd /etc") await expect(location).toHaveText(["/", "etc"]);
    }
    await expect(location).toHaveText(["/", "home", "student"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}

for (const locale of ["ko", "en"]) {
  test(`copy on write follows the actual writer and preserves the other byte · ${locale}`, async ({page}, info) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await gotoHydrated(page, route("linux-systems", "memory-and-virtual-addresses") + "?lang=" + locale);
    const lab = page.locator(".virtual-memory-lab");
    await lab.getByRole("button", { name: /^2\. COW/ }).click();
    await lab.getByRole("button", { name: /^(부모|Parent) PID 420/ }).click();
    await lab.getByRole("button", { name: "COW copy + resume", exact: true }).click();
    await lab.locator(".memory-run-access").click();
    await expect(lab.locator(".memory-live-feedback")).toContainText(locale === "ko" ? "부모 전용 프레임" : "private parent frame");
    const proof = lab.locator(".memory-isolation-proof");
    await expect(proof).toContainText("0x4018");
    await expect(proof.locator("span").first()).toContainText(/F7 · 41 → F12 · 99/);
    await expect(proof.locator("span").last()).toContainText(/F7 · 41 → F7 · 41/);
    await lab.locator(".lab-reset button").first().click();
    await expect(proof).not.toContainText("F12");
    await expect(lab.locator(".memory-write-question")).toHaveCount(0);
    await lab.getByRole("button", { name: /^2\. COW/ }).click();
    await expect(lab.locator(".memory-write-question")).toContainText("99");
    await lab.getByRole("spinbutton").fill("87");
    await expect(lab.locator(".memory-write-question")).toContainText("87");
    await lab.getByRole("button", { name: "COW copy + resume", exact: true }).click();
    await lab.locator(".memory-run-access").click();
    await expect(proof.locator("span").last()).toContainText("F7 · 41 → F12 · 87");
    const flow = lab.locator(".translation-route");
    await expect(flow).toHaveAttribute("data-outcome", "cow-copy");
    await expect(flow).toContainText("F7 → F12");
    await expect(flow).toContainText(/0xc018/i);
    await expect(flow).toContainText("byte = 87");
    for (const width of [320, 443, 782, 1440]) {
      await page.setViewportSize({width, height:900});
      const field = lab.locator('.memory-control-grid input:not([type=number])').first();
      const addressFit = await field.evaluate(input => [input.clientWidth, input.scrollWidth]);
      console.log("address fit", locale, width, addressFit);
      expect(addressFit[0]).toBeGreaterThanOrEqual(108);
      expect(addressFit[1]).toBeLessThanOrEqual(addressFit[0] + 1);
      const order = await lab.locator(".memory-control-grid").evaluate(grid =>
        Array.from(grid.querySelectorAll(":scope > label, :scope > .choice-field"))
          .map(el => Math.round(el.getBoundingClientRect().bottom)));
      expect(order).toEqual([...order].sort((a,b) => a-b));
      expect(await flow.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (locale === "ko") await flow.screenshot({path:info.outputPath("cow-" + width + ".png")});
    }
    await lab.getByRole("button", { name: "execute", exact:true }).press("Enter");
    await expect(flow).not.toHaveAttribute("data-outcome","cow-copy");
    await lab.getByRole("button", { name: "protection fault", exact:true }).press("Space");
    await lab.locator(".memory-run-access").press("Enter");
    await expect(flow).toHaveAttribute("data-outcome", "protection-fault");
    await expect(flow).toContainText(locale === "ko" ? "접근 차단" : "Blocked");
    await expect(lab.locator(".memory-write-question")).toHaveCount(0);
  });

  test(`seven checker records show their fingerprints alongside versions · ${locale}`, async ({page}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHydrated(page, `${route("infrastructure-design", "assemble-a-namespace-platform")}?lang=${locale}`);
    const checks = page.locator("#platform-checks");
    await checks.locator(".button-primary").click();
    const records = checks.locator(".platform-records li code");
    await expect(records).toHaveCount(7);
    for (const record of await records.all()) await expect(record).toHaveText(/^v[0-9]+ · fnv1a32:[0-9a-f]{8}$/);
    expect(await checks.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await checks.locator(".button-ghost").click();
    await expect(records).toHaveCount(0);
  });
}

for (const locale of ["ko", "en"]) {
  test(`XOR warm-up gives point-specific feedback without grading the lab · ${locale}`, async ({page}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await gotoHydrated(page, route("transformer-from-zero", "neural-networks") + "?lang=" + locale);
    await page.locator(".lesson-first-action").first().press("Enter");
    const lab = page.locator(".neural-xor-lab");
    const points = lab.locator(".xor-warmup");
    const point = (pair: string) => points.getByRole("button", { name: pair });
    await point("(1, 1)").press("Space");
    await expect(points.locator("p")).toContainText("(1, 1)");
    await point("(1, 1)").press("Space");
    await point("(0, 1)").press("Enter");
    await expect(points.locator("p")).toContainText(locale === "ko" ? "순서" : "reverse");
    await point("(1, 0)").click();
    await expect(points.locator("p")).toContainText(locale === "ko" ? "대각선" : "diagonally");
    await expect(lab.locator(".neural-prediction-step > button")).toBeDisabled();
    await lab.locator(".lab-reset button").first().click();
    await expect(points.locator('[aria-pressed=true]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

for (const locale of ["ko", "en"] as const) {
  test(`independent practice directs each mistake to its own choice · ${locale}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 320, height: 820 });
    const course = curricula.find(({ slug }) => slug === "transformer-from-zero");
    const chapters = course?.chapters[locale].filter(({ status }) => status === "available") ?? [];
    expect(chapters).toHaveLength(10);
    for (const chapter of chapters) {
      await test.step(chapter.slug, async () => {
        await gotoHydrated(page, route("transformer-from-zero", chapter.slug) + "?lang=" + locale);
        const deck = page.locator(".practice-deck");
        await deck.evaluate(el => {
          for (let p = el.parentElement; p; p = p.parentElement) {
            if (p instanceof HTMLDetailsElement) p.open = true;
          }
        });
        const tabs = deck.locator("[data-practice-complete]");
        await expect(tabs).toHaveCount(3);
        const positions: number[] = [];
        for (const tab of await tabs.all()) {
          await tab.click();
          // Try all combinations without reading a solution key. A retry should
          // focus exactly the fields that differ from the one passing submission.
          const runs = await deck.evaluate(async root => {
            const groups = [...root.querySelectorAll(".practice-learner-controls fieldset")];
            const choices = groups.map(group => [...group.querySelectorAll("button")]);
            const combinations = choices.reduce<number[][]>((rows, options) =>
              rows.flatMap(row => options.map((_, index) => [...row, index])), [[]]);
            const run = root.querySelector<HTMLButtonElement>(".practice-workspace .button-primary");
            if (!run || !groups.length) throw new Error("Missing practice controls");
            const results = [];
            for (const picks of combinations) {
              picks.forEach((pick, index) => { choices[index][pick].click(); });
              await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
              if (run.disabled) throw new Error("Cannot run a complete selection");
              run.click();
              await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
              const result = root.querySelector(".practice-result");
              if (!result?.querySelector("article")) throw new Error("Missing practice result");
              const targets = [...result.querySelectorAll<HTMLButtonElement>(".practice-retry")].map(button => {
                button.click();
                return choices.findIndex((options, i) => options[picks[i]] === document.activeElement);
              });
              const identical = [...result.querySelectorAll("article.is-failed")].some(card => {
                const [expected, actual] = card.querySelectorAll("dd");
                return expected.textContent === actual.textContent;
              });
              results.push({ picks, targets, identical, passed: result.classList.contains("is-passed") });
            }
            return results;
          });
          const passed = runs.filter(run => run.passed);
          expect(passed).toHaveLength(1);
          const correct = passed[0].picks;
          positions.push(...correct);
          for (const run of runs) {
            const changes = run.picks.flatMap((pick, i) => pick === correct[i] ? [] : [i]);
            expect(run.identical, JSON.stringify(run.picks)).toBe(false);
            expect(run.targets, JSON.stringify(run.picks)).toEqual(changes);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        }
        // A learner who always picks the same position should miss at least half the inputs.
        for (const position of new Set(positions)) {
          expect(positions.filter(i => i === position).length).toBeLessThanOrEqual(positions.length / 2);
        }
      });
    }
  });
}

for (const locale of ["ko", "en"]) {
  test(`a core answer chosen after opening the explanation stays in the review notebook · ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await gotoHydrated(page, route("transformer-from-zero", "vectors") + "?lang=" + locale);
    const quiz = page.locator('[data-check-purpose="core"]');
    const book = page.locator(".review-notebook");
    const items = book.locator("[data-review]");
    const submit = quiz.locator('button[type="submit"]');
    const orientation = quiz.locator('[data-question-id="orientation"]');
    const normalization = quiz.locator('[data-question-id="normalization"]');
    for (const [i, value] of ["flat", "zero", "2-4-8", "shape-kept", "zero"].entries()) {
      await quiz.locator("fieldset").nth(i).locator(`[data-option-value="${value}"]`).click();
    }
    await submit.click();
    await expect(items).toHaveCount(2);

    // Orientation: open the worked answer, then pick it.
    await orientation.locator(".concept-feedback-incorrect summary", { hasText: locale === "ko" ? "정답과 풀이 보기" : "Show answer and explanation" }).click();
    await orientation.locator('[data-option-value="row-column"]').click();
    // Normalization: fix it from the hint alone.
    await normalization.locator('[data-option-value="undefined"]').click();
    await submit.click();
    const header = (question: typeof orientation) => question.locator(".concept-feedback-correct .concept-feedback-header strong");
    await expect(header(orientation)).toHaveText(locale === "ko" ? "풀이를 본 뒤 맞혔습니다" : "Correct after viewing the answer");
    await expect(orientation.locator(".concept-feedback-correct")).toContainText(
      locale === "ko" ? "오답 노트에 남겨 두었습니다" : "kept in your review notebook");
    await expect(header(normalization)).not.toHaveText(locale === "ko" ? "풀이를 본 뒤 맞혔습니다" : "Correct after viewing the answer");
    await expect(normalization.locator(".concept-feedback-correct")).not.toContainText(
      locale === "ko" ? "오답 노트에 남겨 두었습니다" : "kept in your review notebook");
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute("data-review", "orientation");
    if (locale === "en") await expect(quiz).not.toContainText(/[가-힣]/);

    // A notebook retry without the answer on screen clears it.
    if (!await book.evaluate(el => (el as HTMLDetailsElement).open)) await book.locator("summary").first().click();
    await items.first().click();
    const form = page.locator("#review-retry");
    await form.locator('[value="row-column"]').check();
    await form.locator('[type="submit"]').click();
    await expect(form.locator('[data-correct="true"]')).toBeVisible();
    await expect(items).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}

test("Start then Tab reaches a Linux learning control ahead of reset", async ({ page, browserName }, info) => {
  await page.setViewportSize({ width: 443, height: 840 });
  const course = curricula.find(course => course.slug === "linux-systems");
  if (!course) throw new Error("Missing Linux course");
  for (const {slug} of course.chapters.en.slice(0, 8)) {
    await gotoHydrated(page, route("linux-systems", slug) + "?lang=en");
    const start = page.locator(".lesson-first-action");
    const href = await start.getAttribute("href");
    if (!href) throw new Error("Missing lab target");
    const lab = page.locator(href);
    await start.click();
    await expect(lab).toBeFocused();
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    console.log(slug, await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 115)));
    const first = lab.locator("button:enabled, input:enabled, summary, a[href]").first();
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport({ratio:1});
    await expect(first).not.toHaveAccessibleName(/reset/i);
    await expect(page.locator(".article-toc a[aria-current=location]")).toHaveAttribute("href", href);
    await expect(lab.locator(".lab-reset button, .shell-reset")).toHaveJSProperty("tabIndex", 0);
    await page.screenshot({path: info.outputPath(slug + ".png")});
  }
});

test("reshape prediction, recoverable size failure and inferred columns at responsive widths", async ({ page }, info) => {
  await gotoHydrated(page, route("transformer-from-zero", "vectors"));
  const deck = page.locator(".vectors-practice-deck");
  await page.locator("details.optional-learning-section").filter({has:deck}).locator(":scope > summary").click();
  const run = deck.locator(".practice-actions .button-primary");
  const options = deck.locator('[data-control-id="prediction"] button');
  const choose = (value:string) => deck.locator('[data-choice-value="' + value + '"]').press("Space");
  for (const width of [320,344,390,443,687,1440]) {
    await page.setViewportSize({ width, height: 900 });
    await deck.locator(".practice-actions .button-secondary").press("Enter");
    await expect(run).toBeDisabled();
    await expect(deck.locator(".reshape-next")).toContainText("먼저");
    await choose("four-columns-both");
    await choose("4");
    const [context, controls] = await deck.locator(".practice-support-code,.practice-learner-controls").evaluateAll(elements => elements.map(item => item.getBoundingClientRect()));
    expect.soft(width < 800 ? controls.top >= context.bottom : context.top === controls.top).toBe(true);
    expect.soft(await options.evaluateAll(items => items.every(item => item.clientWidth > 170 && item.clientHeight >= 44))).toBe(true);
    await options.first().scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath("reshape-" + width + ".png")});
    await run.press("Enter");
    await expect(deck.locator(".practice-result.is-failed")).toBeVisible();
    await expect(deck.locator(".reshape-preview")).toContainText("ShapeError");
    await deck.locator(".practice-retry").first().press("Enter");
    await expect(deck.locator(".practice-learner-controls button:focus")).toHaveCount(1);
    await choose("adapts-both");
    await choose("-1");
    await run.press("Enter");
    await expect(deck.locator(".practice-result.is-passed")).toBeVisible();
    await expect(deck.locator(".reshape-preview [data-fit=true]")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});
