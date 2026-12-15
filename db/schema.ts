import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const discussionProfiles = sqliteTable("discussion_profiles", {
  userId: text("user_id").primaryKey(),
  displayName: text("display_name").notNull(),
  imageUrl: text("image_url"),
  imageVisible: integer("image_visible", { mode: "boolean" })
    .notNull()
    .default(false),
  configuredAt: integer("configured_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  check(
    "discussion_profiles_display_name_length",
    sql`length(trim(${table.displayName})) between 1 and 80`,
  ),
]);

export const discussionQuestions = sqliteTable("discussion_questions", {
  id: text("id").primaryKey(),
  scopeId: text("scope_id").notNull(),
  authorUserId: text("author_user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  body: text("body").notNull(),
  state: text("state", { enum: ["visible", "hidden", "deleted"] })
    .notNull()
    .default("visible"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  moderatedByUserId: text("moderated_by_user_id").references(
    () => discussionProfiles.userId,
  ),
  moderatedAt: integer("moderated_at"),
  moderationReason: text("moderation_reason"),
}, (table) => [
  index("discussion_questions_scope_state_created_idx").on(
    table.scopeId,
    table.state,
    table.createdAt,
    table.id,
  ),
  index("discussion_questions_author_created_idx").on(
    table.authorUserId,
    table.createdAt,
    table.id,
  ),
  check(
    "discussion_questions_scope_length",
    sql`length(${table.scopeId}) between 3 and 120`,
  ),
  check(
    "discussion_questions_state_check",
    sql`${table.state} in ('visible', 'hidden', 'deleted')`,
  ),
  check(
    "discussion_questions_body_check",
    sql`${table.state} = 'deleted' or length(trim(${table.body})) between 1 and 2000`,
  ),
  check(
    "discussion_questions_moderation_check",
    sql`${table.state} != 'hidden' or (${table.moderatedByUserId} is not null and ${table.moderatedAt} is not null and length(trim(${table.moderationReason})) between 1 and 500)`,
  ),
]);

export const discussionAnswers = sqliteTable("discussion_answers", {
  id: text("id").primaryKey(),
  questionId: text("question_id")
    .notNull()
    .references(() => discussionQuestions.id, { onDelete: "cascade" }),
  authorUserId: text("author_user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  kind: text("kind", { enum: ["community", "official"] })
    .notNull()
    .default("community"),
  body: text("body").notNull(),
  state: text("state", { enum: ["visible", "hidden", "deleted"] })
    .notNull()
    .default("visible"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  moderatedByUserId: text("moderated_by_user_id").references(
    () => discussionProfiles.userId,
  ),
  moderatedAt: integer("moderated_at"),
  moderationReason: text("moderation_reason"),
}, (table) => [
  index("discussion_answers_question_state_created_idx").on(
    table.questionId,
    table.state,
    table.createdAt,
    table.id,
  ),
  index("discussion_answers_author_created_idx").on(
    table.authorUserId,
    table.createdAt,
    table.id,
  ),
  check(
    "discussion_answers_kind_check",
    sql`${table.kind} in ('community', 'official')`,
  ),
  check(
    "discussion_answers_state_check",
    sql`${table.state} in ('visible', 'hidden', 'deleted')`,
  ),
  check(
    "discussion_answers_body_check",
    sql`${table.state} = 'deleted' or length(trim(${table.body})) between 1 and 4000`,
  ),
  check(
    "discussion_answers_moderation_check",
    sql`${table.state} != 'hidden' or (${table.moderatedByUserId} is not null and ${table.moderatedAt} is not null and length(trim(${table.moderationReason})) between 1 and 500)`,
  ),
]);

export const discussionAnswerLikes = sqliteTable("discussion_answer_likes", {
  answerId: text("answer_id")
    .notNull()
    .references(() => discussionAnswers.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.answerId, table.userId] }),
  index("discussion_answer_likes_user_answer_idx").on(
    table.userId,
    table.answerId,
  ),
]);

export const discussionUserBlocks = sqliteTable("discussion_user_blocks", {
  blockerUserId: text("blocker_user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  blockedUserId: text("blocked_user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.blockerUserId, table.blockedUserId] }),
  index("discussion_user_blocks_blocked_blocker_idx").on(
    table.blockedUserId,
    table.blockerUserId,
  ),
  check(
    "discussion_user_blocks_not_self",
    sql`${table.blockerUserId} != ${table.blockedUserId}`,
  ),
]);

