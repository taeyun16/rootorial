import { useAuth } from "@clerk/tanstack-react-start";
import { AccountReviews, type ReviewTransport } from "../features/progress/review-sync";
import { ReviewBook, type ReviewStore } from "../features/progress/review-book";
import { ReviewContext } from "../features/progress/ReviewContext";
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { accountProgressKey, anonymousProgressKey, parseStoredProgress } from "../features/progress/progress";
import { getMyProgress, getMyReviews, syncMyProgress, syncMyReviews } from "../features/progress/progress.functions";
import { ProgressClient, type ClientProgress, type ProgressStatus, type ProgressTransport } from "../features/progress/progress-client";
import type { ResumePoint } from "../features/progress/progress-repository";
import { useClerkEnabled } from "./ClerkBoundary";
import { emptyDraftSnapshot, ExperimentDraftStore } from "../features/progress/experiment-drafts";
import { ExperimentDraftContext } from "../features/progress/useExperimentDraft";

export type { ProgressStatus };
type ProgressContextValue = ClientProgress & {
  markComplete: (slug: string) => Promise<void>;
  saveResume: (point: ResumePoint) => Promise<void>;
  retry: () => void;
  resetLocal?: () => boolean;
  resetFailed?: boolean;
};
const practiceKey = "rootorial-progress:rehearsal:v1";
const initial: ClientProgress = { completed: [], resume: null, status: "loading", storageAvailable: true };
const ProgressContext = createContext<ProgressContextValue | null>(null);

// Access can itself throw (blocked storage); let the adapter report that truthfully.
const browserStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
  removeItem: (key: string) => window.localStorage.removeItem(key),
};

