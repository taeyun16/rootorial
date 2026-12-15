import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServerHarness } from "./server-fn-harness.mjs";

register("./server-fn-loader.mjs", import.meta.url);

const adminFn = await import("../src/features/admin/admin.functions.ts");
const discussionFn = await import("../src/features/discussion/discussion.functions.ts");
const factsFn = await import("../src/features/facts/facts.functions.ts");
const feedbackFn = await import("../src/features/feedback/feedback.functions.ts");
const analyticsFn = await import("../src/features/learning-analytics/learning-analytics.functions.ts");
const progressFn = await import("../src/features/progress/progress.functions.ts");
const localLearningFn = await import("../src/features/publication/local-learning.functions.ts");
const publicationFn = await import("../src/features/publication/publication.functions.ts");

const MODULES = {
  "admin.functions.ts": adminFn,
  "discussion.functions.ts": discussionFn,
  "facts.functions.ts": factsFn,
  "feedback.functions.ts": feedbackFn,
  "learning-analytics.functions.ts": analyticsFn,
  "progress.functions.ts": progressFn,
  "local-learning.functions.ts": localLearningFn,
  "publication.functions.ts": publicationFn,
};

/**
 * Exhaustive permission matrix for every createServerFn export in src/features/**\/*.functions.ts.
 * Adding a new server function without classifying it here fails the inventory test.
 */
const PERMISSION_MATRIX = {
  "admin.functions.ts:getAdminAccess": "public",
  "admin.functions.ts:getOnlineLearnerCount": "admin",
  "admin.functions.ts:getAdminDashboard": "admin",
  "admin.functions.ts:updateFeedbackReview": "admin",
  "discussion.functions.ts:getDiscussion": "public",
  "discussion.functions.ts:getMyDiscussionBlocks": "authenticated",
  "discussion.functions.ts:updateDiscussionProfile": "authenticated",
  "discussion.functions.ts:createQuestion": "authenticated",
  "discussion.functions.ts:createAnswer": "authenticated",
  "discussion.functions.ts:updatePost": "authenticated",
  "discussion.functions.ts:deletePost": "authenticated",
  "discussion.functions.ts:setAnswerLike": "authenticated",
  "discussion.functions.ts:setAuthorBlock": "authenticated",
  "discussion.functions.ts:moderatePost": "admin",
  "facts.functions.ts:getFactLedger": "admin",
  "facts.functions.ts:decideFact": "admin",
  "facts.functions.ts:undoFactDecision": "admin",
  "feedback.functions.ts:submitContentFeedback": "authenticated",
  "learning-analytics.functions.ts:recordCourseAccess": "public",
  "learning-analytics.functions.ts:getPlatformReach": "public",
  "learning-analytics.functions.ts:getCurriculumReach": "public",
  "learning-analytics.functions.ts:startLearningSession": "authenticated",
  "learning-analytics.functions.ts:recordLearningHeartbeat": "authenticated",
  "learning-analytics.functions.ts:recordConceptAttempt": "authenticated",
  "progress.functions.ts:getMyReviews": "authenticated",
  "progress.functions.ts:syncMyReviews": "authenticated",
  "progress.functions.ts:getMyProgress": "authenticated",
  "progress.functions.ts:syncMyProgress": "authenticated",
  "local-learning.functions.ts:getLocalLearningMode": "public",
  "publication.functions.ts:getPublicPublicationCatalog": "public",
  "publication.functions.ts:getPublicationPreviewCatalog": "admin",
  "publication.functions.ts:getPublicCurriculumPublication": "public",
  "publication.functions.ts:getPublicChapterPublication": "public",
  "publication.functions.ts:getAdminPublicationPreview": "admin",
  "publication.functions.ts:updateContentPublication": "admin",
  "publication.functions.ts:resetContentPublication": "admin",
};

const SCOPE = "transformer-from-zero.vectors.meaning";
const CURRICULUM = "transformer-from-zero";
const CHAPTER = "vectors";
const RESOURCE_KEY = `chapter:${CURRICULUM}/${CHAPTER}`;
const FAKE_UUID = "018f0f47-3d6f-7d0a-8b5e-516d1f1ad333";

