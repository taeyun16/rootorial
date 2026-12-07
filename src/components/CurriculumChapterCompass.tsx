import { useChapterLocation } from "./ChapterSequenceNavigation";
import { ChapterStartLink } from "./ChapterStartLink";
import { useId } from "react";
import { LearningLabGlossary } from "./LearningLabGlossary";
import { getCurriculum } from "../data/curriculum";
import { getChapterExperienceContract } from "../features/chapters/experience-contracts";
import { requestContentFeedback } from "../features/feedback/content-feedback-events";
import { useLocale } from "../features/localization/localization";

const interactionCopy = {
  "build-and-observe": {
    ko: ["구성 요소를 연결하세요", "설정을 적용해 실행하세요", "출력으로 결과를 확인하세요"],
    en: ["Connect the components", "Apply the settings and run", "Check the result in the output"],
  },
  "compare-and-tune": {
    ko: ["두 상태를 예측하세요", "같은 기준으로 비교하세요", "한 변수만 조정하세요"],
    en: ["Predict both states", "Compare them on the same basis", "Change one variable only"],
  },
  "predict-and-repair": {
    ko: ["결과를 먼저 예측하세요", "처음 실패한 단계를 찾으세요", "필요한 설정만 고쳐 다시 확인하세요"],
    en: ["Predict the result first", "Find the first step that failed", "Fix only the setting that needs it, then check again"],
  },
  "trace-and-diagnose": {
    ko: ["어디에서 측정할지 정하세요", "출력을 순서대로 추적하세요", "처음 실패한 단계를 찾으세요"],
    en: ["Decide where to measure", "Follow the output in order", "Find the first step that failed"],
  },
  "trade-off-and-review": {
    ko: ["평가 기준을 정하세요", "대안을 같은 지표로 비교하세요", "선택의 비용을 검토하세요"],
    en: ["Set evaluation criteria", "Compare options with the same metrics", "Review the cost of the choice"],
  },
} as const;

/** Chapter-specific first steps, and the element the "start" action jumps to, for chapters that have one. */
function chapterDomainStart(chapterSlug: string) {
  const domainActions = chapterSlug === "shell-and-filesystem"
    ? { ko: ["pwd를 입력하고 Enter를 누르세요", "출력 경로를 확인하고 다음 명령을 입력하세요", "만든 파일의 경로와 내용을 확인하세요"], en: ["Type pwd and press Enter", "Read the path, then enter the next command", "Verify the created file's path and contents"] }
    : chapterSlug === "interfaces-addresses-and-loopback"
      ? { ko: ["packet 경로를 먼저 예측하세요", "ip addr·ip route로 상태를 확인하세요", "상태 하나를 고치고 경로를 다시 실행하세요"], en: ["Predict the packet path", "Inspect state with ip addr and ip route", "Repair one state and run the path again"] }
      : chapterSlug === "network-namespaces-and-boundaries"
        ? { ko: ["process, listener, probe를 namespace에 배치하세요", "namespace별 lo와 socket 상태를 확인하세요", "같은 namespace와 격리된 경로를 비교하세요"], en: ["Place process, listener, and probe in namespaces", "Inspect each namespace's lo and socket state", "Compare local and isolated paths"] }
        : null;
  const firstTarget = chapterSlug === "shell-and-filesystem" ? "#practice" : chapterSlug === "interfaces-addresses-and-loopback" ? "#required-figure" : chapterSlug === "network-namespaces-and-boundaries" ? "#namespace-topology-lab" : null;
  return { domainActions, firstTarget };
}

export function CurriculumChapterCompass({
  curriculumSlug,
  chapterSlug,
}: {
  curriculumSlug: string;
  chapterSlug: string;
}) {
  const { locale } = useLocale();
  const titleId = useId();
  const curriculum = getCurriculum(curriculumSlug);
  const chapter = curriculum?.chapters[locale].find((candidate) => candidate.slug === chapterSlug);
  const contract = getChapterExperienceContract(`${curriculumSlug}/${chapterSlug}`);
  if (!curriculum || !chapter || !contract) return null;

  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const evidenceTerms = contract.linkedEvidence.split(" · ");
  const focusTerms = [...new Set([...chapter.concepts, ...evidenceTerms])].slice(0, 5);
  const { domainActions } = chapterDomainStart(chapterSlug);
  const actions = domainActions?.[locale] ?? interactionCopy[contract.interaction][locale];

  function openClarificationFeedback() {
    requestContentFeedback({
      kind: "confusing",
      message: isKo
        ? `어려운 용어 또는 증거 경계: \n막힌 설명: \n챕터: ${curriculumSlug}/${chapterSlug}`
        : `Difficult term or evidence boundary: \nWhere the explanation became unclear: \nChapter: ${curriculumSlug}/${chapterSlug}`,
    });
  }

  return (
    <section className="curriculum-chapter-compass" aria-labelledby={titleId} data-chapter-id={`${curriculumSlug}/${chapterSlug}`}>
      <header>
        <div>
          <p>{t("이번 장의 학습 순서", "CHAPTER COMPASS")}</p>
          <h2 id={titleId}>{t("예측하고, 실행하고, 확인하기", "Predict, run, and check")}</h2>
        </div>
        <span>{t("핵심 경로만 완료 · 도움 요청은 진도에 포함되지 않습니다", "Complete the core path · asking for help never affects progress")}</span>
      </header>

      <div className="curriculum-chapter-compass-body">
        <ol aria-label={t("완료에 필요한 핵심 행동", "Core actions for completion")}>
          {actions.map((action, index) => (
            <li key={action}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{action}</strong>
            </li>
          ))}
        </ol>
        <div className="curriculum-chapter-compass-evidence">
          <span>{t("출력에서 함께 확인할 항목", "WHAT TO LOOK FOR IN THE OUTPUT")}</span>
          <p>{contract.linkedEvidence}</p>
        </div>
      </div>

      <div className="curriculum-chapter-compass-terms">
        <div>
          <span>{t("먼저 확인할 용어", "TERMS TO CHECK FIRST")}</span>
          <ul>{focusTerms.map((term) => <li key={term}>{term}</li>)}</ul>
        </div>
        <button type="button" className="button button-secondary" onClick={openClarificationFeedback}>
          {t("용어나 결과 해석이 어려워요", "A term or a result is hard to interpret")}
        </button>
      </div>
      <LearningLabGlossary />
    </section>
  );
}

const compassCurricula = new Set(["linux-systems", "linux-networking", "infrastructure-design"]);

/**
 * Where a chapter shows its study-order compass: directly after the chapter's hero,
 * so the site header and the chapter title always come first.
 * The chapter being rendered comes from the navigation provider; chapters pass nothing.
 */
export function ChapterCompassSlot() {
  const location = useChapterLocation();
  if (!location || !compassCurricula.has(location.curriculumSlug)) return null;
  return <CurriculumChapterCompass curriculumSlug={location.curriculumSlug} chapterSlug={location.chapterSlug} />;
}

/**
 * The chapter's first action, shown in the hero right under the title so it is on the first screen.
 * Renders only for chapters that define a start target.
 */
export function ChapterStartSlot() {
  const { locale } = useLocale();
  const location = useChapterLocation();
  if (!location || !compassCurricula.has(location.curriculumSlug)) return null;
  const { domainActions, firstTarget } = chapterDomainStart(location.chapterSlug);
  if (!firstTarget || !domainActions) return null;
  return (
    <ChapterStartLink href={firstTarget}>
      {locale === "ko" ? "지금 시작 · " : "Start · "}{domainActions[locale][0]}
    </ChapterStartLink>
  );
}
