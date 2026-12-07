import { expect, test } from "@playwright/test";
import { kernelLabs } from "../src/features/linux-runtime/kernel-labs";

// Run with playwright.cross-browser.config.ts: WebKit (iPhone, iPad), Firefox and Chrome on a phone.
// Chapters are read through the local content preview, which renders unpublished chapters the same
// way the public route does.

const chapters = [
  "transformer-from-zero/chapters/vectors",
  "transformer-from-zero/chapters/attention",
  "linux-systems/chapters/boot-to-shell",
  "linux-networking/chapters/routes-and-packet-paths",
  "infrastructure-design/chapters/egress-nat-and-conntrack",
  "infrastructure-design/chapters/network-policy-and-firewalls",
  "infrastructure-design/chapters/service-discovery-and-load-balancing",
] as const;

for (const chapter of chapters) {
  test(`${chapter} renders without errors or sideways scrolling`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // The preview runs React's development build, which reports list children without keys.
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().includes('unique "key"')) errors.push(message.text().split("\n")[0]);
    });
    await page.goto(`/admin/preview/curricula/${chapter}?lang=en`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main, article").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "page wider than the screen").toBeLessThanOrEqual(1);
    await expect(page.locator(".chapter-bottom-nav").first()).toBeAttached();
    expect(errors, "uncaught page errors").toEqual([]);
  });
}

test("the real-kernel lab either boots or explains why it cannot", async ({ page }, testInfo) => {
  const id = "routes-and-packet-paths";
  await page.goto(`/admin/preview/curricula/linux-networking/chapters/${id}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
  const lab = page.locator(`[data-lab="${id}"]`);
  await lab.scrollIntoViewIfNeeded();

  const jspi = await page.evaluate(() => typeof WebAssembly !== "undefined" && "Suspending" in WebAssembly);
  testInfo.annotations.push({ type: "jspi", description: String(jspi) });
  // Shown in the CI log: which engines can run the kernel today.
  console.log(`[${testInfo.project.name}] JSPI ${jspi ? "available: booting the kernel" : "missing: expecting the explanation and the fallback"}`);

  if (!jspi) {
    // No kernel can run here. The learner must be told so, offered the browser model instead, and
    // never shown a start button that does nothing.
    const alert = lab.getByRole("alert");
    await expect(alert).toContainText("JSPI");
    await expect(alert.getByRole("link")).toHaveAttribute("href", "#incidents");
    await expect(lab.getByRole("button", { name: "Start Linux boot" })).toBeDisabled();
    return;
  }

  await lab.getByRole("button", { name: "Start Linux boot" }).click();
  await expect(lab.locator(".linux-runtime-state")).toContainText("Shell ready", { timeout: 90_000 });
  const step = kernelLabs[id].steps[1];
  const output = lab.locator(".kernel-terminal-output");
  const before = (await output.textContent() ?? "").length;
  await lab.getByRole("button", { name: `Run 2: ${step.command}`, exact: true }).click();
  await expect.poll(async () => (await output.textContent() ?? "").slice(before), { timeout: 20_000 }).toMatch(step.expect as RegExp);
});

test("on a browser without JSPI the lab explains itself and offers the model instead", async ({ page }) => {
  // Every engine in this suite has JSPI today, so remove it to check what older browsers get.
  await page.addInitScript(() => {
    Reflect.deleteProperty(WebAssembly, "Suspending");
  });
  const id = "routes-and-packet-paths";
  await page.goto(`/admin/preview/curricula/linux-networking/chapters/${id}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
  const lab = page.locator(`[data-lab="${id}"]`);
  await lab.scrollIntoViewIfNeeded();
  const alert = lab.getByRole("alert");
  await expect(alert).toContainText("JSPI");
  await expect(alert.getByRole("link")).toHaveAttribute("href", "#incidents");
  await expect(lab.getByRole("button", { name: "Start Linux boot" })).toBeDisabled();
  // The required activities of the chapter remain usable.
  await expect(page.locator("#incidents")).toBeVisible();
});