function findServerFunctions() {
  const featuresDir = fileURLToPath(new URL("../src/features", import.meta.url));
  const discovered = [];
  for (const dir of readdirSync(featuresDir).sort()) {
    const folder = join(featuresDir, dir);
    for (const file of readdirSync(folder).sort()) {
      if (!file.endsWith(".functions.ts")) continue;
      const text = readFileSync(join(folder, file), "utf8");
      for (const match of text.matchAll(/export\s+const\s+(\w+)\s*=\s*createServerFn\s*\(/g)) {
        discovered.push(`${file}:${match[1]}`);
      }
    }
  }
  return discovered.sort();
}

test("every createServerFn export in src/ is registered in PERMISSION_MATRIX", () => {
  const discovered = findServerFunctions();
  assert.equal(discovered.length, 36);
  assert.deepEqual(discovered, Object.keys(PERMISSION_MATRIX).sort());
  for (const key of discovered) {
    const [file, name] = key.split(":");
    assert.equal(typeof MODULES[file]?.[name], "function", `${key} should be exported`);
  }
});

test("all 11 admin-only server functions reject anonymous and learner users without mutating D1", async () => {
  const h = createServerHarness();
  try {
    h.publishChapter(CURRICULUM, CHAPTER);

    // Seed feedback, discussion question (after setting profile), and look up a real ledger item for valid payloads.
    h.asRole("learner");
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "학습자", imageVisible: false } })).ok, true);
    const fb = await feedbackFn.submitContentFeedback({
      data: { kind: "confusing", message: "예시 질문이 헷갈립니다.", pagePath: `/curricula/${CURRICULUM}/chapters/${CHAPTER}`, pageTitle: "벡터" },
    });
    assert.equal(fb.ok, true);
    const q = await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "정규화 방향이 궁금합니다." } });
    assert.equal(q.ok, true);

    h.asRole("admin");
    const ledgerView = await factsFn.getFactLedger();
    assert.equal(ledgerView.available, true);
    const sampleItem = ledgerView.items[0];
    assert.ok(sampleItem, "expected at least one ledger item");

    for (const role of ["anonymous", "learner"]) {
      h.asRole(role);

      h.clearHeaders();
      const online = await adminFn.getOnlineLearnerCount();
      assert.equal(online.ok, false, `getOnlineLearnerCount for ${role}`);
      assert.match(h.header("cache-control") ?? "", /private/);

      h.clearHeaders();
      const dashboard = await adminFn.getAdminDashboard();
      assert.equal(dashboard.available, false);
      assert.equal(dashboard.reason, role === "anonymous" ? "unauthorized" : "forbidden");
      assert.match(h.header("cache-control") ?? "", /private/);

      h.clearHeaders();
      const fbReview = await adminFn.updateFeedbackReview({
        data: { id: fb.feedbackId, status: "resolved", adminNote: "unauthorized attempt" },
      });
      assert.equal(fbReview.ok, false);
      assert.match(h.header("cache-control") ?? "", /private/);
      assert.equal(h.sqlite.prepare("SELECT status FROM content_feedback WHERE id = ?").get(fb.feedbackId).status, "pending");

      h.clearHeaders();
      const ledger = await factsFn.getFactLedger();
      assert.equal(ledger.available, false);
      assert.equal(ledger.reason, role === "anonymous" ? "unauthorized" : "forbidden");
      assert.match(h.header("cache-control") ?? "", /private/);

      h.clearHeaders();
      const decided = await factsFn.decideFact({
        data: { itemKind: sampleItem.kind, itemId: sampleItem.id, digest: sampleItem.digest, verdict: "confirmed", note: null, expectedVersion: 0 },
      });
      assert.equal(decided.ok, false);
      assert.equal(decided.reason, role === "anonymous" ? "unauthorized" : "forbidden");
      assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM fact_decisions").get().n, 0);

      h.clearHeaders();
      const undone = await factsFn.undoFactDecision({
        data: { itemKind: sampleItem.kind, itemId: sampleItem.id, expectedVersion: 1 },
      });
      assert.equal(undone.ok, false);
      assert.equal(undone.reason, role === "anonymous" ? "unauthorized" : "forbidden");

      h.clearHeaders();
      const pubUpdate = await publicationFn.updateContentPublication({
        data: { resourceKey: RESOURCE_KEY, publicationStatus: "draft", listing: "hidden", scheduledAt: null, expectedVersion: 1 },
      });
      assert.equal(pubUpdate.ok, false);
      assert.equal(h.sqlite.prepare("SELECT publication_status FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY).publication_status, "published");

      h.clearHeaders();
      const pubReset = await publicationFn.resetContentPublication({
        data: { resourceKey: RESOURCE_KEY, expectedVersion: 1 },
      });
      assert.equal(pubReset.ok, false);
      assert.ok(h.sqlite.prepare("SELECT resource_key FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY));

      h.clearHeaders();
      const moderated = await discussionFn.moderatePost({
        data: { targetType: "question", targetId: q.questionId, action: "hide", reason: "unauthorized hide" },
      });
      assert.equal(moderated.ok, false);
      assert.equal(moderated.code, role === "anonymous" ? "unauthorized" : "forbidden");
      assert.equal(h.sqlite.prepare("SELECT state FROM discussion_questions WHERE id = ?").get(q.questionId).state, "visible");

      h.clearHeaders();
      assert.equal(await publicationFn.getPublicationPreviewCatalog(), null);
      const preview = await publicationFn.getAdminPublicationPreview({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } });
      assert.equal(preview, null);
      assert.match(h.header("x-robots-tag") ?? "", /noindex/);
    }

    // Verify all 11 succeed when called by an admin.
    h.asRole("admin");
    assert.equal((await publicationFn.getPublicationPreviewCatalog())?.accessMode, "admin");
    assert.equal((await adminFn.getOnlineLearnerCount()).ok, true);
    assert.equal((await adminFn.getAdminDashboard()).available, true);
    assert.equal((await adminFn.updateFeedbackReview({ data: { id: fb.feedbackId, status: "resolved", adminNote: "확인 완료" } })).ok, true);
    assert.equal((await factsFn.getFactLedger()).available, true);
    assert.equal((await factsFn.decideFact({
      data: { itemKind: sampleItem.kind, itemId: sampleItem.id, digest: sampleItem.digest, verdict: "confirmed", note: null, expectedVersion: 0 },
    })).ok, true);
    assert.equal((await factsFn.undoFactDecision({ data: { itemKind: sampleItem.kind, itemId: sampleItem.id, expectedVersion: 1 } })).ok, true);
    assert.equal((await discussionFn.moderatePost({ data: { targetType: "question", targetId: q.questionId, action: "hide", reason: "관리자 확인" } })).ok, true);
    const adminPreview = await publicationFn.getAdminPublicationPreview({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } });
    assert.equal(adminPreview?.accessMode, "admin");
    assert.equal((await publicationFn.updateContentPublication({
      data: { resourceKey: RESOURCE_KEY, publicationStatus: "draft", listing: "hidden", scheduledAt: null, expectedVersion: 1 },
    })).ok, true);
    assert.equal((await publicationFn.resetContentPublication({ data: { resourceKey: RESOURCE_KEY, expectedVersion: 2 } })).ok, true);
  } finally {
    h.close();
  }
});

