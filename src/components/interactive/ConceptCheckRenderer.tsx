import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useRecordReview } from "../../features/progress/ReviewContext";
import { ChapterReviewNotebook } from "./ChapterReviewNotebook";
import { ChapterStartLink } from "../ChapterStartLink";
import { ConceptReviewLink } from "./ConceptReviewLink";
import "./ConceptCheckRenderer.css";

export type ConceptQuestionSpec<QuestionId extends string> = {
  id: QuestionId;
  index: string;
  prompt: ReactNode;
  options: Array<{ value: string; label: ReactNode }>;
  correctAnswer: string;
  answerLabel: ReactNode;
  correctFeedback: ReactNode;
  incorrectFeedback: ReactNode;
  hints?: Record<string, ReactNode>;
  visual?: ReactNode;
  review?: { href: string; label: string };
};

type ConceptCheckCopy = {
  kicker: string;
  title: string;
  description: string;
  correct: string;
  incorrect: string;
  checkAnswers: string;
  completed: string;
  retry: string;
  idle: string;
};

type ConceptCheckRendererProps<QuestionId extends string> = {
  questions: Array<ConceptQuestionSpec<QuestionId>>;
  copy: ConceptCheckCopy;
  locale: "ko" | "en";
  purpose?: "core" | "transfer";
  onMasteryChange: (mastered: boolean) => void;
  onSubmitAttempt?: (answers: Record<QuestionId, string>) => void;
};

