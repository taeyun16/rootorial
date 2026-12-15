import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cleanupLocalDiscussion,
  createTestUser,
  deleteTestUser,
  findUserByEmail,
  signInTestUser,
} from "./helpers";

const vectors = "/curricula/transformer-from-zero/chapters/vectors";
const shell = "/curricula/linux-systems/chapters/shell-and-filesystem";
const header = (page: Page) => page.locator("header.topbar, header.chapter-topbar").first();

test.use({ hasTouch: true });
test.setTimeout(120_000);

async function checkTargets(page: Page, selectors: string[]) {
  const bar = header(page);
  for (const selector of selectors) await expect(bar.locator(selector)).toBeVisible();
  for (const width of [320, 360, 390, 481, 768]) {
    await page.setViewportSize({ width, height: 820 });
    const issues = await bar.evaluate((element, names) => {
      const targets = names.map((name) => {
        const target = element.querySelector(name);
        if (!target) throw new Error("Missing header control " + name);
        return target;
      });
      const bounds = element.getBoundingClientRect();
      return targets.flatMap((target, index) => {
        const box = target.getBoundingClientRect();
        const line = document.createRange();
        line.selectNodeContents(target);
        const wrapped = new Set(Array.from(line.getClientRects(), (rect) => Math.round(rect.y))).size > 1;
        const other = targets.some((node) => {
          const next = node.getBoundingClientRect();
          return node !== target && next.left < box.right && next.right > box.left;
        });
        const bad = box.width < 44 || box.height < 44 || box.left < 0 || box.right > innerWidth ||
          box.top < bounds.top || box.bottom > bounds.bottom || other ||
          (target.matches(".auth-button, .admin-nav-link") && wrapped);
        return bad ? [names[index]] : [];
      });
    }, [".wordmark", "button[lang=ko]", "button[lang=en]", ...selectors]);
    expect(issues, page.url().split("?")[0] + " at " + width).toEqual([]);
  }
}

async function changeLanguage(page: Page, language: "en" | "ko") {
  const toggle = header(page).locator(`button[lang="${language}"]`);
  await toggle.focus();
  await toggle.tap();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
}

test("mobile sign-in and sign-up open from the chapter header", async ({ page }) => {
  await setupClerkTestingToken({ page });
  for (const path of ["/", "/curricula/transformer-from-zero", shell, vectors]) {
    await page.goto(path);
    await clerk.loaded({ page });
    await checkTargets(page, [".auth-button-quiet", ".auth-button-primary"]);
  }
  await page.setViewportSize({ width: 320, height: 820 });
  await header(page).getByRole("button", { name: "로그인" }).tap();
  await expect(page.locator(".cl-signIn-root")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cl-signIn-root")).toBeHidden();
  await changeLanguage(page, "en");
  await header(page).getByRole("button", { name: "Sign up" }).tap();
  await expect(page.locator(".cl-signUp-root")).toBeVisible();
});

async function showAccountMenu(trigger: Locator, page: Page) {
  await trigger.tap();
  await expect(page.locator(".cl-userButtonPopoverCard")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cl-userButtonPopoverCard")).toBeHidden();
}

test("mobile learner keeps a missed answer across a language switch and retries", async ({ page }) => {
  const user = await createTestUser("MobileReader");
  try {
    await signInTestUser(page, user.email);
    await checkTargets(page, [".cl-userButtonTrigger"]);
    await page.setViewportSize({ width: 360, height: 820 });
    await showAccountMenu(header(page).locator(".cl-userButtonTrigger"), page);
    const pair = page.locator(".prediction-pair");
    await pair.locator(":scope > summary").tap();
    const [a, b] = await pair.getByRole("textbox").all();
    await a.fill("8");
    await b.fill("3");
    await pair.getByRole("button", { name: "두 답 확인" }).tap();
    await pair.locator(".prediction-example summary").tap();
    await pair.getByRole("button", { name: "(3, 5)", exact: true }).tap();
    await changeLanguage(page, "en");
    await expect(pair.locator(".prediction-example [role=status]")).toContainText("Correct");
    await expect(pair.locator(".prediction-hint")).toContainText("column count");
    await expect(a).toHaveValue("8");
    await expect(b).toHaveValue("3");
    await pair.getByRole("button", { name: "Return to B" }).tap();
    await expect(b).toBeFocused();
    await pair.getByRole("button", { name: "Retry missed answers" }).tap();
    await expect(a).toHaveValue("8");
    await expect(b).toHaveValue("");
    await b.fill("6");
    await pair.getByRole("button", { name: "Check both answers" }).tap();
    await expect(pair.locator(".prediction-solution")).toBeVisible();
    await expect(header(page).locator(".admin-nav-link")).toHaveCount(0);
  } finally {
    await deleteTestUser(user.userId);
  }
});

test("mobile administrator can reach preview from the localized account controls", async ({ page }) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  if (!email) throw new Error("Run through the local Clerk E2E bootstrap.");
  const admin = await findUserByEmail(email);
  if (!admin) throw new Error("Missing temporary administrator");
  try {
    await signInTestUser(page, email);
    for (const path of [vectors, shell, "/curricula/transformer-from-zero", "/"]) {
      if (path !== vectors) await page.goto(path);
      await checkTargets(page, [".admin-nav-link", ".cl-userButtonTrigger"]);
    }
    await page.setViewportSize({ width: 320, height: 820 });
    await changeLanguage(page, "ko");
    await expect(header(page).locator(".admin-nav-link")).toHaveText("관리자");
    await changeLanguage(page, "en");
    await header(page).getByRole("link", { name: "Admin", exact: true }).tap();
    await page.getByRole("link", { name: /전체 커리큘럼 미리보기/ }).tap();
    await expect(page.locator(".local-preview-chapters a")).toHaveCount(32);
  } finally {
    cleanupLocalDiscussion(admin.id);
  }
});