test("all 16 authenticated functions reject anonymous callers and enforce ownership/account boundaries", async () => {
  const h = createServerHarness();
  try {
    h.publishChapter(CURRICULUM, CHAPTER);

    // Seed learner resources first so anonymous/other checks target real rows.
    h.asRole("learner");
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "학습자", imageVisible: false } })).ok, true);
    const createdQ = await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "원래 질문입니다." } });
    assert.equal(createdQ.ok, true);
    const qId = createdQ.questionId;

    h.asRole("other");
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "다른학습자", imageVisible: false } })).ok, true);
    const createdA = await discussionFn.createAnswer({ data: { questionId: qId, body: "다른 학습자 답변입니다." } });
    assert.equal(createdA.ok, true);
    const aId = createdA.answerId;

    h.asRole("admin");
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "관리자", imageVisible: false } })).ok, true);
    const adminA = await discussionFn.createAnswer({ data: { questionId: qId, body: "관리자 공식 답변입니다." } });
    assert.equal(adminA.ok, true);

    h.asRole("learner");
    const session = await analyticsFn.startLearningSession({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER, locale: "ko" } });
    assert.equal(session.ok, true);

    // 1. Anonymous calls to all 16 authenticated functions must fail cleanly without mutating DB.
    h.asRole("anonymous");
    const qBefore = h.sqlite.prepare("SELECT count(*) AS n FROM discussion_questions").get().n;
    const aBefore = h.sqlite.prepare("SELECT count(*) AS n FROM discussion_answers").get().n;
    const fbBefore = h.sqlite.prepare("SELECT count(*) AS n FROM content_feedback").get().n;
    const attBefore = h.sqlite.prepare("SELECT count(*) AS n FROM learning_attempts").get().n;

    assert.deepEqual(await discussionFn.getMyDiscussionBlocks(), {
      available: false,
      reason: "unauthorized",
      message: "로그인이 필요합니다.",
    });
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "익명시도", imageVisible: true } })).code, "unauthorized");
    assert.equal((await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "익명 질문" } })).code, "unauthorized");
    assert.equal((await discussionFn.createAnswer({ data: { questionId: qId, body: "익명 답변" } })).code, "unauthorized");
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: qId, body: "변조" } })).code, "unauthorized");
    assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: qId } })).code, "unauthorized");
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: aId, liked: true } })).code, "unauthorized");
    assert.equal((await discussionFn.setAuthorBlock({ data: { sourceType: "answer", sourceId: aId, blocked: true } })).code, "unauthorized");
    assert.equal((await feedbackFn.submitContentFeedback({
      data: { kind: "suggestion", message: "익명 피드백", pagePath: `/curricula/${CURRICULUM}`, pageTitle: "트랜스포머" },
    })).code, "unauthorized");
    assert.equal((await analyticsFn.startLearningSession({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER, locale: "ko" } })).code, "unauthorized");
    assert.equal((await analyticsFn.recordLearningHeartbeat({ data: { sessionId: session.sessionId, visible: true, active: true } })).ok, false);
    assert.equal((await analyticsFn.recordConceptAttempt({
      data: { sessionId: session.sessionId, submissionId: FAKE_UUID, curriculumSlug: CURRICULUM, chapterSlug: CHAPTER, answers: { orientation: "row-column" } },
    })).ok, false);
    const review = {chapterId: CURRICULUM + "/" + CHAPTER, questionId: "@apply", version: 1, misses: 1, pending: true};
    const batch = {device: FAKE_UUID, first: 1, changes: [review]};
    const data = {expectedUserId: "user_learner"};
    for (const role of ["anonymous", "other", "admin"]) {
      h.asRole(role);
      await assert.rejects(() => progressFn.getMyReviews({data}), /Account changed/);
      await assert.rejects(() => progressFn.syncMyReviews({data: {...data, batch}}), /Account changed/);
    }
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM learning_review_books").get().n, 0);
    h.asRole("anonymous");
    await assert.rejects(() => progressFn.getMyProgress({ data: { expectedUserId: "user_learner" } }), /Account changed/);
    await assert.rejects(() => progressFn.syncMyProgress({ data: { expectedUserId: "user_learner", completedSlugs: [], resume: null } }), /Account changed/);

    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM discussion_questions").get().n, qBefore);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM discussion_answers").get().n, aBefore);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM content_feedback").get().n, fbBefore);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM learning_attempts").get().n, attBefore);

    // 2. Ownership & cross-user boundaries for signed-in users.
    h.asRole("learner");
    await assert.rejects(() => progressFn.getMyProgress({ data: { expectedUserId: "user_other" } }), /Account changed/);
    await assert.rejects(() => progressFn.syncMyProgress({ data: { expectedUserId: "user_other", completedSlugs: [], resume: null } }), /Account changed/);
    h.clearHeaders();
    assert.deepEqual((await progressFn.syncMyReviews({data: {...data, batch}})).rows, [review]);
    assert.match(h.header("cache-control") ?? "", /private, no-store/);
    h.clearHeaders();
    assert.deepEqual((await progressFn.getMyReviews({data})).rows, [review]);
    assert.match(h.header("cache-control") ?? "", /private, no-store/);
    h.publishChapter(CURRICULUM, CHAPTER, {status: "draft", listing: "hidden"});
    assert.deepEqual((await progressFn.getMyReviews({data})).rows, []);
    h.publishChapter(CURRICULUM, CHAPTER);
    const ownSync = await progressFn.syncMyProgress({
      data: {
        expectedUserId: "user_learner",
        completedSlugs: [`${CURRICULUM}/${CHAPTER}`],
        resume: { chapterId: `${CURRICULUM}/${CHAPTER}`, sectionId: "meaning", updatedAt: 100 },
      },
    });
    assert.deepEqual(ownSync.completed, [`${CURRICULUM}/${CHAPTER}`]);
    assert.deepEqual((await progressFn.getMyProgress({ data: { expectedUserId: "user_learner" } })).completed, [`${CURRICULUM}/${CHAPTER}`]);

    // Other user and even admin cannot edit or delete learner's question.
    for (const intruder of ["other", "admin"]) {
      h.asRole(intruder);
      assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: qId, body: "남의 글 수정" } })).code, "forbidden");
      assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: qId } })).code, "forbidden");
    }
    assert.equal(h.sqlite.prepare("SELECT body FROM discussion_questions WHERE id = ?").get(qId).body, "원래 질문입니다.");

    // Author cannot like own answer; another user can.
    h.asRole("other");
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: aId, liked: true } })).code, "forbidden");
    assert.equal((await analyticsFn.recordLearningHeartbeat({ data: { sessionId: session.sessionId, visible: true, active: true } })).closed, true);
    assert.equal((await analyticsFn.recordConceptAttempt({
      data: { sessionId: session.sessionId, submissionId: FAKE_UUID, curriculumSlug: CURRICULUM, chapterSlug: CHAPTER, answers: { orientation: "row-column" } },
    })).ok, false);

    // Learner cannot block self or admin, can block other learner, and can like other's answer.
    h.asRole("learner");
    assert.equal((await discussionFn.setAuthorBlock({ data: { sourceType: "question", sourceId: qId, blocked: true } })).code, "forbidden");
    assert.equal((await discussionFn.setAuthorBlock({ data: { sourceType: "answer", sourceId: adminA.answerId, blocked: true } })).code, "forbidden");
    assert.equal((await discussionFn.setAuthorBlock({ data: { sourceType: "answer", sourceId: aId, blocked: true } })).ok, true);
    assert.equal((await discussionFn.getMyDiscussionBlocks()).blocks.length, 1);
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: aId, liked: true } })).ok, true);
    assert.equal((await analyticsFn.recordLearningHeartbeat({ data: { sessionId: session.sessionId, visible: true, active: true } })).ok, true);
    assert.equal((await analyticsFn.recordConceptAttempt({
      data: { sessionId: session.sessionId, submissionId: FAKE_UUID, curriculumSlug: CURRICULUM, chapterSlug: CHAPTER, answers: { orientation: "row-column" } },
    })).ok, true);
    assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: "학습자닉네임", imageVisible: false } })).ok, true);
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: qId, body: "본인이 수정한 질문" } })).ok, true);
    assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: qId } })).ok, true);
  } finally {
    h.close();
  }
});

