import { expect, test } from "@playwright/test";

for (const lang of ["ko", "en"]) {
  const ko = lang === "ko";
  test(`shell examples fill only and typos preserve progress · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: ko ? 390 : 320, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/curricula/linux-systems/chapters/shell-and-filesystem?lang=" + lang);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    await page.locator(".lesson-first-action").first().press("Enter");
    const input = page.locator(".linux-terminal-form input");
    const guide = page.locator(".shell-task-guide");
    const entries = page.locator(".linux-terminal-entry");
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(input).toHaveCSS("font-size", "16px");
    await expect(input).toHaveAccessibleDescription(/0\/5.*Enter/);
    await guide.getByRole("button").click();
    await expect(input).toHaveValue("pwd");
    await expect(entries).toHaveCount(0);
    await input.press("Enter");
    const mistype = async (typo: string, progress: string) => {
      await input.fill(typo);
      await input.press("Enter");
      await expect(entries.last().locator("pre")).toHaveText(`bash: ${typo}: command not found`);
      await expect(guide).toContainText(ko ? "철자를 확인" : "Check the spelling");
      await expect(guide).toContainText(progress);
    };
    await mistype("pw", "1/5");
    for (const [cmd, count] of [["cat /etc/os-release", 1], ["mkdir -p lab", 2]] as const) {
      await expect(guide).toContainText(cmd);
      const before = await entries.count();
      await page.locator(".linux-command-examples").getByRole("button", { name: cmd, exact: true }).click();
      await expect(input).toBeFocused();
      await expect(input).toBeInViewport({ ratio: 1 });
      await expect(input).toHaveValue(cmd);
      await expect(input).toHaveAccessibleDescription(ko ? /입력만 했어요/ : /Command filled in/);
      await expect(guide).toContainText(count + "/5");
      await expect(entries).toHaveCount(before);
      await input.press("Enter");
      await expect(guide).toContainText((count + 1) + "/5");
      await expect(guide.locator(".shell-correction")).toHaveCount(0);
    }
    await mistype("ech", "3/5");
    for (const command of ["echo", "os-release"]) {
      await expect(guide.getByRole("button")).toContainText(command);
      await guide.getByRole("button").click();
      await input.press("Enter");
    }
    await expect(guide).toContainText("5/5");
    await expect(guide.locator(".shell-expected")).toContainText(ko ? "예상한 권한 오류" : "Expected permission error");
    await expect(entries.last()).toContainText("Permission denied");
    await guide.getByRole("link").press("Enter");
    await expect(page.locator("#check")).toBeFocused();
  });
}

test("keeps the full shell draft readable after resizing a narrow window", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/curricula/linux-systems/chapters/shell-and-filesystem");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const input = page.locator(".linux-terminal-form input");
  const fill = page.locator(".shell-task-guide button");
  for (const command of ["pwd", "cat /etc/os-release", "mkdir -p lab"]) {
    await fill.click();
    await expect(input).toHaveValue(command);
    await input.press("Enter");
  }
  await fill.click();
  const draft = await input.inputValue();
  expect(draft).toContain("lab/notes.txt");
  for (const width of [430, 440, 460, 480, 860]) {
    await page.setViewportSize({ width, height: 900 });
    // Read both rectangles in one frame. Safari and Chromium may adjust the
    // scroll anchor between two driver calls as the command preview wraps.
    const bounds = await page.locator(".linux-shell-workspace").evaluate(root => {
      const terminal = root.querySelector(".linux-sim-terminal")?.getBoundingClientRect();
      const tree = root.querySelector(".linux-filesystem-panel")?.getBoundingClientRect();
      if (!terminal || !tree) throw new Error("Missing shell or file tree");
      return {gap: tree.top - terminal.bottom, width: terminal.width};
    });
    expect(bounds.gap).toBeGreaterThanOrEqual(-1);
    expect(bounds.width).toBeGreaterThan(width - 48);
    await expect(input).toHaveValue(draft);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 440, height: 900 });
  await expect(page.locator(".command-preview")).toContainText("일치합니다");
  await input.press("End");
  await input.press("x");
  await expect(page.locator(".command-preview code")).toHaveText(`${draft}x`);
  await expect(page.locator(".linux-terminal-entry")).toHaveCount(3);
  await input.press("Backspace");
  await input.press("Enter");
  await expect(page.locator(".shell-task-guide")).toContainText("4/5");
  await expect(page.locator(".command-preview")).toHaveCount(0);
  await input.press("ArrowUp");
  await expect(input).toHaveValue(draft);
});

test("shell follows the affected path and preserves drafts across history", async ({page}) => {
  await page.goto("/curricula/linux-systems/chapters/shell-and-filesystem?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const input = page.locator(".linux-terminal-form input");
  const effect = page.locator(".linux-terminal-entry .shell-effect").last();
  const selected = page.locator(".linux-file-tree [aria-current=true]");
  const run = async (command: string) => {
    await input.fill(command);
    await input.press("Enter");
  };
  await run("mkdir -p lab");
  await expect(effect).toContainText("Directory created");
  await expect(selected).toHaveAttribute("data-path", "/home/student/lab");
  await run("echo hello > lab/demo.txt");
  await expect(effect).toContainText("exit 0");
  await expect(selected).toHaveAttribute("data-path", "/home/student/lab/demo.txt");
  await expect(page.locator(".linux-file-preview pre")).toContainText("hello");
  await input.fill("cat lab/");
  await input.press("ArrowUp");
  await expect(input).toHaveValue("echo hello > lab/demo.txt");
  await input.press("ArrowDown");
  await expect(input).toHaveValue("cat lab/");
  await run("echo change > /etc/os-release");
  await expect(effect).toContainText("Write denied");
  await expect(effect).toHaveAttribute("data-failed", "true");
  await expect(page.locator(".linux-file-preview pre")).not.toContainText("change");
  await page.locator(".shell-reset").click();
  await input.press("ArrowUp");
  await expect(input).toHaveValue("");
});