export const discussionModerationEvents = sqliteTable("discussion_moderation_events", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  targetType: text("target_type", { enum: ["question", "answer"] }).notNull(),
  targetId: text("target_id").notNull(),
  action: text("action", { enum: ["hide", "restore"] }).notNull(),
  reason: text("reason").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("discussion_moderation_events_target_created_idx").on(
    table.targetType,
    table.targetId,
    table.createdAt,
  ),
  index("discussion_moderation_events_actor_created_idx").on(
    table.actorUserId,
    table.createdAt,
  ),
  check(
    "discussion_moderation_events_target_type_check",
    sql`${table.targetType} in ('question', 'answer')`,
  ),
  check(
    "discussion_moderation_events_action_check",
    sql`${table.action} in ('hide', 'restore')`,
  ),
  check(
    "discussion_moderation_events_reason_length",
    sql`length(trim(${table.reason})) between 1 and 500`,
  ),
]);

export const discussionRateLimits = sqliteTable("discussion_rate_limits", {
  key: text("key").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => discussionProfiles.userId),
  action: text("action", {
    enum: ["question", "answer", "social"],
  }).notNull(),
  windowKind: text("window_kind", {
    enum: ["burst", "daily"],
  }).notNull(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull().default(1),
}, (table) => [
  index("discussion_rate_limits_window_start_idx").on(table.windowStart),
  check(
    "discussion_rate_limits_action_check",
    sql`${table.action} in ('question', 'answer', 'social')`,
  ),
  check(
    "discussion_rate_limits_window_kind_check",
    sql`${table.windowKind} in ('burst', 'daily')`,
  ),
  check(
    "discussion_rate_limits_count_check",
    sql`${table.count} > 0`,
  ),
]);

