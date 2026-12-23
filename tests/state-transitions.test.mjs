import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { createServerHarness } from "./server-fn-harness.mjs";

register("./server-fn-loader.mjs", import.meta.url);

const { curricula } = await import("../src/data/curriculum.ts");
const adminFn = await import("../src/features/admin/admin.functions.ts");
const discussionFn = await import("../src/features/discussion/discussion.functions.ts");
const factsFn = await import("../src/features/facts/facts.functions.ts");
const feedbackFn = await import("../src/features/feedback/feedback.functions.ts");
const publicationFn = await import("../src/features/publication/publication.functions.ts");
const {
  publishDueContent,
  updatePublicationOverride,
} = await import("../src/features/publication/publication.server.ts");
const {
  consumeSystemEventBatch,
  dispatchPendingSystemEvents,
} = await import("../src/features/system-events/system-events.server.ts");

const CURRICULUM = "transformer-from-zero";
const CHAPTER = "vectors";
const RESOURCE_KEY = `chapter:${CURRICULUM}/${CHAPTER}`;
const SCOPE = "transformer-from-zero.vectors.meaning";
const PLANNED_CHAPTER = curricula.find((c) => c.slug === "system-architecture")?.chapters.ko[0]?.slug ?? "";
const PLANNED_KEY = `chapter:system-architecture/${PLANNED_CHAPTER}`;

const PUB_STATUSES = ["draft", "published", "archived"];

