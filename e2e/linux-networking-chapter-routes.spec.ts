import { expect, test, type Page } from "@playwright/test";
import { previewAddress, signInAsAdminIfConfigured } from "./helpers";

const previewBase = previewAddress("/admin/preview/curricula/linux-networking/chapters");

const chapters = [
  {
    slug: "subnets-neighbors-and-gateways",
    title: "Subnets, Neighbors, and Gateways",
    testId: "subnet-path-figure",
    prediction: "Which address should ARP resolve when sending to 203.0.113.20?",
    wrongValue: "remote",
    correctValue: "gateway",
    wrongFeedback: "The remote address is not on this link.",
    correctFeedback: "Prediction confirmed. Execute each state in order.",
    secondStep: "02 Same link: ARP",
  },
  {
    slug: "routes-and-packet-paths",
    title: "Routes and Packet Paths",
    testId: "routes-and-packet-paths-figure",
    prediction: "What decides the path for a destination first?",
    wrongValue: "neighbor",
    correctValue: "route",
    wrongFeedback: "Which field distinguishes matching entries in the routing table?",
    correctFeedback: "Prediction confirmed. Execute the evidence in order.",
    secondStep: "02 Longest prefix",
  },
  {
    slug: "sockets-ports-and-tcp",
    title: "Sockets, Ports, and TCP",
    testId: "sockets-ports-and-tcp-figure",
    prediction: "What is the final proof that the application read the bytes?",
    wrongValue: "ack",
    correctValue: "recv",
    wrongFeedback: "LISTEN shows a waiting socket and ACK shows kernel receipt. Which call reports bytes read by the application?",
    correctFeedback: "Prediction confirmed. Execute the evidence in order.",
    secondStep: "02 Connect",
  },
  {
    slug: "dns-and-service-reachability",
    title: "DNS and Service Reachability",
    testId: "dns-and-service-reachability-figure",
    prediction: "Which boundary follows a DNS answer in service verification?",
    wrongValue: "healthy",
    correctValue: "connect",
    wrongFeedback: "The name has resolved. How can you test access to the service at that address?",
    correctFeedback: "Prediction confirmed. Execute the evidence in order.",
    secondStep: "02 DNS answer",
  },
  {
    slug: "diagnose-a-linux-network",
    title: "Diagnose a Linux Network",
    testId: "diagnose-a-linux-network-figure",
    prediction: "What should be fixed before running diagnostic commands?",
    wrongValue: "restart",
    correctValue: "scope",
    wrongFeedback: "Can one log line or a restart identify which request failed on which host?",
    correctFeedback: "Prediction confirmed. Execute the evidence in order.",
    secondStep: "02 Route and neighbor",
  },
] as const;

async function signInAsAdmin(page: Page) {
  await signInAsAdminIfConfigured(page);
}

function watchConsoleErrors(page: Page) {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return consoleErrors;
}

async function openChapter(page: Page, chapter: (typeof chapters)[number]) {
  const response = await page.goto(`${previewBase}/${chapter.slug}?lang=en`);
  expect(response?.status()).toBe(200);
  // A click that lands before hydration is lost; wait until the page reports it is interactive.
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByText("Loading chapter…", { exact: true })).toHaveCount(0);
  await expect(page.locator(".lesson-article").getByRole("heading", {
    name: chapter.title,
    exact: true,
  })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
  await expect(page.locator("select")).toHaveCount(0);
}