export const contentFeedback = sqliteTable("content_feedback", {
  id: text("id").primaryKey(),
  authorUserId: text("author_user_id").notNull(),
  kind: text("kind", {
    enum: ["incorrect", "confusing", "suggestion"],
  }).notNull(),
  message: text("message").notNull(),
  pagePath: text("page_path").notNull(),
  pageTitle: text("page_title").notNull(),
  status: text("status", {
    enum: ["pending", "reviewing", "resolved"],
  }).notNull().default("pending"),
  adminNote: text("admin_note"),
  reviewedByUserId: text("reviewed_by_user_id"),
  reviewedAt: integer("reviewed_at"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("content_feedback_author_created_idx").on(
    table.authorUserId,
    table.createdAt,
  ),
  index("content_feedback_page_created_idx").on(
    table.pagePath,
    table.createdAt,
  ),
  index("content_feedback_status_created_idx").on(
    table.status,
    table.createdAt,
  ),
  check(
    "content_feedback_kind_check",
    sql`${table.kind} in ('incorrect', 'confusing', 'suggestion')`,
  ),
  check(
    "content_feedback_message_length",
    sql`length(trim(${table.message})) between 1 and 2000`,
  ),
  check(
    "content_feedback_page_path_length",
    sql`length(${table.pagePath}) between 1 and 500`,
  ),
  check(
    "content_feedback_page_title_length",
    sql`length(trim(${table.pageTitle})) between 1 and 200`,
  ),
  check(
    "content_feedback_status_check",
    sql`${table.status} in ('pending', 'reviewing', 'resolved')`,
  ),
  check(
    "content_feedback_admin_note_length",
    sql`${table.adminNote} is null or length(trim(${table.adminNote})) between 1 and 1000`,
  ),
]);

export const systemEvents = sqliteTable("system_events", {
  id: text("id").primaryKey(),
  type: text("type", {
    enum: ["feedback.created", "discussion.question.created", "user.created"],
  }).notNull(),
  actorUserId: text("actor_user_id"),
  entityId: text("entity_id").notNull(),
  payloadJson: text("payload_json").notNull(),
  status: text("status", {
    enum: ["pending", "queued", "delivered", "dead"],
  }).notNull().default("pending"),
  attemptCount: integer("attempt_count").notNull().default(0),
  lastErrorCode: text("last_error_code"),
  createdAt: integer("created_at").notNull(),
  queuedAt: integer("queued_at"),
  deliveredAt: integer("delivered_at"),
}, (table) => [
  index("system_events_status_created_idx").on(table.status, table.createdAt),
  index("system_events_type_created_idx").on(table.type, table.createdAt),
  check(
    "system_events_type_check",
    sql`${table.type} in ('feedback.created', 'discussion.question.created', 'user.created')`,
  ),
  check(
    "system_events_status_check",
    sql`${table.status} in ('pending', 'queued', 'delivered', 'dead')`,
  ),
  check("system_events_attempt_count_check", sql`${table.attemptCount} >= 0`),
]);

export const notificationDeliveries = sqliteTable("notification_deliveries", {
  eventId: text("event_id")
    .notNull()
    .references(() => systemEvents.id, { onDelete: "cascade" }),
  channel: text("channel", { enum: ["discord"] }).notNull(),
  status: text("status", { enum: ["pending", "sent", "failed"] })
    .notNull()
    .default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastAttemptAt: integer("last_attempt_at"),
  externalMessageId: text("external_message_id"),
  deliveredAt: integer("delivered_at"),
}, (table) => [
  primaryKey({ columns: [table.eventId, table.channel] }),
  index("notification_deliveries_status_attempt_idx").on(
    table.status,
    table.lastAttemptAt,
  ),
  check("notification_deliveries_channel_check", sql`${table.channel} = 'discord'`),
  check(
    "notification_deliveries_status_check",
    sql`${table.status} in ('pending', 'sent', 'failed')`,
  ),
  check("notification_deliveries_attempts_check", sql`${table.attempts} >= 0`),
]);

export const learningSessions = sqliteTable("learning_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  curriculumSlug: text("curriculum_slug").notNull(),
  chapterSlug: text("chapter_slug").notNull(),
  locale: text("locale", { enum: ["ko", "en"] }).notNull(),
  startedAt: integer("started_at").notNull(),
  endedAt: integer("ended_at").notNull(),
  elapsedSeconds: integer("elapsed_seconds").notNull(),
  dwellSeconds: integer("dwell_seconds").notNull(),
  activeSeconds: integer("active_seconds").notNull(),
  heartbeatCount: integer("heartbeat_count").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("learning_sessions_started_idx").on(table.startedAt),
  index("learning_sessions_user_started_idx").on(table.userId, table.startedAt),
  index("learning_sessions_chapter_started_idx").on(
    table.curriculumSlug,
    table.chapterSlug,
    table.startedAt,
  ),
  check("learning_sessions_locale_check", sql`${table.locale} in ('ko', 'en')`),
  check(
    "learning_sessions_duration_check",
    sql`${table.elapsedSeconds} >= 0 and ${table.dwellSeconds} >= 0 and ${table.activeSeconds} >= 0 and ${table.activeSeconds} <= ${table.dwellSeconds} and ${table.dwellSeconds} <= ${table.elapsedSeconds}`,
  ),
]);

export const learningAttempts = sqliteTable("learning_attempts", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id").notNull(),
  sessionId: text("session_id").notNull(),
  userId: text("user_id").notNull(),
  curriculumSlug: text("curriculum_slug").notNull(),
  chapterSlug: text("chapter_slug").notNull(),
  questionId: text("question_id").notNull(),
  questionVersion: integer("question_version").notNull(),
  selectedAnswer: text("selected_answer").notNull(),
  isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
  attemptNumber: integer("attempt_number").notNull(),
  submittedAt: integer("submitted_at").notNull(),
}, (table) => [
  index("learning_attempts_submitted_idx").on(table.submittedAt),
  index("learning_attempts_user_submitted_idx").on(table.userId, table.submittedAt),
  index("learning_attempts_question_submitted_idx").on(
    table.curriculumSlug,
    table.chapterSlug,
    table.questionId,
    table.submittedAt,
  ),
  index("learning_attempts_session_question_idx").on(
    table.sessionId,
    table.questionId,
    table.attemptNumber,
  ),
  check("learning_attempts_version_check", sql`${table.questionVersion} > 0`),
  check("learning_attempts_attempt_check", sql`${table.attemptNumber} > 0`),
]);

