import { useMemo, useRef, useState } from "react";
import {
  adamSecondFixture,
  adamVisibleFixture,
  batchGradientSecondFixture,
  batchGradientVisibleFixture,
  compareDuplicatedBatchGradient,
  runAdamStateTransition,
  runSoftmaxGradientStep,
  softmaxGradientSecondFixture,
  softmaxGradientVisibleFixture,
  trainingPracticeChallenges,
  type AdamStatePolicy,
  type AdamStatePrediction,
  type BatchInvariancePrediction,
  type BatchReduction,
  type GradientInvariantPrediction,
  type SoftmaxGradientFormula,
  type TrainingPracticeChallengeId,
} from "../../features/training/training-practice";
import {
  evaluatePracticeMastery,
  type PracticeAttempt,
  type PracticeCheck,
} from "../../features/practice/practice";
import { useLocale } from "../../features/localization/localization";
import {
  PracticeChoice,
  PracticeDeck,
  PracticeResultChecks,
} from "../interactive/PracticeDeck";

type Attempts = Partial<Record<
  TrainingPracticeChallengeId,
  PracticeAttempt<TrainingPracticeChallengeId>
>>;

function formatNumber(value: number) {
  const normalized = Math.abs(value) < 0.00005 ? 0 : value;
  return normalized.toFixed(4);
}

function gradientText(values: readonly number[]) {
  return `[${values.map(formatNumber).join(", ")}]`;
}

function closeEnough(left: number, right: number) {
  return Math.abs(left - right) <= 1e-10;
}

