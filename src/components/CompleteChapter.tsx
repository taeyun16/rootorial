import { ChapterStartLink } from "./ChapterStartLink";
import { chapterPractice } from "../data/chapterPractice";
import { transformerLearningGuides, transformerLearningGuideSlugs } from "../data/transformerLearningGuide";
import { useLocalLearning } from "./LocalLearning";
import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { useProgress } from "./ProgressProvider";
import { useLocale } from "../features/localization/localization";
import { chapterId, TRANSFORMER_CURRICULUM_SLUG } from "../data/curriculum";
import { usePublicationPreview } from "./PublicationPreview";

type CompleteChapterProps = {
  slug: string;
  curriculumSlug?: string;
  canComplete?: boolean;
  lockedMessage?: string;
  steps?: { lab: boolean; followUp?: boolean; quiz: boolean };
};

function CheckpointLinks({ slug, steps }: Pick<CompleteChapterProps, "slug" | "steps">) {
  const { locale } = useLocale();
  if (!steps) return null;
  const ko = locale === "ko";
  const guide = transformerLearningGuideSlugs.find(key => key === slug);
  const targets = guide ? transformerLearningGuides[guide].coreActions : undefined;
  const lab = targets?.[0]?.href ?? chapterPractice[slug]?.target;
  if (!lab) return null;
  const tasks = [
    { href: lab, done: steps.lab, label: targets?.[0]?.label[locale] ?? (ko ? "필수 실습" : "Main lab") },
    ...(steps.followUp === undefined ? [] : [{
      href: targets?.[1]?.href ?? (slug === "boot-to-shell" ? "#diagnose" : "#incidents"),
      done: steps.followUp,
      label: targets?.[1]?.label[locale] ?? (ko ? "사례 진단" : "Diagnose"),
    }]),
    { href: "#check", done: steps.quiz, label: ko ? "이해 확인" : "Quiz" },
  ];
  const next = tasks.findIndex(item => !item.done);
  return (
    <nav className="checkpoint-links" aria-label={ko ? "완료 조건 바로가기" : "Go to a required activity"}>
      {tasks.map(({ href, done, label }, i) => (
        <ChapterStartLink key={href} href={href}
          className={`checkpoint-link${done ? " is-done" : i === next ? " is-next" : ""}`}>
          <span aria-hidden="true">{done ? "✓" : i + 1}</span>
          <div><small>{done ? (ko ? "완료" : "Done")
            : i === next ? (ko ? "여기서 계속" : "Continue here") : (ko ? "남은 활동" : "To do")}</small>
            <strong>{label}</strong></div>
          <span aria-hidden="true">↑</span>
        </ChapterStartLink>
      ))}
    </nav>
  );
}

export function CompleteChapter({
  slug,
  curriculumSlug = TRANSFORMER_CURRICULUM_SLUG,
  canComplete = true,
  lockedMessage,
  steps,
}: CompleteChapterProps) {
  const { completed, markComplete, retry, status, storageAvailable } = useProgress();
  const { locale } = useLocale();
  const preview = usePublicationPreview();
  const localLearning = useLocalLearning();
  const isKo = locale === "ko";
  const lockedMessageId = useId();
  const previewMessageId = useId();
  const resolvedLockedMessage = lockedMessage
    ?? (isKo
      ? "이해 확인을 마치면 챕터를 완료할 수 있습니다."
      : "Finish the knowledge check to complete this chapter.");
  const progressId = chapterId(curriculumSlug, slug);
  const isCompleted = completed.includes(progressId);

  if (preview && !localLearning) {
    return (
      <div>
        <button
          type="button"
          className="button button-primary complete-button"
          data-completion-ready={canComplete ? "true" : "false"}
          aria-describedby={previewMessageId}
          disabled
        >
          {isKo ? "미리보기에서는 완료할 수 없습니다" : "Completion is disabled in preview"}
        </button>
        <p id={previewMessageId} role="status">
          {isKo
            ? "공개 전 진도 데이터가 저장되지 않도록 비활성화했습니다."
            : "Disabled so preview activity cannot change learner progress."}
        </p>
      </div>
    );
  }

  if (isCompleted) {
    const message =
      status === "syncing"
        ? (isKo ? "진도를 계정에 저장하고 있습니다." : "Saving progress to your account.")
        : status === "synced"
          ? (isKo ? "진도가 계정에 저장되었습니다." : "Progress saved to your account.")
          : status === "error"
            ? (storageAvailable ? (isKo ? "이 기기에는 저장했지만 계정 동기화에 실패했습니다." : "Saved on this device, but account sync failed.") : (isKo ? "진도 저장에 실패했습니다. 이 페이지를 닫기 전에 다시 동기화하세요." : "Progress could not be saved. Sync again before closing this page."))
            : status === "memory"
              ? (isKo ? "브라우저 저장 공간을 사용할 수 없어 이 페이지에서만 진도를 유지합니다." : "Browser storage is unavailable. Progress lasts only on this page.")
              : (isKo ? "진도가 이 브라우저에 저장되었습니다." : "Progress saved in this browser.");

    return (
      <div className="completed-panel">
        <span className="completed-check">✓</span>
        <div>
          <strong>{isKo ? "챕터 완료" : "Chapter complete"}</strong>
          <p role="status">{message}</p>
        </div>
        {status === "error" || status === "memory" ? (
          <button className="text-link" type="button" onClick={retry}>
            {status === "memory" ? (isKo ? "다시 저장" : "Save again") : (isKo ? "다시 동기화" : "Sync again")}
          </button>
        ) : preview ? (
          <a className="completed-return-link" href={`/admin/preview/curricula/${curriculumSlug}`}>{isKo ? "커리큘럼으로" : "To curriculum"}</a>
        ) : (
          <Link className="completed-return-link" to="/curricula/$curriculumSlug" params={{ curriculumSlug }}>
            {isKo ? "커리큘럼으로" : "To curriculum"}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="chapter-completion">
      {!canComplete && <CheckpointLinks slug={slug} steps={steps} />}
      <button
        type="button"
        className="button button-primary complete-button"
        data-completion-ready={canComplete ? "true" : "false"}
        aria-describedby={!canComplete ? lockedMessageId : undefined}
        disabled={!canComplete || status === "loading" || status === "syncing"}
        onClick={() => void markComplete(progressId)}
      >
        {status === "loading"
          ? (isKo ? "진도 불러오는 중" : "Loading progress")
          : (isKo ? "이 챕터 완료하기" : "Complete this chapter")}{" "}
        <span aria-hidden="true">✓</span>
      </button>
      {!canComplete ? <p id={lockedMessageId} role="status">{resolvedLockedMessage}</p> : null}
      {status === "error" ? (
        <p role="status">
          {isKo ? "계정 진도를 불러오지 못했습니다." : "Could not load account progress."}{" "}
          <button className="text-link" type="button" onClick={retry}>
            {isKo ? "다시 시도" : "Try again"}
          </button>
        </p>
      ) : null}
    </div>
  );
}