export const courseVisitors = sqliteTable("course_visitors", {
  userId: text("user_id").notNull(),
  curriculumSlug: text("curriculum_slug").notNull(),
  firstAccessedAt: integer("first_accessed_at").notNull(),
  lastAccessedAt: integer("last_accessed_at").notNull(),
  accessCount: integer("access_count").notNull().default(1),
}, (table) => [
  primaryKey({ columns: [table.userId, table.curriculumSlug] }),
  index("course_visitors_curriculum_last_idx").on(table.curriculumSlug, table.lastAccessedAt),
  check("course_visitors_access_count_check", sql`${table.accessCount} > 0`),
]);

export const contentImpressions = sqliteTable("content_impressions", {
  path: text("path").primaryKey(),
  curriculumSlug: text("curriculum_slug").notNull(),
  chapterSlug: text("chapter_slug"),
  viewCount: integer("view_count").notNull().default(0),
  signedInViewCount: integer("signed_in_view_count").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("content_impressions_curriculum_idx").on(table.curriculumSlug),
  index("content_impressions_chapter_idx").on(table.curriculumSlug, table.chapterSlug),
  check(
    "content_impressions_counts_check",
    sql`${table.viewCount} >= 0 and ${table.signedInViewCount} >= 0 and ${table.signedInViewCount} <= ${table.viewCount}`,
  ),
]);

export const contentVisitors = sqliteTable("content_visitors", {
  userId: text("user_id").notNull(),
  path: text("path").notNull(),
  curriculumSlug: text("curriculum_slug").notNull(),
  chapterSlug: text("chapter_slug"),
  firstAccessedAt: integer("first_accessed_at").notNull(),
  lastAccessedAt: integer("last_accessed_at").notNull(),
  accessCount: integer("access_count").notNull().default(1),
}, (table) => [
  primaryKey({ columns: [table.userId, table.path] }),
  index("content_visitors_path_idx").on(table.path),
  index("content_visitors_curriculum_idx").on(table.curriculumSlug, table.chapterSlug),
  check("content_visitors_access_count_check", sql`${table.accessCount} > 0`),
]);

export const contentPublicationOverrides = sqliteTable("content_publication_overrides", {
  resourceKey: text("resource_key").primaryKey(),
  resourceKind: text("resource_kind", {
    enum: ["curriculum", "chapter"],
  }).notNull(),
  curriculumSlug: text("curriculum_slug").notNull(),
  chapterSlug: text("chapter_slug"),
  publicationStatus: text("publication_status", {
    enum: ["draft", "published", "archived"],
  }).notNull(),
  listing: text("listing", {
    enum: ["hidden", "listed", "unlisted"],
  }).notNull(),
  scheduledAt: integer("scheduled_at"),
  publishedAt: integer("published_at"),
  version: integer("version").notNull().default(1),
  updatedByUserId: text("updated_by_user_id").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("content_publication_overrides_curriculum_idx").on(
    table.curriculumSlug,
    table.chapterSlug,
  ),
  index("content_publication_overrides_schedule_idx").on(
    table.publicationStatus,
    table.scheduledAt,
  ),
  check(
    "content_publication_overrides_resource_kind_check",
    sql`${table.resourceKind} in ('curriculum', 'chapter')`,
  ),
  check(
    "content_publication_overrides_resource_identity_check",
    sql`(${table.resourceKind} = 'curriculum' and ${table.chapterSlug} is null and ${table.resourceKey} = 'curriculum:' || ${table.curriculumSlug}) or (${table.resourceKind} = 'chapter' and ${table.chapterSlug} is not null and ${table.resourceKey} = 'chapter:' || ${table.curriculumSlug} || '/' || ${table.chapterSlug})`,
  ),
  check(
    "content_publication_overrides_status_check",
    sql`${table.publicationStatus} in ('draft', 'published', 'archived')`,
  ),
  check(
    "content_publication_overrides_listing_check",
    sql`${table.listing} in ('hidden', 'listed', 'unlisted')`,
  ),
  check(
    "content_publication_overrides_schedule_check",
    sql`${table.publicationStatus} = 'draft' or ${table.scheduledAt} is null`,
  ),
  check(
    "content_publication_overrides_published_at_check",
    sql`${table.publicationStatus} = 'draft' or ${table.publishedAt} is not null`,
  ),
  check(
    "content_publication_overrides_version_check",
    sql`${table.version} > 0`,
  ),
]);

