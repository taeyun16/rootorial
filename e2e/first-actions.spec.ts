import { expect, test } from "@playwright/test";

for (const lang of ["ko", "en"]) {
  const ko = lang === "ko";
  test(`mission hands off to an interactive prediction · ${lang}`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: ko ? 390 : 320, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?lang=" + lang);
    const stage = page.locator("#hero-learning-preview");
    const canvas = stage.locator("canvas");
    await expect(canvas).toHaveAttribute("data-ready", "true");
    await page.getByRole("button", { name: /60초 학습 미리보기|Try a 60-second lesson/ }).click();
    const next = stage.locator(".concept-stage-next a");
    await expect(next).toHaveCount(0);
    for (const key of ["Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowDown", "ArrowUp"]) await canvas.press(key);
    await expect(stage.getByRole("status")).toContainText("0.98");
    await expect(next).toBeInViewport({ ratio: 1 });
    await expect(canvas).toBeFocused();
    // WebKit on macOS uses Option-Tab to include links in keyboard navigation.
    await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
    await expect(next).toBeFocused();
    await next.press("Enter");
    await expect(page).toHaveURL(new RegExp("/chapters/vectors" + (ko ? "" : "\\?lang=en") + "#vector-first-action$"));
    const warmup = page.locator("#vector-first-action");
    await expect(warmup).toBeFocused();
    const plot = warmup.getByRole("img");
    await expect(plot).toBeInViewport({ ratio: 1 });
    const check = warmup.getByRole("button");
    await expect(check).toBeInViewport({ ratio: 1 });
    await expect(check).toBeDisabled();
    await warmup.getByRole("radio", { name: "[3, 2]" }).press("ArrowRight");
    await expect(warmup.getByRole("radio", { name: "[5, 4]" })).toBeChecked();
    await expect(plot).toHaveAccessibleName(/\[5, 4\]/);
    await check.press("Enter");
    await expect(plot).toHaveAccessibleName(/\[6, 4\]/);
    await expect(warmup.getByRole("status")).toContainText(ko ? "2를 더한" : "adds 2");
    await expect(warmup.getByRole("status")).toBeInViewport({ ratio: 1 });
    await warmup.getByRole("radio", { name: "[6, 4]" }).check();
    await check.click();
    await expect(warmup.getByRole("status")).toContainText(ko ? "맞았어요" : "Correct.");
    await expect(warmup.getByRole("status")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".complete-button")).toBeDisabled();
    await warmup.locator(".vector-required").click();
    await expect(page.locator("#orientation")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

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
    const quiz = page.locator('[data-check-purpose="core"]');
    await quiz.locator("fieldset").first().locator("button").first().click();
    await expect(quiz.locator(".concept-answer-count")).toContainText(ko ? "5문항 중 1문항" : "1 of 5");
    await quiz.locator(".concept-unanswered").press("Enter");
    await expect(quiz.locator("fieldset").nth(1)).toBeFocused();
    await expect(quiz.locator(".concept-check-submit")).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}

for (const [width, lang] of [[320, "en"], [390, "ko"], [1600, "ko"]] as const) {
  test(`browse available lessons, open a section and return to the outline · ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    const checkWidth = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    };
    await checkWidth();
    await page.locator(".catalog-jump").press("Enter");
    const linux = page.locator('.curriculum-card[href*="linux-systems"]');
    await expect(linux).toHaveAccessibleDescription(/셸에서 첫 파일까지|From the Shell to Your First File/i);
    await linux.press("Enter");
    const filter = page.locator(".course-filter button");
    await expect(filter).toHaveAttribute("aria-pressed", "false");
    const rows = page.locator(".chapter-list .chapter-row");
    const available = await page.locator(".chapter-list a.chapter-row").count();
    const total = await rows.count();
    expect(available).toBeGreaterThan(0);
    expect(available).toBeLessThan(total);
    await filter.press("Space");
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(available);
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    await filter.press("Space");
    await expect(rows).toHaveCount(total);
    await checkWidth();
    await page.locator(".hero-actions .button-primary").press("Enter");
    const rail = page.locator(".article-toc");
    const trigger = rail.locator(".toc-open");
    const sheet = page.getByRole("dialog", { name: /챕터 목차|Chapter contents/ });
    const compact = width < 1289;
    if (compact) {
      await trigger.press("Enter");
      await expect(sheet).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await trigger.press("Enter");
    } else {
      await expect(trigger).toBeHidden();
      expect(await page.locator(".linux-shell-workspace").evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(1100);
    }
    const navigation = compact ? sheet : rail;
    await navigation.locator('a[href="#practice"]').press("Enter");
    await expect(sheet).toBeHidden();
    await expect(page.locator("#practice")).toBeInViewport();
    await expect(rail.locator('[aria-current="location"]')).toHaveAttribute("href", "#practice");
    await checkWidth();
    if (compact) {
      await expect(page.locator("#practice")).toBeFocused();
      await trigger.press("Enter");
    }
    await navigation.locator(".toc-course").press("Enter");
    await expect(page).toHaveURL(new RegExp(`/curricula/linux-systems${lang === "en" ? "\\?lang=en" : ""}#curriculum$`));
    await expect(page.locator("#curriculum")).toBeInViewport();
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

test("applies a native radio selection made before hydration without another click", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let resume = () => {};
  const ready = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/*", async route => {
    if (route.request().resourceType() === "script") await ready;
    await route.continue();
  });
  const warmup = page.locator("#vector-first-action");
  const selected = warmup.getByRole("radio", { name: "[5, 4]" });
  const check = warmup.getByRole("button");
  try {
    await page.goto("/curricula/transformer-from-zero/chapters/vectors#vector-first-action", { waitUntil: "commit" });
    await selected.check();
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "false");
    await expect(check).toBeDisabled();
    await expect(check).toHaveAccessibleName(/그림 준비 중/);
  } finally {
    resume();
  }
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await expect(selected).toBeChecked();
  await expect(warmup.getByRole("img")).toHaveAccessibleName(/예측 \[5, 4\]/);
  await expect(check).toHaveAccessibleName("예측 확인");
  await expect(check).toBeEnabled();
  await check.press("Enter");
  await expect(warmup.getByRole("status")).toContainText("2를 더한");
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
