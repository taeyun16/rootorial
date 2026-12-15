import { expect, test } from "@playwright/test";
import {
  cleanupLocalDiscussion,
  createTestUser,
  deleteTestUser,
  findUserByEmail,
  signInTestUser,
} from "./helpers";

const index = "/admin/preview/curricula/";
const draft = "transformer-from-zero/chapters/optimization";

test("only the allowlisted account can browse the full unpublished curriculum", async ({ page, browser }) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  if (!email) throw new Error("Run through the local Clerk E2E bootstrap.");
  const admin = await findUserByEmail(email);
  if (!admin) throw new Error("Missing temporary administrator");
  const learner = await createTestUser("Reader");
  try {
    const denied = async () => {
      for (const path of [index, index + draft, "/curricula/" + draft]) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(404);
        await expect(page.locator(".local-preview-index, .lesson-article")).toHaveCount(0);
      }
    };
    await denied();
    await signInTestUser(page, learner.email);
    await expect(page.locator(".cl-userButtonTrigger")).toBeVisible();
    await denied();

    const adminPage = await browser.newPage();
    try {
      await signInTestUser(adminPage, email);
      await adminPage.goto("/admin");
      await adminPage.getByRole("link", { name: /전체 커리큘럼 미리보기/ }).click();
      await expect(adminPage.locator(".local-preview-chapters a")).toHaveCount(32);
      await expect(adminPage.locator(".local-preview-chapters .is-planned")).toHaveCount(8);
      await adminPage.locator(`a[href="${index + draft}"]`).click();
      await expect(adminPage.getByText("관리자 미리보기", { exact: true })).toBeVisible();
      await expect(adminPage.locator(".complete-button")).toBeDisabled();
      await expect(adminPage.locator(".discussion-toggle")).toHaveCount(0);
      await denied();
    } finally {
      await adminPage.close();
    }
  } finally {
    await deleteTestUser(learner.userId);
    cleanupLocalDiscussion(admin.id);
  }
});