export const learningCompletions = sqliteTable("learning_completions", {
  userId: text("user_id").notNull(),
  chapterId: text("chapter_id").notNull(),
  completedAt: integer("completed_at").notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.chapterId] })]);

export const learningResume = sqliteTable("learning_resume", {
  userId: text("user_id").primaryKey(),
  chapterId: text("chapter_id").notNull(),
  sectionId: text("section_id").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const learningProgressImports = sqliteTable("learning_progress_imports", {
  userId: text("user_id").primaryKey(),
  importedAt: integer("imported_at").notNull(),
});

// 주장 장부의 확정(docs/fact-ledger.md). 주장과 발견 자체는 Git(facts/, ledger.generated.json)에 있고,
// 여기에는 owner 가 정한 것만 둔다: 확정의 사다리 맨 위 칸이다. digest 는 정할 때의 주장 내용이라,
// 주장이 바뀌면 확정이 낡았다는 것을 알 수 있다(다시 본다).
export const factDecisions = sqliteTable("fact_decisions", {
  itemKind: text("item_kind", { enum: ["claim", "finding"] }).notNull(),
  itemId: text("item_id").notNull(),
  digest: text("digest").notNull(),
  verdict: text("verdict", { enum: ["confirmed", "rejected"] }).notNull(),
  note: text("note"),
  version: integer("version").notNull().default(1),
  decidedByUserId: text("decided_by_user_id").notNull(),
  decidedAt: integer("decided_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.itemKind, table.itemId] }),
  check("fact_decisions_item_kind_check", sql`${table.itemKind} in ('claim', 'finding')`),
  check("fact_decisions_verdict_check", sql`${table.verdict} in ('confirmed', 'rejected')`),
  check("fact_decisions_version_check", sql`${table.version} > 0`),
]);

// 확정을 바꾼 기록. 지우지 않고 쌓는다: 되돌리기(U)와 "누가 언제 무엇을 정했나"를 여기서 읽는다.
export const factDecisionEvents = sqliteTable("fact_decision_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemKind: text("item_kind", { enum: ["claim", "finding"] }).notNull(),
  itemId: text("item_id").notNull(),
  digest: text("digest").notNull(),
  verdict: text("verdict", { enum: ["confirmed", "rejected", "cleared"] }).notNull(),
  note: text("note"),
  decidedByUserId: text("decided_by_user_id").notNull(),
  decidedAt: integer("decided_at").notNull(),
}, (table) => [
  index("fact_decision_events_item_idx").on(table.itemKind, table.itemId, table.id),
  check("fact_decision_events_item_kind_check", sql`${table.itemKind} in ('claim', 'finding')`),
  check("fact_decision_events_verdict_check", sql`${table.verdict} in ('confirmed', 'rejected', 'cleared')`),
]);

// One optimistic revision per account. Cursors deduplicate retried browser writes.
export const learningReviewBooks = sqliteTable("learning_review_books", {
  userId: text("user_id").primaryKey(),
  revision: integer("revision").notNull(),
  reviews: text("reviews").notNull(),
  cursors: text("cursors").notNull(),
});
