import { isRegisteredChapterId } from "../chapters/chapter-registry.ts";
import { currentVersion, priority, type ReviewRow } from "./review-book.ts";

// Each entry is a change, never a copy of the account's current total.
// Only a first import from a browser's existing account key can exceed one miss.
export type ReviewChange = { chapterId: string; clear: true } | (ReviewRow & { initial?: true });
export type ReviewBatch = { device: string; first: number; changes: ReviewChange[] };
export type ReviewResult = { rows: ReviewRow[]; revision: number };
export const batchLimit = 64;

function validateChange(input: unknown): ReviewChange {
  if (!input || typeof input !== "object") throw Error("Invalid review");
  const value = input as Record<string, unknown>;
  const {chapterId, questionId, version, misses, pending} = value;
  if (typeof chapterId !== "string" || !isRegisteredChapterId(chapterId)) throw Error("Invalid chapter");
  if (value.clear === true && Object.keys(value).length === 2) return {chapterId, clear: true};
  const initial = value.initial === true;
  if (typeof questionId !== "string" || typeof version !== "number" || !Number.isSafeInteger(version) || version < 1
    || !currentVersion(chapterId, questionId) || typeof pending !== "boolean"
    || typeof misses !== "number" || !Number.isSafeInteger(misses)
    || (initial ? misses < 1 : misses !== Number(pending))
    || Object.keys(value).length !== (initial ? 6 : 5)) throw Error("Invalid review change");
  const change = {chapterId, questionId, version, misses, pending};
  return initial ? {...change, initial: true} : change;
}

export function validateReviewBatch(input: unknown, allowEmpty = false): ReviewBatch {
  if (!input || typeof input !== "object") throw Error("Invalid review batch");
  const {device, first, changes} = input as Record<string, unknown>;
  if (typeof device !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(device)
    || typeof first !== "number" || !Number.isSafeInteger(first) || first < 1
    || !Array.isArray(changes) || (!allowEmpty && !changes.length) || changes.length > batchLimit
    || !Number.isSafeInteger(first + changes.length) || Object.keys(input).length !== 3) throw Error("Invalid review batch");
  return {device, first, changes: changes.map(validateChange)};
}

export function applyReviewChanges(rows: ReviewRow[], changes: ReviewChange[]) {
  let result = rows.slice();
  for (const change of changes) {
    const {chapterId} = change;
    if ("clear" in change) {
      result = result.filter(row => row.chapterId !== chapterId);
      continue;
    }
    const {questionId, version, pending} = change;
    if (currentVersion(chapterId, questionId) !== version) continue;
    const index = result.findIndex(row => row.chapterId === chapterId && row.questionId === questionId);
    if (index < 0 && !change.misses) continue;
    const misses = Math.min(Number.MAX_SAFE_INTEGER, (result[index]?.misses ?? 0) + change.misses);
    result[index < 0 ? result.length : index] = {chapterId, questionId, version, misses, pending};
  }
  return result.sort(priority);
}