test("publication state machine enforces full 3x3 transition matrix, scheduling, and optimistic locking", async () => {
  const h = createServerHarness();
  try {
    h.asRole("admin");
    assert.ok(PLANNED_CHAPTER, "expected planned chapter slug");

    // Exhaustive 3 x 3 status matrix on a contentReady chapter.
    for (const from of PUB_STATUSES) {
      for (const to of PUB_STATUSES) {
        h.sqlite.prepare("DELETE FROM content_publication_overrides WHERE resource_key = ?").run(RESOURCE_KEY);
        let version = 0;

        if (from !== "draft") {
          const toPublished = await updatePublicationOverride(h.db, "user_admin", {
            resourceKey: RESOURCE_KEY,
            publicationStatus: "published",
            listing: "listed",
            scheduledAt: null,
            expectedVersion: version,
          }, 1_000);
          assert.equal(toPublished.ok, true);
          version = 1;

          if (from === "archived") {
            const toArchived = await updatePublicationOverride(h.db, "user_admin", {
              resourceKey: RESOURCE_KEY,
              publicationStatus: "archived",
              listing: "hidden",
              scheduledAt: null,
              expectedVersion: version,
            }, 1_500);
            assert.equal(toArchived.ok, true);
            version = 2;
          }
        } else {
          const toDraft = await updatePublicationOverride(h.db, "user_admin", {
            resourceKey: RESOURCE_KEY,
            publicationStatus: "draft",
            listing: "hidden",
            scheduledAt: null,
            expectedVersion: version,
          }, 1_000);
          assert.equal(toDraft.ok, true);
          version = 1;
        }

        const beforeRow = h.sqlite.prepare("SELECT * FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY);
        const allowed = !(from !== "published" && to === "archived");
        const result = await updatePublicationOverride(h.db, "user_admin", {
          resourceKey: RESOURCE_KEY,
          publicationStatus: to,
          listing: to === "published" ? "listed" : "hidden",
          scheduledAt: null,
          expectedVersion: version,
        }, 2_000);

        assert.equal(result.ok, allowed, `${from} -> ${to}`);
        const afterRow = h.sqlite.prepare("SELECT * FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY);
        if (allowed) {
          assert.equal(afterRow.publication_status, to);
          assert.equal(afterRow.version, version + 1);
          if (from === "published" && to === "published") {
            assert.equal(afterRow.published_at, beforeRow.published_at, "re-publishing preserves original published_at");
          } else if (to === "draft") {
            assert.equal(afterRow.published_at, null);
          } else {
            assert.ok(afterRow.published_at !== null);
          }
        } else {
          assert.equal(result.code, "invalid");
          assert.equal(afterRow.publication_status, from);
          assert.equal(afterRow.version, version);
        }
      }
    }

    // Non-contentReady (planned) resource cannot be published or scheduled.
    assert.equal((await updatePublicationOverride(h.db, "user_admin", {
      resourceKey: PLANNED_KEY,
      publicationStatus: "published",
      listing: "listed",
      scheduledAt: null,
      expectedVersion: 0,
    }, 5_000)).code, "invalid");
    assert.equal((await updatePublicationOverride(h.db, "user_admin", {
      resourceKey: PLANNED_KEY,
      publicationStatus: "draft",
      listing: "listed",
      scheduledAt: 10_000,
      expectedVersion: 0,
    }, 5_000)).code, "invalid");

    // Scheduling: past timestamp rejected; future timestamp stays draft until due, then promotes once.
    h.sqlite.prepare("DELETE FROM content_publication_overrides WHERE resource_key = ?").run(RESOURCE_KEY);
    assert.equal((await updatePublicationOverride(h.db, "user_admin", {
      resourceKey: RESOURCE_KEY,
      publicationStatus: "draft",
      listing: "listed",
      scheduledAt: 5_000,
      expectedVersion: 0,
    }, 5_000)).code, "invalid");

    const scheduled = await updatePublicationOverride(h.db, "user_admin", {
      resourceKey: RESOURCE_KEY,
      publicationStatus: "draft",
      listing: "listed",
      scheduledAt: 10_000,
      expectedVersion: 0,
    }, 5_000);
    assert.equal(scheduled.ok, true);
    assert.equal(await publishDueContent(h.db, 9_999), 0);
    assert.equal(h.sqlite.prepare("SELECT publication_status FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY).publication_status, "draft");

    assert.equal(await publishDueContent(h.db, 10_000), 1);
    const promoted = h.sqlite.prepare("SELECT * FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY);
    assert.equal(promoted.publication_status, "published");
    assert.equal(promoted.published_at, 10_000);
    assert.equal(promoted.scheduled_at, null);
    assert.equal(promoted.version, 2);
    assert.equal(promoted.updated_by_user_id, "system:scheduler");
    assert.equal(await publishDueContent(h.db, 12_000), 0);

    // Optimistic locking on update & reset through server functions.
    assert.equal((await publicationFn.updateContentPublication({
      data: { resourceKey: RESOURCE_KEY, publicationStatus: "archived", listing: "hidden", scheduledAt: null, expectedVersion: 1 },
    })).code, "conflict");
    assert.equal((await publicationFn.resetContentPublication({
      data: { resourceKey: RESOURCE_KEY, expectedVersion: 1 },
    })).code, "conflict");
    assert.equal((await publicationFn.resetContentPublication({
      data: { resourceKey: RESOURCE_KEY, expectedVersion: 2 },
    })).ok, true);
    assert.equal(h.sqlite.prepare("SELECT * FROM content_publication_overrides WHERE resource_key = ?").get(RESOURCE_KEY), undefined);
  } finally {
    h.close();
  }
});

test("discussion post state machine enforces visible -> hidden <-> visible -> deleted, author blocks, and publication coupling", async () => {
  const h = createServerHarness();
  try {
    h.publishChapter(CURRICULUM, CHAPTER);

    for (const [role, name] of [["learner", "질문자"], ["other", "답변자"], ["admin", "관리자"]]) {
      h.asRole(role);
      assert.equal((await discussionFn.updateDiscussionProfile({ data: { displayName: name, imageVisible: false } })).ok, true);
    }

    h.asRole("learner");
    const q1 = await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "첫 번째 질문입니다." } });
    const q2 = await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "삭제 테스트 질문입니다." } });
    assert.equal(q1.ok && q2.ok, true);

    h.asRole("other");
    const a1 = await discussionFn.createAnswer({ data: { questionId: q1.questionId, body: "첫 번째 답변입니다." } });
    assert.equal(a1.ok, true);

    // Visible state: author edits, other likes, admin hides -> hidden state.
    h.asRole("learner");
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: q1.questionId, body: "수정된 첫 번째 질문" } })).ok, true);
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: a1.answerId, liked: true } })).likeCount, 1);

    h.asRole("admin");
    const hiddenQ = await discussionFn.moderatePost({
      data: { targetType: "question", targetId: q1.questionId, action: "hide", reason: "스팸 검토 중" },
    });
    assert.deepEqual(hiddenQ, { ok: true, state: "hidden", changed: true });
    // Repeating hide is idempotent (changed: false, no duplicate event).
    const hiddenAgain = await discussionFn.moderatePost({
      data: { targetType: "question", targetId: q1.questionId, action: "hide", reason: "중복 숨김" },
    });
    assert.deepEqual(hiddenAgain, { ok: true, state: "hidden", changed: false });
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM discussion_moderation_events WHERE target_id = ?").get(q1.questionId).n, 1);

    // Hidden question: author cannot edit/delete, other cannot reply, learner cannot see it, admin sees moderationReason.
    h.asRole("learner");
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: q1.questionId, body: "숨김 수정" } })).code, "conflict");
    assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: q1.questionId } })).code, "conflict");
    const learnerViewHidden = await discussionFn.getDiscussion({ data: { scopeId: SCOPE } });
    assert.equal(learnerViewHidden.questions.some((q) => q.id === q1.questionId), false);

    h.asRole("other");
    assert.equal((await discussionFn.createAnswer({ data: { questionId: q1.questionId, body: "숨김 질문에 답변" } })).code, "conflict");

    h.asRole("admin");
    const adminViewHidden = await discussionFn.getDiscussion({ data: { scopeId: SCOPE } });
    const adminFound = adminViewHidden.questions.find((q) => q.id === q1.questionId);
    assert.equal(adminFound?.state, "hidden");
    assert.equal(adminFound?.moderationReason, "스팸 검토 중");

    // Hide & restore on answer also blocks/restores likes.
    assert.equal((await discussionFn.moderatePost({
      data: { targetType: "answer", targetId: a1.answerId, action: "hide", reason: "답변 점검" },
    })).changed, true);
    h.asRole("learner");
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: a1.answerId, liked: false } })).code, "conflict");
    h.asRole("admin");
    assert.deepEqual(await discussionFn.moderatePost({
      data: { targetType: "answer", targetId: a1.answerId, action: "restore", reason: "정상 답변 확인" },
    }), { ok: true, state: "visible", changed: true });

    // Restore question: visible again and clears moderationReason.
    assert.deepEqual(await discussionFn.moderatePost({
      data: { targetType: "question", targetId: q1.questionId, action: "restore", reason: "정상 질문 확인" },
    }), { ok: true, state: "visible", changed: true });
    assert.equal(h.sqlite.prepare("SELECT moderation_reason FROM discussion_questions WHERE id = ?").get(q1.questionId).moderation_reason, null);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM discussion_moderation_events WHERE target_id = ?").get(q1.questionId).n, 2);

    // Author block hides blocked learner's posts ONLY for blocker, and unblock restores them.
    h.asRole("learner");
    const blocked = await discussionFn.setAuthorBlock({ data: { sourceType: "answer", sourceId: a1.answerId, blocked: true } });
    assert.equal(blocked.ok, true);
    const q1AfterBlock = (await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).questions.find((q) => q.id === q1.questionId);
    assert.equal(q1AfterBlock?.answers.some((a) => a.id === a1.answerId), false);
    h.asRole("anonymous");
    const anonQ1 = (await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).questions.find((q) => q.id === q1.questionId);
    assert.equal(anonQ1?.answers.some((a) => a.id === a1.answerId), true);
    h.asRole("learner");
    assert.equal((await discussionFn.setAuthorBlock({ data: { blockToken: blocked.blockToken, blocked: false } })).changed, true);
    const q1AfterUnblock = (await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).questions.find((q) => q.id === q1.questionId);
    assert.equal(q1AfterUnblock?.answers.some((a) => a.id === a1.answerId), true);

    // Deleted state is terminal for both author and admin.
    assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: q2.questionId } })).ok, true);
    assert.equal(h.sqlite.prepare("SELECT body, state FROM discussion_questions WHERE id = ?").get(q2.questionId).body, "");
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: q2.questionId, body: "부활 시도" } })).code, "conflict");
    assert.equal((await discussionFn.deletePost({ data: { targetType: "question", targetId: q2.questionId } })).code, "conflict");
    h.asRole("other");
    assert.equal((await discussionFn.createAnswer({ data: { questionId: q2.questionId, body: "삭제 질문에 답변" } })).code, "conflict");
    h.asRole("admin");
    assert.equal((await discussionFn.moderatePost({ data: { targetType: "question", targetId: q2.questionId, action: "hide", reason: "삭제 후 숨김" } })).code, "conflict");
    assert.equal((await discussionFn.moderatePost({ data: { targetType: "question", targetId: q2.questionId, action: "restore", reason: "삭제 후 복원" } })).code, "conflict");

    // Publication coupling: moving chapter to draft blocks learner reads & mutations, keeps admin read/moderation alive.
    h.publishChapter(CURRICULUM, CHAPTER, { status: "draft", listing: "hidden" });
    h.asRole("learner");
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).reason, "content_unavailable");
    assert.equal((await discussionFn.createQuestion({ data: { scopeId: SCOPE, body: "초안 챕터 질문" } })).code, "unavailable");
    assert.equal((await discussionFn.updatePost({ data: { targetType: "question", targetId: q1.questionId, body: "초안 챕터 수정" } })).code, "unavailable");
    assert.equal((await discussionFn.setAnswerLike({ data: { answerId: a1.answerId, liked: false } })).code, "unavailable");
    h.asRole("admin");
    assert.equal((await discussionFn.getDiscussion({ data: { scopeId: SCOPE } })).available, true);
    assert.equal((await discussionFn.moderatePost({ data: { targetType: "question", targetId: q1.questionId, action: "hide", reason: "비공개 중 중재" } })).ok, true);
  } finally {
    h.close();
  }
});

