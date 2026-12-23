import { useMemo, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import {
  evaluatePracticeMastery,
  type PracticeAttempt,
  type PracticeCheck,
} from "../../features/practice/practice";
import {
  attentionSecondFixture,
  attentionVisibleFixture,
  broadcastBrokenRightShape,
  broadcastLeftShape,
  broadcastRepairShapes,
  evaluateAttentionScoreShape,
  evaluateBroadcastShapes,
  reshapeSecondFixture,
  reshapeVisibleFixture,
  reshapeWithColumnChoice,
  vectorPracticeChallenges,
  type AttentionScoreOperation,
  type AttentionShapePrediction,
  type BroadcastFailureAxis,
  type BroadcastPrediction,
  type BroadcastRepair,
  type ReshapeColumnChoice,
  type ReshapePrediction,
  type Shape,
  type VectorPracticeChallengeId,
} from "../../features/vectors/vectors-practice";
import {
  PracticeChoice,
  PracticeDeck,
  PracticeResultChecks,
} from "../interactive/PracticeDeck";

type Attempts = Partial<Record<
  VectorPracticeChallengeId,
  PracticeAttempt<VectorPracticeChallengeId>
>>;

function shapeText(shape: Shape | null) {
  return shape ? `(${shape.join(", ")})` : "ShapeError";
}

function operationText(operation: AttentionScoreOperation) {
  return {
    "q-k-transpose": "Q @ K.T",
    "q-transpose-k": "Q.T @ K",
    "q-k": "Q @ K",
  }[operation];
}

export function VectorsPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<VectorPracticeChallengeId>("reshape-inference");
  const [attempts, setAttempts] = useState<Attempts>({});
  const [reshapePrediction, setReshapePrediction] =
    useState<ReshapePrediction | "">("");
  const [reshapeColumns, setReshapeColumns] =
    useState<ReshapeColumnChoice | "">("");
  const [broadcastPrediction, setBroadcastPrediction] =
    useState<BroadcastPrediction | "">("");
  const [broadcastAxis, setBroadcastAxis] =
    useState<BroadcastFailureAxis | "">("");
  const [broadcastRepair, setBroadcastRepair] =
    useState<BroadcastRepair | "">("");
  const [attentionPrediction, setAttentionPrediction] =
    useState<AttentionShapePrediction | "">("");
  const [attentionOperation, setAttentionOperation] =
    useState<AttentionScoreOperation | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(() => vectorPracticeChallenges.map((challenge) => {
    const localized = {
      "reshape-inference": {
        skillId: t("재현", "reproduce"),
        label: "reshape(3, ?)",
        title: t("두 입력 모두 세 행으로 만드세요", "Make both inputs have three rows"),
        summary: t(
          "원소 수가 달라져도 같은 코드로 세 행을 유지합니다.",
          "Keep three rows with the same code even when the element count changes.",
        ),
      },
      "broadcast-repair": {
        skillId: t("진단", "diagnose"),
        label: t("Broadcast 경계", "Broadcast boundary"),
        title: t("오른쪽부터 첫 비호환 축을 찾으세요", "Find the first incompatible axis from the right"),
        summary: t(
          "실패를 예측하고, 첫 경계를 지목한 뒤 오른쪽 operand만 최소 수정합니다.",
          "Predict the failure, find the first axis that breaks, then make the smallest fix to the right operand only.",
        ),
      },
      "attention-score-shape": {
        skillId: t("전이", "transfer"),
        label: "QKᵀ shape",
        title: t("내적 shape를 Attention score로 확장하세요", "Extend dot-product shape to Attention scores"),
        summary: t(
          "모든 query가 모든 key와 점수를 만들도록 하나의 행렬식을 두 입력에 적용합니다.",
          "Apply one matrix expression to two inputs so every query receives a score for every key.",
        ),
      },
    }[challenge.id];
    return { ...challenge, ...localized };
  }), [isKo]);

  const mastery = useMemo(
    () => evaluatePracticeMastery(challenges, attempts),
    [attempts, challenges],
  );

  const resultLabels = {
    idle: t("예측과 선택 영역을 채운 뒤 실행하세요.", "Make a prediction, set the controls, then run."),
    passed: t("이 문제의 증거가 완성되었습니다.", "This challenge is complete."),
    failed: t("첫 실패 규칙을 확인하고 같은 문제를 다시 실행하세요.", "Inspect the first failed rule, then run the same challenge again."),
    expected: t("기대 규칙", "EXPECTED"),
    actual: t("실제 결과", "ACTUAL"),
    firstFailed: t("먼저 고칠 규칙", "FIX THIS RULE FIRST"),
  };

  const updateAttempt = (
    challengeId: VectorPracticeChallengeId,
    checks: readonly PracticeCheck[],
  ) => {
    setAttempts((current) => ({
      ...current,
      [challengeId]: {
        challengeId,
        passed: checks.every(({ passed }) => passed),
        checks,
      },
    }));
  };

  const invalidate = (challengeId: VectorPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runReshape = () => {
    if (!reshapePrediction || reshapeColumns === "") return;
    const visible = reshapeWithColumnChoice(reshapeVisibleFixture, reshapeColumns);
    const second = reshapeWithColumnChoice(reshapeSecondFixture, reshapeColumns);
    updateAttempt("reshape-inference", [
      {
        id: "prediction",
        retryControls: ["prediction"],
        label: t("두 테스트 결과 예측", "Prediction for both tests"),
        passed: reshapePrediction === "adapts-both",
        expected: "(3, 4) · (3, 6)",
        actual: {
          "adapts-both": "(3, 4) · (3, 6)",
          "four-columns-both": "(3, 4) · (3, 4)",
          "second-errors": "(3, 4) · ShapeError",
        }[reshapePrediction],
        explanation: t(
          "-1은 남은 원소 수에서 정확한 한 축을 추론하므로 같은 코드가 두 입력에 적응합니다.",
          "-1 infers the one remaining axis from the element count, so the same code adapts to both inputs.",
        ),
      },
      {
        id: "visible-fixture",
        retryControls: ["rule"],
        label: t("공개 테스트 · 원소 12개", "Visible test · 12 elements"),
        passed: shapeText(visible) === "(3, 4)",
        expected: "(3, 4)",
        actual: shapeText(visible),
        explanation: t(
          "원소 12개를 3행으로 나누면 4열입니다. 4를 직접 적어도 이 예제는 맞습니다. 원소가 18개인 다음 예제에서도 같은 코드를 쓸 수 있는지 확인하세요.",
          "Twelve items in three rows need four columns. A fixed 4 works here. Check whether the same code also works with 18 items.",
        ),
      },
      {
        id: "second-fixture",
        retryControls: ["rule"],
        label: t("두 번째 테스트 · 원소 18개", "Second test · 18 elements"),
        passed: shapeText(second) === "(3, 6)",
        expected: "(3, 6)",
        actual: shapeText(second),
        explanation: t(
          "고정된 4나 6이 아니라 추론 축을 사용해야 입력 크기가 바뀌어도 규칙을 지킵니다.",
          "The inferred axis, rather than a fixed 4 or 6, preserves the rule when input size changes.",
        ),
      },
    ]);
  };

  const runBroadcast = () => {
    if (!broadcastPrediction || !broadcastAxis || !broadcastRepair) return;
    const broken = evaluateBroadcastShapes(
      broadcastLeftShape,
      broadcastBrokenRightShape,
    );
    const repaired = evaluateBroadcastShapes(
      broadcastLeftShape,
      broadcastRepairShapes[broadcastRepair],
    );
    updateAttempt("broadcast-repair", [
      {
        id: "prediction",
        retryControls: ["prediction"],
        label: t("실행 전 결과 예측", "Prediction before running"),
        passed: broadcastPrediction === "shape-error",
        expected: "ShapeError",
        actual: broadcastPrediction === "shape-error"
          ? "ShapeError"
          : t("브로드캐스트 성공", "broadcast succeeds"),
        explanation: t(
          "브로드캐스팅은 오른쪽 축부터 같거나 1인지 확인하며, 마지막 3과 2는 어느 쪽도 1이 아닙니다.",
          "Broadcasting compares from the right; the final 3 and 2 are unequal and neither is 1.",
        ),
      },
      {
        id: "first-failed-axis",
        retryControls: ["axis"],
        label: t("첫 실패 규칙", "First failed rule"),
        passed: broadcastAxis === "feature" && broken.failedAxisFromRight === 0,
        expected: t("feature 축 · 오른쪽에서 첫 번째", "feature axis · first from the right"),
        actual: {
          leading: t("leading 축", "leading axis"),
          middle: t("middle 축", "middle axis"),
          feature: t("feature 축", "feature axis"),
        }[broadcastAxis],
        explanation: t(
          "오른쪽 끝의 3과 2부터 비교하세요. 두 수가 다르고 둘 다 1보다 크므로 이 자리에서 덧셈이 막힙니다.",
          "Start on the right with 3 and 2. They differ and both exceed 1, so addition fails at that axis.",
        ),
      },
      {
        id: "minimal-repair",
        retryControls: ["repair"],
        label: t("오른쪽 operand 최소 수정", "Minimal repair to the right operand"),
        passed: broadcastRepair === "singleton-feature"
          && shapeText(repaired.outputShape) === "(2, 4, 3)",
        expected: "(1, 4, 1) → (2, 4, 3)",
        actual: `${shapeText(broadcastRepairShapes[broadcastRepair])} → ${shapeText(repaired.outputShape)}`,
        explanation: t(
          "마지막 축만 1로 바꾸면 middle의 4와 leading의 2는 각각 singleton 축을 확장합니다.",
          "Changing only the final axis to 1 lets the singleton middle and leading axes expand independently.",
        ),
      },
    ]);
  };

  const runAttention = () => {
    if (!attentionPrediction || !attentionOperation) return;
    const visible = evaluateAttentionScoreShape(
      attentionVisibleFixture,
      attentionOperation,
    );
    const second = evaluateAttentionScoreShape(
      attentionSecondFixture,
      attentionOperation,
    );
    updateAttempt("attention-score-shape", [
      {
        id: "prediction",
        retryControls: ["prediction"],
        label: t("score 축 예측", "Score-axis prediction"),
        passed: attentionPrediction === "queries-by-keys",
        expected: t("query × key", "queries × keys"),
        actual: attentionPrediction === "queries-by-keys"
          ? t("query × key", "queries × keys")
          : t("feature × feature", "features × features"),
        explanation: t(
          "공통 feature 축은 내적으로 사라지고 query 행과 key 행이 결과 축으로 남습니다.",
          "The shared feature axis is reduced by the dot product, leaving query rows and key rows as result axes.",
        ),
      },
      {
        id: "visible-fixture",
        retryControls: ["rule"],
        label: "Q(2, 3) · K(4, 3)",
        passed: shapeText(visible) === "(2, 4)",
        expected: "Q @ K.T → (2, 4)",
        actual: `${operationText(attentionOperation)} → ${shapeText(visible)}`,
        explanation: t(
          "Q의 한 행과 K의 한 행에서 숫자 3쌍을 곱해 더합니다. K를 뒤집어 (3, 4)로 놓으면 가운데 3이 맞고 바깥의 2와 4가 남습니다.",
          "Each query and key pair contributes three products. Transpose K to (3, 4) so the inner 3s match and the outer 2 and 4 remain.",
        ),
      },
      {
        id: "second-fixture",
        retryControls: ["rule"],
        label: "Q(5, 6) · K(7, 6)",
        passed: shapeText(second) === "(5, 7)",
        expected: "Q @ K.T → (5, 7)",
        actual: `${operationText(attentionOperation)} → ${shapeText(second)}`,
        explanation: t(
          "token 수가 바뀌어도 같은 식은 query 수 × key 수 score 행렬을 만듭니다.",
          "The same expression produces a query-count by key-count score matrix when token counts change.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reshape-inference") {
      setReshapePrediction("");
      setReshapeColumns("");
    } else if (activeId === "broadcast-repair") {
      setBroadcastPrediction("");
      setBroadcastAxis("");
      setBroadcastRepair("");
    } else {
      setAttentionPrediction("");
      setAttentionOperation("");
    }
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  const resetAll = () => {
    setAttempts({});
    setReshapePrediction("");
    setReshapeColumns("");
    setBroadcastPrediction("");
    setBroadcastAxis("");
    setBroadcastRepair("");
    setAttentionPrediction("");
    setAttentionOperation("");
    setActiveId("reshape-inference");
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  return (
    <PracticeDeck
      challenges={challenges}
      activeId={activeId}
      attempts={attempts}
      mastery={mastery}
      onSelect={setActiveId}
      onResetAll={resetAll}
      className="vectors-practice-deck"
      copy={{
        kicker: t("선택 연습 · 독립 수행", "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE"),
        title: t("shape 규칙을 새 입력에서도 다시 만들 수 있나요?", "Can you rebuild the shape rules with new inputs?"),
        description: t(
          "reshape, broadcasting, 내적 shape를 안내 없이 재현, 진단, 전이합니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer reshape, broadcasting, and dot-product shapes without the walkthrough. This does not affect chapter completion.",
        ),
        challengeNavigation: t("벡터 독립 연습 문제", "Vector independent practice challenges"),
        levelLabels: {
          "single-boundary": t("한 단계", "One step"),
          "multi-boundary": t("여러 단계", "Several steps"),
          transfer: t("전이", "Transfer"),
        },
        evidenceTitle: t("독립 수행 증거", "Challenge progress"),
        evidenceDescription: t(
          "이 브라우저 세션에서만 유지되며 챕터 완료 조건을 바꾸지 않습니다.",
          "Kept only in this browser session; it does not affect chapter completion.",
        ),
        complete: t(
          "reshape 재현·broadcast 진단·Attention 전이 증거를 모두 만들었습니다.",
          "You completed the reshape, broadcast-diagnosis, and Attention-transfer challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
        resetAll: t("세 문제 모두 초기화", "Reset all three challenges"),
      }}
    >
      {activeId === "reshape-inference" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 실행 조건", "Fixed execution context")}>
            <span>{t("고정 실행 조건", "FIXED EXECUTION CONTEXT")}</span>
            <pre><code>{`def to_rows(values):
    return values.reshape(3, learner_columns)

visible.length = 12
second.length  = 18`}</code></pre>
            <p>{t("세 행은 고정되고 원소 수만 바뀝니다.", "The three-row rule is fixed; only the element count changes.")}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("편집 가능 영역", "EDITABLE REGION")}</strong>
            <div className="reshape-preview" aria-live="polite">
              {[reshapeVisibleFixture, reshapeSecondFixture].map(({elementCount:size, rows}) => {
                const columns = reshapeColumns === -1 ? size / rows : reshapeColumns;
                const ran = Boolean(attempts[activeId]);
                const fits = columns !== "" && rows * columns === size;
                return <div key={size} data-fit={ran ? fits : undefined}>
                  <b>{size}{t("개", " items")}</b>
                  <div className="reshape-shape">
                    {ran && fits ? t("결과", "Result") : t("요청", "Request")} ({rows}, {ran && fits ? columns : reshapeColumns || "?"})
                  </div>
                  <div aria-hidden="true" style={{gridTemplateColumns: "repeat(" + (ran && fits ? columns : size) + ", 1fr)"}}>
                    {Array.from({length:size}, (_, id) => id + 1).map(value => <i key={value} />)}
                  </div>
                  {ran && <span>{fits ? "✓ " + (size / rows) + t("열"," columns") : "× ShapeError"}</span>}
                </div>;
              })}
            </div>
            <PracticeChoice
              controlId="prediction"
              label={t("두 테스트 결과 예측", "Predict both test results")}
              value={reshapePrediction}
              options={[
                { value: "adapts-both", label: "(3, 4) · (3, 6)" },
                { value: "four-columns-both", label: "(3, 4) · (3, 4)" },
                { value: "second-errors", label: "(3, 4) · ShapeError" },
              ]}
              onChange={(value) => {
                setReshapePrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learner_columns"
              value={reshapeColumns}
              options={[
                { value: 4, label: "4" },
                { value: -1, label: "-1" },
                { value: 6, label: "6" },
              ]}
              onChange={(value) => {
                setReshapeColumns(value);
                invalidate(activeId);
              }}
              compact
            />
          </div>
          <div className="practice-actions">
            {(!reshapePrediction || reshapeColumns === "") && <span className="reshape-next" role="status">
              {!reshapePrediction ? t("먼저 두 테스트의 결과를 예측하세요.", "Predict both outcomes first.") : t("learner_columns를 고르면 실행할 수 있습니다.", "Choose learner_columns to run.")}
            </span>}
            <button
              type="button"
              className="button button-primary"
              disabled={!reshapePrediction || reshapeColumns === ""}
              onClick={runReshape}
            >
              {t("두 reshape 테스트 실행", "Run both reshape tests")}
            </button>
            <button type="button" className="button button-secondary" onClick={resetCurrent}>
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : null}

      {activeId === "broadcast-repair" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 실행 조건", "Fixed execution conditions")}>
            <span>{t("고정 실행 조건", "FIXED EXECUTION CONDITIONS")}</span>
            <pre><code>{`left.shape  = (2, 1, 3)
right.shape = (1, 4, 2)
output = left + right`}</code></pre>
            <p>{t("오른쪽 operand의 shape만 수정할 수 있습니다.", "Only the right operand shape may be repaired.")}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("진단 영역", "DIAGNOSIS REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("실행 전 결과 예측", "Predict the result before running")}
              value={broadcastPrediction}
              options={[
                { value: "broadcasts", label: t("브로드캐스트 성공", "Broadcast succeeds") },
                { value: "shape-error", label: "ShapeError" },
              ]}
              onChange={(value) => {
                setBroadcastPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="axis"
              label={t("오른쪽부터 첫 실패 축", "First failed axis from the right")}
              value={broadcastAxis}
              options={[
                { value: "leading", label: t("leading 축", "Leading axis") },
                { value: "middle", label: t("middle 축", "Middle axis") },
                { value: "feature", label: t("feature 축", "Feature axis") },
              ]}
              onChange={(value) => {
                setBroadcastAxis(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="repair"
              label={t("오른쪽 operand 최소 수정", "Minimal repair to the right operand")}
              value={broadcastRepair}
              options={[
                { value: "singleton-feature", label: "(1, 4, 1)" },
                { value: "singleton-middle", label: "(1, 1, 2)" },
                { value: "match-left", label: "(2, 4, 2)" },
              ]}
              onChange={(value) => {
                setBroadcastRepair(value);
                invalidate(activeId);
              }}
              compact
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!broadcastPrediction || !broadcastAxis || !broadcastRepair}
              onClick={runBroadcast}
            >
              {t("실행하고 처음 틀린 곳 확인", "Run and inspect the first failure")}
            </button>
            <button type="button" className="button button-secondary" onClick={resetCurrent}>
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : null}

      {activeId === "attention-score-shape" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("새로운 입력 케이스", "New input cases")}>
            <span>{t("새로운 입력 케이스", "NEW INPUT CASES")}</span>
            <pre><code>{`visible: Q(2, 3), K(4, 3)
second:  Q(5, 6), K(7, 6)

scores = learnerExpression`}</code></pre>
            <p>{t("두 입력 모두 마지막 축이 공통 feature입니다.", "The final axis is the shared feature axis in both inputs.")}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("전이 영역", "TRANSFER REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("score 결과 축 예측", "Predict the score result axes")}
              value={attentionPrediction}
              options={[
                { value: "queries-by-keys", label: t("query × key", "Queries × keys") },
                { value: "features-by-features", label: t("feature × feature", "Features × features") },
              ]}
              onChange={(value) => {
                setAttentionPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerExpression"
              value={attentionOperation}
              options={[
                { value: "q-transpose-k", label: "Q.T @ K" },
                { value: "q-k", label: "Q @ K" },
                { value: "q-k-transpose", label: "Q @ K.T" },
              ]}
              onChange={(value) => {
                setAttentionOperation(value);
                invalidate(activeId);
              }}
              compact
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!attentionPrediction || !attentionOperation}
              onClick={runAttention}
            >
              {t("두 Attention 테스트 실행", "Run both Attention tests")}
            </button>
            <button type="button" className="button button-secondary" onClick={resetCurrent}>
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : null}
    </PracticeDeck>
  );
}
