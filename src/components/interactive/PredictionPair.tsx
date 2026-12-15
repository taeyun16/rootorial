import { useEffect, useId, useRef, useState } from "react";
import { useRecordReview } from "../../features/progress/ReviewContext";
import { useLocale } from "../../features/localization/localization";
import { parsePrediction, type PredictionFormat } from "../../features/learning/prediction-input";
import { ConceptReviewLink } from "./ConceptReviewLink";
import "./PredictionPair.css";

type Translation = readonly [ko: string, en: string];
type Copy = string | Translation;
type Scenario<T> = {
  condition: Copy;
  answer: T;
};

type Review = {
  href: `#${string}`;
  topic: Translation;
  example: Translation;
};

type Application<T> = {
  review: Review;
  prompt: Translation;
  answer: T;
  reasons: readonly [Translation, Translation];
  correct: 0 | 1;
  hint: Translation;
  explanation: Translation;
};

type Cases<T> = {
  application?: Application<T>;
  scenarios: readonly [Scenario<T>, Scenario<T>];
  commonMistake: {
    values: readonly [T, T];
    hint: Translation;
  };
};

export type PredictionTask = {
  title: Translation;
  prompt: Translation;
  hint: Translation;
  explanation: Translation;
  example: {
    question: Translation;
    choices: readonly [Copy, Copy];
    correct: 0 | 1;
    hint: Translation;
    explanation: Translation;
  };
} & ((Cases<number> & { format?: "integer" }) | (Cases<string> & { format: "path" | "ipv4" }));

type Check = "correct" | "format" | "specific" | "general" | null;

const formatHelp: Record<PredictionFormat, Translation> = {
  integer: ["단위 없이 정수를 입력하세요. 천 단위 쉼표는 사용할 수 있습니다.", "Enter a whole number without units. You can use commas to group thousands."],
  path: ["/로 시작하는 파일 경로를 적으세요. .과 ..은 실제 디렉터리 이름으로 풀어 쓰세요.", "Start the file path with / and expand any . or .. segments."],
  ipv4: ["0부터 255까지의 수 네 개를 점으로 구분하세요. 맨 앞의 불필요한 0과 / 뒤의 길이는 빼세요.", "Enter four numbers from 0 to 255 separated by dots. Omit leading zeros and the prefix length."],
};

function usePredictionCopy() {
  const { locale } = useLocale();
  const ko = locale === "ko";
  const text = (copy: Copy) => typeof copy === "string" ? copy : copy[ko ? 0 : 1];
  return { ko, text };
}

// Keep the example's answer local so it can't submit or grade the original pair.
function PracticeExample({ example, target, onReturn }: {
  example: PredictionTask["example"];
  target: "A" | "B";
  onReturn: () => void;
}) {
  const { ko, text } = usePredictionCopy();
  const [choice, setChoice] = useState<number | null>(null);
  const correct = choice === example.correct;
  return (
    <details className="prediction-example">
      <summary>{ko ? "다른 예제로 연습하기" : "Try a different example"}</summary>
      <fieldset>
        <legend>{text(example.question)}</legend>
        <div className="prediction-options">
          {example.choices.map((label, index) => (
            <button
              key={text(label)}
              type="button"
              aria-pressed={choice === index}
              data-correct={choice === index ? correct : undefined}
              onClick={() => setChoice(index)}
            >
              {text(label)}
            </button>
          ))}
        </div>
        <div role="status" aria-atomic="true" data-correct={choice === null ? undefined : correct}>
          {choice !== null && (
            <>
              <strong>{correct ? (ko ? "✓ 맞았습니다" : "✓ Correct") : (ko ? "다시 생각해 보세요" : "Try again")}</strong>{" "}
              {text(correct ? example.explanation : example.hint)}
            </>
          )}
        </div>
        <button type="button" className="prediction-return" onClick={onReturn}>
          {ko ? target + "로 돌아가기" : "Return to " + target}
        </button>
      </fieldset>
    </details>
  );
}

function PredictionReview({ review, field, returnLabel }: {
  review: Review;
  field: string;
  returnLabel: string;
}) {
  const { ko, text } = usePredictionCopy();
  const topic = text(review.topic);
  return (
    <ConceptReviewLink
      review={{ href: review.href, label: ko ? topic + " 복습" : "Review " + topic, example: text(review.example) }}
      returnTo={"#" + field}
      returnLabel={returnLabel}
    />
  );
}

