import { expect, test } from "@playwright/test";
import { curricula } from "../src/data/curriculum";

const origin = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const courses = curricula.flatMap(course => course.chapters.ko.filter(chapter => chapter.status === "available")
  .map(chapter => [course.slug, chapter.slug]));
test.use({ reducedMotion:"reduce" });

for (const [course, chapter] of courses) {
  test(`first lab at article and phone widths · ${chapter}`, async ({page,browserName}, info) => {
    const issues: string[] = [];
    page.on("pageerror", error => issues.push(error.message));
    await page.goto(origin + "/admin/preview/curricula/" + course + "/chapters/" + chapter);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated","true",{timeout:30000});
    const start = page.locator(".lesson-first-action").first();
    const id = await start.getAttribute("href");
    if (!id?.startsWith("#")) throw new Error("Missing lab anchor");
    const region = page.locator(id);

    for (const width of [390, 320, 493, 782, 1440]) {
      await page.setViewportSize({width, height:width === 390 ? 844 : 900});
      await start.press("Enter");
      await expect(region).toBeFocused();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const entry = await region.evaluate(root => ({
        top:root.getBoundingClientRect().top,
        margin:parseFloat(getComputedStyle(root).scrollMarginTop),
      }));
      if (course === "infrastructure-design") {
        const first = region.locator("button:enabled").first();
        await expect.soft(first).toBeInViewport({ratio:1});
        // Safari can retain a row's previous height after a width change.
        // A badge or arrow can overlap text without overflowing the page.
        const switches = region.locator(".infrastructure-state-switch");
        expect.soft(await switches.evaluateAll(buttons => buttons.every(button => {
          const box = button.getBoundingClientRect();
          const badge = button.querySelector("b")?.getBoundingClientRect();
          return !badge || (badge.top >= box.top - 1 && badge.bottom <= box.bottom + 1
            && badge.left >= box.left - 1 && badge.right <= box.right + 1);
        }))).toBe(true);
        if (chapter === "network-policy-and-firewalls" && width <= 782) {
          const parts = page.locator(".network-policy-map > :is(article, svg)");
          await expect(parts).toHaveCount(5);
          const boxes = await parts.evaluateAll(elements => elements.map(el => el.getBoundingClientRect()));
          expect.soft(boxes.every((rect, i) => !i || rect.top >= boxes[i - 1].bottom - 1)).toBe(true);
        }
        if (width === 390) {
          console.log("anchor", chapter, await region.boundingBox(), await first.boundingBox());
          await page.screenshot({path:info.outputPath(chapter + "-entry.jpg"), quality:80});
        }
      }
      // Safari's default Tab navigation skips button-only labs. Exercise it
      // separately from the macOS shortcut that enables all controls.
      await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" && width === 782 ? "Alt+Tab" : "Tab");
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const result = await region.evaluate(root => {
        const focus = document.activeElement;
        const rect = (focus?.closest("label") ?? focus)?.getBoundingClientRect();
        const buttons = Array.from(root.querySelectorAll("button")).filter(b => b.getClientRects().length);
        const clipping = buttons.filter(b => b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflowX === "hidden");
        return {
          width:innerWidth, viewport:visualViewport?.width, scale:visualViewport?.scale, dpr:devicePixelRatio,
          region:root.getBoundingClientRect().width, id:root.id, panel:(root.querySelector(".interactive-lab, .executable-figure, .linux-sim-terminal") ?? focus?.closest(".interactive-lab, .practice-start, .executable-figure") ?? root).getBoundingClientRect().width,
          target:rect && [rect.width,rect.height].map(Math.round), top:Math.round(root.getBoundingClientRect().top), overflow:document.documentElement.scrollWidth - innerWidth,
          focusInside:root !== focus && root.contains(focus), focus:(focus?.getAttribute("aria-label") || focus?.textContent || focus?.tagName)?.slice(0,50),
          visible:rect && rect.top < innerHeight && rect.bottom > 0,
          clipped:clipping.map(item => item.textContent?.trim().slice(0,40)).slice(0,4),
        };
      });
      console.log(chapter, JSON.stringify({...result, entry}));
      expect.soft(result.overflow).toBeLessThanOrEqual(1);
      expect.soft(result.clipped).toEqual([]);
      expect.soft(result.focusInside).toBe(true);
      expect.soft(result.visible).toBe(true);
      expect.soft(result.focus).not.toMatch(/^(처음 상태로|Reset state|전체 초기화|실습 초기화|실습 전체 초기화|Reset lab)/);
      if ([320,390,782,1440].includes(width)) await page.screenshot({path:info.outputPath(chapter + "-" + width + ".jpg"), quality:80});
    }
    expect(issues).toEqual([]);
  });
}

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
