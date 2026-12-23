import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useRecordReview, useReviewNotebookAvailable } from "../../features/progress/ReviewContext";
import { ChapterReviewNotebook } from "./ChapterReviewNotebook";
import { ChapterStartLink } from "../ChapterStartLink";
import { ConceptReviewLink } from "./ConceptReviewLink";
import { ConceptHintExample } from "./ConceptHintExample";
import "./ConceptCheckRenderer.css";

export type ConceptQuestionSpec<QuestionId extends string> = {
  id: QuestionId;
  index: string;
  prompt: ReactNode;
  options: Array<{ value: string; label: ReactNode }>;
  correctAnswer: string;
  // Use the displayed choice by default. A diagram or formula can supply a custom label.
  answerLabel?: ReactNode;
  correctFeedback: ReactNode;
  incorrectFeedback: ReactNode;
  hints?: Record<string, ReactNode>;
  hintExample?: string;
  visual?: ReactNode;
  review?: { href: string; label: string; example?: string };
};

type ConceptCheckCopy = {
  kicker: string;
  title: string;
  description: string;
  correct: string;
  incorrect: string;
  checkAnswers: string;
  completed: string;
  retry?: string;
  idle: string;
  // Optional: name how a correct answer was reached, so a guess after a hint or
  // after opening the worked answer is not praised as an independent transfer.
  correctAfterRetry?: string;
  correctAfterReveal?: string;
  completedAfterRetry?: string;
  completedAfterReveal?: string;
};

