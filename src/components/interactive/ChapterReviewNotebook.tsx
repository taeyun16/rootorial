import { useEffect, useRef, useState } from "react";
import { useRecordReview, useReviews } from "../../features/progress/ReviewContext";
import type { ConceptQuestionSpec } from "./ConceptCheckRenderer";
import { ConceptReviewLink } from "./ConceptReviewLink";
import { ConceptHintExample } from "./ConceptHintExample";
import "./ReviewNotebook.css";

type Question = ConceptQuestionSpec<string>;

function RetryQuestion({ question, ko, next, last }: { question: Question; ko: boolean; next: () => void; last: boolean }) {
  const record = useRecordReview();
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const correct = answer === question.correctAnswer;
  useEffect(() => {
    form.current?.focus({ preventScroll: true });
    form.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  return (
    <form id="review-retry" ref={form} tabIndex={-1} aria-labelledby="retry-prompt" onSubmit={event => {
      event.preventDefault();
      if (!answer || checked) return;
      record([{ questionId: question.id, correct }]);
      setChecked(true);
    }}>
      <fieldset>
        <legend id="retry-prompt">{question.index} · {question.prompt}</legend>
        {question.options.map(option => (
          <label key={option.value}>
            <input type="radio" name="retry" value={option.value} checked={answer === option.value}
              disabled={checked && correct} onChange={() => { setAnswer(option.value); setChecked(false); }} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
      <div role="status" data-correct={checked ? correct : undefined}>
        {checked && (correct ? question.correctFeedback : <>
          <strong>{ko ? "다른 답을 골라 보세요. " : "Try another answer. "}</strong>
          {question.hints?.[answer]}
        </>)}
      </div>
      {checked && !correct && question.hintExample && <ConceptHintExample example={question.hintExample} ko={ko} />}
      {checked && !correct && question.review && (
        <ConceptReviewLink review={question.review} returnTo="#review-retry"
          returnLabel={ko ? "오답 노트로 돌아가기" : "Return to the review notebook"} />
      )}
      {checked && correct
        ? <button type="button" className="button button-primary" onClick={next}>{last ? (ko ? "복습 마치기" : "Finish review") : (ko ? "다음 복습으로" : "Continue review")}</button>
        : <button type="submit" className="button button-primary" disabled={!answer || checked}>{ko ? "이 문제만 채점" : "Check this question"}</button>}
    </form>
  );
}

function focusPractice(id: string) {
  const app = id === "@apply" && document.getElementById("review-application");
  const heading = app || document.getElementById("review-comparison");
  if (!heading) return;
  for (let el = heading.parentElement; el; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  const target = heading.parentElement?.querySelector("input") ?? heading;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center", behavior: "instant" });
}

export function ChapterReviewNotebook({ questions, locale }: { questions: Question[]; locale: "ko" | "en" }) {
  const { rows, chapterId, book, available, sync } = useReviews();
  const [active, setActive] = useState("");
  const [confirm, setConfirm] = useState(false);
  const summary = useRef<HTMLElement>(null);
  const ko = locale === "ko";
  const history = rows.filter(row => row.chapterId === chapterId);
  const pending = history.filter(row => row.pending);
  const question = questions.find(q => q.id === active && history.some(row => row.questionId === active));
  if (!book || (!history.length && available && sync !== "error")) return null;

  function start(id: string) {
    setActive(id);
    if (id.startsWith("@")) focusPractice(id);
    else if (!id) summary.current?.focus();
  }

  return (
    <details className="review-notebook" data-sync={sync}>
      <summary id="review-notebook" ref={summary}>
        {ko ? "오답 노트" : "Review notebook"} · {sync === "error"
          ? (ko ? "동기화 확인 필요" : "Check sync")
          : pending.length
          ? (ko ? `다시 풀기 ${pending.length}개` : `${pending.length} to retry`)
          : (ko ? "남은 문제 없음" : "No questions left")}
      </summary>
      <p>{ko ? "자주 틀린 문제부터 보여 드려요. 복습은 장 완료에 영향을 주지 않아요."
        : "Most missed first. Reviews do not change chapter completion."}</p>
      <p role="status">
        {sync === "error" ? <>
          {ko ? "계정과 동기화하지 못했어요." : "Could not sync with your account."}
          <button type="button" onClick={() => void book.sync?.()}>{ko ? "동기화 다시 시도" : "Retry sync"}</button>
        </> : sync === "syncing" ? (ko ? "계정과 동기화 중…" : "Syncing with your account…")
          : sync === "synced" ? (ko ? "계정에 저장됐어요. 다른 기기에서도 이어서 복습할 수 있어요." : "Saved to your account. Continue on another device.")
          : available ? (ko ? "이 브라우저에만 저장돼요." : "Saved only in this browser.") : null}
        {!available && (ko ? " 브라우저에 저장할 수 없어 동기화되지 않은 기록은 이 페이지에서만 유지돼요." : " Browser storage unavailable. Unsynced changes last only on this page.")}
      </p>
      {pending.map(({ questionId, misses }) => {
        const q = questions.find(item => item.id === questionId);
        const label = q ? (ko ? `이해 확인 ${q.index}번` : `Concept check ${q.index}`)
          : questionId === "@compare" ? (ko ? "두 조건 비교" : "Compare two cases")
          : (ko ? "응용 실습" : "Apply it");
        return (
          <button type="button" className="review-item" key={questionId} data-review={questionId}
            onClick={() => questionId === active && q ? document.getElementById("review-retry")?.focus() : start(questionId)}>
            <span>{label} · {ko ? `오답 ${misses}회` : `Missed ${misses}×`} →</span>
            {q && <span>{q.prompt}</span>}
            {questionId === "@apply" && <span>{ko ? "두 조건을 모두 맞히면 응용 문제가 열려요." : "Solve both cases to unlock the application."}</span>}
          </button>
        );
      })}
      {question && <RetryQuestion key={question.id} question={question} ko={ko} last={!pending.length} next={() => start(pending[0]?.questionId ?? "")} />}
      {history.length > 0 && (confirm ? <div>
        {sync ? (ko ? "모든 기기에서 이 장의 오답 기록을 지울까요?" : "Clear this chapter’s review history on all devices?")
          : (ko ? "이 장의 오답 기록만 지울까요?" : "Clear just this chapter’s review history?")}
        <button type="button" onClick={() => setConfirm(false)}>{ko ? "취소" : "Cancel"}</button>
        <button type="button" onClick={() => {
          setConfirm(false);
          setActive("");
          book.clearChapter(chapterId);
        }}>{ko ? "지우기" : "Clear"}</button>
      </div> : <button type="button" onClick={() => setConfirm(true)}>{ko ? "이 장의 오답 기록 지우기" : "Clear this chapter’s review history"}</button>)}
    </details>
  );
}
