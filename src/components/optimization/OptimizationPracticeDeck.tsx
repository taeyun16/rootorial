import { useMemo, useRef, useState } from "react";
import {
  applyLearnerVectorStep,
  closeEnough,
  diagnoseFixture,
  diagnoseRepairRates,
  optimizationPracticeChallenges,
  reproduceTransferFixture,
  reproduceVisibleFixture,
  runScalarQuadraticStep,
  transferLearningRates,
  transferSecondFixture,
  transferVisibleFixture,
  type DiagnoseRepairRate,
  type LossDirectionPrediction,
  type OptimizationPracticeChallengeId,
  type OvershootDiagnosis,
  type TransferLearningRate,
  type TransferPrediction,
  type UpdateDirectionPrediction,
  type UpdateOperator,
} from "../../features/optimization/optimization-practice";
import {
  evaluatePracticeMastery,
  type PracticeAttempt,
  type PracticeCheck,
  type PracticeControl,
} from "../../features/practice/practice";
import { useLocale } from "../../features/localization/localization";
import {
  PracticeChoice,
  PracticeDeck,
  PracticeResultChecks,
} from "../interactive/PracticeDeck";

type Attempts = Partial<Record<
  OptimizationPracticeChallengeId,
  PracticeAttempt<OptimizationPracticeChallengeId>
>>;

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function vectorText(values: readonly [number, number]) {
  return `[${values.map(formatNumber).join(", ")}]`;
}