type ConceptCheckRendererProps<QuestionId extends string> = {
  questions: Array<ConceptQuestionSpec<QuestionId>>;
  copy: ConceptCheckCopy;
  locale: "ko" | "en";
  // "follow-up" re-asks the transfer idea with one condition changed. Like "transfer", it is optional.
  purpose?: "core" | "transfer" | "follow-up";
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
  const notebookAvailable = useReviewNotebookAvailable();
  const form = useRef<HTMLFormElement>(null);
  // Switching views never resets an answer, a hint, or a prior grade.
  const [current, setCurrent] = useState<QuestionId | null>(null);
  const single = current !== null;
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string>>>({});
  const [graded, setGraded] = useState<Partial<Record<QuestionId, string>>>({});
  // Kept for the life of the form, so leaving and returning to the answer does not erase help already used.
  const [missed, setMissed] = useState<Partial<Record<QuestionId, true>>>({});
  const [revealed, setRevealed] = useState<Partial<Record<QuestionId, true>>>({});
  const submitted = questions.every(({ id }) => graded[id] !== undefined);
  const unanswered = questions.filter(({ id }) => !answers[id]);
  const allAnswered = unanswered.length === 0;
  const mastered = submitted && questions.every((question) => answers[question.id] === question.correctAnswer);
  const ko = locale === "ko";
  const wrong = questions.filter(({ id, correctAnswer }) => graded[id] !== undefined && graded[id] !== correctAnswer);
  const retry = copy.retry ?? (ko
    ? `다시 풀 문제는 ${wrong.length}개입니다. 아래에서 번호를 골라 힌트를 확인하세요.`
    : `${wrong.length} ${wrong.length === 1 ? "question" : "questions"} to retry. Choose a number below to see its hint.`);
  const edited = questions.filter(({ id }) => Object.hasOwn(graded, id) && graded[id] === undefined);
  const help = (id: QuestionId) => revealed[id] ? "reveal" : missed[id] ? "retry" : "first";
  const helpUsed = questions.some(({ id }) => revealed[id]) ? "reveal" : questions.some(({ id }) => missed[id]) ? "retry" : "first";
  const completed = (helpUsed === "reveal" ? copy.completedAfterReveal : helpUsed === "retry" ? copy.completedAfterRetry : undefined) ?? copy.completed;
  const revealedCopy = copy.correctAfterReveal ?? (purpose === "core"
    ? (locale === "ko" ? "풀이를 본 뒤 맞혔습니다" : "Correct after viewing the answer")
    : undefined);
  const correctCopy = (id: QuestionId) =>
    (help(id) === "reveal" ? revealedCopy : help(id) === "retry" ? copy.correctAfterRetry : undefined) ?? copy.correct;
  // A core answer picked after opening the worked answer is not counted as fixed: it stays in the notebook.
  const keptForReview = (id: QuestionId) => purpose === "core" && notebookAvailable && Boolean(revealed[id]);
  const questionAnchor = (id: QuestionId) => `quiz-${purpose}-${id}`;
  const submitId = `quiz-${purpose}-submit`;

  const position = questions.findIndex(q => q.id === current);
  const nextUnanswered = unanswered.find(q => questions.indexOf(q) > position) ?? unanswered[0];
  const nextWrong = wrong.find(q => questions.indexOf(q) > position) ?? wrong[0];

  function visit(id: QuestionId) {
    setCurrent(id);
    requestAnimationFrame(() => {
      const field = document.getElementById(questionAnchor(id));
      const map = form.current?.querySelector(".quiz-map");
      if (!field || !map || !form.current?.contains(field)) return;
      field.focus({ preventScroll: true });
      map.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  // A return link from a worked example can target a different question.
  useEffect(() => {
    if (!single) return;
    const reveal = () => {
      const id = questions.find(q => location.hash === `#quiz-${purpose}-${q.id}`)?.id;
      if (id) visit(id);
    };
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [single, purpose, questions]);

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
      recordReview(questions.filter(({ id, correctAnswer }) =>
        graded[id] === undefined && !(revealed[id] && answers[id] === correctAnswer)).map(({ id, correctAnswer }) => ({
        questionId: id, correct: answers[id] === correctAnswer,
      })));
    }
    const passed = questions.every((question) => answers[question.id] === question.correctAnswer);
    setGraded(answers);
    setMissed((current) => ({
      ...current,
      ...Object.fromEntries(questions.filter(({ id, correctAnswer }) => answers[id] !== correctAnswer).map(({ id }) => [id, true])),
    }));
    if (single) {
      const firstMiss = questions.find(q => answers[q.id] !== q.correctAnswer);
      if (firstMiss) visit(firstMiss.id);
      else requestAnimationFrame(() => {
        const summary = form.current?.querySelector<HTMLElement>(".concept-check-summary");
        summary?.focus({ preventScroll: true });
        summary?.scrollIntoView({ block: "center" });
      });
    }
    onMasteryChange(passed);
    onSubmitAttempt?.(answers as Record<QuestionId, string>);
  }

  function checkAnswersWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  const quiz = (
    <form ref={form} className="concept-check" data-single={single} data-check-purpose={purpose} onSubmit={checkAnswers}>
      <div className="concept-check-intro">
        <p className="concept-check-kicker">{copy.kicker}</p>
        <h3>{copy.title}</h3>
        <p>{copy.description}</p>
      </div>

      {questions.length > 1 && <nav className="quiz-map" aria-label={ko ? "문제 바로가기" : "Jump to a question"}>
        <div className="quiz-map-tools">
          <strong>{single
            ? (ko ? `문제 ${position + 1} / ${questions.length}` : `Question ${position + 1} of ${questions.length}`)
            : (ko ? "문제 선택" : "Questions")}</strong>
          <button type="button" className="quiz-layout" onClick={() => {
            if (single) setCurrent(null);
            else visit((wrong[0] ?? unanswered[0] ?? questions[0]).id);
          }}>
            {single ? (ko ? "전체 보기" : "Show all") : (ko ? "한 문제씩 풀기" : "One at a time")}
          </button>
        </div>
        {questions.map(({id, index, correctAnswer}) => {
          const checked = graded[id] !== undefined;
          const state = checked ? graded[id] === correctAnswer ? "correct" : "retry"
            : answers[id] ? "answered" : "empty";
          const label = {
            correct: ko ? "정답" : "Correct", retry: ko ? "다시 풀기" : "Retry",
            answered: ko ? "선택함" : "Answered", empty: ko ? "미선택" : "Unanswered",
          }[state];
          const content = <>
            {index}<span className="sr-only"> · {label}</span>
            <i aria-hidden="true">{checked ? (state === "correct" ? "✓" : "×") : answers[id] ? "•" : ""}</i>
          </>;
          const className = `quiz-jump is-${state}`;
          return single
            ? <button key={id} type="button" className={className} aria-current={current === id ? "step" : undefined}
                onClick={() => visit(id)}>{content}</button>
            : <ChapterStartLink key={id} className={className} href={`#${questionAnchor(id)}`}>{content}</ChapterStartLink>;
        })}
        <span>{ko ? `${questions.length - unanswered.length} / ${questions.length} 선택` : `${questions.length - unanswered.length} / ${questions.length} answered`}</span>
      </nav>}

      {questions.map((question, index) => {
        const chosen = graded[question.id];
        const checked = chosen !== undefined;
        const correct = chosen === question.correctAnswer;
        const hint = chosen ? question.hints?.[chosen] : undefined;
        const answerIndex = question.options.findIndex(option => option.value === question.correctAnswer);
        const answerLabel = question.answerLabel ?? (answerIndex < 0 ? null : (
          <>{String.fromCharCode(65 + answerIndex)} · {question.options[answerIndex].label}</>
        ));
        const feedbackId = `${question.id}-feedback`;
        const next = wrong.find((item) => questions.indexOf(item) > index) ?? wrong[0];
        return (
          <fieldset
            hidden={single && current !== question.id}
            id={questionAnchor(question.id)}
            tabIndex={-1}
            className={purpose === "core" ? "concept-question" : "concept-question concept-question-transfer"}
            aria-describedby={checked ? feedbackId : undefined}
            data-question-id={purpose === "core" ? question.id : undefined}
            data-transfer-question-id={purpose === "transfer" ? question.id : undefined}
            data-follow-up-question-id={purpose === "follow-up" ? question.id : undefined}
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
                  <strong>{correct ? correctCopy(question.id) : copy.incorrect}</strong>
                  {correct && <span>{answerLabel}</span>}
                </div>
                {correct ? (
                  <>
                    {keptForReview(question.id) && <p className="concept-feedback-kept">{ko
                      ? "풀이를 먼저 봤기 때문에 이 문제는 오답 노트에 남겨 두었습니다. 풀이를 보지 않고 오답 노트에서 다시 풀면 지워집니다."
                      : "Because you saw the answer first, this question is kept in your review notebook. Retry it there without the explanation to clear it."}</p>}
                    <p>{question.correctFeedback}</p>{question.visual}
                  </>
                ) : (
                  <>
                    {hint && <p>{hint}</p>}
                    {question.hintExample && <ConceptHintExample example={question.hintExample} ko={ko} />}
                    <details onToggle={(event) => {
                      if (event.currentTarget.open) setRevealed((current) => ({ ...current, [question.id]: true }));
                    }}>
                      <summary>{locale === "ko" ? "정답과 풀이 보기" : "Show answer and explanation"}</summary>
                      <strong>{answerLabel}</strong>
                      <p>{question.incorrectFeedback}</p>
                      {question.visual}
                    </details>
                  </>
                )}
                {!correct && question.review && (
                  <ConceptReviewLink
                    review={question.review}
                    returnTo={"#" + questionAnchor(question.id)}
                    returnLabel={purpose !== "core"
                      ? (ko ? "응용 문제로 돌아가기" : "Return to the practice question")
                      : (ko ? `${question.index}번 문제로 돌아가기` : `Return to question ${question.index}`)}
                  />
                )}
              </div>
            ) : null}
            {!single && purpose === "core" && edited.includes(question) && (
              <ChapterStartLink className="concept-retry-next" href={"#" + (next ? questionAnchor(next.id) : submitId)}>
                {next
                  ? (ko ? `다음 오답 · ${next.index}번` : `Next missed question · ${next.index}`)
                  : (ko ? "채점 버튼으로 이동" : "Go to the check button")} →
              </ChapterStartLink>
            )}
          </fieldset>
        );
      })}

      {single && (
        <div className="quiz-pager">
          <button type="button" disabled={position <= 0} onClick={() => visit(questions[position - 1].id)}>
            ← {ko ? "이전" : "Previous"}
          </button>
          {nextWrong && nextWrong.id !== current ? (
            <button type="button" onClick={() => visit(nextWrong.id)}>
              {ko ? `다음 오답 · ${nextWrong.index}번` : `Next retry · ${nextWrong.index}`} →
            </button>
          ) : nextUnanswered && nextUnanswered.id !== current ? (
            <button type="button" onClick={() => visit(nextUnanswered.id)}>
              {ko ? `다음 문제 · ${nextUnanswered.index}번` : `Next · ${nextUnanswered.index}`} →
            </button>
          ) : position < questions.length - 1 && allAnswered ? (
            <button type="button" onClick={() => visit(questions[position + 1].id)}>
              {ko ? "다음" : "Next"} →
            </button>
          ) : !allAnswered && <span>{ko ? "답을 하나 고르세요" : "Choose an answer"}</span>}
        </div>
      )}
      <div className="concept-check-actions" hidden={single && !allAnswered}>
        <button
          type="submit"
          id={submitId}
          className="button button-primary concept-check-submit"
          disabled={!allAnswered || (single && submitted)}
          onKeyDown={checkAnswersWithKeyboard}
        >
          {copy.checkAnswers}
        </button>
        <div className="concept-check-summary" tabIndex={-1} role="status" aria-live="polite" aria-atomic="true">
          {purpose === "core" && !submitted && !edited.length && (
            <strong className="concept-answer-count">
              {ko ? `${questions.length}문항 중 ${questions.length - unanswered.length}문항 선택`
                : `${questions.length - unanswered.length} of ${questions.length} answered`}
            </strong>
          )}
          {submitted ? (mastered ? completed : single
            ? (ko ? `다시 풀 문제 ${wrong.length}개 · 힌트를 읽고 답을 바꿔 보세요.` : `${wrong.length} to retry. Use the hints and change your answers.`)
            : retry) : edited.length
            ? (ko ? `${edited.length}문항 수정됨 · 다시 채점해 주세요.` : `${edited.length} edited · Check your answers again.`)
            : single && allAnswered
              ? (ko ? "답을 확인하면 다시 풀 문제로 이동해요." : "Check your answers to jump to the first missed question.")
              : copy.idle}
        </div>
        {purpose === "core" && unanswered.length > 0 && (
          <ChapterStartLink className="concept-unanswered" href={"#" + questionAnchor(unanswered[0].id)}>
            {ko ? `아직 풀지 않은 ${unanswered[0].index}번으로` : `Go to unanswered question ${unanswered[0].index}`} ↑
          </ChapterStartLink>
        )}
      </div>
      {!single && purpose === "core" && wrong.length > 0 && (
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
