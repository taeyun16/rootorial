import { useId } from "react";
import { ChapterTerms } from "./ChapterTerms";
import { ChapterStartLink } from "./ChapterStartLink";
import { LearningDisclosure } from "./OptionalLearningSection";
import { LearningLabGlossary } from "./LearningLabGlossary";
import {
  transformerLearningGuides,
  foundationPrerequisites,
  transformerLearningPhases,
  type TransformerLearningGuideSlug,
} from "../data/transformerLearningGuide";
import { requestContentFeedback } from "../features/feedback/content-feedback-events";
import { useLocale } from "../features/localization/localization";

export function TransformerStartLink({ chapterSlug, ko, en }: {
  chapterSlug: TransformerLearningGuideSlug;
  ko: string;
  en: string;
}) {
  const { locale } = useLocale();
  return (
    <ChapterStartLink href={transformerLearningGuides[chapterSlug].coreActions[0].href}>
      {locale === "ko" ? `지금 시작 · ${ko}` : `Start · ${en}`}
    </ChapterStartLink>
  );
}

export function TransformerLearningGuide({
  chapterSlug,
}: {
  chapterSlug: TransformerLearningGuideSlug;
}) {
  const { locale } = useLocale();
  const titleId = useId();
  const guide = transformerLearningGuides[chapterSlug];
  const prerequisite = foundationPrerequisites[chapterSlug];
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => (isKo ? ko : en);

  function openClarificationFeedback() {
    requestContentFeedback({
      kind: "confusing",
      message: isKo
        ? `어려운 용어 또는 개념: \n막힌 설명: \n챕터: ${chapterSlug}`
        : `Difficult term or concept: \nWhere the explanation became unclear: \nChapter: ${chapterSlug}`,
    });
  }

  return (
    <section className="transformer-learning-guide" id="chapter-compass" aria-labelledby={titleId}>
      <header className="transformer-learning-guide-header">
        <div>
          <p>{t("이번 장의 학습 순서", "CHAPTER COMPASS")}</p>
          <h2 id={titleId}>{t("지금 어디를 배우고 있나요?", "Where are you in the build?")}</h2>
        </div>
        <span className="transformer-learning-guide-budget">
          {t("핵심 경로만 완료 · 선택 실습은 건너뛰어도 됩니다", "Complete the core path · optional practice may be skipped")}
        </span>
      </header>

      <div className="transformer-learning-guide-path">
        <div>
          <span className="transformer-learning-guide-label">{t("완료에 필요한 핵심 행동", "CORE ACTIONS FOR COMPLETION")}</span>
          <p className="learning-guide-instruction">{t("설명을 읽은 뒤 아래 실습과 확인 문제를 순서대로 진행하세요. 선택 심화는 필요할 때 펼칠 수 있습니다.", "After reading the explanations, follow these exercises and questions in order. Open optional depth when you need it.")}</p>
          <ChapterStartLink className="learning-guide-start" href={guide.coreActions[0].href}>
            {t("첫 필수 실습으로 이동", "Go to the first required exercise")}
          </ChapterStartLink>
          <ol>
            {guide.coreActions.map((action, index) => (
              <li key={action.href}>
                <ChapterStartLink className="learning-guide-action" href={action.href}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{action.label[locale]}</strong>
                  <small>{t("이동", "Go")}</small>
                </ChapterStartLink>
              </li>
            ))}
          </ol>
        </div>
        <aside>
          <details className="learning-guide-optional">
            <summary>{t("선택 심화 안내", "Optional depth guide")}</summary>
            <p>{guide.optionalPath[locale]}</p>
            <strong>{t("선택 활동은 완료 조건이 아닙니다. 필수 실습과 확인 문제로 바로 이동해도 됩니다.", "Optional activities never block completion. You can go straight to the required exercises and questions.")}</strong>
          </details>
        </aside>
      </div>

      <ChapterTerms terms={guide.terms.slice(0, 2)} />
      <nav className="formula-review" aria-label={t("예시로 수식 읽기", "Worked examples")}>
        <strong>{t("예시로 수식 읽기", "Worked examples")}</strong>
        {prerequisite.review.map(item => (
          <ChapterStartLink key={item.href} className="formula-review-link" href={item.href}>
            {item.label[locale]} →
          </ChapterStartLink>
        ))}
      </nav>
      <LearningDisclosure title={t("학습 위치·선수개념·용어 자세히 보기", "Learning context, prerequisites, and terms")}>
      <ol className="transformer-learning-phases" aria-label={t("Transformer 학습 단계", "Transformer learning phases")}>
        {transformerLearningPhases.map((phase, index) => (
          <li
            className={index === guide.phaseIndex ? "is-current" : undefined}
            aria-current={index === guide.phaseIndex ? "step" : undefined}
            key={phase.en}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{phase[locale]}</strong>
          </li>
        ))}
      </ol>

      <div className="transformer-learning-guide-role">
        <span>{t("TRANSFORMER에서 다시 만나는 곳", "WHERE THIS RETURNS IN THE TRANSFORMER")}</span>
        <p>{guide.transformerRole[locale]}</p>
      </div>

      <div className="learning-guide-prerequisites">
        <strong>{t("선수개념과 이번 장의 연결", "Prerequisites and this chapter")}</strong>
        <p>{prerequisite.carry[locale]}</p>
      </div>

      <div className="transformer-key-terms">
        <div className="transformer-key-terms-heading">
          <div>
            <span>{t("더 알아볼 용어", "MORE TERMS")}</span>
            <h3>{t("실습에서 만나는 용어", "Terms in this exercise")}</h3>
          </div>
          <p>{t("아래 용어 읽기와 의견 보내기는 진도에 포함되지 않습니다.", "Reading terms or sending feedback does not affect progress.")}</p>
        </div>
        <dl>
          {guide.terms.slice(2).map((item) => (
            <div key={item.english}>
              <dt>
                <strong>{item.label[locale]}</strong>
                {item.label[locale].toLocaleLowerCase() !== item.english.toLocaleLowerCase() ? <span>{item.english}</span> : null}
              </dt>
              <dd>{item.definition[locale]}</dd>
            </div>
          ))}
        </dl>
        <div className="transformer-key-terms-feedback">
          <p>{t("설명이 막히면 현재 챕터와 위치를 포함해 알려주세요.", "If an explanation blocks you, send it with the current chapter and location.")}</p>
          <button type="button" className="button button-secondary" onClick={openClarificationFeedback}>
            {t("용어·설명이 막혔어요", "A term or explanation is unclear")}
          </button>
        </div>
      </div>
      <LearningLabGlossary />
      </LearningDisclosure>
    </section>
  );
}

/** Also available when the learner jumps straight from the chapter title to the lab. */
export function LabRecall({ question, explanation, example }: {
  question: string;
  explanation: string;
  example: string;
}) {
  const { locale } = useLocale();
  return (
    <details className="lab-recall">
      <summary>{locale === "ko" ? "짧은 복습" : "Quick review"} · {question}</summary>
      <p>{explanation}</p>
      <ChapterStartLink className="lab-recall-link" href={example}>
        {locale === "ko" ? "이 장의 숫자 예제로 연습하기" : "Try this chapter’s number example"} →
      </ChapterStartLink>
    </details>
  );
}