export function OptimizationPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<OptimizationPracticeChallengeId>("reproduce-step");
  const [attempts, setAttempts] = useState<Attempts>({});
  const [stepPrediction, setStepPrediction] =
    useState<UpdateDirectionPrediction | "">("");
  const [biasOperator, setBiasOperator] = useState<UpdateOperator | "">("");
  const [slopeOperator, setSlopeOperator] = useState<UpdateOperator | "">("");
  const [diagnosePrediction, setDiagnosePrediction] =
    useState<LossDirectionPrediction | "">("");
  const [diagnosis, setDiagnosis] = useState<OvershootDiagnosis | "">("");
  const [repairRate, setRepairRate] = useState<DiagnoseRepairRate | "">("");
  const [transferPrediction, setTransferPrediction] =
    useState<TransferPrediction | "">("");
  const [transferRate, setTransferRate] =
    useState<TransferLearningRate | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(() => optimizationPracticeChallenges.map((challenge) => {
    const localized = {
      "reproduce-step": {
        skillId: t("재현", "reproduce"),
        label: "step(w, lr)",
        title: t("두 update 줄을 직접 완성하세요", "Complete both update lines"),
        summary: t(
          "예시 값·gradient·고정 코드는 바뀌지 않습니다. 각 파라미터 update의 연산자만 직접 결정합니다.",
          "The example values, gradient, and fixed code do not change. You choose only the operator on each parameter update.",
        ),
      },
      "diagnose-overshoot": {
        skillId: t("진단", "diagnose"),
        label: t("Overshoot 진단", "Diagnose overshoot"),
        title: t("올바른 방향과 불안정한 step 크기를 분리하세요", "Separate a correct direction from an unstable step size"),
        summary: t(
          "gradient를 빼고 있지만 다음 loss가 커집니다. 첫 실패 규칙을 진단하고 세 후보 중 가장 안정적으로 loss를 줄이는 값을 고르세요.",
          "The update subtracts the gradient, yet the next loss rises. Diagnose the first failed rule and choose the candidate that reduces loss most stably.",
        ),
      },
      "transfer-curvature": {
        skillId: t("전이", "transfer"),
        label: t("새 곡률", "New curvature"),
        title: t("더 가파른 이차함수에 update 규칙을 전이하세요", "Transfer the update rule to a steeper quadratic"),
        summary: t(
          "시작값과 target이 다른 두 예시 모두에서 정확히 target에 도착하는 하나의 학습률을 찾습니다.",
          "Find one learning rate that lands exactly on target for two examples with different starts and targets.",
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
    challengeId: OptimizationPracticeChallengeId,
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

  const invalidate = (challengeId: OptimizationPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runReproduce = () => {
    if (!stepPrediction || !biasOperator || !slopeOperator) return;
    const visible = applyLearnerVectorStep(
      reproduceVisibleFixture,
      biasOperator,
      slopeOperator,
    );
    const transfer = applyLearnerVectorStep(
      reproduceTransferFixture,
      biasOperator,
      slopeOperator,
    );
    const expectedVisible: readonly [number, number] = [-2, 1.5];
    const expectedTransfer: readonly [number, number] = [3.2, -1.8];
    function wrongSigns(actual: readonly number[], expected: readonly number[]) {
      const controls: PracticeControl[] = [];
      if (!closeEnough(actual[0], expected[0])) controls.push("bias");
      if (!closeEnough(actual[1], expected[1])) controls.push("slope");
      return controls;
    }
    const visibleErrors = wrongSigns(visible, expectedVisible);
    const transferErrors = wrongSigns(transfer, expectedTransfer);
    updateAttempt("reproduce-step", [
      {
        id: "direction",
        retryControls: ["prediction"],
        label: t("실행 전 방향 예측", "Prediction before running"),
        passed: stepPrediction === "opposes",
        expected: t("update는 gradient와 반대 방향", "update opposes the gradient"),
        actual: stepPrediction === "opposes"
          ? t("반대 방향", "opposes")
          : t("같은 방향", "follows"),
        explanation: t(
          "내적 gradient·Δw가 음수여야 local loss의 내리막으로 움직입니다.",
          "The dot product gradient·Δw must be negative to move locally downhill.",
        ),
      },
      {
        id: "visible-fixture",
        retryControls: visibleErrors,
        label: t("공개 예시", "Visible example"),
        passed: visibleErrors.length === 0,
        expected: vectorText(expectedVisible),
        actual: vectorText(visible),
        explanation: t(
          "첫 칸은 −1.5에서 0.25×2를 뺍니다. 둘째 칸은 0.5에서 0.25×(−4)를 빼므로 값이 커집니다. 틀린 칸의 부호를 확인하세요.",
          "Subtract 0.25×2 from −1.5 in the first slot. In the second, subtracting 0.25×(−4) from 0.5 increases it. Check the sign in the slot you missed.",
        ),
      },
      {
        id: "transfer-fixture",
        retryControls: transferErrors,
        label: t("두 번째 예시", "Second example"),
        passed: transferErrors.length === 0,
        expected: vectorText(expectedTransfer),
        actual: vectorText(transfer),
        explanation: t(
          "같은 두 learner 줄을 새 weight, gradient, 학습률에 그대로 적용했습니다.",
          "The same two lines you completed were applied to new weights, gradients, and learning rate.",
        ),
      },
    ]);
  };

  const runDiagnose = () => {
    if (!diagnosePrediction || !diagnosis || repairRate === "") return;
    const broken = runScalarQuadraticStep(diagnoseFixture);
    const repaired = runScalarQuadraticStep({
      ...diagnoseFixture,
      learningRate: repairRate,
    });
    updateAttempt("diagnose-overshoot", [
      {
        id: "loss-prediction",
        retryControls: ["prediction"],
        label: t("다음 loss 예측", "Next-loss prediction"),
        passed: diagnosePrediction === "loss-increases",
        expected: `${formatNumber(broken.initialLoss)} → ${formatNumber(broken.nextLoss)}`,
        actual: diagnosePrediction === "loss-increases"
          ? t("증가", "increases")
          : t("감소", "decreases"),
        explanation: t(
          "부호는 맞지만 η=0.6이 최솟값을 지나쳐 loss를 키웁니다.",
          "The sign is correct, but η=0.6 crosses the minimum and raises loss.",
        ),
      },
      {
        id: "first-failed-contract",
        retryControls: ["diagnosis"],
        label: t("첫 실패 규칙", "First failed rule"),
        passed: diagnosis === "overshoot",
        expected: "overshoot",
        actual: diagnosis,
        explanation: t(
          "목표를 향해 출발했지만 한 번에 너무 멀리 가서 목표 반대편에 더 멀리 도착했습니다. 이렇게 지나치는 현상을 overshoot라고 합니다.",
          "The step starts toward the target but goes so far past it that you land farther away. This is called overshoot.",
        ),
      },
      {
        id: "repair-rate",
        retryControls: ["rate"],
        label: t("세 후보 중 안정적 복구", "Stable repair among three candidates"),
        passed: repairRate === 0.2 && repaired.nextLoss < repaired.initialLoss,
        expected: `η=0.2 · loss ${formatNumber(repaired.initialLoss)} → 0.32`,
        actual: `η=${repairRate} · loss ${formatNumber(repaired.initialLoss)} → ${formatNumber(repaired.nextLoss)}`,
        explanation: t(
          "η=0.2는 세 후보 중 target에 가장 가까이 이동하며 loss를 0.32까지 줄입니다.",
          "η=0.2 moves closest to the target among the candidates and reduces loss to 0.32.",
        ),
      },
    ]);
  };

  const runTransfer = () => {
    if (!transferPrediction || transferRate === "") return;
    const visible = runScalarQuadraticStep({
      ...transferVisibleFixture,
      learningRate: transferRate,
    });
    const second = runScalarQuadraticStep({
      ...transferSecondFixture,
      learningRate: transferRate,
    });
    updateAttempt("transfer-curvature", [
      {
        id: "transfer-prediction",
        retryControls: ["prediction"],
        label: t("공개 예시 결과 예측", "Visible-example prediction"),
        passed: transferPrediction === "lands-on-target",
        expected: t("target에 정확히 도착", "lands exactly on target"),
        actual: {
          "lands-on-target": t("target에 도착", "lands on target"),
          "moves-closer": t("가까워지지만 남음", "moves closer"),
          overshoots: t("target을 지나침", "overshoots"),
        }[transferPrediction],
        explanation: t(
          "곡률 5에서는 gradient 계수 2a가 10이므로 η=0.1이 오차를 한 번에 0으로 만듭니다.",
          "With curvature 5, the gradient multiplier 2a is 10, so η=0.1 removes the error in one step.",
        ),
      },
      {
        id: "visible-transfer",
        retryControls: ["rate"],
        label: t("공개 예시 · w=2, target=0", "Visible example · w=2, target=0"),
        passed: transferRate === 0.1 && closeEnough(visible.nextWeight, 0),
        expected: "w′=0 · loss=0",
        actual: `w′=${formatNumber(visible.nextWeight)} · loss=${formatNumber(visible.nextLoss)}`,
        explanation: t(
          "시작값이 2이고 목표가 0이면 기울기는 10×(2−0)=20입니다. 2에서 얼마를 빼야 0일까요? 2−η×20에 후보를 넣어 보세요.",
          "Starting at 2 with target 0 gives a gradient of 10×(2−0)=20. Try each candidate in 2−η×20. Which leaves zero?",
        ),
      },
      {
        id: "second-transfer",
        retryControls: ["rate"],
        label: t("두 번째 예시 · w=-3, target=1.5", "Second example · w=-3, target=1.5"),
        passed: transferRate === 0.1 && closeEnough(second.nextWeight, 1.5),
        expected: "w′=1.5 · loss=0",
        actual: `w′=${formatNumber(second.nextWeight)} · loss=${formatNumber(second.nextLoss)}`,
        explanation: t(
          "시작값과 target은 달라도 같은 곡률 규칙에서는 같은 η가 전이됩니다.",
          "The start and target changed, but the same η transfers under the same curvature rule.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reproduce-step") {
      setStepPrediction("");
      setBiasOperator("");
      setSlopeOperator("");
    } else if (activeId === "diagnose-overshoot") {
      setDiagnosePrediction("");
      setDiagnosis("");
      setRepairRate("");
    } else {
      setTransferPrediction("");
      setTransferRate("");
    }
    requestAnimationFrame(() => firstControlRef.current?.querySelector<HTMLElement>("button")?.focus());
  };

  const resetAll = () => {
    setAttempts({});
    setStepPrediction("");
    setBiasOperator("");
    setSlopeOperator("");
    setDiagnosePrediction("");
    setDiagnosis("");
    setRepairRate("");
    setTransferPrediction("");
    setTransferRate("");
    setActiveId("reproduce-step");
    requestAnimationFrame(() => firstControlRef.current?.querySelector<HTMLElement>("button")?.focus());
  };

  return (
    <PracticeDeck
      challenges={challenges}
      activeId={activeId}
      attempts={attempts}
      mastery={mastery}
      onSelect={setActiveId}
      onResetAll={resetAll}
      className="optimization-practice-deck"
      copy={{
        kicker: t("선택 연습 · 독립 수행", "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE"),
        title: t("같은 원리를 새 숫자에서 다시 만들 수 있나요?", "Can you rebuild the same rule with new numbers?"),
        description: t(
          "장 안 실습의 값을 외우지 않고, 재현, 진단, 전이를 한 문제씩 풀어 봅니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer, one problem each, without relying on the in-chapter examples. This does not affect chapter completion.",
        ),
        challengeNavigation: t("최적화 연습 문제", "Optimization practice challenges"),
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
          "재현·진단·전이 세 증거를 모두 만들었습니다.",
          "You completed the reproduce, diagnose, and transfer challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
        resetAll: t("세 문제 모두 초기화", "Reset all three challenges"),
      }}
    >
      {activeId === "reproduce-step" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 코드", "Fixed code")}>
            <span>{t("고정 코드", "FIXED CODE")}</span>
            <pre><code>{`def step(weights, gradient, learning_rate):
    # choose the operator (?) on each line
    bias = weights.bias ? learning_rate * gradient.bias
    slope = weights.slope ? learning_rate * gradient.slope
    return bias, slope`}</code></pre>
            <p>weights=[-1.5, 0.5] · gradient=[2, -4] · η=0.25</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("실행 전 update 방향 예측", "Predict the update direction before running")}
              value={stepPrediction}
              options={[
                { value: "opposes", label: t("gradient와 반대", "Opposes gradient") },
                { value: "follows", label: t("gradient와 같은 방향", "Follows gradient") },
              ]}
              onChange={(value) => { setStepPrediction(value); invalidate(activeId); }}
            />
            <PracticeChoice
              controlId="bias"
              label="bias: weights.bias ___ η × gradient.bias"
              value={biasOperator}
              options={[
                { value: "add", label: "+" },
                { value: "subtract", label: "−" },
              ]}
              onChange={(value) => { setBiasOperator(value); invalidate(activeId); }}
              compact
            />
            <PracticeChoice
              controlId="slope"
              label="slope: weights.slope ___ η × gradient.slope"
              value={slopeOperator}
              options={[
                { value: "subtract", label: "−" },
                { value: "add", label: "+" },
              ]}
              onChange={(value) => { setSlopeOperator(value); invalidate(activeId); }}
              compact
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!stepPrediction || !biasOperator || !slopeOperator}
              onClick={runReproduce}
            >
              {t("공개·전이 예시 실행", "Run visible and transfer examples")}
            </button>
            <button type="button" className="button button-secondary" onClick={resetCurrent}>
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : null}

      {activeId === "diagnose-overshoot" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 실행 조건", "Fixed execution conditions")}>
            <span>{t("고정 실행 조건", "FIXED EXECUTION CONDITIONS")}</span>
            <pre><code>{`loss = 2 × (w - 1)²
w = 3
gradient = 2 × 2 × (w - 1)
next_w = w - 0.6 × gradient`}</code></pre>
            <p>{t("부호는 고정되어 있습니다. 예측 후에만 실제 next_w와 loss를 공개합니다.", "The sign is fixed. The actual next_w and loss appear only after your prediction.")}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("진단 영역", "DIAGNOSIS REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("다음 loss 예측", "Predict the next loss")}
              value={diagnosePrediction}
              options={[
                { value: "loss-decreases", label: t("감소", "Decreases") },
                { value: "loss-increases", label: t("증가", "Increases") },
              ]}
              onChange={(value) => { setDiagnosePrediction(value); invalidate(activeId); }}
            />
            <PracticeChoice
              controlId="diagnosis"
              label={t("첫 실패 규칙", "First failed rule")}
              value={diagnosis}
              options={[
                { value: "wrong-sign", label: t("gradient 부호", "Gradient sign") },
                { value: "stop", label: t("업데이트 정지", "No update") },
                { value: "overshoot", label: "overshoot" },
              ]}
              onChange={(value) => { setDiagnosis(value); invalidate(activeId); }}
            />
            <PracticeChoice
              controlId="rate"
              label={t("세 후보 중 가장 안정적인 복구 η", "Most stable repair η among the candidates")}
              value={repairRate}
              options={diagnoseRepairRates.map((value) => ({ value, label: String(value) }))}
              onChange={(value) => { setRepairRate(value); invalidate(activeId); }}
              compact
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!diagnosePrediction || !diagnosis || repairRate === ""}
              onClick={runDiagnose}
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

      {activeId === "transfer-curvature" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("새로운 transfer 예시", "New transfer examples")}>
            <span>{t("새로운 transfer 예시", "NEW TRANSFER EXAMPLES")}</span>
            <pre><code>{`loss = 5 × (w - target)²
gradient = 2 × 5 × (w - target)
next_w = w - η × gradient

visible: w=2, target=0
second:  w=-3, target=1.5`}</code></pre>
            <p>{t("두 예시의 시작값과 target은 다르지만 curvature는 같습니다.", "The examples use different starts and targets but share the same curvature.")}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("전이 영역", "TRANSFER REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("공개 예시 결과 예측", "Predict the visible-example outcome")}
              value={transferPrediction}
              options={[
                { value: "moves-closer", label: t("가까워지지만 남음", "Moves closer") },
                { value: "overshoots", label: t("target을 지나침", "Overshoots") },
                { value: "lands-on-target", label: t("target에 정확히 도착", "Lands exactly on target") },
              ]}
              onChange={(value) => { setTransferPrediction(value); invalidate(activeId); }}
            />
            <PracticeChoice
              controlId="rate"
              label={t("두 예시를 한 번에 푸는 η", "One η for both examples")}
              value={transferRate}
              options={transferLearningRates.map((value) => ({ value, label: String(value) }))}
              onChange={(value) => { setTransferRate(value); invalidate(activeId); }}
              compact
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!transferPrediction || transferRate === ""}
              onClick={runTransfer}
            >
              {t("두 예시 실행", "Run both examples")}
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
