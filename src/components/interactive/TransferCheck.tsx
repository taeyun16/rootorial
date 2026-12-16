import { useId, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import { ChapterStartLink } from "../ChapterStartLink";
import { ConceptCheckRenderer, type ConceptQuestionSpec } from "./ConceptCheckRenderer";

// Each distractor carries its own hint. Mark the correct option with true.
export type TransferChoice = [value: string, label: string, hintOrCorrect: string | true];

export type TransferFollowUp = {
  prompt: string;
  choices: [TransferChoice, TransferChoice, TransferChoice];
  // Worked answer. Shown only after the learner commits to a prediction.
  example: string;
};

type TransferCheckProps = {
  question: ConceptQuestionSpec<string>;
  followUp: TransferFollowUp;
};

export function TransferCheck({ question, followUp }: TransferCheckProps) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [passed, setPassed] = useState(false);
  const [followUpPassed, setFollowUpPassed] = useState(false);
  const noteId = useId();
  const followUpAnswer = followUp.choices.find(([, , hint]) => hint === true)?.[0];
  if (!followUpAnswer) throw new Error("Missing follow-up answer");
  return (
    <section className="foundation-transfer-check" aria-label={t("다음 문제에 적용", "Apply to the next problem")}>
      <ConceptCheckRenderer locale={locale} purpose="transfer" questions={[question]} onMasteryChange={(next) => {
        setPassed(next);
        if (!next) setFollowUpPassed(false);
      }} copy={{
        kicker: t("선택 · 응용 문제", "OPTIONAL · PRACTICE"),
        title: t("조건이 바뀌면 결과는 어떨까요?", "What happens when the inputs change?"),
        description: t("답을 하나 고르고 확인하세요. 이 문제는 챕터 완료 조건에 포함되지 않습니다.", "Choose one answer and check it. This question is optional for chapter completion."),
        correct: t("새 문제에도 적용했습니다", "Applied to a new problem"),
        incorrect: t("다시 생각해 보세요", "Try another approach"),
        checkAnswers: t("응용 문제 채점하기", "Check my prediction"),
        completed: t("아래에서 조건을 하나 더 바꿔 예측해 보거나 이해 확인으로 넘어가세요.", "Predict one more changed condition below or continue to the concept check."),
        retry: t("힌트에서 놓친 조건을 확인하고 다른 보기를 골라 보세요.", "Read the hint and try a different answer."),
        idle: t("제출한 뒤에 풀이를 볼 수 있습니다.", "Submit to see the explanation."),
        correctAfterRetry: t("힌트를 보고 고쳐 맞혔습니다", "Correct after a hint"),
        correctAfterReveal: t("풀이를 본 뒤 맞혔습니다", "Correct after viewing the answer"),
        completedAfterRetry: t("힌트로 고친 원리를 아래의 바뀐 조건에 힌트 없이 적용해 보세요.", "Apply the idea from the hint to the changed condition below, this time without a hint."),
        completedAfterReveal: t("풀이를 읽은 뒤의 답입니다. 아래의 바뀐 조건으로 혼자 적용할 수 있는지 확인하세요.", "You answered after reading the explanation. Use the changed condition below to check that you can apply it on your own."),
      }} />
      {passed && <>
        <ConceptCheckRenderer locale={locale} purpose="follow-up" onMasteryChange={setFollowUpPassed} questions={[{
          id: question.id + "-follow-up",
          index: "02",
          prompt: followUp.prompt,
          options: followUp.choices.map(([value, label]) => ({ value, label })),
          correctAnswer: followUpAnswer,
          correctFeedback: followUp.example,
          incorrectFeedback: followUp.example,
          hints: Object.fromEntries(followUp.choices.map(([value, , hint]) => [value, hint === true ? undefined : hint])),
        }]} copy={{
          kicker: t("선택 · 조건 하나 바꾸기", "OPTIONAL · ONE CHANGE"),
          title: t("같은 원리로 다시 예측해 보세요", "Use the same idea to predict again"),
          description: t("조건 하나만 바꿨습니다. 예측을 고르고 확인하면 풀이가 열립니다.", "One condition has changed. Choose a prediction and check it to see the explanation."),
          correct: t("바뀐 조건에도 적용했습니다", "Applied to the changed condition"),
          incorrect: t("다시 생각해 보세요", "Try another approach"),
          checkAnswers: t("바뀐 조건 확인하기", "Check the changed condition"),
          completed: t("이유를 한 줄로 적어 보거나 이해 확인으로 넘어가세요.", "Write the reason in one line or continue to the concept check."),
          retry: t("힌트에서 바뀐 조건을 확인하고 다른 보기를 골라 보세요.", "Read the hint about what changed and try a different answer."),
          idle: t("예측을 고른 뒤에 풀이를 볼 수 있습니다.", "Choose a prediction to see the explanation."),
          correctAfterRetry: t("힌트를 보고 고쳐 맞혔습니다", "Correct after a hint"),
          correctAfterReveal: t("풀이를 본 뒤 맞혔습니다", "Correct after viewing the answer"),
          completedAfterRetry: t("처음에 무엇을 놓쳤는지 한 줄로 적어 보거나 이해 확인으로 넘어가세요.", "Note in one line what you missed at first, or continue to the concept check."),
          completedAfterReveal: t("풀이를 보지 않고 이유를 한 줄로 적어 보거나 이해 확인으로 넘어가세요.", "Without looking at the explanation, write the reason in one line, or continue to the concept check."),
        }} />
        {followUpPassed && <div className="transfer-explain">
          <label>
            <strong>{t("왜 그렇게 되는지 내 말로 적어 보기", "Explain why in your own words")}</strong>
            <textarea rows={2} autoComplete="off" aria-describedby={noteId} />
          </label>
          <small id={noteId}>{t("선택 메모입니다. 채점하거나 저장하지 않으며 위의 답을 바꾸면 지워집니다.", "Optional notes. They are not graded or saved and will clear if you change an answer above.")}</small>
        </div>}
        <ChapterStartLink className="learning-guide-start" href="#check">
          {t("이해 확인으로 이동", "Go to the concept check")} →
        </ChapterStartLink>
      </>}
    </section>
  );
}