test("public and role-aware functions enforce fail-closed publication, anonymous privacy, and production preview guards", async () => {
  const h = createServerHarness();
  try {
    // Fail-closed before any publication overrides or with DB disconnected.
    h.setDbEnabled(false);
    const emptyCatalog = await publicationFn.getPublicPublicationCatalog();
    assert.deepEqual(emptyCatalog.curricula, []);
    assert.equal(typeof emptyCatalog.generatedAt, "number");
    assert.equal(await publicationFn.getPublicCurriculumPublication({ data: { curriculumSlug: CURRICULUM } }), null);
    assert.equal(await publicationFn.getPublicChapterPublication({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } }), null);
    assert.deepEqual(await analyticsFn.getPlatformReach(), { learners: 0, views: 0, curricula: {} });
    assert.deepEqual(await analyticsFn.getCurriculumReach({ data: { curriculumSlug: CURRICULUM } }), {
      curriculumSlug: CURRICULUM,
      learners: 0,
      views: 0,
      chapters: {},
    });
    assert.equal((await analyticsFn.recordCourseAccess({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } })).ok, false);

    // Reconnect DB with non-legacy chapter unpublished (draft by default) and vectors set to draft.
    h.setDbEnabled(true);
    h.publishChapter(CURRICULUM, CHAPTER, { status: "draft", listing: "hidden" });
    h.asRole("anonymous");
    assert.deepEqual(await adminFn.getAdminAccess(), { signedIn: false, isAdmin: false });
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).reason, "content_unavailable");
    assert.equal(await publicationFn.getPublicChapterPublication({ data: { curriculumSlug: CURRICULUM, chapterSlug: "optimization" } }), null);
    assert.equal((await analyticsFn.recordCourseAccess({ data: { curriculumSlug: CURRICULUM, chapterSlug: "optimization" } })).ok, false);
    assert.equal((await analyticsFn.recordCourseAccess({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } })).ok, false);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM content_impressions").get().n, 0);

    h.asRole("learner");
    assert.deepEqual(await adminFn.getAdminAccess(), { signedIn: true, isAdmin: false });
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).reason, "content_unavailable");

    // Admin can still read discussion on draft chapter for moderation.
    h.asRole("admin");
    assert.deepEqual(await adminFn.getAdminAccess(), { signedIn: true, isAdmin: true });
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).available, true);

    // Publish chapter as unlisted first to check X-Robots-Tag and reach rules.
    h.publishChapter(CURRICULUM, CHAPTER, { status: "published", listing: "unlisted" });
    h.clearHeaders();
    const unlistedChapter = await publicationFn.getPublicChapterPublication({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } });
    assert.ok(unlistedChapter);
    assert.equal(h.header("x-robots-tag"), "noindex, follow");

    // Publish as listed: anonymous access must increment impressions ONLY and write 0 visitor PII rows.
    h.publishChapter(CURRICULUM, CHAPTER, { status: "published", listing: "listed" });
    h.asRole("anonymous");
    assert.equal((await analyticsFn.recordCourseAccess({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } })).ok, true);
    assert.equal(h.sqlite.prepare("SELECT view_count, signed_in_view_count FROM content_impressions").get().view_count, 1);
    assert.equal(h.sqlite.prepare("SELECT signed_in_view_count FROM content_impressions").get().signed_in_view_count, 0);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM course_visitors").get().n, 0);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM content_visitors").get().n, 0);

    h.asRole("learner");
    assert.equal((await analyticsFn.recordCourseAccess({ data: { curriculumSlug: CURRICULUM, chapterSlug: CHAPTER } })).ok, true);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM course_visitors").get().n, 1);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM content_visitors").get().n, 1);
    assert.equal((await analyticsFn.getPlatformReach()).views, 2);
    assert.equal((await analyticsFn.getCurriculumReach({ data: { curriculumSlug: CURRICULUM } })).chapters[CHAPTER].views, 2);
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).available, true);

    // Full listings require a server-verified administrator. Rehearsal stays off.
    for (const role of ["anonymous", "learner", "admin"]) {
      h.asRole(role);
      assert.equal(Boolean(await publicationFn.getPublicationPreviewCatalog()), role === "admin");
      assert.equal(await localLearningFn.getLocalLearningMode(), false);
    }

    // A remote anonymous viewer cannot turn on local rehearsal.
    h.asRole("anonymous");
    h.setMetaEnv({ DEV: true, MODE: "content-preview" });
    h.setHost("rootorial.com");
    assert.equal(await localLearningFn.getLocalLearningMode(), false);
    assert.equal(await publicationFn.getPublicationPreviewCatalog(), null);

    h.setHost("localhost:3000");
    assert.equal(await localLearningFn.getLocalLearningMode(), true);
    assert.equal((await publicationFn.getPublicationPreviewCatalog())?.implementedChapters, 32);
  } finally {
    h.close();
  }
});

