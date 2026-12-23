import { auth, clerkClient } from "@clerk/tanstack-react-start/server";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { chapterPublicationKey, isPublicationAccessible } from "../publication/publication";
import { loadPublicationCatalog } from "../publication/publication.server";
import { validateReviewBatch } from "./review-changes";
import { d1ReviewRepository } from "./review-repository.server";
import { readCompletedFromMetadata, validateCompletedSlugs } from "./progress";
import { validateResume } from "./progress-repository";
import { d1ProgressRepository, importProgressOnce } from "./progress-repository.server";

function identityInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid progress request");
  const value = input as Record<string, unknown>;
  if (typeof value.expectedUserId !== "string" || !value.expectedUserId || value.expectedUserId.length > 200) throw new Error("Invalid account");
  return { expectedUserId: value.expectedUserId };
}

async function accountRepository(expectedUserId: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  if (import.meta.env.DEV && ["content-preview", "e2e-anonymous"].includes(import.meta.env.MODE)) {
    throw new Error("Account progress is disabled in isolated learning");
  }
  const { userId } = await auth();
  if (!userId || userId !== expectedUserId) throw new Error("Account changed. Retry after signing in.");
  const database = (env as unknown as { DB?: D1Database }).DB;
  if (!database) throw new Error("Progress database is unavailable");
  return { userId, database, repository: d1ProgressRepository(database) };
}

// Reads never migrate or mutate. Import happens atomically on the first sync.
export const getMyProgress = createServerFn({ method: "GET" })
  .validator(identityInput)
  .handler(async ({ data }) => {
    const { userId, repository } = await accountRepository(data.expectedUserId);
    return repository.read(userId);
  });

export const syncMyProgress = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const identity = identityInput(input);
    const value = input as Record<string, unknown>;
    return { ...identity, completed: validateCompletedSlugs(value.completedSlugs), resume: validateResume(value.resume) };
  })
  .handler(async ({ data }) => {
    const { userId, repository } = await accountRepository(data.expectedUserId);
    await importProgressOnce(repository, userId, async () => {
      const user = await clerkClient().users.getUser(userId);
      return readCompletedFromMetadata(user.privateMetadata);
    });
    // A bad client clock must not freeze resume updates indefinitely.
    const resume = data.resume ? { ...data.resume, updatedAt: Math.min(data.resume.updatedAt, Date.now()) } : null;
    return repository.merge(userId, { completed: data.completed, resume });
  });

async function accountReviews(expectedUserId: string) {
  const {userId, database} = await accountRepository(expectedUserId);
  const catalog = await loadPublicationCatalog(database);
  if (!catalog) throw Error("Review catalog unavailable");
  const reviews = d1ReviewRepository(database, id => {
    const [course, chapter] = id.split("/");
    return isPublicationAccessible(catalog, chapterPublicationKey(course, chapter));
  });
  return { userId, reviews };
}

export const getMyReviews = createServerFn({ method: "GET" })
  .validator(identityInput)
  .handler(async ({data}) => {
    const {userId, reviews} = await accountReviews(data.expectedUserId);
    return reviews.read(userId);
  });

export const syncMyReviews = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({
    ...identityInput(input),
    batch: validateReviewBatch((input as Record<string, unknown>).batch),
  }))
  .handler(async ({data}) => {
    const {userId, reviews} = await accountReviews(data.expectedUserId);
    return reviews.write(userId, data.batch);
  });
