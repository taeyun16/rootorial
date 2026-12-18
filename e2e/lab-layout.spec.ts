import { expect, test } from "@playwright/test";
import { curricula } from "../src/data/curriculum";

const origin = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const courses = curricula.flatMap(course => course.chapters.ko.filter(chapter => chapter.status === "available")
  .map(chapter => [course.slug, chapter.slug]));
test.use({ reducedMotion:"reduce" });

for (const lang of ["ko", "en"]) {
  test(`interact with every opening experiment · ${lang}`, async ({page}) => {
    test.setTimeout(240_000);
    await page.setViewportSize({width: 320, height: 830});
    for (const [course, chapter] of courses) {
      await page.goto(`${origin}/admin/preview/curricula/${course}/chapters/${chapter}?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      if (chapter === "shell-and-filesystem") {
        await page.locator(".shell-task-guide button").press("Enter");
        const input = page.locator(".linux-terminal-form input");
        await expect(input).toHaveValue("pwd");
        await input.press("Enter");
        await expect(page.locator(".linux-terminal-entry pre")).toHaveText("/home/student");
        continue;
      }
      const example = page.locator(".lesson-hero .chapter-example");
      const status = example.getByRole("status");
      const kind = await example.getAttribute("data-example");
      const model = example.locator(".primer-model");
      const before = await model.innerHTML();
      const original = await status.textContent() ?? "";
      const checkbox = example.getByRole("checkbox").first();
      const scale = example.getByRole("slider");
      const choices = example.locator(".primer-options button");
      const change = example.locator(".primer-change");
      const rows = example.locator(".primer-lookup button");
      switch (kind) {
        case "vector": case "loss": case "batch": case "segments":
          await scale.press("ArrowLeft");
          break;
        case "permissions": case "xor": case "memory": case "mask": case "skip": case "zones":
          await checkbox.press("Space");
          break;
        case "receive": case "balancer": case "sequence": case "queue":
          await change.press("Enter");
          break;
        case "lookup":
          await rows.last().press("Enter");
          break;
        default:
          await choices.last().press("Enter");
      }
      await expect(status).not.toHaveText(original);
      expect(await model.innerHTML(), chapter).not.toEqual(before);
      expect(await example.evaluate(root => {
        const svg = root.querySelector("svg")?.getBoundingClientRect();
        return (!svg || [...root.querySelectorAll("svg text")].every(text => {
          const rect = text.getBoundingClientRect();
          return rect.left >= svg.left - 1 && rect.right <= svg.right + 1;
        })) && root.scrollWidth <= root.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
      }), chapter).toBe(true);
      if (kind === "journey") {
        const trace = example.locator(".primer-follow button");
        await trace.press("Space");
        await expect(example.locator(".primer-nodes button").first()).toHaveAttribute("data-phase", "active");
        await trace.press("Space");
        await expect(example.locator(".primer-nodes button").nth(1)).toHaveAttribute("aria-pressed","true");
      }
      if (kind === "permissions") {
        await expect(model.locator("code")).toHaveText("Hello!");
        await example.getByRole("checkbox").last().press("Space");
        await expect(model.locator("code")).toHaveText("Permission denied");
      }
      if (kind === "receive") {
        await expect(model.locator("[data-read=true]").first()).toHaveText("H");
        for (let n = 1; n < 5; n++) await change.press("Space");
        await expect(change).toBeDisabled();
        await expect(model.locator("[data-read=false]:empty")).toHaveCount(5);
      }
      if (kind === "balancer") {
        await checkbox.press("Space");
        await change.press("Enter");
        await change.press("Enter");
        await expect(model.locator("b")).toHaveText(["1", "2"]);
      }
      if (kind === "mask") await expect(example.locator("[data-blocked=true]")).toHaveCount(0);
      if (kind === "lookup") await expect(status).toContainText("dog → [1, 4]");
      if (kind === "vector") await expect(status).toContainText("[1, 0.5]");
      if (kind === "zones") {
        await expect(status).toContainText("0 / 3");
        await example.locator(".primer-zones button").first().press("Space");
        await expect(status).toContainText("1 / 3");
      }
      if (kind === "queue") {
        await expect(model.locator("b").first()).toHaveText("20");
        await scale.press("Home");
        await change.press("Enter");
        await expect(model.locator("b").first()).toHaveText("0");
      }
    }
  });
}

test("drag the vector tip and find the lowest point on the loss curve", async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  for (const [chapter, start, end, result] of [
    ["vectors", [140, 152], [240, 102], "[4, 2]"],
    ["optimization", [90, 130], [190, 202], "(3 − 3)² = 0"],
  ] as const) {
    await page.goto(`${origin}/admin/preview/curricula/transformer-from-zero/chapters/${chapter}`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const graph = page.locator(".primer-graph");
    await page.evaluate(() => document.fonts.ready);
    await graph.evaluate(node => node.scrollIntoView({block:"center", behavior:"instant"}));
    const box = await graph.boundingBox();
    if (!box) throw new Error("The opening graph was not rendered");
    const move = ([x, y]: readonly [number, number]) =>
      page.mouse.move(box.x + box.width * x / 380, box.y + box.height * y / 242, {steps: 6});
    await move(start);
    await page.mouse.down();
    await move(end);
    await page.mouse.up();
    await expect(page.locator(".primer-reading b")).toHaveText(result);
  }
});

test("a late page shift keeps the selected lab visible until the reader scrolls", async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(origin + "/admin/preview/curricula/infrastructure-design/chapters/service-discovery-and-load-balancing");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".lesson-first-action").press("Enter");
  const lab = page.locator("#service-settings");
  await expect(lab).toBeFocused();
  await expect(lab).toBeInViewport();
  const shift = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.scrollTo({top: 0, behavior: "instant"});
  });
  await shift();
  await expect(lab).toBeInViewport();
  await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", {deltaY: -120})));
  await shift();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(lab).not.toBeInViewport();
});
