import { createContext, useContext, useSyncExternalStore } from "react";
import type { ReviewStore, ReviewGrade, ReviewRow } from "./review-book";

export const ReviewContext = createContext<ReviewStore | null>(null);
export const ReviewChapterContext = createContext("");
const empty = { rows: [] as ReviewRow[], available: true, sync: undefined };
const snapshot = () => empty;
const subscribe = () => () => {};

export function useReviews() {
  const book = useContext(ReviewContext);
  const chapterId = useContext(ReviewChapterContext);
  const state = useSyncExternalStore(book?.subscribe ?? subscribe, book?.getSnapshot ?? snapshot, snapshot);
  return { ...state, book, chapterId };
}

export function useRecordReview() {
  const book = useContext(ReviewContext);
  const chapterId = useContext(ReviewChapterContext);
  return (grades: ReviewGrade[]) => {
    if (chapterId) book?.record(chapterId, grades);
  };
}

// True when this chapter keeps a review notebook that grades are recorded into.
export function useReviewNotebookAvailable() {
  const book = useContext(ReviewContext);
  const chapterId = useContext(ReviewChapterContext);
  return Boolean(book && chapterId);
}
