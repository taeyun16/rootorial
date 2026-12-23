import { mergeCompletedSlugs, validateCompletedSlugs } from "./progress.ts";

export type ResumePoint = { chapterId: string; sectionId: string; updatedAt: number };
export type ProgressSnapshot = { completed: string[]; resume: ResumePoint | null };
export type ProgressRepository = {
  read: (userId: string) => Promise<ProgressSnapshot>;
  hasImported: (userId: string) => Promise<boolean>;
  importLegacy: (userId: string, completed: string[]) => Promise<void>;
  merge: (userId: string, progress: ProgressSnapshot) => Promise<ProgressSnapshot>;
};

export function validateResume(value: unknown): ResumePoint | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid resume point");
  const { chapterId, sectionId, updatedAt } = value as Record<string, unknown>;
  const [id] = validateCompletedSlugs([chapterId]);
  if (typeof sectionId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(sectionId)
    || typeof updatedAt !== "number" || !Number.isSafeInteger(updatedAt) || updatedAt < 0) {
    throw new Error("Invalid resume point");
  }
  return { chapterId: id, sectionId, updatedAt };
}

export function mergeProgress(...snapshots: ProgressSnapshot[]): ProgressSnapshot {
  const resume = snapshots.flatMap((s) => s.resume ? [s.resume] : [])
    .sort((a, b) => b.updatedAt - a.updatedAt || a.chapterId.localeCompare(b.chapterId) || a.sectionId.localeCompare(b.sectionId))[0] ?? null;
  return { completed: mergeCompletedSlugs(...snapshots.map((s) => s.completed)), resume };
}
