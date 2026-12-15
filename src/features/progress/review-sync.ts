import { currentVersion, readReviews, ReviewStore, type ReviewGrade, type StoragePort } from "./review-book.ts";
import { applyReviewChanges, batchLimit, validateReviewBatch, type ReviewBatch, type ReviewChange, type ReviewResult } from "./review-changes.ts";

export type ReviewTransport = {
  read(): Promise<ReviewResult>;
  write(batch: ReviewBatch): Promise<ReviewResult>;
};

type Cache = ReviewResult & ReviewBatch;
function decode(raw: string): Cache {
  const value = JSON.parse(raw);
  if (!Array.isArray(value.changes) || !Number.isSafeInteger(value.revision) || value.revision < 0) throw Error("Invalid review cache");
  const {device, first, revision} = value;
  const changes: ReviewChange[] = [];
  for (let i = 0; i < value.changes.length; i += batchLimit) {
    changes.push(...validateReviewBatch({device, first: first + i, changes: value.changes.slice(i, i + batchLimit)}).changes);
  }
  if (!changes.length) validateReviewBatch({device, first, changes}, true);
  return {device, first, changes, revision, rows: readReviews(JSON.stringify(value.rows))};
}

// One account-specific key holds the optimistic view and ordered unsent changes.
// A response replaces only its own prefix, never edits made while it was in flight.
export class AccountReviews extends ReviewStore {
  private remote: ReviewTransport;
  private legacyKey: string;
  private cache?: Cache;
  private flight?: Promise<void>;
  private volatileFrom?: number;

  constructor(storage: StoragePort, progressKey: string, remote: ReviewTransport) {
    super(storage, progressKey + ":reviews:v2");
    this.remote = remote;
    this.legacyKey = progressKey + ":reviews:v1";
  }

  private load(): Cache {
    if (this.snapshot.available) {
      try {
        const raw = this.storage.getItem(this.key);
        if (raw) return decode(raw);
        if (!this.cache) {
          const rows = readReviews(this.storage.getItem(this.legacyKey));
          const cache: Cache = {
            device: crypto.randomUUID(), first: 1, revision: 0, rows,
            changes: rows.map(row => ({...row, initial: true})),
          };
          this.cache = cache;
          this.storage.setItem(this.key, JSON.stringify(cache));
          if (rows.length) this.storage.removeItem(this.legacyKey);
        }
      } catch {
        this.snapshot = {...this.snapshot, available: false};
      }
    }
    return this.cache ?? {device: crypto.randomUUID(), first: 1, revision: 0, rows: [], changes: []};
  }

  private save(cache: Cache, added = 0) {
    this.cache = cache;
    let available = this.snapshot.available;
    if (available) {
      try { this.storage.setItem(this.key, JSON.stringify(cache)); }
      catch {
        available = false;
        // A later reload will reuse the last durable sequence. Finish any
        // durable prefix, then send memory-only edits under a new device ID.
        this.volatileFrom = cache.first + cache.changes.length - added;
      }
    }
    this.emit(cache.rows, available, cache.changes.length ? "syncing" : "synced");
  }

  refresh() {
    this.cache = this.load();
    this.emit(this.cache.rows, this.snapshot.available, this.cache.changes.length ? "syncing" : "synced");
  }

  private enqueue(cache: Cache, changes: ReviewChange[]) {
    if (!changes.length) return;
    this.save({...cache, rows: applyReviewChanges(cache.rows, changes), changes: [...cache.changes, ...changes]}, changes.length);
    void this.sync();
  }
  record(chapterId: string, grades: ReviewGrade[]) {
    const cache = this.load();
    const changes: ReviewChange[] = [];
    for (const {questionId, correct} of grades) {
      const version = currentVersion(chapterId, questionId);
      if (!version || (correct && !cache.rows.some(row => row.chapterId === chapterId && row.questionId === questionId && row.pending))) continue;
      changes.push({chapterId, questionId, version, misses: correct ? 0 : 1, pending: !correct});
    }
    this.enqueue(cache, changes);
  }
  clearChapter(chapterId: string) {
    this.enqueue(this.load(), [{chapterId, clear: true}]);
  }

  sync() {
    if (!this.flight) this.flight = this.flush().finally(() => { this.flight = undefined; });
    return this.flight;
  }
  private async flush() {
    try {
      let cache = this.load();
      this.cache = cache;
      this.emit(cache.rows, this.snapshot.available, "syncing");
      do {
        if (this.volatileFrom !== undefined && cache.first >= this.volatileFrom) {
          this.volatileFrom = undefined;
          cache = {...cache, device: crypto.randomUUID(), first: 1};
          this.cache = cache;
        }
        const {device, first} = cache;
        const limit = this.volatileFrom === undefined ? batchLimit : Math.min(batchLimit, this.volatileFrom - first);
        const changes = cache.changes.slice(0, limit);
        const result = changes.length ? await this.remote.write({device, first, changes}) : await this.remote.read();
        const latest = this.load();
        if (latest.device !== device || latest.revision > result.revision) {
          this.refresh();
          return;
        }
        const next = Math.max(latest.first, first + changes.length);
        const remaining = latest.changes.slice(next - latest.first);
        cache = {device, first: next, revision: result.revision, changes: remaining, rows: applyReviewChanges(result.rows, remaining)};
        this.save(cache);
      } while (cache.changes.length);
    } catch {
      this.emit(this.snapshot.rows, this.snapshot.available, "error");
    }
  }
}