test("fact ledger state machine enforces undecided <-> confirmed <-> rejected <-> cleared and optimistic locking", async () => {
  const h = createServerHarness();
  try {
    h.asRole("admin");
    const view = await factsFn.getFactLedger();
    assert.equal(view.available, true);
    const item = view.items[0];
    const item2 = view.items[1];
    assert.ok(item && item2, "expected two fact ledger items");

    // Unknown item and stale digest rejected.
    assert.equal((await factsFn.decideFact({
      data: { itemKind: item.kind, itemId: "unknown/fact-id", digest: item.digest, verdict: "confirmed", note: null, expectedVersion: 0 },
    })).reason, "unknown-item");
    assert.equal((await factsFn.decideFact({
      data: { itemKind: item.kind, itemId: item.id, digest: "0000000000000000", verdict: "confirmed", note: null, expectedVersion: 0 },
    })).reason, "unknown-item");

    // Lifecycle on item 1: v0 -> confirmed(v1) -> rejected(v2) -> undo(confirmed, v3) -> undo(rejected, v4).
    const c1 = await factsFn.decideFact({
      data: { itemKind: item.kind, itemId: item.id, digest: item.digest, verdict: "confirmed", note: "1차 확인", expectedVersion: 0 },
    });
    assert.equal(c1.ok, true);
    assert.equal(c1.decision?.version, 1);

    // Stale expectedVersion: 0 fails with conflict without recording an event.
    const conflict0 = await factsFn.decideFact({
      data: { itemKind: item.kind, itemId: item.id, digest: item.digest, verdict: "rejected", note: null, expectedVersion: 0 },
    });
    assert.equal(conflict0.ok, false);
    assert.equal(conflict0.reason, "conflict");
    assert.equal(conflict0.current?.version, 1);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM fact_decision_events").get().n, 1);

    const c2 = await factsFn.decideFact({
      data: { itemKind: item.kind, itemId: item.id, digest: item.digest, verdict: "rejected", note: "재검토 필요", expectedVersion: 1 },
    });
    assert.equal(c2.ok, true);
    assert.equal(c2.decision?.version, 2);

    assert.equal((await factsFn.undoFactDecision({ data: { itemKind: item.kind, itemId: item.id, expectedVersion: 1 } })).reason, "conflict");
    const u1 = await factsFn.undoFactDecision({ data: { itemKind: item.kind, itemId: item.id, expectedVersion: 2 } });
    assert.equal(u1.ok, true);
    assert.equal(u1.decision?.verdict, "confirmed");
    assert.equal(u1.decision?.version, 3);

    const u2 = await factsFn.undoFactDecision({ data: { itemKind: item.kind, itemId: item.id, expectedVersion: 3 } });
    assert.equal(u2.ok, true);
    assert.equal(u2.decision?.verdict, "rejected");
    assert.equal(u2.decision?.version, 4);
    assert.deepEqual(
      h.sqlite.prepare("SELECT verdict FROM fact_decision_events WHERE item_id = ? ORDER BY id").all(item.id).map((row) => row.verdict),
      ["confirmed", "rejected", "confirmed", "rejected"],
    );

    // Single-decision undo on item 2 clears back to undecided (null), then undo from v0 restores it.
    assert.equal((await factsFn.decideFact({
      data: { itemKind: item2.kind, itemId: item2.id, digest: item2.digest, verdict: "confirmed", note: null, expectedVersion: 0 },
    })).ok, true);
    const cleared = await factsFn.undoFactDecision({ data: { itemKind: item2.kind, itemId: item2.id, expectedVersion: 1 } });
    assert.deepEqual([cleared.ok, cleared.decision], [true, null]);
    assert.equal(h.sqlite.prepare("SELECT count(*) AS n FROM fact_decisions WHERE item_id = ?").get(item2.id).n, 0);
    const restored = await factsFn.undoFactDecision({ data: { itemKind: item2.kind, itemId: item2.id, expectedVersion: 0 } });
    assert.equal(restored.ok, true);
    assert.equal(restored.decision?.verdict, "confirmed");
    assert.deepEqual(
      h.sqlite.prepare("SELECT verdict FROM fact_decision_events WHERE item_id = ? ORDER BY id").all(item2.id).map((row) => row.verdict),
      ["confirmed", "cleared", "confirmed"],
    );
  } finally {
    h.close();
  }
});

