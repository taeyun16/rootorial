import { useChapterLocation } from "./ChapterSequenceNavigation";
import { ChapterStartLink } from "./ChapterStartLink";
import { ChapterHeroAction } from "./ChapterHeroAction";
import { useId } from "react";
import { LearningLabGlossary } from "./LearningLabGlossary";
import { chapterAbbreviations, chapterTerms } from "../data/chapterTerms";
import { ChapterAbbreviations } from "./ChapterAbbreviations";
import { ChapterTerms } from "./ChapterTerms";
import { chapterPractice } from "../data/chapterPractice";
import { requestContentFeedback } from "../features/feedback/content-feedback-events";
import { useLocale } from "../features/localization/localization";

export function CurriculumChapterCompass({
  curriculumSlug,
  chapterSlug,
}: {
  curriculumSlug: string;
  chapterSlug: string;
}) {
  const { locale } = useLocale();
  const titleId = useId();
  const terms = chapterTerms[chapterSlug]?.slice(0, 5);
  const guide = chapterPractice[chapterSlug];
  if (!guide) return null;

  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const actions = guide.steps[locale];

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
        <h2 id={titleId}>{t("이번 장에서 할 일", "What you’ll do")}</h2>
        <span>{t("도움을 요청해도 진도는 그대로예요.", "Asking for help keeps your progress intact.")}</span>
      </header>

      <div className="curriculum-chapter-compass-body">
        <ol aria-label={t("완료에 필요한 핵심 행동", "Core actions for completion")}>
          {actions.map((action, index) => (
            <li key={action}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{index === 0 ? (
                <ChapterStartLink className="compass-start" href={guide.target}>{action} ↓</ChapterStartLink>
              ) : action}</strong>
            </li>
          ))}
        </ol>
        <div className="curriculum-chapter-compass-evidence">
          <span>{t("출력에서 함께 확인할 항목", "WHAT TO LOOK FOR IN THE OUTPUT")}</span>
          <p>{guide.observation[locale]}</p>
        </div>
      </div>

      <div className="curriculum-chapter-compass-terms">
        {terms && <div>
          <span>{t("먼저 확인할 용어", "TERMS TO CHECK FIRST")}</span>
          <ChapterTerms terms={terms.slice(0, 3)} />
        </div>}
        <button type="button" className="button button-secondary" onClick={openClarificationFeedback}>
          {t("용어나 결과 해석이 어려워요", "A term or a result is hard to interpret")}
        </button>
      </div>
      <ChapterAbbreviations items={chapterAbbreviations[chapterSlug] ?? []} />
      <LearningLabGlossary extraTerms={terms?.slice(3)} />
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
  const guide = chapterPractice[location.chapterSlug];
  if (!guide) return null;
  return (
    <ChapterHeroAction href={guide.target}>
      {locale === "ko" ? "지금 시작 · " : "Start · "}{guide.steps[locale][0]}
    </ChapterHeroAction>
  );
}