test("opens every advanced Linux Networking route and exposes immediate prediction feedback", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 1280, height: 720 });

  for (const chapter of chapters) {
    await test.step(chapter.slug, async () => {
      await openChapter(page, chapter);
      const figure = page.getByTestId(chapter.testId);
      await expect(figure).toHaveAttribute("data-mastered", "false");

      const prediction = figure.getByRole("group", { name: chapter.prediction });
      if (chapter.testId === "subnet-path-figure") {
        await expect(figure).toContainText("0 / 6 states observed");
        await prediction.locator('[data-choice-value="dns"]').click();
        await expect(figure).toContainText("DNS translates a name");
        await expect(figure).toContainText("0 / 6 states observed");
      }
      await prediction.locator(`button[data-choice-value="${chapter.wrongValue}"]`).click();
      await expect(figure.getByText(chapter.wrongFeedback, { exact: false })).toBeVisible();

      const correctAnswer = prediction.locator(
        `button[data-choice-value="${chapter.correctValue}"]`,
      );
      await correctAnswer.focus();
      await correctAnswer.press("Enter");
      await expect(correctAnswer).toHaveAttribute("aria-pressed", "true");
      await expect(figure.getByText(chapter.correctFeedback, { exact: true })).toBeVisible();
      await expect(figure.getByRole("button", {
        name: chapter.secondStep,
        exact: true,
      })).toBeEnabled();

      if (chapter.testId === "subnet-path-figure") {
        await expect(figure).toContainText("1 / 6 states observed");
        const steps = figure.locator(".subnet-command-rail button:not(.subnet-reset)");
        const comparison = figure.locator(".evidence-pair");
        await expect(comparison).toHaveCount(0);
        for (let i = 1; i < 6; i++) await steps.nth(i).click();
        await expect(figure).toHaveAttribute("data-mastered", "false");
        await figure.locator(".evidence-jump").press("Enter");
        await expect(figure.locator(".evidence-target")).toBeFocused();
        const fields = comparison.getByRole("textbox");
        const submit = comparison.locator('[type="submit"]');
        await fields.first().fill("10.20.0.44");
        await fields.last().fill("203.0.113.20");
        await submit.click();
        await expect(comparison.getByRole("status")).toContainText("NEXT-HOP IP");
        await expect(figure).toHaveAttribute("data-mastered", "false");
        await comparison.getByRole("button", { name: "Retry missed answers" }).click();
        await expect(fields.first()).toHaveValue("10.20.0.44");
        await expect(fields.last()).toBeFocused();
        await fields.last().fill("10.20.0.1");
        await submit.click();
        await expect(figure).toHaveAttribute("data-mastered", "true");
        await prediction.locator('[data-choice-value="remote"]').click();
        await expect(comparison).toHaveCount(0);
        await correctAnswer.click();
        await expect(fields.first()).toHaveValue("");
        await expect(figure).toHaveAttribute("data-mastered", "false");
        await figure.locator(".subnet-reset").click();
        await expect(comparison).toHaveCount(0);
        await expect(figure).toContainText("0 / 6 states observed");
      }
      await expect(page.locator(".network-view-completion-checklist")).toContainText(
        /All executable states|Six path states/,
      );
    });
  }

  expect(consoleErrors).toEqual([]);
});

test("keeps every advanced Linux Networking route usable at 390x844", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors = watchConsoleErrors(page);
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const chapter of chapters) {
    await test.step(chapter.slug, async () => {
      await openChapter(page, chapter);
      expect(await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )).toBeLessThanOrEqual(1);

      const coreTargets = page.locator(
        ".lesson-article button:visible:not(:disabled), .lesson-article a[href]:visible",
      );
      const undersizedTargets = await coreTargets.evaluateAll((elements) => elements
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            label: element.getAttribute("aria-label") || element.textContent?.trim() || element.tagName,
            width: rect.width,
            height: rect.height,
          };
        })
        .filter(({ width, height }) => width < 44 || height < 44));
      expect(undersizedTargets, `${chapter.slug} has targets smaller than 44px`).toEqual([]);
    });
  }

  expect(consoleErrors).toEqual([]);
});

test("diagnosis requires interpreting the client port and invalidates a changed answer", async ({ page }) => {
  await signInAsAdmin(page);
  await openChapter(page, chapters[4]);
  const figure = page.getByTestId("diagnose-a-linux-network-figure");
  await figure.locator('[data-choice-value="scope"]').click();
  const steps = figure.locator(".advanced-command-rail button:not(.advanced-reset)");
  for (let index = 1; index < 6; index++) await steps.nth(index).click();
  const task = figure.locator(".network-output-check");
  const input = task.locator("input");
  await input.fill("8080");
  await input.press("Enter");
  await expect(task.getByRole("status")).toContainText("first SYN");
  await expect(figure).toHaveAttribute("data-mastered", "false");
  await steps.nth(2).click();
  await expect(figure.locator(".advanced-terminal")).toContainText("10.20.0.2.49152");
  await input.fill("49152");
  await input.press("Enter");
  await expect(figure).toHaveAttribute("data-mastered", "true");
  await input.fill("8080");
  await expect(figure).toHaveAttribute("data-mastered", "false");
  await figure.locator(".advanced-reset").click();
  await expect(task).toHaveCount(0);
});