// This form is separate so Enter, hints and retries never submit the original pair.
function ApplicationPractice({ task, format }: {
  task: Application<number | string>;
  format: PredictionFormat;
}) {
  const { ko, text } = usePredictionCopy();
  const id = useId();
  const recordReview = useRecordReview();
  const input = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState("");
  const [reason, setReason] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const ready = answer.trim() !== "" && reason !== null;
  const value = parsePrediction(answer, format);
  const rightReason = reason === task.correct;
  const result = !checked ? undefined
    : value === null ? "format"
    : value !== task.answer ? (rightReason ? "value" : "both")
    : rightReason ? "correct" : "reason";
  const solution = <p><strong>{ko ? "정답" : "Answer"} · {task.answer}</strong> {text(task.explanation)}</p>;

  return (
    <details className="prediction-application">
      <summary id="review-application">{ko ? "응용 실습 · 조건을 바꿔 풀어보기" : "Apply it · Try a new situation"}</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        if (!checked && value !== null) {
          recordReview([{ questionId: "@apply", correct: value === task.answer && rightReason }]);
        }
        setChecked(true);
        if (value === null) input.current?.focus();
      }}>
        <label htmlFor={id}>{text(task.prompt)}</label>
        <input
          id={id}
          ref={input}
          type="text"
          inputMode={format === "integer" ? "numeric" : "text"}
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          value={answer}
          aria-invalid={checked && value !== task.answer}
          aria-describedby={id + "-feedback"}
          onChange={(event) => {
            setAnswer(event.currentTarget.value);
            setChecked(false);
          }}
        />
        <fieldset aria-describedby={id + "-feedback"}>
          <legend>{ko ? "그렇게 판단한 근거는 무엇인가요?" : "Which rule supports your answer?"}</legend>
          {task.reasons.map((option, index) => (
            <label key={option[1]}>
              <input type="radio" id={id + "-reason-" + index} name={id + "-reason"} checked={reason === index} onChange={() => {
                setReason(index);
                setChecked(false);
              }} />
              {text(option)}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="button button-primary" disabled={!ready}>
          {ko ? "답과 근거 확인" : "Check answer and reason"}
        </button>
        <div role="status" id={id + "-feedback"} aria-atomic="true" data-result={result}>
          {result === "format" && text(formatHelp[format])}
          {result === "correct" && <>
            <strong>{ko ? "✓ 답과 근거가 모두 맞았습니다." : "✓ Both the answer and reason are correct."}</strong>
            {solution}
          </>}
          {result === "value" && <strong>{ko ? "근거는 맞습니다. 답을 다시 구해 보세요." : "Your reason is correct. Check the result again."}</strong>}
          {result === "reason" && <strong>{ko ? "답은 맞습니다. 근거를 다시 골라 보세요." : "Your answer is correct. Reconsider the reason."}</strong>}
          {result === "both" && <strong>{ko ? "답과 근거를 모두 다시 살펴보세요." : "Review both your answer and your reason."}</strong>}
          {checked && value !== null && result !== "correct" && <p>{text(task.hint)}</p>}
        </div>
        {checked && value !== null && result !== "correct" && (
          <>
            <PredictionReview
              review={task.review}
              field={result === "reason" ? id + "-reason-" + reason : id}
              returnLabel={result === "reason"
                ? text(["근거 선택으로 돌아가기", "Return to your reason"])
                : text(["응용 문제 답으로 돌아가기", "Return to your answer"])}
            />
            <details className="prediction-reveal">
              <summary>{ko ? "정답과 풀이 보기" : "Show answer and explanation"}</summary>
              {solution}
            </details>
          </>
        )}
      </form>
    </details>
  );
}

// Only the required comparison inside a lab reports mastery. The optional
// exercise below the chapter quiz remains independent of completion.
export function PredictionPair({ task, onSolvedChange }: {
  task: PredictionTask;
  onSolvedChange?: (solved: boolean) => void;
}) {
  const { ko, text } = usePredictionCopy();
  const id = useId();
  const recordReview = useRecordReview();
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);
  const [answers, setAnswers] = useState(["", ""]);
  const [checks, setChecks] = useState<Check[]>([null, null]);
  const [retryHints, setRetryHints] = useState<Check[]>([]);
  const format = task.format ?? "integer";
  const graded = checks.every((check) => check !== null && check !== "format");
  const solved = checks.every((check) => check === "correct");
  const hints = checks.map((check, i) => check ?? retryHints[i]);
  const missed = hints.findIndex((hint) => hint === "specific" || hint === "general");

  useEffect(() => {
    onSolvedChange?.(solved);
    // A reset or a changed prediction removes the evidence form.
    return () => onSolvedChange?.(false);
  }, [solved, onSolvedChange]);

  function checkAnswers() {
    const values = answers.map((value) => parsePrediction(value, format));
    const invalid = values.indexOf(null);
    if (invalid !== -1) {
      // Leave a valid answer intact while the learner repairs a typo.
      setChecks(checks.map((check, i) => values[i] === null ? "format" : check));
      (invalid === 0 ? first : second).current?.focus();
      return;
    }
    if (task.application && !graded) {
      recordReview([{ questionId: "@compare", correct: values.every((value, i) => value === task.scenarios[i].answer) }]);
    }
    setRetryHints([]);
    setChecks(values.map((value, i) => {
      if (value === task.scenarios[i].answer) return "correct";
      return value === task.commonMistake.values[i] ? "specific" : "general";
    }));
  }

  const ready = answers.every((answer) => answer.trim() !== "");
  const solution = (
    <div className="prediction-solution">
      <div className="prediction-values">
        <strong>A · {task.scenarios[0].answer}</strong>
        <strong>B · {task.scenarios[1].answer}</strong>
      </div>
      <p>{text(task.explanation)}</p>
    </div>
  );

  const Container = onSolvedChange ? "div" : "details";
  const Heading = onSolvedChange ? "div" : "summary";
  const label = onSolvedChange
    ? text(["필수 실습 · 결과 비교", "Required practice · Compare results"])
    : text(["선택 실습 · 두 조건 비교", "Optional practice · Compare two cases"]);

  return (
    <Container className={onSolvedChange ? "evidence-pair" : "prediction-pair"}>
      <Heading id={task.application ? "review-comparison" : undefined} className="prediction-heading">
        <span>{label}</span>
        <strong>{text(task.title)}</strong>
        {task.application && (
          <small>{ko ? "두 답을 맞히면 새 상황에서 답과 근거를 확인할 수 있어요." : "Solve both cases to try a new situation and check your reasoning."}</small>
        )}
      </Heading>
      <form aria-labelledby={id} onSubmit={(event) => {
        event.preventDefault();
        if (ready) checkAnswers();
      }}>
        <p id={id}>{text(task.prompt)}</p>
        <div className="prediction-cases">
          {task.scenarios.map(({ condition }, i) => {
            const check = checks[i];
            const hint = hints[i];
            const verdict = check === "specific" || check === "general" ? "incorrect" : check;
            const field = id + "-" + i;
            return (
              <div className="prediction-case" data-verdict={verdict ?? undefined} key={field}>
                <label htmlFor={field}><b>{i ? "B" : "A"}</b> {text(condition)}</label>
                <input
                  id={field}
                  ref={i === 0 ? first : second}
                  type="text"
                  inputMode={format === "integer" ? "numeric" : "text"}
                  autoCapitalize="off"
                  autoComplete="off"
                  spellCheck={false}
                  value={answers[i]}
                  aria-invalid={verdict === "incorrect" || verdict === "format"}
                  aria-describedby={hint === "specific" || hint === "general" ? field + "-result " + id + "-" + hint : field + "-result"}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setAnswers((previous) => previous.map((old, n) => n === i ? value : old));
                    setChecks((previous) => previous.map((old, n) => n === i ? null : old));
                  }}
                />
                <span id={field + "-result"} aria-live="polite">
                  {verdict === "format" && text(formatHelp[format])}
                  {verdict === "correct" && (ko ? "✓ 맞았습니다" : "✓ Correct")}
                  {verdict === "incorrect" && (ko ? "다시 생각해 보세요" : "Try again")}
                </span>
              </div>
            );
          })}
        </div>
        <div className="prediction-actions">
          <button type="submit" className="button button-primary" disabled={!ready}>{ko ? "두 답 확인" : "Check both answers"}</button>
          {graded && !solved && (
            <button type="button" className="button button-secondary" onClick={() => {
              setRetryHints(checks);
              setAnswers(answers.map((value, i) => checks[i] === "correct" ? value : ""));
              setChecks(checks.map((check) => check === "correct" ? check : null));
              (checks[0] === "correct" ? second : first).current?.focus();
            }}>{ko ? "오답만 다시 풀기" : "Retry missed answers"}</button>
          )}
          <button type="button" className="prediction-clear" onClick={() => {
            setRetryHints([]);
            setAnswers(["", ""]);
            setChecks([null, null]);
            first.current?.focus();
          }}>{ko ? "두 답 모두 지우기" : "Clear both answers"}</button>
        </div>
        <div role="status" aria-atomic="true">
          {solved && solution}
          {(["specific", "general"] as const).map((reason) => {
            const cases = ["A", "B"].filter((_, i) => hints[i] === reason);
            if (!cases.length) return null;
            return (
              <p className="prediction-hint" data-reason={reason} id={id + "-" + reason} key={reason}>
                <strong>{cases.join(" · ")} {ko ? "힌트" : "hint"}</strong>{" "}
                <span>{text(reason === "specific" ? task.commonMistake.hint : task.hint)}</span>
              </p>
            );
          })}
        </div>
        {missed !== -1 && task.application && (
          <PredictionReview
            review={task.application.review}
            field={id + "-" + missed}
            returnLabel={ko ? (missed === 0 ? "A" : "B") + " 답으로 돌아가기" : "Return to answer " + (missed === 0 ? "A" : "B")}
          />
        )}
        {missed !== -1 && (
          <PracticeExample
            example={task.example}
            target={missed === 0 ? "A" : "B"}
            onReturn={() => {
              const field = (missed === 0 ? first : second).current;
              field?.scrollIntoView({ block: "center", behavior: "instant" });
              field?.focus({ preventScroll: true });
              field?.select();
            }}
          />
        )}
        {graded && !solved && (
          <details className="prediction-reveal">
            <summary>{ko ? "정답과 풀이 보기" : "Show answers and explanation"}</summary>
            {solution}
          </details>
        )}
      </form>
      {solved && task.application && <ApplicationPractice task={task.application} format={format} />}
    </Container>
  );
}
