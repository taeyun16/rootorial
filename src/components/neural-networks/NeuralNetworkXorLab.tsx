import { useRef, useState } from "react";
import {
  brokenXorConfig,
  xorDataset,
  collapsedXorConfig,
  evaluateXorMastery,
  runLinearXorBoundary,
  runXorNetwork,
  saturatedXorConfig,
  type ActivationId,
  type HiddenFeatureId,
  type OutputHeadId,
  type XorMastery,
  type XorNetworkConfig,
  type XorNetworkRun,
} from "../../features/neural-networks/forward-pass";
import { useLocale } from "../../features/localization/localization";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { DirectChoice } from "../interactive/DirectChoice";
import { startingLine, type PlaneLine } from "../../features/neural-networks/xor-plane";
import { usePlayback } from "../../features/learning/usePlayback";
import { revealFigure } from "../../features/learning/revealFigure";
import { NeuralNetworkStateView } from "./NeuralNetworkStateView";
import { HiddenSpaceStage, XorLineStage } from "./XorPlanes";
import "../interactive/figure-first.css";

type LinearPrediction = "four" | "three" | "two";

type LabEvidence = {
  predictionCorrect: boolean;
  linearFailureObserved: boolean;
  rebuiltAfterFailure: boolean;
};

const activationIds = ["identity", "sigmoid", "relu"] as const;

const initialEvidence: LabEvidence = {
  predictionCorrect: false,
  linearFailureObserved: false,
  rebuiltAfterFailure: false,
};

function formatLoss(value: number) {
  return Number.isFinite(value) ? value.toFixed(3) : "—";
}

function configEquals(left: XorNetworkConfig, right: XorNetworkConfig) {
  return left.activation === right.activation
    && left.hiddenFeatures[0] === right.hiddenFeatures[0]
    && left.hiddenFeatures[1] === right.hiddenFeatures[1]
    && left.outputHead === right.outputHead;
}