test("the full preview index and its lessons share one server-side access policy", async () => {
  const h = createServerHarness();
  try {
    const index = () => publicationFn.getPublicationPreviewCatalog();
    const detail = (curriculumSlug, chapterSlug) =>
      publicationFn.getAdminPublicationPreview({ data: { curriculumSlug, chapterSlug } });
    const draft = () => detail(CURRICULUM, "optimization");
    h.state.env.ROOTORIAL_LOCAL_CONTENT_PREVIEW = "1";
    for (const host of ["rootorial.com", "localhost:3000"]) {
      h.setHost(host);
      for (const role of ["anonymous", "learner", "other"]) {
        h.asRole(role);
        assert.equal(await index(), null);
        assert.equal(await draft(), null);
        assert.equal(h.header("cache-control"), "private, no-store");
      }
    }
    h.setHost("rootorial.com");
    h.asRole("admin");
    const catalog = await index();
    assert.equal(catalog?.accessMode, "admin");
    assert.equal(h.header("x-robots-tag"), "noindex, nofollow");
    assert.equal(catalog.implementedChapters, 32);
    assert.equal(catalog.plannedChapters, 8);
    for (const course of catalog.curricula) {
      assert.equal((await detail(course.slug, null))?.accessMode, "admin");
      for (const chapter of course.chapters) {
        const page = await detail(course.slug, chapter.slug);
        assert.equal(page?.accessMode ?? null, chapter.previewReady ? "admin" : null);
      }
    }
    const publicSamples = ["transformer-from-zero/vectors", "linux-systems/shell-and-filesystem"];
    for (const role of ["admin", "learner", "anonymous"]) {
      h.asRole(role);
      const visible = [];
      for (const course of catalog.curricula) {
        if (role !== "admin") assert.equal(await detail(course.slug, null), null);
        for (const chapter of course.chapters) {
          if (role !== "admin") assert.equal(await detail(course.slug, chapter.slug), null);
          const data = { curriculumSlug: course.slug, chapterSlug: chapter.slug };
          if (await publicationFn.getPublicChapterPublication({ data })) {
            visible.push(course.slug + "/" + chapter.slug);
          }
        }
      }
      assert.deepEqual(visible.sort(), [...publicSamples].sort(), role);
    }
    h.asRole("admin");
    h.state.authThrows = true;
    assert.equal(await index(), null);
    assert.equal(await draft(), null);
    h.state.authThrows = false;
    h.setDbEnabled(false);
    assert.equal(await index(), null);
    assert.equal(await draft(), null);
    h.asRole("anonymous");
    delete h.state.env.ROOTORIAL_LOCAL_CONTENT_PREVIEW;
    h.setMetaEnv({ DEV: true, MODE: "development" });
    assert.equal(await index(), null);
    h.setHost("localhost:3000");
    assert.equal((await index())?.accessMode, "local-development");
    assert.equal((await draft())?.accessMode, "local-development");
    assert.equal(await localLearningFn.getLocalLearningMode(), true);
    h.state.env.ROOTORIAL_LOCAL_CONTENT_PREVIEW = "0";
    assert.equal(await index(), null);
    assert.equal(await draft(), null);
    delete h.state.env.ROOTORIAL_LOCAL_CONTENT_PREVIEW;
    assert.equal((await publicationFn.updateContentPublication({ data: {
      resourceKey: RESOURCE_KEY, publicationStatus: "draft", listing: "hidden",
      scheduledAt: null, expectedVersion: 0,
    }})).ok, false);
  } finally {
    h.close();
  }
});
