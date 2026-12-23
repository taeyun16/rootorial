import { SignalReadout } from "../interactive/SignalReadout";
import { useEffect, useMemo, useState } from "react";
import { AttemptComparison, type AttemptValues } from "../AttemptComparison";
import { useLocale } from "../../features/localization/localization";
import {
  canMasterDescentRepair,
  descentPresets,
  optimizationDataset,
  simulateGradientDescent,
  type DescentConfig,
  type DescentOutcome,
  type DescentSimulation,
} from "../../features/optimization/gradient-descent";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { DirectChoice } from "../interactive/DirectChoice";
import { MathFormula } from "../MathFormula";
import { OptimizationTraceCharts } from "./OptimizationTraceCharts";

const outcomeCopy: Record<DescentOutcome, { ko: string; en: string }> = {
  slow: { ko: "줄지만 너무 느림", en: "Decreases, but too slowly" },
  stalled: { ko: "손실이 줄지 않고 정체", en: "Loss levels off" },
  converging: { ko: "안정적으로 수렴", en: "Converges steadily" },
  diverging: { ko: "손실이 커지며 발산", en: "Loss grows and diverges" },
};

type PresetId = keyof typeof descentPresets;

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "∞";
  if (Math.abs(value) >= 10_000) return value.toExponential(2);
  if (Math.abs(value) < 0.001 && value !== 0) return value.toExponential(2);
  return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}

function configMatchesPreset(config: DescentConfig, preset: DescentConfig) {
  return config.initialWeights.bias === preset.initialWeights.bias
    && config.initialWeights.slope === preset.initialWeights.slope
    && config.learningRate === preset.learningRate
    && config.steps === preset.steps;
}

function predictionMessage(
  predicted: DescentOutcome,
  actual: DescentOutcome,
  locale: "ko" | "en",
) {
  if (predicted === actual) {
    return locale === "ko"
      ? `예측과 일치합니다: ${outcomeCopy[actual].ko}. 학습률이 만든 실제 loss trace로 확인했습니다.`
      : `Prediction matched: ${outcomeCopy[actual].en}. The actual loss trace confirms what this learning rate does.`;
  }
  return locale === "ko"
    ? `예측: '${outcomeCopy[predicted].ko}', 실제: '${outcomeCopy[actual].ko}'입니다.`
    : `You predicted '${outcomeCopy[predicted].en}'. The result was '${outcomeCopy[actual].en}'.`;
}