export function NeuralNetworkXorLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [marked, setMarked] = useState<string[]>([]);
  const wrongPoint = xorDataset.find(({ input, label }) => !label && marked.includes(input.join("")));
  const matched = !wrongPoint && xorDataset.every(({ input, label }) => !label || marked.includes(input.join("")));
  const [prediction, setPrediction] = useState<LinearPrediction | "">("");
  const [linearResult, setLinearResult] = useState<ReturnType<typeof runLinearXorBoundary> | null>(null);
  const [config, setConfig] = useState<XorNetworkConfig>(brokenXorConfig);
  const [run, setRun] = useState<XorNetworkRun | null>(null);
  const [mastery, setMastery] = useState<XorMastery | null>(null);
  const [evidence, setEvidence] = useState<LabEvidence>(initialEvidence);
  const [runtimeFailure, setRuntimeFailure] = useState<string | null>(null);
  const [line, setLine] = useState<PlaneLine>(startingLine);
  const [lastRun, setLastRun] = useState<XorNetworkRun | null>(null);
  const { progress, play } = usePlayback(1400);
  const toggleMark = (point: string) => setMarked((current) => current.includes(point)
    ? current.filter((item) => item !== point) : [...current, point]);

  const activationCopy: Record<ActivationId, string> = {
    identity: t("없음 · identity", "None · identity"),
    sigmoid: "sigmoid",
    relu: "ReLU",
  };
  const hiddenOptions = ([
    ["or", "OR", "[8, 8], b=-4"],
    ["and", "AND", "[8, 8], b=-12"],
    ["nand", "NAND", "[-8, -8], b=12"],
    ["x1", t("x₁만", "x₁ only"), "[8, 0], b=-4"],
    ["x2", t("x₂만", "x₂ only"), "[0, 8], b=-4"],
    ["off", t("꺼짐", "Off"), "[0, 0], b=-20"],
  ] as const satisfies readonly (readonly [HiddenFeatureId, string, string])[])
    .map(([value, label, description]) => ({ value, label, description }));
  const outputOptions = ([
    ["xor", t("둘 다 켜질 때", "Both on"), "[8, 8], b=-12"],
    ["or", t("하나만 켜져도", "Either on"), "[8, 8], b=-4"],
    ["same-sign", t("서로 빼기", "Subtract"), "[8, -8], b=0"],
    ["inverted", t("둘 다 뒤집기", "Invert both"), "[-8, -8], b=12"],
  ] as const satisfies readonly (readonly [OutputHeadId, string, string])[])
    .map(([value, label, description]) => ({ value, label, description }));

  function resetLab() {
    setMarked([]);
    setPrediction("");
    setLinearResult(null);
    setConfig(brokenXorConfig);
    setRun(null);
    setMastery(null);
    setEvidence(initialEvidence);
    setRuntimeFailure(null);
    setLine(startingLine);
    setLastRun(null);
    onCompletionChange?.(false);
  }

  const lineStageRef = useRef<HTMLElement>(null);
  const hiddenStageRef = useRef<HTMLElement>(null);

  function runLinearPrediction() {
    if (!prediction) return;
    try {
      const nextResult = runLinearXorBoundary();
      const nextEvidence = {
        ...evidence,
        predictionCorrect: prediction === "three",
        linearFailureObserved: nextResult.correctCount < 4,
      };
      setLinearResult(nextResult);
      revealFigure(lineStageRef.current);
      setEvidence(nextEvidence);
      setRuntimeFailure(null);
      onCompletionChange?.(false);
    } catch (error) {
      setRuntimeFailure(error instanceof Error ? error.message : String(error));
      onCompletionChange?.(false);
    }
  }

  function updateConfig(nextConfig: XorNetworkConfig) {
    setConfig(nextConfig);
    setRun(null);
    setMastery(null);
    setEvidence((current) => ({
      ...current,
      rebuiltAfterFailure: current.linearFailureObserved || current.rebuiltAfterFailure,
    }));
    setRuntimeFailure(null);
    onCompletionChange?.(false);
  }

  function patchConfig(patch: Partial<XorNetworkConfig>) {
    updateConfig({ ...config, ...patch });
  }

  function runNetwork() {
    try {
      const nextRun = runXorNetwork(config);
      const nextMastery = evaluateXorMastery(nextRun);
      setRun(nextRun);
      setLastRun(nextRun);
      play();
      revealFigure(hiddenStageRef.current);
      setMastery(nextMastery);
      setRuntimeFailure(null);
      onCompletionChange?.(
        evidence.predictionCorrect
        && evidence.linearFailureObserved
        && evidence.rebuiltAfterFailure
        && nextMastery.mastered,
      );
    } catch (error) {
      setRuntimeFailure(error instanceof Error ? error.message : String(error));
      setRun(null);
      setMastery(null);
      onCompletionChange?.(false);
    }
  }

  function masteryMessage() {
    if (!mastery || !run) return lastRun
      ? t("설정을 바꿨습니다. 그림은 지난 실행이니 다시 실행해 비교하세요.", "The setup changed. The figure still shows the last run; run it again to compare.")
      : t("왼쪽의 두 직선이 hidden unit입니다. 실행하면 두 직선이 네 점을 어디로 옮기는지 보입니다.", "The two lines on the left are the hidden units. Run the network to see where they carry the four points.");
    if (mastery.mastered) {
      return t(
        `XOR 4/4, 평균 BCE ${formatLoss(run.meanLoss)}입니다. h₁ 또는 h₂를 지우면 각각 ${mastery.ablatedCorrectCounts[0]}/4, ${mastery.ablatedCorrectCounts[1]}/4로 떨어져 두 feature가 모두 원인으로 작동합니다.`,
        `XOR is 4/4 with mean BCE ${formatLoss(run.meanLoss)}. Removing h₁ or h₂ drops the scores to ${mastery.ablatedCorrectCounts[0]}/4 and ${mastery.ablatedCorrectCounts[1]}/4, so the network really uses both features.`,
      );
    }
    if (mastery.reason === "truth-table") {
      const failed = run.rows.filter((row) => row.predictedClass !== row.label).map((row) => row.input.join("")).join(", ");
      return t(
        `현재 ${run.correctCount}/4입니다. 실패 입력 ${failed || "—"}의 hidden 값을 비교해 feature 또는 출력 결합을 다시 설계하세요.`,
        `The network is ${run.correctCount}/4. Compare hidden values for failing inputs ${failed || "—"}, then redesign a feature or the output combination.`,
      );
    }
    if (mastery.reason === "confidence") {
      return t(
        `class는 4/4지만 평균 BCE가 ${formatLoss(run.meanLoss)}입니다. 정답이 1인 행은 p가 0.9 이상, 0인 행은 0.1 이하여야 합니다. 네 행의 평균 BCE도 0.1 이하여야 합니다.`,
        `Classes are 4/4, but mean BCE is ${formatLoss(run.meanLoss)}. Aim for p ≥ 0.9 on positive rows, p ≤ 0.1 on negative rows and mean BCE ≤ 0.1.`,
      );
    }
    return t(
      "한 hidden unit을 제거해도 결과가 유지됩니다. 서로 다른 두 feature가 실제로 필요하도록 조립하세요.",
      "The result still holds with one hidden unit removed. Build the network so it truly needs two different features.",
    );
  }

  const liveSummary = runtimeFailure
    ? t(`수학 모델 실행에 실패했습니다: ${runtimeFailure}. 초기화 후 다시 시도하세요.`, `The math model failed: ${runtimeFailure}. Reset and try again.`)
    : masteryMessage();

  return (
    <InteractiveLab
      kicker={t("필수 LAB · XOR FORWARD PASS", "REQUIRED LAB · XOR FORWARD PASS")}
      title={t("직선 하나로 네 점을 나눌 수 있을까요?", "Can one line separate all four points?")}
      description={t(
        "XOR은 두 숫자가 다르면 1, 같으면 0입니다. 직선 하나로 어디까지 되는지 보고, 점을 옮기는 hidden unit 두 개로 풀어 보세요.",
        "XOR gives 1 for different bits and 0 for matching bits. See how far one line gets, then solve it with two hidden units that move the points.",
      )}
      resetAction={<button type="button" className="button button-secondary" onClick={resetLab}>{t("전체 초기화", "Reset lab")}</button>}
      className="neural-xor-lab figure-first"
    >
      <div className="neural-prediction-step ff-split">
        <figure className="ff-stage" ref={lineStageRef}>
          <XorLineStage line={line} onLine={setLine} marked={marked} onMark={toggleMark} known={matched} checked={Boolean(linearResult)} />
          <div className="xor-sliders">
            <label>{t("직선 돌리기", "Turn the line")}
              <input type="range" min="0" max="355" step="5" value={line.angle} aria-valuetext={`${line.angle}°`} onChange={(event) => setLine({ ...line, angle: event.currentTarget.valueAsNumber })} />
            </label>
            <label>{t("직선 옮기기", "Move the line")}
              <input type="range" min="-1" max="1" step="0.05" value={line.offset} onChange={(event) => setLine({ ...line, offset: event.currentTarget.valueAsNumber })} />
            </label>
          </div>
          <figcaption>
        {linearResult ? (
          <p
            className={`ff-verdict ${prediction === "three" ? "is-correct" : "is-incorrect"}`}
            data-tone={prediction === "three" ? "correct" : "error"}
            role="status"
            aria-live="polite"
          >
            {prediction === "three"
              ? t(`맞았습니다. 대표 직선은 ${linearResult.correctCount}/4이고, 두 색의 대각선은 가운데서 만납니다. 두 색을 직선 양쪽으로 완전히 나누려면 이 두 선분도 서로 만나지 않아야 해요.`, `Correct. The representative line gets ${linearResult.correctCount}/4; the two diagonals meet in the middle. If a line separated the colors, the two same-color segments could never meet.`)
              : prediction === "two"
                ? t("왼쪽 아래 (0, 0)만 한쪽에 두고 나머지 세 점을 반대쪽에 둬 보세요. (1, 1)만 틀립니다. 최대 몇 점을 맞힐 수 있을까요?", "Put only (0, 0) on one side and predict 1 for the other three points. Only (1, 1) is wrong. How many can you get right?")
                : t(`대표 직선은 ${linearResult.correctCount}/4입니다. 같은 답을 가진 점끼리 이으면 두 대각선이 가운데서 만납니다. 한 직선으로 두 쌍을 완전히 나눌 수 있을지 다시 생각해 보세요.`, `The representative line gets ${linearResult.correctCount}/4. Join points with matching answers. The two diagonals meet in the middle. Can a single line put the two pairs on opposite sides?`)}
          </p>
        ) : (
          <p className="ff-verdict" role="status" aria-live="polite">{prediction
            ? t("확인을 누르면 내 직선이 몇 점을 맞혔는지와 가장 많이 맞히는 직선이 함께 나옵니다.", "Check it to see your line's score and a line that does best.")
            : t("색칠한 쪽이 1입니다. 직선을 돌리고 옮기며 몇 점까지 맞는지 세어 보세요.", "The shaded side means 1. Turn and move the line, and count how many points it gets right.")}</p>
        )}
          </figcaption>
        </figure>
        <div className="ff-panel">
          <p className="ff-question">{t("1 · 답이 1인 점을 눌러 보세요", "1 · Tap the points that give 1")}</p>
      <div className="xor-warmup">
        <fieldset aria-label={t("XOR 결과가 1인 점", "Points where XOR is 1")}>
          {xorDataset.map(({ input }) => {
            const point = input.join("");
            return (
              <button type="button" key={point} aria-pressed={marked.includes(point)}
                onClick={() => toggleMark(point)}>
                ({input.join(", ")}) <span aria-hidden="true">{marked.includes(point) ? "✓" : "○"}</span>
              </button>
            );
          })}
        </fieldset>
        <p aria-live="polite">{wrongPoint
          ? t(`(${wrongPoint.input.join(", ")})은 두 숫자가 같아서 0입니다. 이 점의 선택을 풀어 보세요.`, `The two bits at (${wrongPoint.input.join(", ")}) match, so XOR gives 0. Deselect this point.`)
          : matched
            ? t("맞아요. 선택한 두 점이 대각선으로 마주 봅니다. 아래에서 직선 하나로 최대 몇 점을 맞힐지 예측하세요.", "Correct. Your two points sit diagonally opposite each other. Predict the best score for one straight line below.")
            : marked.length
              ? t("하나 찾았습니다. 두 숫자의 순서를 바꾸면 어느 점이 될까요?", "You found one. Which point has those bits in reverse order?")
              : t("예를 들어 (0, 0)은 두 숫자가 같아서 0입니다.", "For example, (0, 0) gives 0 because the bits match.")}</p>
      </div>
        <DirectChoice
          compact
          label={t("직선 하나로 XOR 네 점 중 최대 몇 개를 맞힐 수 있을까요?", "How many of the four XOR points can one straight line classify correctly at best?")}
          value={prediction}
          options={[{ value: "four", label: "4 / 4" }, { value: "three", label: "3 / 4" }, { value: "two", label: "2 / 4" }] as const}
          onChange={(value: LinearPrediction) => {
            setPrediction(value);
            setLinearResult(null);
            setEvidence((current) => ({ ...current, predictionCorrect: false, linearFailureObserved: false, rebuiltAfterFailure: false }));
            setRun(null);
            setMastery(null);
            onCompletionChange?.(false);
          }}
        />
        <button type="button" className="button button-primary neural-boundary-run" disabled={!prediction} onClick={runLinearPrediction}>
          {t("직선 경계 실행", "Run linear boundary")}
        </button>
        </div>
      </div>

      <section className="neural-builder" aria-labelledby="neural-builder-title">
        <header>
          <div>
            <span>{t("2 · 2→2→1 네트워크 조립", "2 · Assemble a 2→2→1 network")}</span>
            <h4 id="neural-builder-title">X[4, 2] → W¹[2, 2] → H[4, 2] → W²[2, 1] → p[4, 1]</h4>
          </div>
          <div className="neural-preset-bar" aria-label={t("깨진 네트워크 프리셋", "Broken network examples")}>
            <button type="button" aria-pressed={configEquals(config, brokenXorConfig)} onClick={() => updateConfig(brokenXorConfig)}>{t("activation 누락", "Missing activation")}</button>
            <button type="button" aria-pressed={configEquals(config, collapsedXorConfig)} onClick={() => updateConfig(collapsedXorConfig)}>{t("선형으로 축약", "Collapsed linear")}</button>
            <button type="button" aria-pressed={configEquals(config, saturatedXorConfig)} onClick={() => updateConfig(saturatedXorConfig)}>{t("출력 반전", "Inverted output")}</button>
          </div>
        </header>

        <figure className="ff-stage" ref={hiddenStageRef}>
          <HiddenSpaceStage config={config} run={run ?? lastRun} progress={progress} stale={!run && Boolean(lastRun)} />
          <figcaption>
            <div className={`neural-live-feedback ff-verdict${runtimeFailure ? " is-error" : mastery?.mastered ? " is-correct" : ""}`}
              data-tone={runtimeFailure || (mastery && !mastery.mastered) ? "error" : mastery?.mastered ? "correct" : "idle"} role="status" aria-live="polite">
              {liveSummary}
            </div>
          </figcaption>
        </figure>

        <div className="neural-config-grid">
          <DirectChoice compact label={t("hidden activation", "Hidden activation")} value={config.activation} options={activationIds.map((id) => ({ value: id, label: activationCopy[id] }))} onChange={(activation: ActivationId) => patchConfig({ activation })} />
          <DirectChoice compact label={t("hidden unit h₁", "Hidden unit h₁")} value={config.hiddenFeatures[0]} options={hiddenOptions} onChange={(feature: HiddenFeatureId) => patchConfig({ hiddenFeatures: [feature, config.hiddenFeatures[1]] })} />
          <DirectChoice compact label={t("hidden unit h₂", "Hidden unit h₂")} value={config.hiddenFeatures[1]} options={hiddenOptions} onChange={(feature: HiddenFeatureId) => patchConfig({ hiddenFeatures: [config.hiddenFeatures[0], feature] })} />
          <DirectChoice compact label={t("output affine head", "Output affine head")} value={config.outputHead} options={outputOptions} onChange={(outputHead: OutputHeadId) => patchConfig({ outputHead })} />
        </div>
        <div className="neural-run-row">
          <button type="button" className="button button-primary neural-run-button" disabled={!evidence.linearFailureObserved} onClick={runNetwork}>
            {t("네 행 forward pass 실행·확인", "Run and grade four-row forward pass")}
          </button>
          {!evidence.linearFailureObserved
            ? <p className="neural-builder-hint">{t("먼저 1단계의 직선 경계를 실행해 한계를 관찰하세요.", "Run the linear boundary in step 1 before rebuilding it.")}</p>
            : run ? <button type="button" className="button button-secondary" onClick={play}>{t("움직임 다시 보기", "Replay")}</button> : null}
        </div>
      </section>

      {run ? (
        <details className="ff-details">
          <summary>{t("숫자로 확인하기: 행렬과 네 행의 확률", "See the numbers: matrices and four probabilities")}</summary>
          <NeuralNetworkStateView run={run} />
          <p className="lab-term-help">{t("logit은 확률로 바꾸기 전 점수입니다. logit 0은 sigmoid에서 확률 0.5가 됩니다. ablation은 구성 요소를 하나 지워 비교하는 검사로, 여기서는 h₁ 또는 h₂를 0으로 둔 결과와 원래 결과를 비교합니다.", "A logit is the score before probability; logit 0 maps to probability 0.5. Ablation removes one component to compare outcomes: here h₁ or h₂ is set to zero.")}</p>
        </details>
      ) : null}

      <div className="neural-evidence" aria-label={t("필수 lab 완료 증거", "Required lab progress")}>
        <span className={evidence.predictionCorrect ? "is-complete" : undefined}>{evidence.predictionCorrect ? "✓" : "○"} {t("직선 한계 예측", "Predict linear limit")}</span>
        <span className={evidence.linearFailureObserved ? "is-complete" : undefined}>{evidence.linearFailureObserved ? "✓" : "○"} {t("직선 경계 결과 관찰", "Observe the linear boundary result")}</span>
        <span className={evidence.rebuiltAfterFailure ? "is-complete" : undefined}>{evidence.rebuiltAfterFailure ? "✓" : "○"} {t("hidden 구조 변경", "Change hidden structure")}</span>
        <span className={mastery?.mastered ? "is-complete" : undefined}>{mastery?.mastered ? "✓" : "○"} {t("XOR·BCE·ablation 통과", "Pass XOR, BCE, and ablation")}</span>
      </div>
    </InteractiveLab>
  );
}
