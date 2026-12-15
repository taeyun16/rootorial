import { createClerkClient } from "@clerk/backend";
import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import type { Page } from "@playwright/test";
import { execFileSync } from "node:child_process";

export const discussionToggleName =
  /DISCUSSION 벡터를 읽는 세 관점.*열기/;

function clerkClient() {
  if (!process.env.CLERK_SECRET_KEY) {
    throw new Error("CLERK_SECRET_KEY is required for E2E tests.");
  }
  return createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
}

export async function createTestUser(label: string) {
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `rootorial-${label}+clerk_test_${runId}@example.com`;
  const user = await clerkClient().users.createUser({
    emailAddress: [email],
    firstName: "E2E",
    lastName: label,
    skipPasswordRequirement: true,
  });
  return { email, userId: user.id };
}

export async function signInTestUser(page: Page, email: string) {
  await setupClerkTestingToken({ page });
  await page.goto("/curricula/transformer-from-zero/chapters/vectors");
  await clerk.loaded({ page });
  await clerk.signIn({ page, emailAddress: email });
  await page.reload();
  await clerk.loaded({ page });
  await page.locator(".cl-userButtonTrigger").first().waitFor({ state: "attached" });
  if (email === process.env.E2E_ADMIN_EMAIL) {
    // AdminLink appears only after getAdminAccess confirms the session server-side.
    await page.locator('a.admin-nav-link[href="/admin"]').first().waitFor({ state: "attached" });
  }
}

export async function setupDiscussionProfile(
  page: Page,
  displayName: string,
  imageVisible = false,
) {
  const form = page.locator(".discussion-profile-settings");
  await form.getByRole("textbox", { name: "공개 닉네임" }).fill(displayName);
  const imageOption = form.getByRole("checkbox");
  if (await imageOption.isEnabled()) {
    await imageOption.setChecked(imageVisible);
  }
  await form.getByRole("button", { name: "이 프로필로 계속" }).click();
  await form.waitFor({ state: "hidden" });
}

export function cleanupLocalDiscussion(userId: string) {
  const safeUserId = userId.replaceAll("'", "''");
  const sql = [
    "PRAGMA foreign_keys = ON",
    `DELETE FROM learning_completions WHERE user_id = '${safeUserId}'`,
    `DELETE FROM learning_resume WHERE user_id = '${safeUserId}'`,
    `DELETE FROM learning_review_books WHERE user_id = '${safeUserId}'`,
    `DELETE FROM learning_progress_imports WHERE user_id = '${safeUserId}'`,
    `DELETE FROM discussion_answer_likes WHERE user_id = '${safeUserId}'`,
    `DELETE FROM discussion_moderation_events WHERE actor_user_id = '${safeUserId}'`,
    `DELETE FROM discussion_user_blocks WHERE blocker_user_id = '${safeUserId}' OR blocked_user_id = '${safeUserId}'`,
    `DELETE FROM discussion_rate_limits WHERE user_id = '${safeUserId}'`,
    `DELETE FROM discussion_answers WHERE author_user_id = '${safeUserId}'`,
    `DELETE FROM discussion_questions WHERE author_user_id = '${safeUserId}'`,
    `DELETE FROM discussion_profiles WHERE user_id = '${safeUserId}'`,
  ].join("; ");

  execFileSync(process.execPath, [
    "node_modules/wrangler/bin/wrangler.js",
    "d1",
    "execute",
    "DB",
    "--local",
    "--env",
    "e2e",
    "--persist-to",
    ".wrangler/e2e-state",
    "--command",
    sql,
  ], { stdio: "ignore" });
}

export function readLocalCompletedChapters(userId: string): string[] {
  const safeUserId = userId.replaceAll("'", "''");
  const output = execFileSync(process.execPath, [
    "node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", "--local", "--env", "e2e",
    "--persist-to", ".wrangler/e2e-state", "--json", "--command",
    `SELECT chapter_id FROM learning_completions WHERE user_id = '${safeUserId}' ORDER BY chapter_id`,
  ], { encoding: "utf8" });
  return JSON.parse(output)[0].results.map((row: { chapter_id: string }) => row.chapter_id);
}

export async function deleteTestUser(userId: string) {
  cleanupLocalDiscussion(userId);
  await clerkClient().users.deleteUser(userId);
}

export async function findUserByEmail(email: string) {
  const users = await clerkClient().users.getUserList({ emailAddress: [email] });
  return users.data[0] ?? null;
}

// Chapter specs read unpublished lessons through /admin/preview. With a Clerk admin (E2E_ADMIN_EMAIL) they sign in on the
// main server. Without one they use the content-preview server, which serves the same page on localhost with no login
// (`npm run dev:content`; playwright.anonymous.config.ts starts it on 3101). That lets them run in CI without secrets.
const contentPreviewOrigin = process.env.E2E_ADMIN_EMAIL ? "" : (process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101");

export function previewAddress(path: string): string {
  return `${contentPreviewOrigin}${path}`;
}

export async function signInAsAdminIfConfigured(page: Page): Promise<void> {
  const email = process.env.E2E_ADMIN_EMAIL;
  if (!email) {
    // Signing in leaves the page on the site. Specs read localStorage right after, so land on the preview origin here too.
    await page.goto(previewAddress("/admin/preview/curricula/"));
    return;
  }
  await signInTestUser(page, email);
}

// What differs between the two ways of reaching a preview. An admin preview is read-only: its banner says so and the
// completion button stays disabled. The content-preview server is a "local learning rehearsal": progress goes to a
// practice space, so the completion button unlocks once the lesson's gates are met.
export const previewMode: "admin" | "local" = process.env.E2E_ADMIN_EMAIL ? "admin" : "local";

export function previewBanner(page: Page, locale: "ko" | "en" = "ko") {
  const text = previewMode === "admin"
    ? (locale === "ko" ? "관리자 미리보기" : "Admin preview")
    : (locale === "ko" ? "로컬 학습 연습" : "Local learning rehearsal");
  return page.getByText(text, { exact: true });
}

/** The chapter's completion button in either mode; `data-completion-ready` says whether the gates are met. */
export function completionButton(page: Page) {
  return page.locator(".complete-button");
}

/** In an admin preview nothing can be completed. In the local rehearsal the button follows the gates, so there is nothing to add. */
export async function expectCompletionClosedInPreview(page: Page): Promise<void> {
  if (previewMode !== "admin") return;
  if (await completionButton(page).isDisabled()) return;
  throw new Error("the completion button is enabled in an admin preview");
}

/**
 * Where the public site answers. With a Clerk admin everything is one server. Without one, previews come from the
 * content-preview server, and "is the public URL still closed?" has to be asked of the public server (3100).
 */
export function publicAddress(path: string): string {
  return previewMode === "admin" ? path : `${process.env.PUBLIC_SITE_URL ?? "http://localhost:3100"}${path}`;
}

/**
 * Chrome logs one console error for a document that answers 404. Checking that a public URL is still closed therefore
 * leaves exactly that message behind; anything else in the list is still a failure.
 */
export function withoutClosedPageNotice(errors: readonly string[]): string[] {
  const index = errors.findIndex((message) => message === "Failed to load resource: the server responded with a status of 404 (Not Found)");
  return index < 0 ? [...errors] : [...errors.slice(0, index), ...errors.slice(index + 1)];
}