export function OptimizationDescentLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [config, setConfig] = useState<DescentConfig>({ ...descentPresets["too-large"], initialWeights: { ...descentPresets["too-large"].initialWeights } });
  const [prediction, setPrediction] = useState<DescentOutcome | "">("");
  const [simulation, setSimulation] = useState<DescentSimulation | null>(null);
  const [stepPreview, setStepPreview] = useState<DescentSimulation | null>(null);
  const [badRunConfig, setBadRunConfig] = useState<DescentConfig | null>(null);
  const [mastered, setMastered] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<{ config: DescentConfig; predicted: DescentOutcome; result: DescentSimulation } | null>(null);
  const [previousAttempt, setPreviousAttempt] = useState<typeof lastAttempt>(null);
  const [inputError, setInputError] = useState("");
  const [largePrint, setLargePrint] = useState(false);
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);

  function revokeMastery() {
    if (!mastered) return;
    setMastered(false);
    onCompletionChange?.(false);
  }

  function changeConfig(next: DescentConfig) {
    setConfig(next);
    setPrediction("");
    setSimulation(null);
    setStepPreview(null);
    setInputError("");
    revokeMastery();
  }

  function applyPreset(id: PresetId) {
    const preset = descentPresets[id];
    changeConfig({ ...preset, initialWeights: { ...preset.initialWeights } });
  }

  function changeNumber(
    key: "bias" | "slope" | "learningRate" | "steps",
    value: number,
  ) {
    if (!Number.isFinite(value)) {
      setInputError(t("유한한 숫자를 입력하세요.", "Enter a finite number."));
      return;
    }
    const inRange = key === "bias" || key === "slope"
      ? value >= -4 && value <= 4
      : key === "learningRate"
        ? value >= 0.01 && value <= 1.2
        : value >= 1 && value <= 24;
    if (!inRange) {
      setInputError(
        key === "bias" || key === "slope"
          ? t("bias와 slope는 -4에서 4 사이여야 합니다.", "Bias and slope must stay between -4 and 4.")
          : key === "learningRate"
            ? t("학습률은 0.01에서 1.20 사이여야 합니다.", "The learning rate must stay between 0.01 and 1.20.")
            : t("업데이트 횟수는 1에서 24 사이여야 합니다.", "The update count must stay between 1 and 24."),
      );
      return;
    }
    const next: DescentConfig = key === "bias" || key === "slope"
      ? {
          ...config,
          initialWeights: { ...config.initialWeights, [key]: value },
        }
      : { ...config, [key]: key === "steps" ? Math.trunc(value) : value };
    changeConfig(next);
  }

  function previewFirstStep() {
    if (!prediction) return;
    setSimulation(null);
    setStepPreview(simulateGradientDescent({ ...config, steps: 1 }));
  }

  function runConfiguredSteps() {
    if (!prediction) return;
    const next = simulateGradientDescent(config);
    const predictionCorrect = prediction === next.outcome;
    const nextBadRunConfig = predictionCorrect && next.outcome !== "converging"
      ? { ...config, initialWeights: { ...config.initialWeights } }
      : badRunConfig;
    const nextMastered = canMasterDescentRepair({
      badRunConfig: nextBadRunConfig,
      currentConfig: config,
      predictedOutcome: prediction,
      simulation: next,
    });
    setPreviousAttempt(lastAttempt);
    setLastAttempt({ config: { ...config, initialWeights: { ...config.initialWeights } }, predicted: prediction, result: next });
    setSimulation(next);
    setStepPreview(null);
    setBadRunConfig(nextBadRunConfig);
    setMastered(nextMastered);
    onCompletionChange?.(nextMastered);
  }

  function resetLab() {
    setConfig({ ...descentPresets["too-large"], initialWeights: { ...descentPresets["too-large"].initialWeights } });
    setPrediction("");
    setSimulation(null);
    setStepPreview(null);
    setBadRunConfig(null);
    setLastAttempt(null);
    setPreviousAttempt(null);
    setMastered(false);
    setInputError("");
    onCompletionChange?.(false);
  }

  function attemptValues(attempt: NonNullable<typeof lastAttempt>): AttemptValues {
    return { 'η': attempt.config.learningRate.toFixed(2), 'W₀': '[' + attempt.config.initialWeights.bias + ', ' + attempt.config.initialWeights.slope + ']', [t("횟수", "Updates")]: String(attempt.config.steps), [t("예측", "Prediction")]: outcomeCopy[attempt.predicted][locale], [t("실제", "Actual")]: outcomeCopy[attempt.result.outcome][locale], [t("마지막 loss", "Final loss")]: formatNumber(attempt.result.finalLoss) };
  }
  const comparisonBefore = simulation ? previousAttempt : lastAttempt;
  const displayed = stepPreview ?? simulation;
  const initialSnapshot = displayed?.snapshots[0];
  const finalSnapshot = displayed?.snapshots.at(-1);
  const updateVector = initialSnapshot ? {
    bias: -config.learningRate * initialSnapshot.gradient.bias,
    slope: -config.learningRate * initialSnapshot.gradient.slope,
  } : null;
  const presetIds = Object.keys(descentPresets) as PresetId[];
  const observedBadRate = badRunConfig !== null;
  const repairedAfterBadRate = badRunConfig !== null
    && config.learningRate !== badRunConfig.learningRate;
  const sameStartingConditions = badRunConfig !== null
    && config.initialWeights.bias === badRunConfig.initialWeights.bias
    && config.initialWeights.slope === badRunConfig.initialWeights.slope
    && config.steps === badRunConfig.steps;
  const summary = useMemo(() => {
    if (stepPreview) {
      const first = stepPreview.snapshots[0];
      const next = stepPreview.snapshots[1];
      return t(
        `첫 업데이트 계산 완료 — loss ${formatNumber(first.loss)} → ${formatNumber(next.loss)}, W₀=[${formatNumber(first.weights.bias)}, ${formatNumber(first.weights.slope)}] → W₁=[${formatNumber(next.weights.bias)}, ${formatNumber(next.weights.slope)}].`,
        `First update calculated — loss ${formatNumber(first.loss)} → ${formatNumber(next.loss)}, W₀=[${formatNumber(first.weights.bias)}, ${formatNumber(first.weights.slope)}] → W₁=[${formatNumber(next.weights.bias)}, ${formatNumber(next.weights.slope)}].`,
      );
    }
    if (!simulation) return t(
      "결과를 예측하고 첫 업데이트를 살펴본 뒤 전체 trace를 실행하세요.",
      "Predict the outcome, inspect the first update, then run the full trace.",
    );
    if (mastered) return t(
      "필수 실습 완료 — 실패한 학습률을 근거로 고쳐 손실을 안정적으로 줄였습니다.",
      "Required lab complete — you fixed a bad learning rate from its trace and reduced the loss steadily.",
    );
    const message = predictionMessage(prediction as DescentOutcome, simulation.outcome, locale);
    if (simulation.initialLoss === 0) return t(
      "이미 세 점을 모두 지나는 직선입니다. 손실과 기울기가 0이라 직선이 움직이지 않습니다. 학습률을 비교하려면 다른 시작점을 고르세요.",
      "The starting line already fits all three points. Loss and gradient are zero, so the line stays put. Choose another start to compare learning rates.",
    );
    if (simulation.outcome === "stalled") {
      const biases = simulation.snapshots.slice(-3).map(row => formatNumber(row.weights.bias)).join(" → ");
      return message + t(
        ` 마지막 세 단계의 절편은 ${biases}입니다. 목표 절편 1에서 얼마나 떨어져 있는지 비교하고 학습률을 낮춰 보세요.`,
        ` The last three intercepts are ${biases}. Compare their distances from 1, then try a lower learning rate.`,
      );
    }
    if (simulation.outcome === "diverging") {
      const last = simulation.snapshots.slice(-2).map(row => formatNumber(row.loss)).join(" → ");
      const trend = simulation.snapshots[1].loss < simulation.initialLoss
        ? t(` 첫 한 번은 손실이 줄었지만 마지막에는 ${last}로 다시 커집니다.`, ` Loss fell on the first step but rose again at the end (${last}).`)
        : t(` 마지막 두 단계에서 손실이 ${last}로 커졌습니다.`, ` Loss rose in the last two steps (${last}).`);
      return message + trend + (prediction === "diverging"
        ? t(" 이제 학습률만 낮춰 보세요.", " Now try a lower learning rate without changing anything else.")
        : t(" 설정은 그대로 두고 예측만 바꿔 다시 실행하세요.", " Keep the settings and change only your prediction, then run again."));
    }
    if (prediction === simulation.outcome && simulation.outcome === "converging") {
      if (!badRunConfig) return t(
        "수렴은 확인했지만 아직 비교할 실패 trace가 없습니다. 너무 작거나 큰 학습률을 정확히 예측·실행한 뒤 복구하세요.",
        "The run converged, but there is no failed trace to compare yet. Correctly predict and run a rate that is too small or too large, then repair it.",
      );
      if (!sameStartingConditions) return t(
        "수렴했지만 시작 W 또는 업데이트 횟수가 달라 학습률 효과를 비교할 수 없습니다. 실패한 run과 같은 시작 조건을 복원하고 η만 바꾸세요.",
        "The run converged, but its starting W or update count changed, so it does not isolate the learning rate. Restore the failed run's starting conditions and change only η.",
      );
      if (!repairedAfterBadRate) return t(
        "같은 학습률로는 복구 증거가 되지 않습니다. 실패 trace의 η를 바꾸고 다시 실행하세요.",
        "Running the same learning rate again is not a fix. Change η from the failed trace and run again.",
      );
      if (simulation.initialLoss <= 0.01) return t(
        "이미 정답에 가까운 W에서 시작해 줄일 손실이 거의 없습니다. 실패 trace와 같은 시작 W로 돌아가세요.",
        "This W starts too close to the answer to show meaningful loss reduction. Return to the failed trace's starting W.",
      );
    }
    if (prediction !== simulation.outcome) {
      const change = [simulation.initialLoss, simulation.finalLoss].map(formatNumber).join(" → ");
      return message + t(
        ` 처음과 마지막 손실은 ${change}입니다. 같은 설정에서 예측만 바꿔 다시 실행하세요.`,
        ` Compare the initial and final losses (${change}). Change only your prediction and run again.`,
      );
    }
    return message;
  }, [
    badRunConfig,
    locale,
    mastered,
    prediction,
    repairedAfterBadRate,
    sameStartingConditions,
    simulation,
    stepPreview,
  ]);

  const initialY = (x: number) => config.initialWeights.slope * x + config.initialWeights.bias;
  const bound = Math.max(4, Math.abs(initialY(-1)), Math.abs(initialY(1)));
  const plotY = (value: number) => 36 - value * 30 / bound;
  return (
    <InteractiveLab
      preview={<>
        <svg aria-hidden="true" viewBox="0 0 112 72">
          <path d="M4 36H108M56 1V71" stroke="#78a89b"/>
          <line x1="10" x2="102" y1={plotY(initialY(-1))} y2={plotY(initialY(1))} stroke="currentColor" strokeWidth="3"/>
          {optimizationDataset.map(({x,y}) => <g key={x}>
            <line x1={56+x*46} x2={56+x*46} y1={plotY(y)} y2={plotY(initialY(x))} stroke="#ffc28c" strokeWidth="2" strokeDasharray="3 2"/>
            <circle cx={56+x*46} cy={plotY(y)} r="4" fill="white"/>
          </g>)}
        </svg>
        <div><small>{t("시작 직선 · 실제 표본","Initial fit · samples")}</small><b>η {config.learningRate.toFixed(2)}</b>× {config.steps}</div>
      </>}
      kicker={t("필수 실습 · LEARNING-RATE REPAIR", "REQUIRED LAB · LEARNING-RATE REPAIR")}
      title={t("학습률에 따라 손실이 어떻게 달라질까요?", "How does the learning rate affect loss?")}
      description={t(
        "세 점에 맞출 직선의 절편과 기울기를 조정합니다. 먼저 손실의 변화를 예측하고 실행하세요. 잘 줄지 않는 경우를 찾으면 시작점과 횟수를 그대로 두고 학습률(η)만 바꿔 보세요.",
        "Fit a line to three points by updating its intercept and slope. Predict how the loss will change and run the experiment. Find a rate that works poorly, then change only the rate (η), keeping the starting point and step count fixed.",
      )}
      resetAction={<button type="button" className="button button-secondary" onClick={resetLab}>{t("실습 초기화", "Reset lab")}</button>}
      className={largePrint ? "optimization-descent-lab large-print" : "optimization-descent-lab"}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"}>
        {interactiveReady ? t("최적화 실습 조작 준비 완료", "Optimization lab controls ready") : t("최적화 실습 준비 중", "Preparing optimization lab")}
      </span>

      <div className="optimization-preset-bar" role="group" aria-label={t("학습률 프리셋", "Learning-rate presets")}>
        <span>{t("프리셋", "PRESETS")}</span>
        {presetIds.map((id) => (
          <button
            type="button"
            aria-pressed={configMatchesPreset(config, descentPresets[id])}
            onClick={() => applyPreset(id)}
            key={id}
          >
            {id === "near-solution" ? t(`다른 시작점 · ${descentPresets[id].steps}회`, `Different start · ${descentPresets[id].steps} steps`) : `η ${descentPresets[id].learningRate.toFixed(2)}`}
          </button>
        ))}
      </div>

      <div className="optimization-config-grid">
        <label>
          <span>{t("시작 절편(bias)", "Starting bias")}</span>
          <input type="number" min="-4" max="4" step="0.5" value={config.initialWeights.bias} onChange={(event) => changeNumber("bias", event.currentTarget.valueAsNumber)} />
        </label>
        <label>
          <span>{t("시작 기울기(slope)", "Starting slope")}</span>
          <input type="number" min="-4" max="4" step="0.5" value={config.initialWeights.slope} onChange={(event) => changeNumber("slope", event.currentTarget.valueAsNumber)} />
        </label>
        <label className="optimization-rate-control">
          <span>{t("학습률 η", "Learning rate η")} <output>{config.learningRate.toFixed(2)}</output></span>
          <input aria-label={t("학습률", "Learning rate")} type="range" min="0.01" max="1.2" step="0.01" value={config.learningRate} onChange={(event) => changeNumber("learningRate", event.currentTarget.valueAsNumber)} />
        </label>
        <DirectChoice compact label={t("업데이트 횟수", "Number of updates")} value={config.steps} options={[4, 6, 8, 12].map((steps) => ({ value: steps, label: String(steps) }))} onChange={(steps) => changeNumber("steps", steps)} />
      </div>

      {inputError ? <div className="optimization-input-error" role="alert">{inputError}</div> : null}

      <div className="optimization-prediction-row">
        <button type="button" className="optimization-reading-mode" aria-pressed={largePrint}
          onClick={() => setLargePrint(value => !value)}>
          <span aria-hidden="true">{largePrint ? "✓" : "A+"}</span>
          {t("예측과 그래프 크게 보기", "Enlarge predictions and plots")}
        </button>
        <DirectChoice
          compact
          label={t("실행 전 예측", "Prediction before running")}
          ariaLabel={t("예상 loss trace", "Predicted loss trace")}
          value={prediction}
          options={(["slow", "converging", "diverging", "stalled"] as const).map((outcome) => ({ value: outcome, label: outcomeCopy[outcome][locale] }))}
          onChange={(outcome) => {
            setPrediction(outcome);
            setSimulation(null);
            setStepPreview(null);
            revokeMastery();
          }}
        />
        <div className="optimization-run-actions">
          <button type="button" className="button button-secondary" disabled={!prediction} onClick={previewFirstStep}>{t("첫 업데이트 계산", "Calculate first update")}</button>
          <button type="button" className="button button-primary" disabled={!prediction} onClick={runConfiguredSteps}>{t(`${config.steps}회 실행`, `Run ${config.steps} updates`)}</button>
        </div>
      </div>

      {displayed && <SignalReadout title={t("첫 손실과 마지막 손실", "Initial and final loss")}
        labels={["L₀", "L" + (displayed.snapshots.length - 1)]}
        values={[displayed.initialLoss, displayed.finalLoss]} selected={1} />}
      <div className="optimization-live-summary" role="status" aria-live="polite">
        <strong>{stepPreview
          ? t("첫 업데이트", "First update")
          : simulation
            ? outcomeCopy[simulation.outcome][locale]
            : t("실행 대기", "Waiting to run")}</strong>
        <span>{summary}</span>
      </div>

      {displayed && initialSnapshot && finalSnapshot ? (
        <>
          <div className="optimization-vector-strip" aria-label={t("첫 파라미터 업데이트", "First parameter update")}>
            <div><span>W₀</span><strong>[{formatNumber(initialSnapshot.weights.bias)}, {formatNumber(initialSnapshot.weights.slope)}]</strong></div>
            <div><span>∇L(W₀)</span><strong>[{formatNumber(initialSnapshot.gradient.bias)}, {formatNumber(initialSnapshot.gradient.slope)}]</strong></div>
            <div><span>−η∇L</span><strong>[{formatNumber(updateVector!.bias)}, {formatNumber(updateVector!.slope)}]</strong></div>
            <div><span>W₁</span><strong>[{formatNumber(displayed.snapshots[1].weights.bias)}, {formatNumber(displayed.snapshots[1].weights.slope)}]</strong></div>
          </div>
          <OptimizationTraceCharts simulation={displayed} locale={locale} />
          <div className="optimization-trace-summary">
            <div><span>{t("시작 loss", "Initial loss")}</span><strong>{formatNumber(displayed.initialLoss)}</strong></div>
            <div><span>{t("마지막 loss", "Final loss")}</span><strong>{formatNumber(displayed.finalLoss)}</strong></div>
            <div><span>{t("마지막 W", "Final W")}</span><strong>[{formatNumber(finalSnapshot.weights.bias)}, {formatNumber(finalSnapshot.weights.slope)}]</strong></div>
            <div><span>{t("목표 W", "Target W")}</span><strong>[1, 2]</strong></div>
          </div>
        </>
      ) : (
        <div className="optimization-formula-placeholder">
          <MathFormula latex={String.raw`\mathbf{W}_{t+1}=\mathbf{W}_t-\eta\nabla L(\mathbf{W}_t)`} display />
          <p>{t("학습률 η는 gradient 방향을 바꾸지 않고 업데이트 벡터의 전체 크기를 조절합니다.", "The learning rate η scales the whole update vector without changing the gradient's direction.")}</p>
        </div>
      )}

      <AttemptComparison executed={Boolean(simulation)} previous={comparisonBefore ? attemptValues(comparisonBefore) : null} current={{ 'η': config.learningRate.toFixed(2), 'W₀': '[' + config.initialWeights.bias + ', ' + config.initialWeights.slope + ']', [t("횟수", "Updates")]: String(config.steps), [t("예측", "Prediction")]: prediction ? outcomeCopy[prediction][locale] : '—', [t("실제", "Actual")]: simulation ? outcomeCopy[simulation.outcome][locale] : t("미실행", "Not run"), [t("마지막 loss", "Final loss")]: simulation ? formatNumber(simulation.finalLoss) : '—' }} />

      <div className="optimization-evidence" aria-label={t("실습 완료 증거", "Lab progress")}>
        <span className={observedBadRate ? "is-complete" : undefined}>{observedBadRate ? "✓" : "○"} {t("나쁜 학습률을 정확히 예측·관찰", "Correctly predicted and observed a bad rate")}</span>
        <span className={repairedAfterBadRate ? "is-complete" : undefined}>{repairedAfterBadRate ? "✓" : "○"} {t("학습률 변경", "Changed the learning rate")}</span>
        <span className={mastered ? "is-complete" : undefined}>{mastered ? "✓" : "○"} {t("안정적 수렴", "Reached steady convergence")}</span>
      </div>
    </InteractiveLab>
  );
}