export function ConceptCheckRenderer<QuestionId extends string>({
  questions,
  copy,
  locale,
  purpose = "core",
  onMasteryChange,
  onSubmitAttempt,
}: ConceptCheckRendererProps<QuestionId>) {
  const recordReview = useRecordReview();
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string>>>({});
  const [graded, setGraded] = useState<Partial<Record<QuestionId, string>>>({});
  const submitted = questions.every(({ id }) => graded[id] !== undefined);
  const unanswered = questions.filter(({ id }) => !answers[id]);
  const allAnswered = unanswered.length === 0;
  const mastered = submitted && questions.every((question) => answers[question.id] === question.correctAnswer);
  const ko = locale === "ko";
  const wrong = questions.filter(({ id, correctAnswer }) => graded[id] !== undefined && graded[id] !== correctAnswer);
  const edited = questions.filter(({ id }) => Object.hasOwn(graded, id) && graded[id] === undefined);
  const questionAnchor = (id: QuestionId) => `quiz-${purpose}-${id}`;
  const submitId = `quiz-${purpose}-submit`;

  function chooseAnswer(questionId: QuestionId, answer: string) {
    if (answers[questionId] === answer) return;
    setAnswers((current) => ({ ...current, [questionId]: answer }));
    if (graded[questionId] !== undefined) {
      setGraded((current) => ({ ...current, [questionId]: undefined }));
      onMasteryChange(false);
    }
  }

  function chooseAnswerWithKeyboard(
    event: KeyboardEvent<HTMLButtonElement>,
    questionId: QuestionId,
    answer: string,
  ) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    chooseAnswer(questionId, answer);
  }

  function checkAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!allAnswered || submitted) return;
    if (purpose === "core") {
      recordReview(questions.filter(({ id }) => graded[id] === undefined).map(({ id, correctAnswer }) => ({
        questionId: id, correct: answers[id] === correctAnswer,
      })));
    }
    const passed = questions.every((question) => answers[question.id] === question.correctAnswer);
    setGraded(answers);
    onMasteryChange(passed);
    onSubmitAttempt?.(answers as Record<QuestionId, string>);
  }

  function checkAnswersWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  const quiz = (
    <form className="concept-check" data-check-purpose={purpose} onSubmit={checkAnswers}>
      <div className="concept-check-intro">
        <p className="concept-check-kicker">{copy.kicker}</p>
        <h3>{copy.title}</h3>
        <p>{copy.description}</p>
      </div>

      {questions.length > 1 && <nav className="quiz-map" aria-label={ko ? "문제 바로가기" : "Jump to a question"}>
        <span>{ko ? "문제 선택" : "Questions"}</span>
        {questions.map(({id, index, correctAnswer}) => {
          const checked = graded[id] !== undefined;
          const state = checked ? graded[id] === correctAnswer ? "correct" : "retry"
            : answers[id] ? "answered" : "empty";
          const label = {
            correct: ko ? "정답" : "Correct", retry: ko ? "다시 풀기" : "Retry",
            answered: ko ? "선택함" : "Answered", empty: ko ? "미선택" : "Unanswered",
          }[state];
          return <ChapterStartLink key={id} className={`quiz-jump is-${state}`} href={`#${questionAnchor(id)}`}>
            {index}<span className="sr-only"> · {label}</span>
            <i aria-hidden="true">{checked ? (state === "correct" ? "✓" : "×") : answers[id] ? "•" : ""}</i>
          </ChapterStartLink>;
        })}
        <span>{ko ? `${questions.length - unanswered.length} / ${questions.length} 선택` : `${questions.length - unanswered.length} / ${questions.length} answered`}</span>
      </nav>}

      {questions.map((question, index) => {
        const chosen = graded[question.id];
        const checked = chosen !== undefined;
        const correct = chosen === question.correctAnswer;
        const hint = chosen ? question.hints?.[chosen] : undefined;
        const feedbackId = `${question.id}-feedback`;
        const next = wrong.find((item) => questions.indexOf(item) > index) ?? wrong[0];
        return (
          <fieldset
            id={questionAnchor(question.id)}
            tabIndex={-1}
            className={purpose === "transfer" ? "concept-question concept-question-transfer" : "concept-question"}
            aria-describedby={checked ? feedbackId : undefined}
            data-question-id={purpose === "core" ? question.id : undefined}
            data-transfer-question-id={purpose === "transfer" ? question.id : undefined}
            key={question.id}
          >
            <legend>
              <span>{question.index}</span>
              <span className="concept-question-copy">{question.prompt}</span>
            </legend>
            <div className="concept-options">
              {question.options.map((option, optionIndex) => (
                <button
                  type="button"
                  className="concept-option"
                  aria-pressed={answers[question.id] === option.value}
                  data-verdict={chosen === option.value ? (correct ? "correct" : "incorrect") : undefined}
                  data-option-value={option.value}
                  onClick={() => chooseAnswer(question.id, option.value)}
                  onKeyDown={(event) => chooseAnswerWithKeyboard(event, question.id, option.value)}
                  key={option.value}
                >
                  <span aria-hidden="true">{chosen === option.value ? (correct ? "✓" : "×") : String.fromCharCode(65 + optionIndex)}</span>
                  <code>{option.label}</code>
                </button>
              ))}
            </div>
            {checked ? (
              <div
                className={`concept-feedback${correct ? " concept-feedback-correct" : " concept-feedback-incorrect"}`}
                id={feedbackId}
              >
                <div className="concept-feedback-header">
                  <strong>{correct ? copy.correct : copy.incorrect}</strong>
                  {correct && <span>{question.answerLabel}</span>}
                </div>
                {correct ? (
                  <><p>{question.correctFeedback}</p>{question.visual}</>
                ) : (
                  <>
                    {hint && <p>{hint}</p>}
                    <details>
                      <summary>{locale === "ko" ? "정답과 풀이 보기" : "Show answer and explanation"}</summary>
                      <strong>{question.answerLabel}</strong>
                      <p>{question.incorrectFeedback}</p>
                      {question.visual}
                    </details>
                  </>
                )}
                {!correct && question.review && (
                  <ConceptReviewLink
                    review={question.review}
                    returnTo={"#" + questionAnchor(question.id)}
                    returnLabel={purpose === "transfer"
                      ? (ko ? "전이 문제로 돌아가기" : "Return to the transfer question")
                      : (ko ? `${question.index}번 문제로 돌아가기` : `Return to question ${question.index}`)}
                  />
                )}
              </div>
            ) : null}
            {purpose === "core" && edited.includes(question) && (
              <ChapterStartLink className="concept-retry-next" href={"#" + (next ? questionAnchor(next.id) : submitId)}>
                {next
                  ? (ko ? `다음 오답 · ${next.index}번` : `Next missed question · ${next.index}`)
                  : (ko ? "채점 버튼으로 이동" : "Go to the check button")} →
              </ChapterStartLink>
            )}
          </fieldset>
        );
      })}

      <div className="concept-check-actions">
        <button
          type="submit"
          id={submitId}
          className="button button-primary concept-check-submit"
          disabled={!allAnswered}
          onKeyDown={checkAnswersWithKeyboard}
        >
          {copy.checkAnswers}
        </button>
        <div className="concept-check-summary" role="status" aria-live="polite">
          {submitted ? (mastered ? copy.completed : copy.retry) : edited.length
            ? (ko ? `${edited.length}문항 수정됨 · 다시 채점해 주세요.` : `${edited.length} edited · Check your answers again.`)
            : copy.idle}
        </div>
      </div>
      {purpose === "core" && wrong.length > 0 && (
        <nav className="concept-retry-list" aria-label={ko ? "오답 복습" : "Review missed questions"}>
          <strong>{ko ? `다시 볼 문제 ${wrong.length}개` : `Questions to retry · ${wrong.length}`}</strong>
          {wrong.map(({ id, index }) => (
            <ChapterStartLink key={id} className="concept-retry-link" href={"#" + questionAnchor(id)}>
              {ko ? index + "번" : "Q" + index}
            </ChapterStartLink>
          ))}
        </nav>
      )}
    </form>
  );

  // Discussable places its direct content in one grid cell. Keep both forms in normal flow.
  return purpose === "core" ? (
    <div className="concept-check-group">
      <ChapterReviewNotebook questions={questions} locale={locale} />
      {quiz}
    </div>
  ) : quiz;
}
