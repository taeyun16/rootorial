import { useEffect, useMemo, useRef, useState } from "react";
import {
  evaluateSequenceLabMastery,
  gradeSequencePrediction,
  RETAINED_GRADIENT_THRESHOLD,
  runSequenceTrace,
  sequencePresetIds,
  sequencePresets,
  type SequenceCellKind,
  type SequencePrediction,
  type SequencePresetId,
} from "../../features/sequences/sequence-model";
import { useLocale } from "../../features/localization/localization";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { DirectChoice } from "../interactive/DirectChoice";
import { usePlayback } from "../../features/learning/usePlayback";
import { revealFigure } from "../../features/learning/revealFigure";
import { SequenceTimeline } from "./SequenceTimeline";
import "../interactive/figure-first.css";

type SequenceTrace = ReturnType<typeof runSequenceTrace>;

type SequenceEvidence = {
  correctOrderPrediction: boolean;
  rnnDecayObserved: boolean;
  lstmRetentionObserved: boolean;
  stepInspected: boolean;
};

type LabFeedback =
  | { kind: "idle" }
  | { kind: "preset"; preset: SequencePresetId }
  | { kind: "cell"; cellKind: SequenceCellKind }
  | { kind: "missing-prediction" }
  | {
      kind: "prediction";
      correct: boolean;
      predicted: SequencePrediction;
      actual: SequencePrediction;
      finalHidden: number;
      signalGradient: number;
      signalCellGradient: number | null;
      evidenceEligible: boolean;
    }
  | {
      kind: "step";
      index: number;
      hidden: number;
      hiddenGradient: number;
      cellGradient: number | null;
      inspectedCount: number;
    }
  | { kind: "explore"; outcome: SequencePrediction; signalGradient: number }
  | { kind: "retry" }
  | { kind: "reset" };

type RuntimeErrorKind = "gain-contract" | "calculation";

const EMPTY_EVIDENCE: SequenceEvidence = {
  correctOrderPrediction: false,
  rnnDecayObserved: false,
  lstmRetentionObserved: false,
  stepInspected: false,
};

const predictionOrder: readonly SequencePrediction[] = ["retained", "faded", "reversed"];

const presetCopy: Record<SequencePresetId, { ko: string; en: string }> = {
  "short-gap": { ko: "짧은 간격", en: "Short gap" },
  "long-gap": { ko: "긴 간격", en: "Long gap" },
  reversed: { ko: "순서 뒤집기", en: "Reverse order" },
};

const predictionCopy: Record<SequencePrediction, { ko: string; en: string }> = {
  retained: { ko: "+1 신호의 영향이 남는다", en: "The +1 signal still has an effect" },
  faded: { ko: "+1 신호의 영향이 거의 사라진다", en: "The effect of the +1 signal fades near zero" },
  reversed: { ko: "최종 상태의 방향이 뒤집힌다", en: "The final state reverses direction" },
};

const knownTokenCopy: Record<string, { ko: string; en: string }> = {
  signal: { ko: "기억할 신호", en: "signal to remember" },
  "positive-signal": { ko: "양의 신호", en: "positive signal" },
  "negative-signal": { ko: "음의 신호", en: "negative signal" },
  distractor: { ko: "방해 입력", en: "distractor" },
  filler: { ko: "빈 간격", en: "gap filler" },
  query: { ko: "기억 조회", en: "memory query" },
};