function StoredProgressProvider({ children, storageKey, remote, reviewTransport, reviewsEnabled = true }: { reviewTransport?: ReviewTransport; reviewsEnabled?: boolean; children: ReactNode; storageKey: string; remote?: ProgressTransport }) {
  const [state, setState] = useState<ClientProgress>(initial);
  const [resetFailed, setResetFailed] = useState(false);
  const [practiceEpoch, setPracticeEpoch] = useState(0);
  const clientRef = useRef<ProgressClient | null>(null);
  const reviews = useMemo<ReviewStore | null>(() => {
    if (!reviewsEnabled) return null;
    return reviewTransport ? new AccountReviews(browserStorage, storageKey, reviewTransport) : new ReviewBook(browserStorage, storageKey);
  }, [reviewsEnabled, storageKey, reviewTransport]);
  useEffect(() => {
    if (!reviews) return;
    const sync = () => { void reviews.sync?.(); };
    if (reviews.sync) sync();
    else reviews.refresh();
    const refresh = (event: StorageEvent) => {
      if (event.key === null || event.key === reviews.key) reviews.refresh();
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
    };
  }, [reviews]);
  const drafts = useMemo(() => new ExperimentDraftStore(browserStorage, storageKey), [storageKey]);
  const draftState = useSyncExternalStore(drafts.subscribe, drafts.getSnapshot, () => emptyDraftSnapshot);
  useEffect(() => { drafts.start(); }, [drafts]);
  useEffect(() => {
    const client = new ProgressClient(browserStorage, storageKey, remote, setState);
    clientRef.current = client;
    let anonymousRaw: string | null = null;
    if (remote) {
      try { anonymousRaw = browserStorage.getItem(anonymousProgressKey); } catch { /* The adapter reports storage failure. */ }
    }
    const clearImportedAnonymous = () => {
      if (!remote || client.state.status !== "synced" || anonymousRaw === null) return;
      try {
        // Do not remove anonymous work added by another tab during the request.
        if (browserStorage.getItem(anonymousProgressKey) === anonymousRaw) browserStorage.removeItem(anonymousProgressKey);
      } catch { /* Safe to import again; completion inserts are idempotent. */ }
    };
    void client.start({ completed: parseStoredProgress(anonymousRaw), resume: null }).then(clearImportedAnonymous);
    const retry = () => { void client.flush().then(clearImportedAnonymous); };
    window.addEventListener("online", retry);
    const interval = remote ? window.setInterval(() => { if (navigator.onLine) retry(); }, 15_000) : null;
    return () => {
      client.dispose();
      clientRef.current = null;
      window.removeEventListener("online", retry);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [remote, storageKey]);
  const markComplete = useCallback((slug: string) => clientRef.current?.complete(slug) ?? Promise.resolve(), []);
  const saveResume = useCallback((point: ResumePoint) => clientRef.current?.resume(point) ?? Promise.resolve(), []);
  const retry = useCallback(() => { void clientRef.current?.retry(); }, []);
  const resetLocal = useCallback(() => {
    if (storageKey !== practiceKey || remote) return false;
    const reviewsReset = reviews?.reset?.() ?? true;
    const draftsReset = drafts.reset();
    const progressReset = clientRef.current?.reset() ?? false;
    // Reset transient quiz/prediction evidence even when disk removal fails and
    // LocalLearningTools correctly avoids reloading old persisted progress.
    setPracticeEpoch(epoch => epoch + 1);
    const success = reviewsReset && draftsReset && progressReset;
    setResetFailed(!success);
    return success;
  }, [drafts, reviews, storageKey, remote]);
  const storageAvailable = state.storageAvailable && draftState.storageAvailable;
  const status = !storageAvailable && state.status === "local" ? "memory" : state.status;
  return (
    <ReviewContext.Provider value={reviews}>
      <ExperimentDraftContext.Provider value={drafts}>
        <ProgressContext.Provider value={{ ...state, status, storageAvailable, markComplete, saveResume, retry, resetFailed, resetLocal: storageKey === practiceKey && !remote ? resetLocal : undefined }}>
          <Fragment key={practiceEpoch}>{children}</Fragment>
        </ProgressContext.Provider>
      </ExperimentDraftContext.Provider>
    </ReviewContext.Provider>
  );
}

function AccountProgressProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const remote = useMemo<ProgressTransport>(() => ({
    read: () => getMyProgress({ data: { expectedUserId: userId } }),
    merge: (snapshot) => syncMyProgress({ data: { expectedUserId: userId, completedSlugs: snapshot.completed, resume: snapshot.resume } }),
  }), [userId]);
  const reviewTransport = useMemo<ReviewTransport>(() => ({
    read: () => getMyReviews({ data: { expectedUserId: userId } }),
    write: batch => syncMyReviews({ data: { expectedUserId: userId, batch } }),
  }), [userId]);
  return <StoredProgressProvider storageKey={accountProgressKey(userId)} remote={remote} reviewTransport={reviewTransport}>{children}</StoredProgressProvider>;
}

function IdentityProgressProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  if (!isLoaded) return <ProgressContext.Provider value={{ ...initial, markComplete: async () => {}, saveResume: async () => {}, retry: () => {} }}>{children}</ProgressContext.Provider>;
  if (isSignedIn && userId) return <AccountProgressProvider key={userId} userId={userId}>{children}</AccountProgressProvider>;
  return <StoredProgressProvider key="anonymous" storageKey={anonymousProgressKey}>{children}</StoredProgressProvider>;
}

export function ProgressProvider({ children, isolated = false, reviewsEnabled = true }: { children: ReactNode; isolated?: boolean; reviewsEnabled?: boolean }) {
  const clerkEnabled = useClerkEnabled();
  if (isolated) return <StoredProgressProvider key="rehearsal" reviewsEnabled={reviewsEnabled} storageKey={practiceKey}>{children}</StoredProgressProvider>;
  return clerkEnabled ? <IdentityProgressProvider>{children}</IdentityProgressProvider> : <StoredProgressProvider storageKey={anonymousProgressKey}>{children}</StoredProgressProvider>;
}

export function useProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("useProgress must be inside ProgressProvider");
  return progress;
}