test("feedback review and system-events outbox state machine handles pending -> queued -> delivered | dead", async () => {
  const h = createServerHarness();
  const originalFetch = globalThis.fetch;
  try {
    h.asRole("learner");

    // 1. Queue failure leaves system_events in 'pending'; dispatchPendingSystemEvents enqueues -> 'queued'.
    h.queue.fail = true;
    const fb1 = await feedbackFn.submitContentFeedback({
      data: { kind: "incorrect", message: "수식 표기가 다릅니다.", pagePath: `/curricula/${CURRICULUM}/chapters/${CHAPTER}`, pageTitle: "벡터" },
    });
    assert.equal(fb1.ok, true);
    const pendingEvent = h.sqlite.prepare("SELECT * FROM system_events WHERE entity_id = ?").get(fb1.feedbackId);
    assert.equal(pendingEvent.status, "pending");
    assert.equal(h.queue.sent.length, 0);

    h.queue.fail = false;
    await dispatchPendingSystemEvents(h.state.env);
    assert.equal(h.queue.sent.length, 1);
    assert.equal(h.sqlite.prepare("SELECT status FROM system_events WHERE id = ?").get(pendingEvent.id).status, "queued");

    // 2. Feedback review transitions: pending -> reviewing -> resolved.
    h.asRole("admin");
    assert.equal((await adminFn.updateFeedbackReview({
      data: { id: fb1.feedbackId, status: "reviewing", adminNote: "확인 시작" },
    })).ok, true);
    assert.equal(h.sqlite.prepare("SELECT status, reviewed_by_user_id FROM content_feedback WHERE id = ?").get(fb1.feedbackId).status, "reviewing");

    assert.equal((await adminFn.updateFeedbackReview({
      data: { id: fb1.feedbackId, status: "resolved", adminNote: "수정 반영 완료" },
    })).ok, true);
    const resolvedFb = h.sqlite.prepare("SELECT status, admin_note, reviewed_by_user_id, reviewed_at FROM content_feedback WHERE id = ?").get(fb1.feedbackId);
    assert.equal(resolvedFb.status, "resolved");
    assert.equal(resolvedFb.admin_note, "수정 반영 완료");
    assert.equal(resolvedFb.reviewed_by_user_id, "user_admin");
    assert.ok(resolvedFb.reviewed_at > 0);

    // 3. Outbox delivery failure triggers retry -> HTTP 200 triggers delivered/sent + ack.
    const makeMsg = (eventId, attempts = 1) => {
      const state = { acked: false, retried: null };
      return {
        state,
        message: {
          body: { eventId },
          attempts,
          ack() { state.acked = true; },
          retry(opts) { state.retried = opts; },
        },
      };
    };

    globalThis.fetch = async () => new Response("rate limited", { status: 500 });
    const failAttempt = makeMsg(pendingEvent.id, 1);
    await consumeSystemEventBatch({ queue: "rootorial-system-events", messages: [failAttempt.message] }, h.state.env);
    assert.equal(failAttempt.state.acked, false);
    assert.deepEqual(failAttempt.state.retried, { delaySeconds: 30 });
    assert.equal(h.sqlite.prepare("SELECT last_error_code, attempt_count, status FROM system_events WHERE id = ?").get(pendingEvent.id).last_error_code, "discord_http_500");

    globalThis.fetch = async () => Response.json({ id: "discord_msg_1" }, { status: 200 });
    const okAttempt = makeMsg(pendingEvent.id, 2);
    await consumeSystemEventBatch({ queue: "rootorial-system-events", messages: [okAttempt.message] }, h.state.env);
    assert.equal(okAttempt.state.acked, true);
    assert.equal(h.sqlite.prepare("SELECT status, last_error_code FROM system_events WHERE id = ?").get(pendingEvent.id).status, "delivered");
    assert.equal(h.sqlite.prepare("SELECT status, external_message_id FROM notification_deliveries WHERE event_id = ?").get(pendingEvent.id).external_message_id, "discord_msg_1");

    // 4. Second feedback exhausted in DLQ transitions to dead / failed.
    h.asRole("learner");
    const fb2 = await feedbackFn.submitContentFeedback({
      data: { kind: "suggestion", message: "예제 추가 제안", pagePath: `/curricula/${CURRICULUM}`, pageTitle: "트랜스포머" },
    });
    assert.equal(fb2.ok, true);
    const secondEvent = h.sqlite.prepare("SELECT id FROM system_events WHERE entity_id = ?").get(fb2.feedbackId);
    const dlqMsg = makeMsg(secondEvent.id, 5);
    await consumeSystemEventBatch({ queue: "rootorial-system-events-dlq", messages: [dlqMsg.message] }, h.state.env);
    assert.equal(dlqMsg.state.acked, true);
    assert.equal(h.sqlite.prepare("SELECT status, last_error_code FROM system_events WHERE id = ?").get(secondEvent.id).last_error_code, "queue_retries_exhausted");
    assert.equal(h.sqlite.prepare("SELECT status FROM notification_deliveries WHERE event_id = ?").get(secondEvent.id).status, "failed");
  } finally {
    globalThis.fetch = originalFetch;
    h.close();
  }
});