function format(value: number) {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function tokenLabel(tokenId: string, input: number, locale: "ko" | "en") {
  const gap = /^gap-(\d+)$/.exec(tokenId)?.[1];
  const copy = knownTokenCopy[tokenId]?.[locale]
    ?? (gap ? locale === "ko" ? `빈 간격 ${gap}` : `gap filler ${gap}` : tokenId.replaceAll("-", " "));
  return `${copy} · x=${format(input)}`;
}

function feedbackText(feedback: LabFeedback, locale: "ko" | "en") {
  const isKo = locale === "ko";
  if (feedback.kind === "preset") {
    return isKo
      ? `${presetCopy[feedback.preset].ko} 예시를 불러왔습니다. 실행하기 전에 아래에서 예측을 고르세요.`
      : `${presetCopy[feedback.preset].en} preset loaded. Predict before running it.`;
  }
  if (feedback.kind === "cell") {
    return isKo
      ? `${feedback.cellKind === "rnn" ? "단순 RNN" : "LSTM"} 방식을 선택했습니다. 같은 입력에서 기억이 어떻게 달라질지 예측하세요.`
      : `${feedback.cellKind === "rnn" ? "Vanilla RNN" : "LSTM"} recurrence selected. Predict how its memory path changes on the same sequence.`;
  }
  if (feedback.kind === "missing-prediction") {
    return isKo
      ? "먼저 예측을 고르세요. 결과를 보기 전에 고른 답만 진도에 반영됩니다."
      : "Choose a prediction first. Only predictions made before seeing the result count toward progress.";
  }
  if (feedback.kind === "prediction") {
    const outcome = predictionCopy[feedback.actual][locale];
    const reason = feedback.actual === "reversed"
      ? (isKo ? "짧은 간격과 순서만 바꿔 마지막 h의 부호가 바뀝니다." : "Reversing the short sequence changes the sign of the final h.")
      : (isKo
        ? `마지막 h의 민감도 ${format(feedback.signalGradient)}은 기준 ${RETAINED_GRADIENT_THRESHOLD} ${feedback.actual === "retained" ? "이상" : "미만"}입니다.`
        : `Final h sensitivity is ${format(feedback.signalGradient)}, ${feedback.actual === "retained" ? "at or above" : "below"} the cutoff of ${RETAINED_GRADIENT_THRESHOLD}.`);
    const retry = feedback.signalCellGradient === null
      ? (isKo ? "현재 실행을 지운 뒤 RNN의 gain을 바꿔 새로 예측하세요." : "Retry the current setup and change the RNN gain for a new prediction.")
      : (isKo ? "아직 보지 않은 간격을 고르세요. 두 간격을 다 봤다면 ‘실습 전체 초기화’로 기록을 지우고 새로 시작할 수 있습니다." : "Try an unseen gap. If you have seen both, Reset lab clears your progress and lets you start over.");
    const sensitivities = feedback.signalCellGradient === null
      ? `∂h_final/∂x_signal=${format(feedback.signalGradient)}`
      : `∂c_final/∂x_signal=${format(feedback.signalCellGradient)}, ∂h_final/∂x_signal=${format(feedback.signalGradient)}`;
    const numbers = `h_final=${format(feedback.finalHidden)}, ${sensitivities}`;
    if (feedback.correct) {
      if (!feedback.evidenceEligible) {
        return isKo
          ? `예측 확인: ${outcome}. ${numbers}. 이미 본 설정이라 연습 기록입니다. ${retry}`
          : `Prediction confirmed: ${outcome}. ${numbers}. This exact setup was already revealed, so it is practice only. ${retry}`;
      }
      return isKo
        ? `예측 확인: ${outcome}. ${numbers}. 이제 서로 다른 timestep 두 개를 골라 기억 경로를 비교하세요.`
        : `Prediction confirmed: ${outcome}. ${numbers}. Now choose two different timesteps and compare the memory path.`;
    }
    return isKo
      ? `예측 수정 필요: 실제로는 “${outcome}”입니다. ${reason} 이 설정은 이제 연습용입니다. ${retry}`
      : `Prediction needs revision: the actual outcome is “${outcome}.” ${reason} This setup is now practice-only. ${retry}`;
  }
  if (feedback.kind === "step") {
    const gradients = feedback.cellGradient === null
      ? `∂h/∂x_signal=${format(feedback.hiddenGradient)}`
      : `∂c/∂x_signal=${format(feedback.cellGradient)}, ∂h/∂x_signal=${format(feedback.hiddenGradient)}`;
    if (feedback.inspectedCount < 2) {
      return isKo
        ? `t${feedback.index} 검사: hidden=${format(feedback.hidden)}, ${gradients}. 비교를 위해 다른 timestep 하나를 더 고르세요.`
        : `Inspected t${feedback.index}: hidden=${format(feedback.hidden)}, ${gradients}. Choose one different timestep to make a comparison.`;
    }
    return isKo
      ? `t${feedback.index} 검사: hidden=${format(feedback.hidden)}, ${gradients}. 서로 다른 두 timestep 비교를 기록했습니다.`
      : `Inspected t${feedback.index}: hidden=${format(feedback.hidden)}, ${gradients}. Recorded a comparison across two different timesteps.`;
  }
  if (feedback.kind === "explore") {
    return isKo
      ? `바로 보기: ${predictionCopy[feedback.outcome].ko}. 민감도 ${format(feedback.signalGradient)}. gain이나 간격을 바꾸면 그림이 따라옵니다. 여기서 본 설정은 연습용이 됩니다.`
      : `Just showing: ${predictionCopy[feedback.outcome].en}. Sensitivity ${format(feedback.signalGradient)}. Change the gain or the gap and the figure follows. Setups seen here become practice-only.`;
  }
  if (feedback.kind === "retry") {
    return isKo
      ? "현재 실행만 지웠습니다. 같은 설정은 연습용입니다. 새 예측을 기록하려면 아직 보지 않은 간격이나 기억 방식을 고르세요."
      : "Cleared this run only. The same setup is for practice. Choose a gap or memory type you have not tried to record a new prediction.";
  }
  if (feedback.kind === "reset") {
    return isKo
      ? "완료 기록과 이미 본 예시를 모두 지웠습니다. 긴 간격부터 새로 예측해 보세요."
      : "Cleared the lab progress and all previously seen examples. Start a new prediction with the long gap.";
  }
  return isKo
    ? "긴 간격에서 첫 입력의 영향이 남을지 단순 RNN과 LSTM 각각에 대해 예측하고, 단계별로 기억을 비교하세요."
    : "Predict whether the first input still matters after a long gap for both the simple RNN and LSTM. Compare their memories step by step.";
}

export function SequenceMemoryLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [preset, setPreset] = useState<SequencePresetId>("long-gap");
  const [cellKind, setCellKind] = useState<SequenceCellKind>("rnn");
  const [recurrentGain, setRecurrentGain] = useState("0.5");
  const [prediction, setPrediction] = useState<SequencePrediction | "">("");
  const [trace, setTrace] = useState<SequenceTrace | null>(null);
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [inspectedSteps, setInspectedSteps] = useState<readonly number[]>([]);
  const [evidence, setEvidence] = useState<SequenceEvidence>(EMPTY_EVIDENCE);
  const [feedback, setFeedback] = useState<LabFeedback>({ kind: "idle" });
  const [runtimeError, setRuntimeError] = useState<RuntimeErrorKind | null>(null);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [exploring, setExploring] = useState(false);
  const { progress, play } = usePlayback(1800);
  const stageRef = useRef<HTMLElement>(null);
  const predictionRef = useRef<HTMLDivElement>(null);
  const focusPredictionAfterRecovery = useRef(false);
  const revealedSetups = useRef(new Set<string>());
  const mastery = useMemo(() => evaluateSequenceLabMastery(evidence), [evidence]);
  const selected = trace && selectedStep !== null ? trace.steps[selectedStep] ?? null : null;
  const presetTokens = sequencePresets[preset].tokens;
  const signalIndex = presetTokens.findIndex(({ id }) => id === "signal");
  const shortGapFinal = useMemo(() => {
    try {
      return runSequenceTrace("short-gap", cellKind, cellKind === "rnn" ? Number(recurrentGain) : 0.5).finalHidden;
    } catch {
      return null;
    }
  }, [cellKind, recurrentGain]);

  useEffect(() => setInteractiveReady(true), []);

  useEffect(() => {
    onCompletionChange?.(mastery.mastered);
  }, [mastery.mastered, onCompletionChange]);

  useEffect(() => {
    if (!runtimeError && focusPredictionAfterRecovery.current) {
      focusPredictionAfterRecovery.current = false;
      predictionRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    }
  }, [runtimeError]);

  function setupKeyFor(nextPreset: SequencePresetId, nextCell: SequenceCellKind, gain: number) {
    return `${nextPreset}:${nextCell}:${nextCell === "rnn" ? gain : "gated"}`;
  }

  /** Shows the result without a prediction. Every setup seen this way counts as already revealed. */
  function explore(nextPreset: SequencePresetId, nextCell: SequenceCellKind, gainText: string) {
    setPrediction("");
    setSelectedStep(null);
    setInspectedSteps([]);
    setExploring(true);
    try {
      const gain = nextCell === "rnn" ? Number(gainText) : 0.5;
      const nextTrace = runSequenceTrace(nextPreset, nextCell, gain);
      revealedSetups.current.add(setupKeyFor(nextPreset, nextCell, gain));
      setTrace(nextTrace);
      setRuntimeError(null);
      setFeedback({ kind: "explore", outcome: nextTrace.outcome, signalGradient: nextTrace.signalGradient });
    } catch {
      setTrace(null);
      setRuntimeError("gain-contract");
    }
  }

  function clearRun(nextFeedback: LabFeedback) {
    setExploring(false);
    setPrediction("");
    setTrace(null);
    setSelectedStep(null);
    setInspectedSteps([]);
    setRuntimeError(null);
    setFeedback(nextFeedback);
  }

  function choosePreset(nextPreset: SequencePresetId) {
    setPreset(nextPreset);
    if (exploring) { explore(nextPreset, cellKind, recurrentGain); return; }
    clearRun({ kind: "preset", preset: nextPreset });
  }

  function chooseCellKind(nextCellKind: SequenceCellKind) {
    setCellKind(nextCellKind);
    const nextGain = nextCellKind === "lstm" ? "0.5" : recurrentGain;
    setRecurrentGain(nextGain);
    if (exploring) { explore(preset, nextCellKind, nextGain); return; }
    clearRun({ kind: "cell", cellKind: nextCellKind });
  }

  function resetRun() {
    clearRun({ kind: "retry" });
  }

  function resetLab() {
    revealedSetups.current.clear();
    setPreset("long-gap");
    setCellKind("rnn");
    setRecurrentGain("0.5");
    setEvidence(EMPTY_EVIDENCE);
    clearRun({ kind: "reset" });
  }

  function recoverFromRuntimeError() {
    focusPredictionAfterRecovery.current = true;
    resetLab();
  }

  function runSequence() {
    if (!prediction) {
      setFeedback({ kind: "missing-prediction" });
      return;
    }
    try {
      const resolvedGain = cellKind === "rnn" ? Number(recurrentGain) : 0.5;
      const nextTrace = runSequenceTrace(preset, cellKind, resolvedGain);
      const result = gradeSequencePrediction(nextTrace, prediction);
      const setupKey = setupKeyFor(preset, cellKind, resolvedGain);
      const evidenceEligible = !revealedSetups.current.has(setupKey);
      revealedSetups.current.add(setupKey);
      setTrace(nextTrace);
      setExploring(false);
      play();
      revealFigure(stageRef.current);
      setSelectedStep(null);
      setInspectedSteps([]);
      setRuntimeError(null);
      setFeedback({
        kind: "prediction",
        correct: result.correct,
        predicted: prediction,
        actual: nextTrace.outcome,
        finalHidden: nextTrace.finalHidden,
        signalGradient: nextTrace.signalGradient,
        signalCellGradient: nextTrace.signalCellGradient,
        evidenceEligible,
      });
      if (result.correct && evidenceEligible) {
        setEvidence((current) => ({
          ...current,
          correctOrderPrediction: current.correctOrderPrediction || preset === "reversed",
          rnnDecayObserved: current.rnnDecayObserved || (
            preset === "long-gap" && cellKind === "rnn" && nextTrace.outcome === "faded"
          ),
          lstmRetentionObserved: current.lstmRetentionObserved || (
            (
              preset === "long-gap"
                || (
                  preset === "short-gap"
                    && revealedSetups.current.has("long-gap:lstm:gated")
                )
            )
              && cellKind === "lstm"
              && nextTrace.outcome === "retained"
          ),
        }));
      }
    } catch {
      setTrace(null);
      const parsedGain = Number(recurrentGain);
      setRuntimeError(
        Number.isFinite(parsedGain) && parsedGain > 0 && parsedGain <= 1
          ? "calculation"
          : "gain-contract",
      );
    }
  }

  function inspectStep(index: number) {
    const step = trace?.steps[index];
    if (!step) return;
    const nextInspectedSteps = inspectedSteps.includes(index)
      ? inspectedSteps
      : [...inspectedSteps, index];
    setSelectedStep(index);
    setInspectedSteps(nextInspectedSteps);
    if (nextInspectedSteps.length >= 2) {
      setEvidence((current) => ({ ...current, stepInspected: true }));
    }
    setFeedback({
      kind: "step",
      index: step.index,
      hidden: step.hidden,
      hiddenGradient: step.gradientToSignal,
      cellGradient: step.cellGradientToSignal,
      inspectedCount: nextInspectedSteps.length,
    });
  }

  return (
    <InteractiveLab
      className="sequences-memory-lab figure-first"
      kicker={t("필수 LAB · ORDER → STATE → MEMORY", "REQUIRED LAB · ORDER → STATE → MEMORY")}
      title={t("같은 숫자를 다른 순서로 읽으면 무엇이 남을까요?", "What changes when you read the same numbers in a different order?")}
      description={t(
        "첫 입력 +1의 영향이 마지막 기억까지 갈까요? 그림에서 마지막 모습을 고르고 확인하세요. LSTM은 저장한 값 c와 밖으로 보여 주는 값 h가 다릅니다.",
        "Does the first +1 still matter in the final memory? Pick how it ends in the figure, then check. An LSTM stores one value, c, and shows another, h.",
      )}
      resetAction={(
        <button type="button" className="button button-ghost" onClick={resetLab}>
          {t("실습 전체 초기화", "Reset lab")}
        </button>
      )}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"}>
        {interactiveReady
          ? t("sequence 기억 실습을 조작할 수 있습니다", "Sequence memory lab controls ready")
          : t("sequence 기억 실습을 준비하는 중", "Preparing the sequence memory lab")}
      </span>

      <div className="sequences-preset-bar" role="group" aria-label={t("sequence preset", "Sequence presets")}>
        <span>{t("순서 preset", "ORDER PRESET")}</span>
        {sequencePresetIds.map((candidate) => (
          <button
            type="button"
            aria-pressed={preset === candidate}
            onClick={() => choosePreset(candidate)}
            key={candidate}
          >
            {presetCopy[candidate][locale]}
          </button>
        ))}
      </div>

      <figure className="ff-stage" ref={stageRef}>
        <SequenceTimeline preset={preset} cellKind={cellKind} trace={trace} progress={progress} prediction={prediction}
          onPredict={trace ? null : setPrediction} selected={selectedStep} onSelect={inspectStep} shortGapFinal={shortGapFinal} />
        <figcaption>
          <p className="sequences-live-feedback ff-verdict" data-tone={feedback.kind === "prediction" ? feedback.correct ? "correct" : "error" : "idle"}
            role="status" aria-live="polite" aria-atomic="true">
            {feedbackText(feedback, locale)}
          </p>
        </figcaption>
      </figure>

      <div className="sequences-run-grid">
        <fieldset className="sequences-cell-picker">
          <legend>{t("기억을 갱신하는 방법", "How to update memory")}</legend>
          {(["rnn", "lstm"] as const).map((candidate) => (
            <label key={candidate}>
              <input
                type="radio"
                name="sequence-cell-kind"
                value={candidate}
                checked={cellKind === candidate}
                onChange={() => chooseCellKind(candidate)}
              />
              <span>{candidate === "rnn" ? t("단순 RNN", "Vanilla RNN") : "LSTM"}</span>
            </label>
          ))}
          <label className="sequences-gain-field">
            <span>{t("RNN recurrent gain (0 초과, 1 이하)", "RNN recurrent gain (greater than 0, at most 1)")}</span>
            <input
              type="number"
              min="0.05"
              max="1"
              step="0.05"
              inputMode="decimal"
              value={recurrentGain}
              disabled={cellKind === "lstm" || (Boolean(trace) && !exploring)}
              onChange={(event) => {
                setRecurrentGain(event.currentTarget.value);
                if (exploring) explore(preset, cellKind, event.currentTarget.value);
              }}
              aria-label={t("RNN recurrent gain", "RNN recurrent gain")}
            />
            <small>{t(
              "gain은 이전 기억을 다음 단계로 넘기는 비율입니다. 낮출수록 오래전 입력의 영향이 더 빨리 줄어듭니다.",
              "Gain scales the previous memory passed to the next step. A smaller gain makes earlier inputs lose influence faster.",
            )}</small>
          </label>
        </fieldset>

        <fieldset className="sequences-prediction-fieldset">
          <legend>{t("실행 전 예측", "Predict before running")}</legend>
          <DirectChoice
            compact
            groupRef={predictionRef}
            label={preset === "reversed"
              ? t("짧은 간격과 비교해 마지막 h의 부호가 바뀔까요?", "Will the sign of the final h change compared with the short gap?")
              : t(
                `첫 입력 +1의 변화에 마지막 기억 h가 얼마나 반응하는지를 민감도라고 합니다. 이 실습에서는 민감도가 ${RETAINED_GRADIENT_THRESHOLD} 이상이면 영향이 남았다고 봅니다.`,
                `Sensitivity measures how strongly the final memory h responds to a small change in +1. In this lab a sensitivity of at least ${RETAINED_GRADIENT_THRESHOLD} counts as retention.`,
              )}
            ariaLabel={t("마지막 기억 예측", "Final-state prediction")}
            value={prediction}
            disabled={Boolean(trace)}
            options={predictionOrder.map((candidate) => ({ value: candidate, label: predictionCopy[candidate][locale] }))}
            onChange={setPrediction}
          />
          <div className="sequences-run-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={runSequence}
            >
              {t("기억 변화 계산하기", "Calculate memory changes")}
            </button>
            {trace && !exploring
              ? <button type="button" className="button button-secondary" onClick={() => { play(); revealFigure(stageRef.current); }}>{t("움직임 다시 보기", "Replay")}</button>
              : <button type="button" className="button button-secondary" aria-pressed={exploring} onClick={() => explore(preset, cellKind, recurrentGain)}>{t("바로 보기", "Just show me")}</button>}
            <button type="button" className="button button-ghost" onClick={resetRun}>
              {t("현재 실행 다시 예측", "Retry current setup")}
            </button>
          </div>
        </fieldset>
      </div>

      {runtimeError ? (
        <div className="sequences-runtime-fallback" role="alert">
          <strong>{t("브라우저에서 sequence 계산을 실행하지 못했습니다", "The sequence model failed to run in the browser")}</strong>
          <p>{runtimeError === "gain-contract"
            ? t(
              `recurrent gain ${recurrentGain || "(빈 값)"}은 허용 범위 밖입니다. 0보다 크고 1 이하여야 합니다.`,
              `Recurrent gain ${recurrentGain || "(empty)"} is outside the allowed range. It must be greater than zero and at most one.`,
            )
            : t(
              "이 상태를 계산하지 못했습니다. 브라우저에 있는 고정 예시로 되돌릴 수 있습니다.",
              "This state could not be computed. You can return to the built-in fixed example.",
            )}</p>
          <button type="button" className="button button-ghost" onClick={recoverFromRuntimeError}>
            {t("안전하게 초기화", "Reset safely")}
          </button>
        </div>
      ) : null}

      {trace ? (
        <section className="sequences-trace-workspace" aria-labelledby="sequences-trace-title">
          <header>
            <div>
              <span>{cellKind === "rnn" ? "VANILLA RNN" : "LSTM"}</span>
              <h4 id="sequences-trace-title">{t("timestep 기억 경로", "Timestep memory path")}</h4>
            </div>
            <strong>
              {cellKind === "rnn" ? `gain=${format(Number(recurrentGain))} · ` : ""}
              h_final={format(trace.finalHidden)} · ∂h_final/∂x_signal={format(trace.signalGradient)}
              {trace.signalCellGradient === null
                ? ""
                : ` · ∂c_final/∂x_signal=${format(trace.signalCellGradient)}`}
            </strong>
          </header>

          <div className="sequences-timestep-picker" role="group" aria-label={t("검사할 timestep", "Timestep to inspect")}>
            {trace.steps.map((step, index) => (
              <button
                type="button"
                aria-pressed={selectedStep === index}
                aria-controls="sequences-step-panel"
                className={inspectedSteps.includes(index) ? "is-inspected" : undefined}
                onClick={() => inspectStep(index)}
                key={`${step.tokenId}-${step.index}`}
              >
                <span>t{step.index}</span>
                <strong>{step.tokenId}</strong>
                <small>h={format(step.hidden)}</small>
              </button>
            ))}
          </div>

          {selected ? (
            <div className="sequences-step-panel" id="sequences-step-panel">
              <div>
                <span>{t("선택한 입력", "SELECTED INPUT")}</span>
                <strong>{tokenLabel(selected.tokenId, selected.input, locale)}</strong>
                <p>{t(
                  `입력 t${selected.index}을 읽은 뒤의 기억은 h[${selected.index + 1}]입니다. `,
                  `The state after input t${selected.index} is h[${selected.index + 1}]. `,
                )}{selected.index < signalIndex
                  ? t(`아직 x[${signalIndex}]의 +1을 읽기 전이라 민감도는 0입니다.`, `Sensitivity is zero because the +1 at x[${signalIndex}] has not been read yet.`)
                  : t(`x[${signalIndex}]의 +1을 조금 바꾸면 이 기억이 얼마나 달라질지 다른 시점과 비교하세요.`, `Compare how a small change to the +1 at x[${signalIndex}] affects this state at different steps.`)}</p>
              </div>
              <dl>
                <div><dt>candidate</dt><dd>{format(selected.candidate)}</dd></div>
                <div><dt>hidden h</dt><dd>{format(selected.hidden)}</dd></div>
                {cellKind === "lstm" ? <div><dt>cell c</dt><dd>{format(selected.cell)}</dd></div> : null}
                {selected.cellGradientToSignal === null ? null : (
                  <div>
                    <dt>{t("cell에 남은 신호의 민감도", "cell-carry sensitivity")} ∂c[{selected.index + 1}]/∂x[{signalIndex}]</dt>
                    <dd>{format(selected.cellGradientToSignal)}</dd>
                  </div>
                )}
                <div>
                  <dt>{selected.cellGradientToSignal === null
                    ? t("hidden 민감도", "hidden sensitivity")
                    : t("hidden에 드러난 신호의 민감도", "hidden-reveal sensitivity")} ∂h[{selected.index + 1}]/∂x[{signalIndex}]</dt>
                  <dd>{format(selected.gradientToSignal)}</dd>
                </div>
                {selected.inputGate === null ? null : <div><dt>input gate i</dt><dd>{format(selected.inputGate)}</dd></div>}
                {selected.forgetGate === null ? null : <div><dt>forget gate f</dt><dd>{format(selected.forgetGate)}</dd></div>}
                {selected.outputGate === null ? null : <div><dt>output gate o</dt><dd>{format(selected.outputGate)}</dd></div>}
              </dl>
            </div>
          ) : (
            <div className="sequences-step-panel sequences-step-panel-empty" id="sequences-step-panel">
              <div>
                <span>{t("비교 시작", "START THE COMPARISON")}</span>
                <strong>{t("먼저 timestep 하나를 선택하세요", "Choose the first timestep")}</strong>
                <p>{t(
                  "첫 선택 뒤에는 다른 시점을 하나 더 골라 hidden과 신호 민감도의 변화를 비교합니다.",
                  "After the first selection, choose a different step and compare changes in hidden state and signal sensitivity.",
                )}</p>
              </div>
            </div>
          )}
        </section>
      ) : null}

      <div className="sequences-evidence" aria-label={t("필수 sequence 실습의 완료 증거", "Required sequence-lab progress")}>
        <span className={evidence.correctOrderPrediction ? "is-complete" : undefined}>{evidence.correctOrderPrediction ? "✓" : "○"} {t("순서 반전 예측", "reverse-order prediction")}</span>
        <span className={evidence.rnnDecayObserved ? "is-complete" : undefined}>{evidence.rnnDecayObserved ? "✓" : "○"} {t("RNN 감쇠 관찰", "RNN decay observed")}</span>
        <span className={evidence.lstmRetentionObserved ? "is-complete" : undefined}>{evidence.lstmRetentionObserved ? "✓" : "○"} {t("LSTM 유지 관찰", "LSTM retention observed")}</span>
        <span className={evidence.stepInspected ? "is-complete" : undefined}>{evidence.stepInspected ? "✓" : "○"} {t("서로 다른 timestep 2개 비교", "two timesteps compared")}</span>
      </div>
    </InteractiveLab>
  );
}
