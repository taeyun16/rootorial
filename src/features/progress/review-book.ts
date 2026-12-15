import { getChapterRegistration, isRegisteredChapterId } from "../chapters/chapter-registry.ts";

export type ReviewRow = {
  chapterId: string;
  questionId: string;
  version: number;
  misses: number;
  pending: boolean;
};
export type ReviewGrade = { questionId: string; correct: boolean };
export type ReviewStatus = "syncing" | "synced" | "error";
type Snapshot = { rows: ReviewRow[]; available: boolean; sync?: ReviewStatus };
export type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function currentVersion(chapterId: string, questionId: string) {
  if (!isRegisteredChapterId(chapterId)) return;
  if (questionId === "@compare" || questionId === "@apply") return 1;
  const [course, chapter] = chapterId.split("/");
  const questions = getChapterRegistration(course, chapter)?.questions;
  if (questions && Object.hasOwn(questions, questionId)) return questions[questionId].version;
}

export function priority(a: ReviewRow, b: ReviewRow) {
  return Number(b.pending) - Number(a.pending) || b.misses - a.misses;
}

// Never restore answers or completion evidence. Discard retired and revised questions.
export function readReviews(raw: string | null): ReviewRow[] {
  if (!raw) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  const rows = new Map<string, ReviewRow>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const { chapterId, questionId, version, misses, pending } = item;
    if (typeof chapterId !== "string" || typeof questionId !== "string"
      || typeof version !== "number" || currentVersion(chapterId, questionId) !== version
      || !Number.isSafeInteger(misses) || misses < 1 || typeof pending !== "boolean") continue;
    rows.set(chapterId + "/" + questionId, { chapterId, questionId, version, misses, pending });
  }
  return [...rows.values()].sort(priority);
}

export function updateReviews(previous: ReviewRow[], chapterId: string, grades: ReviewGrade[]) {
  const rows = previous.slice();
  for (const { questionId, correct } of grades) {
    const version = currentVersion(chapterId, questionId);
    if (!version) continue;
    const i = rows.findIndex(row => row.chapterId === chapterId && row.questionId === questionId);
    if (i === -1 && correct) continue;
    const misses = Math.min(Number.MAX_SAFE_INTEGER, (rows[i]?.misses ?? 0) + (correct ? 0 : 1));
    rows[i === -1 ? rows.length : i] = { chapterId, questionId, version, misses, pending: !correct };
  }
  return rows.sort(priority);
}

export abstract class ReviewStore {
  readonly key: string;
  protected storage: StoragePort;
  protected snapshot: Snapshot = { rows: [], available: true };
  private listeners = new Set<() => void>();

  constructor(storage: StoragePort, key: string) {
    this.storage = storage;
    this.key = key;
  }
  abstract record(chapterId: string, grades: ReviewGrade[]): void;
  abstract clearChapter(chapterId: string): void;
  abstract refresh(): void;
  reset?(): boolean;
  sync?(): Promise<void>;
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  protected emit(rows: ReviewRow[], available: boolean, sync?: ReviewStatus) {
    this.snapshot = sync ? { rows, available, sync } : { rows, available };
    for (const listener of this.listeners) listener();
  }
}

export class ReviewBook extends ReviewStore {
  constructor(storage: StoragePort, progressKey: string) {
    super(storage, progressKey + ":reviews:v1");
  }
  refresh = () => {
    if (!this.snapshot.available) return;
    try { this.emit(readReviews(this.storage.getItem(this.key)), true); }
    catch { this.emit(this.snapshot.rows, false); }
  };
  private change(transform: (rows: ReviewRow[]) => ReviewRow[]) {
    let rows = this.snapshot.rows;
    if (!this.snapshot.available) {
      this.emit(transform(rows), false);
      return;
    }
    try { rows = readReviews(this.storage.getItem(this.key)); }
    catch {
      this.emit(transform(rows), false);
      return;
    }
    const next = transform(rows);
    if (!rows.length && !next.length) {
      if (this.snapshot.rows.length) this.emit([], true);
      return;
    }
    rows = next;
    try {
      if (rows.length) this.storage.setItem(this.key, JSON.stringify(rows));
      else this.storage.removeItem(this.key);
    } catch {
      this.emit(rows, false);
      return;
    }
    this.emit(rows, true);
  }
  record(chapterId: string, grades: ReviewGrade[]) {
    if (grades.length) this.change(rows => updateReviews(rows, chapterId, grades));
  }
  clearChapter(chapterId: string) {
    this.change(rows => rows.filter(row => row.chapterId !== chapterId));
  }
  reset() {
    let available = true;
    try { this.storage.removeItem(this.key); } catch { available = false; }
    this.emit([], available);
    return available;
  }
}
