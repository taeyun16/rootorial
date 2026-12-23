import { expect, test } from "@playwright/test";
import { curricula } from "../src/data/curriculum";
const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const targets = [
  ["boot-to-shell", "real-kernel"], ["processes-and-signals", "incidents"],
  ["users-and-permissions", "real-linux"], ["memory-and-virtual-addresses", "real-linux"],
  ["storage-and-filesystems", "real-linux"], ["networking-from-a-packet", "real-linux"],
  ["assemble-a-tiny-linux", "real-linux"],
];
const url = (chapter: string, id: string) => `${preview}/admin/preview/curricula/linux-systems/chapters/${chapter}?lang=en#${id}`;
const distance = (node: HTMLElement) => Math.abs(node.getBoundingClientRect().top - (parseFloat(getComputedStyle(node).scrollMarginTop) || 0));
for (const width of [360, 390, 1440]) {
  for (const [chapter, id] of targets) {
    test(`initial ${chapter} fragment settles and receives focus at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url(chapter, id));
      const target = page.locator(`#${id}`);
      await expect(target).toBeFocused();
      await expect.poll(() => target.evaluate(distance)).toBeLessThanOrEqual(2);
      await expect(page.getByRole("button", { name: /Complete this chapter/ })).toBeDisabled();
    });
  }
  test(`initial fragment follows late layout once and stops after user scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(url("boot-to-shell", "real-kernel"));
    const target = page.locator("#real-kernel");
    await expect(target).toBeFocused();
    await expect.poll(() => target.evaluate(distance)).toBeLessThanOrEqual(2);
    await page.evaluate(() => {
      const spacer = document.createElement("div"); spacer.id = "late-layout-fixture"; spacer.style.height = "500px";
      const parent = document.querySelector<HTMLElement>(".continuous-chapter-frame")!;
      parent.insertBefore(spacer, parent.firstChild);
    });
    await expect.poll(() => target.evaluate(distance)).toBeLessThanOrEqual(2);
    await page.mouse.move(width / 2, 700);
    await page.mouse.wheel(0, 250);
    await expect.poll(() => target.evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(0);
    await page.evaluate(() => { document.getElementById("late-layout-fixture")!.style.height = "900px"; });
    await page.waitForTimeout(400);
    // Native scroll anchoring may adjust scrollY to preserve the reading position.
    // The initial-fragment helper must never bring the target back to its margin.
    expect(await target.evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(0);
  });
}
test("a direct optional section opens before its initial fragment is focused", async ({ page }) => {
  await page.goto(`${preview}/admin/preview/curricula/transformer-from-zero/chapters/optimization?lang=en#debug`);
  const target = page.locator("#debug");
  await expect(target).toBeFocused();
  await expect(target.locator("xpath=ancestor::details")).toHaveJSProperty("open", true);
});

const fragmentOverrides: Record<string, [string, string]> = {
  optimization: ["debug", "debug"],
  "mini-transformer": ["mini-transformer-lab", "mini-transformer-lab"],
  "egress-nat-and-conntrack": ["nat-workbench", "nat-lab"],
  "availability-and-failure-domains": ["zone-placement", "lab"],
  "assemble-a-namespace-platform": ["platform-checks", "namespace-platform-lab"],
};
const directChapters = curricula
  .filter(course => ["transformer-from-zero","infrastructure-design"].includes(course.slug))
  .flatMap(course => course.chapters.ko.filter(chapter => chapter.status === "available")
    .map(chapter => [course.slug, chapter.slug, ...(fragmentOverrides[chapter.slug] ?? ["check","check"])]));

for (const width of [320, 390, 1440]) {
  for (const lang of ["ko", "en"]) {
    test("direct lesson links select the correct visible TOC entry · " + lang + " · " + width, async ({page}) => {
      await page.setViewportSize({width,height:844});
      test.setTimeout(150_000);
      expect(directChapters).toHaveLength(18);
      for (const [course, slug, id, section] of directChapters) {
        await test.step(slug, async () => {
          await page.goto(preview + "/admin/preview/curricula/" + course + "/chapters/" + slug + "?lang=" + lang + "#" + id);
          const active = page.locator(".article-toc a[aria-current=location]");
          await expect(page.locator("#" + id)).toBeFocused({timeout:30000});
          await page.evaluate(() => document.fonts.ready);
          await expect(active).toHaveAttribute("href","#" + section);
          await expect(active).toBeInViewport();
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          expect(await active.getAttribute("href")).toBe("#" + section);
        });
      }
    });
  }
}

for (const lang of ["ko","en"]) {
  test("system lab headings clear both sticky bars · " + lang, async ({page, browserName}) => {
    test.setTimeout(90_000);
    for (const [slug] of targets) {
      await page.setViewportSize({width:320,height:768});
      await page.goto(preview + "/admin/preview/curricula/linux-systems/chapters/" + slug + "?lang=" + lang);
      await expect(page.locator("html")).toHaveAttribute("data-hydrated","true",{timeout:30000});
      const start = page.locator(".lesson-first-action");
      const id = await start.getAttribute("href");
      if (!id) throw new Error("missing Start");
      const title = page.locator(id).locator(".interactive-lab-header h3").first();
      for (const width of [320,390,443]) {
        await page.setViewportSize({width,height:768});
        await start.press("Enter");
        await expect(page.locator(id)).toBeFocused();
        await expect(title).toBeInViewport({ratio:1});
        await expect.poll(() => title.evaluate(el => {
          const rect = el.getBoundingClientRect();
          const toc = document.querySelector(".article-toc");
          if (!toc) throw new Error("missing horizontal contents");
          return rect.top - toc.getBoundingClientRect().bottom;
        })).toBeGreaterThanOrEqual(0);
        await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
        const first = page.locator(id).locator("button:enabled, input:enabled, summary, a[href]").first();
        await expect(first).toBeFocused();
        await expect(first).toBeInViewport({ratio:1});
        await expect(first).not.toHaveAccessibleName(/reset|초기화/i);
      }
    }
  });
}

for (const lang of ["ko", "en"]) {
  test("TCP state and application acceptance use separate evidence · " + lang, async ({page}) => {
    for (const [slug, fragment, expected] of [
      ["networking-from-a-packet","transfer", lang === "ko" ? "TCP 연결 상태는 ss -tn으로, accept 완료와 파일 읽기, send는 reportd" : "TCP state with ss -tn and confirm accept, read and send in the reportd event log"],
      ["assemble-a-tiny-linux","evidence", lang === "ko" ? "accept 완료는 reportd 이벤트에서 별도로 확인" : "Verify accept separately in reportd events"]
    ]) {
      await page.goto(preview + "/admin/preview/curricula/linux-systems/chapters/" + slug + "?lang=" + lang + "#" + fragment);
      await expect(page.locator("#" + fragment)).toBeFocused({timeout:30000});
      await expect(page.locator("#" + fragment)).toContainText(expected);
    }
  });
}
