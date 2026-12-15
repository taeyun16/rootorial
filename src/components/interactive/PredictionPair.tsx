import { useId, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import { parsePrediction, type PredictionFormat } from "../../features/learning/prediction-input";
import "./PredictionPair.css";

type Translation = readonly [ko: string, en: string];
type Copy = string | Translation;
type Scenario<T> = {
  condition: Copy;
  answer: T;
};

type Cases<T> = {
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

// This optional exercise stays separate from the chapter's persisted mastery.
export function PredictionPair({ task }: { task: PredictionTask }) {
  const { ko, text } = usePredictionCopy();
  const id = useId();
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

  function checkAnswers() {
    const values = answers.map((value) => parsePrediction(value, format));
    const invalid = values.indexOf(null);
    if (invalid !== -1) {
      // Leave a valid answer intact while the learner repairs a typo.
      setChecks(checks.map((check, i) => values[i] === null ? "format" : check));
      (invalid === 0 ? first : second).current?.focus();
      return;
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

  return (
    <details className="prediction-pair">
      <summary>
        <span>{ko ? "선택 실습 · 두 조건 비교" : "Optional practice · Compare two cases"}</span>
        <strong>{text(task.title)}</strong>
      </summary>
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
    </details>
  );
}
