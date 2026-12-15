import { readReviews } from "./review-book.ts";
import { applyReviewChanges, type ReviewBatch, type ReviewResult } from "./review-changes.ts";

type RecordRow = { revision: number; reviews: string; cursors: string };

export function d1ReviewRepository(database: D1Database, accessible: (chapterId: string) => boolean) {
  async function load(userId: string) {
    const row = await database.prepare("SELECT revision, reviews, cursors FROM learning_review_books WHERE user_id = ?")
      .bind(userId).first<RecordRow>();
    return {
      revision: row?.revision ?? 0,
      rows: readReviews(row?.reviews ?? null),
      cursors: row ? JSON.parse(row.cursors) as Record<string, number> : {},
    };
  }
  function visible({revision, rows}: ReviewResult): ReviewResult {
    return {revision, rows: rows.filter(row => accessible(row.chapterId))};
  }
  return {
    async read(userId: string) { return visible(await load(userId)); },
    async write(userId: string, batch: ReviewBatch) {
      // Commit the data and its acknowledgement atomically. Replay only the
      // unacknowledged suffix if the previous HTTP response was lost.
      for (let attempt = 0; attempt < 5; attempt++) {
        const state = await load(userId);
        const seen = state.cursors[batch.device] ?? 0;
        if (batch.first > seen + 1) throw Error("Missing review changes");
        const fresh = batch.changes.slice(seen + 1 - batch.first);
        if (!fresh.length) return visible(state);
        const rows = applyReviewChanges(state.rows, fresh.filter(change => accessible(change.chapterId)));
        state.cursors[batch.device] = seen + fresh.length;
        const cursors = JSON.stringify(state.cursors);
        if (cursors.length > 100_000) throw Error("Too many review devices");
        const revision = state.revision + 1;
        const saved = await database.prepare(`INSERT INTO learning_review_books (user_id, revision, reviews, cursors)
          VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET revision = excluded.revision,
          reviews = excluded.reviews, cursors = excluded.cursors
          WHERE learning_review_books.revision = ? RETURNING revision`)
          .bind(userId, revision, JSON.stringify(rows), cursors, state.revision).first();
        if (saved) return visible({revision, rows});
      }
      throw Error("Concurrent review changes. Please retry.");
    },
  };
}