export function TrainingPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<TrainingPracticeChallengeId>("reproduce-softmax-gradient");
  const [attempts, setAttempts] = useState<Attempts>({});
  const [gradientPrediction, setGradientPrediction] =
    useState<GradientInvariantPrediction | "">("");
  const [gradientFormula, setGradientFormula] =
    useState<SoftmaxGradientFormula | "">("");
  const [batchPrediction, setBatchPrediction] =
    useState<BatchInvariancePrediction | "">("");
  const [batchReduction, setBatchReduction] =
    useState<BatchReduction | "">("");
  const [adamPrediction, setAdamPrediction] =
    useState<AdamStatePrediction | "">("");
  const [adamPolicy, setAdamPolicy] =
    useState<AdamStatePolicy | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(
    () => trainingPracticeChallenges.map((challenge) => {
      const localized = {
        "reproduce-softmax-gradient": {
          skillId: t("재현", "reproduce"),
          label: "∂CE/∂logits",
          title: t(
            "한 행에서 Softmax와 CE의 출력 gradient를 재현하세요",
            "Reproduce one Softmax-plus-CE output gradient",
          ),
          summary: t(
            "새로운 class 행 두 개에서 loss를 낮추는 gradient를 직접 고릅니다.",
            "Choose the gradient that lowers loss on two new class rows.",
          ),
        },
        "diagnose-mean-reduction": {
          skillId: t("진단", "diagnose"),
          label: t("Mean reduction", "Mean reduction"),
          title: t(
            "batch를 복제해도 parameter gradient가 그대로이게 하세요",
            "Keep a parameter gradient unchanged when a batch is duplicated",
          ),
          summary: t(
            "새 batch 두 개에서 Hᵀ @ grad_logits 뒤의 reduction 경계를 진단합니다.",
            "On two new batches, diagnose where the mean is taken after Hᵀ @ grad_logits.",
          ),
        },
        "transfer-adam-state": {
          skillId: t("전이", "transfer"),
          label: t("Adam 기억", "Adam memory"),
          title: t(
            "새 batch의 gradient에 optimizer가 기억하던 값을 이어 붙이세요",
            "Carry optimizer memory across a new batch gradient",
          ),
          summary: t(
            "gradient는 새로 계산하고, 두 optimizer state 모두에서 m·v·t는 그대로 이어 갑니다.",
            "For two optimizer states, recompute the gradient while keeping m, v, and t.",
          ),
        },
      }[challenge.id];
      return { ...challenge, ...localized };
    }),
    [isKo],
  );
  const mastery = useMemo(
    () => evaluatePracticeMastery(challenges, attempts),
    [attempts, challenges],
  );

  const resultLabels = {
    idle: t(
      "예측과 선택 영역을 채운 뒤 실행하세요.",
      "Make a prediction, set the controls, then run.",
    ),
    passed: t(
      "이 문제의 증거가 완성되었습니다.",
      "This challenge is complete.",
    ),
    failed: t(
      "첫 실패 규칙을 확인하고 같은 문제를 다시 실행하세요.",
      "Inspect the first failed rule, then run the same challenge again.",
    ),
    expected: t("기대 규칙", "EXPECTED"),
    actual: t("실제 결과", "ACTUAL"),
    firstFailed: t("먼저 고칠 규칙", "FIX THIS RULE FIRST"),
  };

  const updateAttempt = (
    challengeId: TrainingPracticeChallengeId,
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

  const invalidate = (challengeId: TrainingPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runReproduce = () => {
    if (!gradientPrediction || !gradientFormula) return;
    const visible = runSoftmaxGradientStep(
      softmaxGradientVisibleFixture,
      gradientFormula,
    );
    const second = runSoftmaxGradientStep(
      softmaxGradientSecondFixture,
      gradientFormula,
    );
    updateAttempt("reproduce-softmax-gradient", [
      {
        id: "gradient-invariant",
        retryControls: ["prediction"],
        label: t(
          "두 row의 gradient 합 예측",
          "Predict the gradient sum for both rows",
        ),
        passed: gradientPrediction === "zero-sum-both",
        expected: t("둘 다 class 합 0", "both class sums are zero"),
        actual: {
          "zero-sum-both": t("둘 다 0", "both zero"),
          "positive-sum-both": t("둘 다 양수", "both positive"),
          "negative-sum-both": t("둘 다 음수", "both negative"),
        }[gradientPrediction],
        explanation: t(
          "p와 one-hot label은 각각 합이 1이므로 p−oneHot(y)의 class 합은 0입니다.",
          "Both p and the one-hot label sum to one, so p−oneHot(y) sums to zero across classes.",
        ),
      },
      {
        id: "visible-gradient",
        retryControls: ["rule"],
        label: t("공개 class row", "Visible class row"),
        passed:
          gradientFormula === "probability-minus-onehot"
          && closeEnough(visible.gradientSum, 0)
          && visible.afterLoss < visible.beforeLoss,
        expected:
          `Σg=0 · CE ${formatNumber(visible.beforeLoss)} → ↓`,
        actual:
          `g=${gradientText(visible.gradient)} · Σg=${formatNumber(visible.gradientSum)} · `
          + `CE ${formatNumber(visible.beforeLoss)} → ${formatNumber(visible.afterLoss)}`,
        explanation: t(
          "정답 칸에서는 확률에서 1을 빼고 나머지 칸에서는 0을 뺍니다. 음수가 된 정답 칸의 기울기를 빼면 그 점수가 올라갑니다.",
          "Subtract 1 from the correct class probability and 0 from the others. Subtracting the resulting negative gradient raises the correct class score.",
        ),
      },
      {
        id: "second-gradient",
        retryControls: ["rule"],
        label: t("두 번째 class row", "Second class row"),
        passed:
          gradientFormula === "probability-minus-onehot"
          && closeEnough(second.gradientSum, 0)
          && second.afterLoss < second.beforeLoss,
        expected:
          `Σg=0 · CE ${formatNumber(second.beforeLoss)} → ↓`,
        actual:
          `g=${gradientText(second.gradient)} · Σg=${formatNumber(second.gradientSum)} · `
          + `CE ${formatNumber(second.beforeLoss)} → ${formatNumber(second.afterLoss)}`,
        explanation: t(
          "logit 순서와 정답 class가 바뀌어도 Softmax·CE를 합친 gradient 규칙은 같습니다.",
          "The same fused Softmax-plus-CE gradient applies when both logit order and true class change.",
        ),
      },
    ]);
  };

  const runDiagnose = () => {
    if (!batchPrediction || !batchReduction) return;
    const expectedVisible = compareDuplicatedBatchGradient(
      batchGradientVisibleFixture,
      "mean",
    );
    const expectedSecond = compareDuplicatedBatchGradient(
      batchGradientSecondFixture,
      "mean",
    );
    const visible = compareDuplicatedBatchGradient(
      batchGradientVisibleFixture,
      batchReduction,
    );
    const second = compareDuplicatedBatchGradient(
      batchGradientSecondFixture,
      batchReduction,
    );
    updateAttempt("diagnose-mean-reduction", [
      {
        id: "duplicate-prediction",
        retryControls: ["prediction"],
        label: t(
          "같은 표본을 두 번 복제한 뒤 예측",
          "Predict after duplicating every sample",
        ),
        passed: batchPrediction === "same-gradient",
        expected: t(
          "mean gradient는 그대로",
          "the mean gradient stays unchanged",
        ),
        actual: {
          "same-gradient": t("그대로", "unchanged"),
          "double-gradient": t("2배", "doubles"),
          "half-gradient": t("절반", "halves"),
        }[batchPrediction],
        explanation: t(
          "같은 표본과 gradient 기여를 두 번 더한 뒤 batch 크기도 두 배로 나누면 평균은 같습니다.",
          "Duplicating every contribution and dividing by a doubled batch size preserves the mean.",
        ),
      },
      {
        id: "visible-reduction",
        retryControls: ["rule"],
        label: t("공개 batch · W[0,0]", "Visible batch · W[0,0]"),
        passed:
          batchReduction === "mean"
          && closeEnough(visible.baseCell, visible.duplicatedCell),
        expected:
          `${formatNumber(expectedVisible.baseCell)} → ${formatNumber(expectedVisible.duplicatedCell)}`,
        actual:
          `${formatNumber(visible.baseCell)} → ${formatNumber(visible.duplicatedCell)}`,
        explanation: t(
          "표본을 그대로 복제하면 기울기의 합도 표본 수도 두 배가 됩니다. 복제 전과 같은 평균을 얻으려면 합을 표본 수로 몇 번 나눠야 할까요?",
          "Duplicating the samples doubles both the gradient sum and the sample count. How many times should you divide the sum by the count to keep the mean unchanged?",
        ),
      },
      {
        id: "second-reduction",
        retryControls: ["rule"],
        label: t("두 번째 batch · W[0,0]", "Second batch · W[0,0]"),
        passed:
          batchReduction === "mean"
          && closeEnough(second.baseCell, second.duplicatedCell),
        expected:
          `${formatNumber(expectedSecond.baseCell)} → ${formatNumber(expectedSecond.duplicatedCell)}`,
        actual:
          `${formatNumber(second.baseCell)} → ${formatNumber(second.duplicatedCell)}`,
        explanation: t(
          "B=3→6에서도 같은 조건이 유지되어 우연히 B=2에만 맞은 상수를 배제합니다.",
          "The same condition holds for B=3→6, ruling out a constant that only works for B=2.",
        ),
      },
    ]);
  };

  const runTransfer = () => {
    if (!adamPrediction || !adamPolicy) return;
    const expectedVisible = runAdamStateTransition(
      adamVisibleFixture,
      "preserve-state",
    );
    const expectedSecond = runAdamStateTransition(
      adamSecondFixture,
      "preserve-state",
    );
    const visible = runAdamStateTransition(adamVisibleFixture, adamPolicy);
    const second = runAdamStateTransition(adamSecondFixture, adamPolicy);
    updateAttempt("transfer-adam-state", [
      {
        id: "state-prediction",
        retryControls: ["prediction"],
        label: t(
          "새 batch 경계의 state 예측",
          "Predict state at the new batch boundary",
        ),
        passed: adamPrediction === "continue-moments",
        expected: t(
          "새 g · m,v 유지 · t+1",
          "new g · keep m,v · increment t",
        ),
        actual: {
          "continue-moments": t("새 g · m,v 유지 · t+1", "new g · keep m,v · t+1"),
          "restart-step-one": t("새 g · 모두 초기화 · t=1", "new g · reset all · t=1"),
          "keep-step-reset-moments": t("새 g · m,v만 초기화", "new g · reset only m,v"),
        }[adamPrediction],
        explanation: t(
          "zero_grad는 gradient buffer만 비우고, optimizer의 m·v·t는 다음 step으로 이어집니다.",
          "zero_grad clears only the gradient buffer; the optimizer's m, v, and t carry into the next step.",
        ),
      },
      {
        id: "visible-adam",
        retryControls: ["rule"],
        label: t("공개 optimizer state", "Visible optimizer state"),
        passed:
          adamPolicy === "preserve-state"
          && visible.stateAfter.step === expectedVisible.stateAfter.step
          && closeEnough(visible.nextParameter, expectedVisible.nextParameter),
        expected:
          `t=${expectedVisible.stateAfter.step} · θ′=${formatNumber(expectedVisible.nextParameter)}`,
        actual:
          `g=${formatNumber(visible.gradient)} · t=${visible.stateAfter.step} · `
          + `θ′=${formatNumber(visible.nextParameter)}`,
        explanation: t(
          "Adam은 지난 기울기와 그 제곱의 평균을 기억합니다. 다음 묶음에서도 두 기록과 진행 횟수를 이어 쓰는지 확인하세요.",
          "Adam keeps running averages of gradients and their squares. Check that the next batch carries forward both averages and the step count.",
        ),
      },
      {
        id: "second-adam",
        retryControls: ["rule"],
        label: t("두 번째 optimizer state", "Second optimizer state"),
        passed:
          adamPolicy === "preserve-state"
          && second.stateAfter.step === expectedSecond.stateAfter.step
          && closeEnough(second.nextParameter, expectedSecond.nextParameter),
        expected:
          `t=${expectedSecond.stateAfter.step} · θ′=${formatNumber(expectedSecond.nextParameter)}`,
        actual:
          `g=${formatNumber(second.gradient)} · t=${second.stateAfter.step} · `
          + `θ′=${formatNumber(second.nextParameter)}`,
        explanation: t(
          "parameter, gradient, moment의 부호가 달라도, 매번 새로 구하는 gradient와 계속 남는 state의 수명 규칙은 같습니다.",
          "Parameter, gradient, and moment signs changed, but the rule is the same: a new gradient each batch, Adam state kept.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reproduce-softmax-gradient") {
      setGradientPrediction("");
      setGradientFormula("");
    } else if (activeId === "diagnose-mean-reduction") {
      setBatchPrediction("");
      setBatchReduction("");
    } else {
      setAdamPrediction("");
      setAdamPolicy("");
    }
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  const resetAll = () => {
    setAttempts({});
    setGradientPrediction("");
    setGradientFormula("");
    setBatchPrediction("");
    setBatchReduction("");
    setAdamPrediction("");
    setAdamPolicy("");
    setActiveId("reproduce-softmax-gradient");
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
      className="training-practice-deck"
      copy={{
        kicker: t(
          "선택 연습 · 독립 수행",
          "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE",
        ),
        title: t(
          "새 batch에서도 훈련 step을 다시 만들 수 있나요?",
          "Can you rebuild a training step on new batches?",
        ),
        description: t(
          "필수 mini-batch 실습과 다른 class 행, batch, optimizer state로 재현, 진단, 전이를 해 봅니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer with class rows, batches, and optimizer states that the required lab did not use. This does not affect chapter completion.",
        ),
        challengeNavigation: t(
          "훈련 독립 연습 문제",
          "Training independent practice challenges",
        ),
        levelLabels: {
          "single-boundary": t("한 단계", "One step"),
          "multi-boundary": t("여러 단계", "Several steps"),
          transfer: t("전이", "Transfer"),
        },
        evidenceTitle: t(
          "독립 수행 증거",
          "Challenge progress",
        ),
        evidenceDescription: t(
          "이 브라우저 세션에서만 유지되며 챕터 완료 조건을 바꾸지 않습니다.",
          "Kept only in this browser session; it does not affect chapter completion.",
        ),
        complete: t(
          "Softmax gradient, 평균 reduction, Adam state 전이를 모두 마쳤습니다.",
          "You completed the Softmax-gradient, mean-reduction, and Adam-state transfer challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        resetAll: t(
          "세 문제 모두 초기화",
          "Reset all three challenges",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
      }}
    >
      {activeId === "reproduce-softmax-gradient" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("고정 class row", "Fixed class rows")}
          >
            <span>{t("고정 class row", "FIXED CLASS ROWS")}</span>
            <pre><code>{`p = softmax(logits)
gradLogits = learnerGradient(p, oneHot(label))
logits = logits - learningRate * gradLogits

visible: logits=[1.2,-0.4,0.6], y=2
second:  logits=[-0.3,1.4,0.2], y=0`}</code></pre>
            <p>{t(
              "예시와 learning rate는 고정됩니다.",
              "Examples and learning rates stay fixed.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "두 행에서 class gradient의 합 예측",
                "Predict the class-gradient sum for both rows",
              )}
              value={gradientPrediction}
              options={[
                { value: "positive-sum-both", label: t("둘 다 양수", "Both positive") },
                { value: "zero-sum-both", label: t("둘 다 0", "Both zero") },
                { value: "negative-sum-both", label: t("둘 다 음수", "Both negative") },
              ]}
              onChange={(value) => {
                setGradientPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerGradient"
              value={gradientFormula}
              options={[
                { value: "onehot-minus-probability", label: "oneHot(y) − p" },
                { value: "probabilities-only", label: "p" },
                { value: "probability-minus-onehot", label: "p − oneHot(y)" },
              ]}
              onChange={(value) => {
                setGradientFormula(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!gradientPrediction || !gradientFormula}
              onClick={runReproduce}
            >
              {t("두 class row 실행", "Run both class rows")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      ) : null}

      {activeId === "diagnose-mean-reduction" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("고정 batch gradient", "Fixed batch gradients")}
          >
            <span>{t("고정 batch gradient", "FIXED BATCH GRADIENTS")}</span>
            <pre><code>{`gradLogits = p - oneHot(labels)
rawGradW = H.T @ gradLogits
gradW = learnerReduction(rawGradW, batchSize)

visible: B=2 → duplicate to B=4
second:  B=3 → duplicate to B=6`}</code></pre>
            <p>{t(
              "각 batch는 같은 표본을 정확히 한 번 더 복제합니다.",
              "Each batch duplicates every sample exactly once.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("진단 영역", "DIAGNOSIS REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "표본을 모두 복제한 뒤 mean gradient 예측",
                "Predict the mean gradient after duplicating every sample",
              )}
              value={batchPrediction}
              options={[
                { value: "same-gradient", label: t("그대로", "Unchanged") },
                { value: "double-gradient", label: t("2배", "Doubles") },
                { value: "half-gradient", label: t("절반", "Halves") },
              ]}
              onChange={(value) => {
                setBatchPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerReduction"
              value={batchReduction}
              options={[
                { value: "sum", label: "rawGradW" },
                { value: "double-mean", label: "rawGradW ÷ B²" },
                { value: "mean", label: "rawGradW ÷ B" },
              ]}
              onChange={(value) => {
                setBatchReduction(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!batchPrediction || !batchReduction}
              onClick={runDiagnose}
            >
              {t("두 batch 복제 규칙 확인", "Run both duplicated-batch rules")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      ) : null}

      {activeId === "transfer-adam-state" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("고정 Adam state", "Fixed Adam states")}
          >
            <span>{t("고정 Adam state", "FIXED ADAM STATES")}</span>
            <pre><code>{`gradient = currentBatchGradient
{m, v, t} = learnerStatePolicy(previousState)
m = 0.9*m + 0.1*gradient
v = 0.999*v + 0.001*gradient**2
t = t + 1
parameter = adamStep(parameter, m, v, t)`}</code></pre>
            <p>{t(
              "공개 state는 t=3, 두 번째 state는 t=5에서 시작합니다.",
              "The visible state starts at t=3 and the second at t=5.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("전이 영역", "TRANSFER REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "새 batch로 넘어갈 때의 gradient와 state 예측",
                "Predict gradient and state at the new batch boundary",
              )}
              value={adamPrediction}
              options={[
                {
                  value: "restart-step-one",
                  label: t(
                    "새 g · 모두 초기화 · t=1",
                    "New g · reset all · t=1",
                  ),
                },
                {
                  value: "keep-step-reset-moments",
                  label: t(
                    "새 g · m,v만 초기화",
                    "New g · reset only m,v",
                  ),
                },
                {
                  value: "continue-moments",
                  label: t(
                    "새 g · m,v 유지 · t+1",
                    "New g · keep m,v · t+1",
                  ),
                },
              ]}
              onChange={(value) => {
                setAdamPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerStatePolicy"
              value={adamPolicy}
              options={[
                {
                  value: "reset-state",
                  label: t(
                    "gradient 새로 계산 · m,v,t 초기화",
                    "new gradient · reset m,v,t",
                  ),
                },
                {
                  value: "preserve-state",
                  label: t(
                    "gradient 새로 계산 · m,v,t 유지",
                    "new gradient · keep m,v,t",
                  ),
                },
                {
                  value: "reuse-moment-as-gradient",
                  label: t(
                    "m을 gradient로 재사용 · state 보존",
                    "reuse m as gradient · preserve state",
                  ),
                },
              ]}
              onChange={(value) => {
                setAdamPolicy(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!adamPrediction || !adamPolicy}
              onClick={runTransfer}
            >
              {t("두 Adam state 전이 실행", "Run both Adam-state transfers")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      ) : null}
    </PracticeDeck>
  );
}
