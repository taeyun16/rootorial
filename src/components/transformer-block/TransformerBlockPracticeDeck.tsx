import { useMemo, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import {
  maximumMatrixError,
  maximumVectorError,
  prenormShiftSecondFixture,
  prenormShiftVisibleFixture,
  residualLedgerSecondFixture,
  residualLedgerVisibleFixture,
  runPrenormShiftPolicy,
  runResidualLedgerPolicy,
  runTwoBlockPolicy,
  transformerBlockPracticeChallenges,
  twoBlockSecondFixture,
  twoBlockVisibleFixture,
  type PrenormShiftPolicy,
  type PrenormShiftPrediction,
  type ResidualLedgerPolicy,
  type ResidualLedgerPrediction,
  type TransformerBlockPracticeChallengeId,
  type TwoBlockPolicy,
  type TwoBlockPrediction,
} from "../../features/transformer-block/transformer-block-practice";
import {
  evaluatePracticeMastery,
  type PracticeAttempt,
  type PracticeCheck,
} from "../../features/practice/practice";
import {
  PracticeChoice,
  PracticeDeck,
  PracticeResultChecks,
} from "../interactive/PracticeDeck";

type Attempts = Partial<Record<
  TransformerBlockPracticeChallengeId,
  PracticeAttempt<TransformerBlockPracticeChallengeId>
>>;

function format(value: number) {
  const normalized = Math.abs(value) < 0.0000005 ? 0 : value;
  return normalized.toFixed(6);
}

function vectorText(values: readonly number[]) {
  return `[${values.map(format).join(", ")}]`;
}

export function TransformerBlockPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<TransformerBlockPracticeChallengeId>(
      "reproduce-residual-ledger",
    );
  const [attempts, setAttempts] = useState<Attempts>({});
  const [residualPrediction, setResidualPrediction] =
    useState<ResidualLedgerPrediction | "">("");
  const [residualPolicy, setResidualPolicy] =
    useState<ResidualLedgerPolicy | "">("");
  const [shiftPrediction, setShiftPrediction] =
    useState<PrenormShiftPrediction | "">("");
  const [shiftPolicy, setShiftPolicy] =
    useState<PrenormShiftPolicy | "">("");
  const [stackPrediction, setStackPrediction] =
    useState<TwoBlockPrediction | "">("");
  const [stackPolicy, setStackPolicy] =
    useState<TwoBlockPolicy | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(
    () => transformerBlockPracticeChallenges.map((challenge) => {
      const localized = {
        "reproduce-residual-ledger": {
          skillId: t("재현", "reproduce"),
          title: t(
            "새 state에서 residual 덧셈 두 번을 재현하세요",
            "Reproduce both residual updates on new states",
          ),
          summary: t(
            "하나의 state stream에, residual 자리마다 Attention branch와 FFN branch의 출력을 더합니다.",
            "Keep one state stream and add the Attention and FFN branch outputs at their matching residual additions.",
          ),
        },
        "diagnose-prenorm-shift": {
          skillId: t("진단", "diagnose"),
          title: t(
            "모든 feature에 같은 값을 더했을 때 pre-norm residual을 진단하세요",
            "Diagnose a pre-norm residual under a common feature shift",
          ),
          summary: t(
            "LayerNorm branch는 모든 feature에 똑같이 더한 값을 지우지만, skip path는 그 값을 출력까지 실어 날라야 합니다.",
            "The LayerNorm branch removes a common shift while the skip path must carry that shift to the output.",
          ),
        },
        "transfer-two-block-handoff": {
          skillId: t("전이", "transfer"),
          title: t(
            "첫 block의 state를 두 번째 block으로 넘기세요",
            "Hand the first block's state to a second block",
          ),
          summary: t(
            "위치 신호는 한 번만 더하고, 첫 block의 y를 다음 block의 입력으로 넘깁니다.",
            "Add position once and hand the first block's y to the next block.",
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
    challengeId: TransformerBlockPracticeChallengeId,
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

  const invalidate = (challengeId: TransformerBlockPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runResidual = () => {
    if (!residualPrediction || !residualPolicy) return;
    const visible = runResidualLedgerPolicy(
      residualLedgerVisibleFixture,
      residualPolicy,
    );
    const second = runResidualLedgerPolicy(
      residualLedgerSecondFixture,
      residualPolicy,
    );
    const visibleX1Error = maximumVectorError(
      visible.actualX1,
      visible.expectedX1,
    );
    const visibleOutputError = maximumVectorError(
      visible.actualOutput,
      visible.expectedOutput,
    );
    const secondX1Error = maximumVectorError(
      second.actualX1,
      second.expectedX1,
    );
    const secondOutputError = maximumVectorError(
      second.actualOutput,
      second.expectedOutput,
    );
    updateAttempt("reproduce-residual-ledger", [
      {
        id: "residual-prediction",
        retryControls: ["prediction"],
        label: t(
          "두 residual의 state 흐름 예측",
          "Predict the two-residual state flow",
        ),
        passed:
          residualPrediction === "both-branches-update-shared-stream",
        expected: t(
          "x₁=x₀+A · y=x₁+F",
          "x1=x0+A · y=x1+F",
        ),
        actual: {
          "both-branches-update-shared-stream": "x₁=x₀+A · y=x₁+F",
          "branches-replace-the-stream": "x₁=A · y=F",
          "second-branch-reuses-x0": "x₁=x₀+A · y=x₀+F",
        }[residualPrediction],
        explanation: t(
          "branch는 같은 폭의 stream을 바꿔치기하지 않고, 지금 state에 residual로 더해집니다.",
          "Each branch adds a residual update to the current same-width stream instead of replacing it.",
        ),
      },
      {
        id: "visible-residual-ledger",
        retryControls: ["rule"],
        label: t(
          "보이는 residual 흐름",
          "Visible residual flow",
        ),
        passed:
          residualPolicy === "two-residual-updates"
          && visibleX1Error <= 1e-9
          && visibleOutputError <= 1e-9,
        expected:
          `x₁=${vectorText(visible.expectedX1)} · y=${vectorText(visible.expectedOutput)}`,
        actual:
          `x₁=${vectorText(visible.actualX1)} · y=${vectorText(visible.actualOutput)} · max error=${format(Math.max(visibleX1Error, visibleOutputError))}`,
        explanation: t(
          "처음 입력 x₀에 Attention 결과를 더하면 x₁입니다. 두 번째 덧셈에서는 어느 값을 이어 써야 첫 덧셈의 결과까지 남을까요?",
          "Adding attention to x₀ gives x₁. Which value must the second addition carry forward to keep the result of the first addition?",
        ),
      },
      {
        id: "second-residual-ledger",
        retryControls: ["rule"],
        label: t(
          "두 번째 residual 흐름",
          "Second residual flow",
        ),
        passed:
          residualPolicy === "two-residual-updates"
          && secondX1Error <= 1e-9
          && secondOutputError <= 1e-9,
        expected:
          `x₁=${vectorText(second.expectedX1)} · y=${vectorText(second.expectedOutput)}`,
        actual:
          `x₁=${vectorText(second.actualX1)} · y=${vectorText(second.actualOutput)} · max error=${format(Math.max(secondX1Error, secondOutputError))}`,
        explanation: t(
          "새 숫자에서도 두 skip이 더하는 값을 맞혀야, 안내된 예시를 외운 것이 아님을 보일 수 있습니다.",
          "Getting both skip sources right on new numbers shows you did not just memorize the guided example.",
        ),
      },
    ]);
  };

  const runShift = () => {
    if (!shiftPrediction || !shiftPolicy) return;
    const visible = runPrenormShiftPolicy(
      prenormShiftVisibleFixture,
      shiftPolicy,
    );
    const second = runPrenormShiftPolicy(
      prenormShiftSecondFixture,
      shiftPolicy,
    );
    const visibleBranchError = maximumVectorError(
      visible.base.branch,
      visible.shifted.branch,
    );
    const visibleOutputError = maximumVectorError(
      visible.shifted.output,
      visible.expectedShiftedOutput,
    );
    const secondBranchError = maximumVectorError(
      second.base.branch,
      second.shifted.branch,
    );
    const secondOutputError = maximumVectorError(
      second.shifted.output,
      second.expectedShiftedOutput,
    );
    updateAttempt("diagnose-prenorm-shift", [
      {
        id: "shift-prediction",
        retryControls: ["prediction"],
        label: t(
          "공통 feature 이동 결과 예측",
          "Predict a common feature shift",
        ),
        passed:
          shiftPrediction === "branch-stays-output-shifts",
        expected: t(
          "branch는 동일 · output은 shift만큼 이동",
          "branch stays fixed · output moves by the shift",
        ),
        actual: {
          "branch-stays-output-shifts": t(
            "branch는 동일 · output은 shift만큼 이동",
            "branch stays fixed · output moves by the shift",
          ),
          "branch-and-output-stay-fixed": t(
            "branch와 output이 모두 동일",
            "branch and output both stay fixed",
          ),
          "branch-shifts-output-stays": t(
            "branch만 이동 · output은 동일",
            "only the branch moves · output stays fixed",
          ),
        }[shiftPrediction],
        explanation: t(
          "LN(x+c·1)=LN(x)이지만, residual로 그대로 지나가는 길은 c·1을 지우지 않습니다.",
          "LN(x+c·1)=LN(x), but the residual identity path does not erase c·1.",
        ),
      },
      {
        id: "visible-shift-probe",
        retryControls: ["rule"],
        label: t(
          "공개 +2 feature 이동",
          "Visible +2 feature shift",
        ),
        passed:
          shiftPolicy === "prenorm-plus-skip"
          && visibleBranchError <= 1e-9
          && visibleOutputError <= 1e-9,
        expected: "branch drift=0.000000 · output shift error=0.000000",
        actual:
          `branch drift=${format(visibleBranchError)} · output shift error=${format(visibleOutputError)} · y'=${vectorText(visible.shifted.output)}`,
        explanation: t(
          "행 전체에 같은 수를 더해도 평균을 빼면 그 차이는 사라집니다. 원래 입력을 그대로 보내는 길까지 정규화하면 더한 수가 최종 출력에 남지 않습니다.",
          "Adding a constant to a row changes its mean by the same amount. Normalization cancels the shift. Keep the original input on the skip path to preserve it.",
        ),
      },
      {
        id: "second-shift-probe",
        retryControls: ["rule"],
        label: t(
          "두 번째 −1.5 feature 이동",
          "Second −1.5 feature shift",
        ),
        passed:
          shiftPolicy === "prenorm-plus-skip"
          && secondBranchError <= 1e-9
          && secondOutputError <= 1e-9,
        expected: "branch drift=0.000000 · output shift error=0.000000",
        actual:
          `branch drift=${format(secondBranchError)} · output shift error=${format(secondOutputError)} · y'=${vectorText(second.shifted.output)}`,
        explanation: t(
          "이동의 부호와 row 값이 바뀌어도 pre-norm branch와 skip의 역할 분리가 유지되어야 합니다.",
          "Changing the shift sign and row values must preserve the separation between the pre-norm branch and skip path.",
        ),
      },
    ]);
  };

  const runStack = () => {
    if (!stackPrediction || !stackPolicy) return;
    const visible = runTwoBlockPolicy(twoBlockVisibleFixture, stackPolicy);
    const second = runTwoBlockPolicy(twoBlockSecondFixture, stackPolicy);
    const visibleError = maximumMatrixError(
      visible.actualSecond.output,
      visible.expectedSecond.output,
    );
    const secondError = maximumMatrixError(
      second.actualSecond.output,
      second.expectedSecond.output,
    );
    updateAttempt("transfer-two-block-handoff", [
      {
        id: "stack-prediction",
        retryControls: ["prediction"],
        label: t(
          "두 block 사이에서 위치와 state가 어떻게 넘어갈지 예측",
          "Predict how position and state pass between two blocks",
        ),
        passed:
          stackPrediction === "position-once-then-handoff-y",
        expected: t(
          "x₀=E+P 한 번 · y₁을 block₂로 전달",
          "x0=E+P once · hand y1 to block2",
        ),
        actual: {
          "position-once-then-handoff-y": t(
            "x₀=E+P 한 번 · y₁을 block₂로 전달",
            "x0=E+P once · hand y1 to block2",
          ),
          "position-before-every-block": t(
            "각 block 전에 P를 다시 더함",
            "re-add P before every block",
          ),
          "restart-each-block-from-embedding": t(
            "각 block을 E+P에서 다시 시작",
            "restart every block from E+P",
          ),
        }[stackPrediction],
        explanation: t(
          "block을 쌓으면 state에 더해지는 값이 차곡차곡 쌓입니다. 이 예시의 절대 위치 신호는 첫 block의 입력에서만 더합니다.",
          "A stack accumulates state updates. This example adds absolute position only at the first block input.",
        ),
      },
      {
        id: "visible-two-block",
        retryControls: ["rule"],
        label: t(
          "공개 T=2 두-block handoff",
          "Visible T=2 two-block handoff",
        ),
        passed:
          stackPolicy === "position-once-handoff-y"
          && visibleError <= 1e-9,
        expected:
          `max|y₂−expected|=0.000000 · row0=${vectorText(visible.expectedSecond.output[0])}`,
        actual:
          `max|y₂−expected|=${format(visibleError)} · row0=${vectorText(visible.actualSecond.output[0])}`,
        explanation: t(
          "첫 블록에서 두 번 더한 결과가 y₁입니다. 둘째 블록에는 이 행들을 그대로 넘기세요. 처음에 더했던 위치 정보를 다시 더하면 같은 위치가 두 번 반영됩니다.",
          "The first block’s two additions produce y₁. Pass those rows straight to block two. Adding the initial position signal again would count it twice.",
        ),
      },
      {
        id: "second-two-block",
        retryControls: ["rule"],
        label: t(
          "두 번째 T=3 두-block handoff",
          "Second T=3 two-block handoff",
        ),
        passed:
          stackPolicy === "position-once-handoff-y"
          && secondError <= 1e-9,
        expected:
          `max|y₂−expected|=0.000000 · row0=${vectorText(second.expectedSecond.output[0])}`,
        actual:
          `max|y₂−expected|=${format(secondError)} · row0=${vectorText(second.actualSecond.output[0])}`,
        explanation: t(
          "다른 token 수에서도 position 재주입이나 stream 재시작 없이 같은 handoff 규칙을 지켜야 합니다.",
          "A second token count must preserve the same handoff without reinjecting position or restarting the stream.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reproduce-residual-ledger") {
      setResidualPrediction("");
      setResidualPolicy("");
    } else if (activeId === "diagnose-prenorm-shift") {
      setShiftPrediction("");
      setShiftPolicy("");
    } else {
      setStackPrediction("");
      setStackPolicy("");
    }
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  const resetAll = () => {
    setAttempts({});
    setResidualPrediction("");
    setResidualPolicy("");
    setShiftPrediction("");
    setShiftPolicy("");
    setStackPrediction("");
    setStackPolicy("");
    setActiveId("reproduce-residual-ledger");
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
      className="transformer-block-practice-deck"
      copy={{
        kicker: t(
          "선택 연습 · 독립 수행",
          "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE",
        ),
        title: t(
          "안내가 없는 곳에서도 Transformer block의 state를 지킬 수 있나요?",
          "Can you keep the Transformer block state intact without the guided lab?",
        ),
        description: t(
          "필수 조립 실습(위치, norm, residual, FFN)과 다른 state, 더한 값, block 쌓기 예시로 재현, 진단, 전이를 해 봅니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer on new state, shift, and stacking examples that the required assembly lab (position, norm, residual, FFN) did not use. This does not affect chapter completion.",
        ),
        challengeNavigation: t(
          "Transformer Block 독립 연습 문제",
          "Transformer block independent practice challenges",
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
          "residual 흐름, pre-norm에서 같은 값 더하기, 두 block 사이 넘기기를 모두 마쳤습니다.",
          "You completed the residual-flow, pre-norm-shift, and two-block-handoff challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
        resetAll: t("세 문제 모두 초기화", "Reset all three challenges"),
      }}
    >
      {activeId === "reproduce-residual-ledger" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t(
              "고정 residual 예시",
              "Fixed residual examples",
            )}
          >
            <span>{t("고정 residual 예시", "FIXED RESIDUAL EXAMPLES")}</span>
            <pre><code>{`A = Attention(LN(x0))
x1 = learnerResidual1(x0, A)
F = FFN(LN(x1))
y  = learnerResidual2(x0, x1, F)

visible and second: fresh 3-feature states`}</code></pre>
            <p>{t(
              "branch 출력과 shape는 고정이고, 두 skip이 무엇을 더할지만 고릅니다.",
              "Branch outputs and shapes stay fixed; only the two skip sources are yours to choose.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "두 residual의 state 흐름 예측",
                "Predict the two-residual state flow",
              )}
              value={residualPrediction}
              options={[
                { value: "branches-replace-the-stream", label: "x₁=A · y=F" },
                { value: "both-branches-update-shared-stream", label: "x₁=x₀+A · y=x₁+F" },
                { value: "second-branch-reuses-x0", label: "x₁=x₀+A · y=x₀+F" },
              ]}
              onChange={(value) => {
                setResidualPrediction(value as ResidualLedgerPrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerResiduals"
              value={residualPolicy}
              options={[
                {
                  value: "drop-first-skip",
                  label: t(
                    "x₁=A · y=x₁+F",
                    "x1=A · y=x1+F",
                  ),
                },
                {
                  value: "reuse-x0-second-skip",
                  label: t(
                    "x₁=x₀+A · y=x₀+F",
                    "x1=x0+A · y=x0+F",
                  ),
                },
                {
                  value: "two-residual-updates",
                  label: t(
                    "x₁=x₀+A · y=x₁+F",
                    "x1=x0+A · y=x1+F",
                  ),
                },
              ]}
              onChange={(value) => {
                setResidualPolicy(value as ResidualLedgerPolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={!residualPrediction || !residualPolicy}
                onClick={runResidual}
              >
                {t(
                  "두 residual 예시 실행",
                  "Run both new residual examples",
                )}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : activeId === "diagnose-prenorm-shift" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t(
              "고정 pre-norm shift 예시",
              "Fixed pre-norm shift examples",
            )}
          >
            <span>{t(
              "고정 pre-norm shift 예시",
              "FIXED PRE-NORM SHIFT EXAMPLES",
            )}</span>
            <pre><code>{`branch(x) = FixedBranch(LN(x))
y = learnerNormBoundary(x, branch)
x' = x + c * [1, 1, 1]

visible: c=+2
second:  c=-1.5`}</code></pre>
            <p>{t(
              "feature 전체의 공통 이동과 branch 함수는 고정됩니다.",
              "The common feature shift and branch function stay fixed.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "공통 feature 이동 결과 예측",
                "Predict a common feature shift",
              )}
              value={shiftPrediction}
              options={[
                {
                  value: "branch-and-output-stay-fixed",
                  label: t(
                    "branch와 output 모두 동일",
                    "Branch and output both fixed",
                  ),
                },
                {
                  value: "branch-shifts-output-stays",
                  label: t(
                    "branch만 이동 · output 동일",
                    "Only branch shifts · output fixed",
                  ),
                },
                {
                  value: "branch-stays-output-shifts",
                  label: t(
                    "branch 동일 · output은 c만큼 이동",
                    "Branch fixed · output shifts by c",
                  ),
                },
              ]}
              onChange={(value) => {
                setShiftPrediction(value as PrenormShiftPrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerNormBoundary"
              value={shiftPolicy}
              options={[
                {
                  value: "prenorm-plus-skip",
                  label: "y=x+FixedBranch(LN(x))",
                },
                {
                  value: "branch-only",
                  label: "y=FixedBranch(LN(x))",
                },
                {
                  value: "postnorm-after-add",
                  label: "y=LN(x+FixedBranch(LN(x)))",
                },
              ]}
              onChange={(value) => {
                setShiftPolicy(value as PrenormShiftPolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={!shiftPrediction || !shiftPolicy}
                onClick={runShift}
              >
                {t(
                  "두 pre-norm shift 규칙 확인",
                  "Run both pre-norm shift rules",
                )}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t(
              "고정 two-block 예시",
              "Fixed two-block examples",
            )}
          >
            <span>{t("고정 two-block 예시", "FIXED TWO-BLOCK EXAMPLES")}</span>
            <pre><code>{`x0 = E + P
y1 = block1(x0)
y2 = block2(learnerHandoff(E, P, y1))

visible: T=2, distinct block1/block2 parameters
second:  T=3, distinct block1/block2 parameters`}</code></pre>
            <p>{t(
              "두 block의 parameter와 E·P는 고정되고 block₂ 입력만 선택합니다.",
              "Both blocks' parameters and E/P stay fixed; only block2's input is yours to choose.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "두 block 사이에서 위치와 state가 어떻게 넘어갈지 예측",
                "Predict how position and state pass between two blocks",
              )}
              value={stackPrediction}
              options={[
                {
                  value: "position-before-every-block",
                  label: t(
                    "각 block 전에 P 재주입",
                    "Re-add P before every block",
                  ),
                },
                {
                  value: "position-once-then-handoff-y",
                  label: t(
                    "E+P 한 번 · y₁을 block₂로 전달",
                    "E+P once · hand y1 to block2",
                  ),
                },
                {
                  value: "restart-each-block-from-embedding",
                  label: t(
                    "각 block을 E+P에서 재시작",
                    "Restart every block from E+P",
                  ),
                },
              ]}
              onChange={(value) => {
                setStackPrediction(value as TwoBlockPrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerHandoff"
              value={stackPolicy}
              options={[
                {
                  value: "position-once-handoff-y",
                  label: "block2(y₁)",
                },
                {
                  value: "readd-position-before-block2",
                  label: "block2(y₁+P)",
                },
                {
                  value: "restart-block2-from-input",
                  label: "block2(E+P)",
                },
              ]}
              onChange={(value) => {
                setStackPolicy(value as TwoBlockPolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={!stackPrediction || !stackPolicy}
                onClick={runStack}
              >
                {t(
                  "block 두 개 넘기기 예시 두 개 실행",
                  "Run both two-block handoffs",
                )}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      )}
    </PracticeDeck>
  );
}
