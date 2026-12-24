import { useEffect, useMemo, useRef, useState } from "react";
import {
  attentionMemorySlots,
  attentionPresetIds,
  attentionPresets,
  evaluateAttentionLabMastery,
  gradeAttentionPrediction,
  inputForAttentionPresets,
  runCrossAttention,
  type AttentionMemorySlotId,
  type AttentionPrediction,
  type AttentionPresetId,
} from "../features/attention/attention-model";
import { useLocale } from "../features/localization/localization";
import { InteractiveLab } from "./interactive/InteractiveLab";
import { DirectChoice } from "./interactive/DirectChoice";
import { MatrixGrid } from "./interactive/MatrixGrid";
import { StepExplorer, type ExplorerStage } from "./interactive/StepExplorer";
import { MathFormula } from "./MathFormula";
import { usePlayback } from "../features/learning/usePlayback";
import { revealFigure } from "../features/learning/revealFigure";
import { AttentionPlane } from "./attention/AttentionPlane";
import "./interactive/figure-first.css";

type PipelineStage = "memory" | "scores" | "weights" | "contributions" | "context";
type AttentionEvidence = Parameters<typeof evaluateAttentionLabMastery>[0];
type AttentionEvidenceEvent = AttentionEvidence["events"][number];
type AttentionRun = ReturnType<typeof runCrossAttention>;
type CounterfactualPrediction =
  | "scores-and-weights-stay-context-changes"
  | "scores-change"
  | "nothing-changes";

type RunAttempt = {
  attemptId: string;
  presetId: AttentionPresetId;
  correct: boolean;
  evidenceEligible: boolean;
};

const EMPTY_EVIDENCE: AttentionEvidence = { events: [] };

const stages = {
  ko: [
    { id: "memory", index: "01", label: "Q · K · V" },
    { id: "scores", index: "02", label: "qKᵀ 점수" },
    { id: "weights", index: "03", label: "key축 Softmax" },
    { id: "contributions", index: "04", label: "αⱼvⱼ 기여" },
    { id: "context", index: "05", label: "context 합" },
  ],
  en: [
    { id: "memory", index: "01", label: "Q, K, V" },
    { id: "scores", index: "02", label: "qKᵀ scores" },
    { id: "weights", index: "03", label: "Key-axis softmax" },
    { id: "contributions", index: "04", label: "αⱼvⱼ contributions" },
    { id: "context", index: "05", label: "Context sum" },
  ],
} satisfies Record<"ko" | "en", Array<ExplorerStage<PipelineStage>>>;

const counterfactualOrder: readonly CounterfactualPrediction[] = [
  "scores-and-weights-stay-context-changes",
  "scores-change",
  "nothing-changes",
];

function closeEnough(left: readonly number[], right: readonly number[]) {
  return left.length === right.length
    && left.every((value, index) => Math.abs(value - right[index]) < 1e-9);
}

function format(value: number) {
  return Math.abs(value) < 0.0005 ? "0.000" : value.toFixed(3);
}

function copyMatrix(matrix: readonly (readonly number[])[]) {
  return matrix.map((row) => [...row]);
}

export function AttentionPipelineExplorer({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [presetId, setPresetId] = useState<AttentionPresetId>("find-subject");
  const [queryValues, setQueryValues] = useState(() => attentionPresets["find-subject"].query.map(String));
  const [prediction, setPrediction] = useState<AttentionPrediction | "">("");
  const [stage, setStage] = useState<PipelineStage>("memory");
  const [run, setRun] = useState<AttentionRun | null>(null);
  const [attempt, setAttempt] = useState<RunAttempt | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<AttentionMemorySlotId>("subject");
  const [inspectedThisRun, setInspectedThisRun] = useState<readonly AttentionMemorySlotId[]>([]);
  const [counterfactualPrediction, setCounterfactualPrediction] = useState<CounterfactualPrediction | "">("");
  const [counterfactualContext, setCounterfactualContext] = useState<readonly number[] | null>(null);
  const [counterfactualRevealed, setCounterfactualRevealed] = useState(false);
  const [evidence, setEvidence] = useState<AttentionEvidence>(EMPTY_EVIDENCE);
  const [feedback, setFeedback] = useState(t(
    "어느 단서의 비율이 가장 클지 골라 보세요.",
    "First predict which source row the query will read most.",
  ));
  const [feedbackTone, setFeedbackTone] = useState<"idle" | "correct" | "error">("idle");
  const [feedbackAtResult, setFeedbackAtResult] = useState(false);
  const [changedValue, setChangedValue] = useState<{ slot: AttentionMemorySlotId; value: readonly number[] } | null>(null);
  const [exploring, setExploring] = useState(false);
  const { progress, play } = usePlayback(1100);
  const stageRef = useRef<HTMLElement>(null);
  const [runtimeError, setRuntimeError] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);
  const predictionRef = useRef<HTMLDivElement>(null);
  const focusPredictionAfterRecovery = useRef(false);
  const revealedPresets = useRef(new Set<AttentionPresetId>());
  const nextEventId = useRef(0);
  const nextAttemptId = useRef(0);
  const mastery = useMemo(() => evaluateAttentionLabMastery(evidence), [evidence]);
  const preset = attentionPresets[presetId];
  const baseInput = useMemo(() => inputForAttentionPresets([presetId]), [presetId]);
  const slotLabels = attentionMemorySlots.map((slot) => isKo ? slot.labelKo : slot.labelEn);
  const query = queryValues.map((value) => value.trim() === "" ? Number.NaN : Number(value));
  const exactPresetQuery = closeEnough(query, preset.query);

  useEffect(() => setInteractiveReady(true), []);

  useEffect(() => {
    onCompletionChange?.(mastery.mastered);
  }, [mastery.mastered, onCompletionChange]);

  useEffect(() => {
    if (!runtimeError && focusPredictionAfterRecovery.current) {
      focusPredictionAfterRecovery.current = false;
      predictionRef.current?.querySelector("button")?.focus();
    }
  }, [runtimeError]);

  function eventId() {
    nextEventId.current += 1;
    return `attention-event-${nextEventId.current}`;
  }

  function appendEvents(events: AttentionEvidenceEvent[]) {
    setEvidence((current) => ({ events: [...current.events, ...events] }));
  }

  /** Shows the result without a prediction. A preset seen this way no longer counts as a fresh prediction. */
  function explore(nextValues: readonly string[], nextPresetId = presetId) {
    const nextQuery = nextValues.map((value) => value.trim() === "" ? Number.NaN : Number(value));
    try {
      const nextRun = runCrossAttention({ ...baseInput, queries: [nextQuery] });
      if (closeEnough(nextQuery, attentionPresets[nextPresetId].query)) revealedPresets.current.add(nextPresetId);
      const top = nextRun.slotIds.indexOf(nextRun.topSlotIds[0]);
      setExploring(true);
      setPrediction("");
      setAttempt(null);
      setRun(nextRun);
      setSelectedSlotId(nextRun.topSlotIds[0]);
      setInspectedThisRun([]);
      setCounterfactualPrediction("");
      setCounterfactualContext(null);
      setCounterfactualRevealed(false);
      setChangedValue(null);
      setRuntimeError("");
      setFeedbackAtResult(false);
      setFeedbackTone("idle");
      setFeedback(t(
        `지금은 ${slotLabels[top]} 비중이 ${(nextRun.weights[0][top] * 100).toFixed(1)}%로 가장 큽니다. q를 끌면 비중이 바로 바뀝니다. 완료 기록은 예측하고 실행했을 때만 남습니다.`,
        `${slotLabels[top]} now has the largest share, ${(nextRun.weights[0][top] * 100).toFixed(1)}%. Drag q and the shares follow. Progress is recorded only when you predict and run.`,
      ));
    } catch {
      setRun(null);
      setFeedbackTone("error");
      setFeedback(t("q에 숫자 두 개를 넣으면 비중이 다시 나옵니다.", "Enter two numbers for q to see the shares again."));
    }
  }

  function clearCurrentRun(nextFeedback?: string) {
    setExploring(false);
    setChangedValue(null);
    setFeedbackAtResult(false);
    setPrediction("");
    setStage("memory");
    setRun(null);
    setAttempt(null);
    setSelectedSlotId("subject");
    setInspectedThisRun([]);
    setCounterfactualPrediction("");
    setCounterfactualContext(null);
    setCounterfactualRevealed(false);
    setRuntimeError("");
    setFeedbackTone("idle");
    setFeedback(nextFeedback ?? t(
      "현재 결과를 닫았습니다. 같은 공개 preset은 연습용이며 다른 preset을 예측하면 새 증거가 됩니다.",
      "Closed the current result. A query you have already seen counts only as practice; predict a different query to make progress.",
    ));
  }

  function choosePreset(nextPresetId: AttentionPresetId) {
    setPresetId(nextPresetId);
    setQueryValues(attentionPresets[nextPresetId].query.map(String));
    if (exploring) { explore(attentionPresets[nextPresetId].query.map(String), nextPresetId); return; }
    clearCurrentRun(t(
      `${attentionPresets[nextPresetId].labelKo} query를 불러왔습니다. 실행하기 전에 가장 많이 읽을 source 행을 예측하세요.`,
      `Loaded the ${attentionPresets[nextPresetId].labelEn} query. Predict its top source row before running.`,
    ));
  }

  function changeQuery(index: number, value: string) {
    changeQueryValues(queryValues.map((candidate, candidateIndex) => candidateIndex === index ? value : candidate));
  }

  function changeQueryValues(nextValues: string[]) {
    setQueryValues(nextValues);
    if (exploring) { explore(nextValues); return; }
    setRun(null);
    setAttempt(null);
    setStage("memory");
    setPrediction("");
    setInspectedThisRun([]);
    setCounterfactualContext(null);
    setCounterfactualPrediction("");
    setCounterfactualRevealed(false);
    setRuntimeError("");
    setFeedbackTone("idle");
    setFeedback(t(
      "query를 직접 바꿨습니다. 이 실행은 원인과 결과를 살펴보는 연습이며, 고정 예시의 완료 증거로는 세지 않습니다.",
      "You changed the query directly. This run is for exploring cause and effect; it does not count toward completing the fixed example.",
    ));
  }

  function chooseStage(nextStage: PipelineStage) {
    if (!run && nextStage !== "memory") {
      setStage("memory");
      setFeedbackTone("error");
      setFeedback(t(
        "점수 다음 단계는 실행해야 보입니다. 가장 많이 읽을 source 행을 먼저 예측하고 Attention을 실행하세요.",
        "Stages after memory are computed results. Predict the top source row, then run Attention routing first.",
      ));
      return;
    }
    setStage(nextStage);
  }

  function resetLab() {
    revealedPresets.current.clear();
    nextEventId.current = 0;
    nextAttemptId.current = 0;
    setEvidence(EMPTY_EVIDENCE);
    setPresetId("find-subject");
    setQueryValues(attentionPresets["find-subject"].query.map(String));
    clearCurrentRun(t(
      "lab 증거와 공개 기록을 초기화했습니다. 결과를 보기 전에 다시 예측하세요.",
      "Cleared the lab progress and the results you had seen. Predict again before seeing any result.",
    ));
  }

  function recoverFromRuntimeError() {
    focusPredictionAfterRecovery.current = true;
    setQueryValues(attentionPresets[presetId].query.map(String));
    clearCurrentRun(t(
      "브라우저에 있는 고정 예시로 되돌렸습니다. 가장 많이 읽을 source 행을 다시 예측하세요.",
      "Returned to the built-in fixed example. Predict the top source row again.",
    ));
  }

  function runAttention() {
    setFeedbackAtResult(false);
    if (!prediction) {
      setFeedbackTone("error");
      setFeedback(t(
        "결과를 열기 전에 가장 많이 읽을 source 행을 고르세요.",
        "Choose a top-source-row prediction before revealing the result.",
      ));
      predictionRef.current?.querySelector("button")?.focus();
      return;
    }

    try {
      const input = {
        ...baseInput,
        queries: [query],
      };
      const nextRun = runCrossAttention(input);
      const grade = gradeAttentionPrediction(input, prediction);
      const evidenceEligible = exactPresetQuery && !revealedPresets.current.has(presetId);
      const attemptId = `attention-attempt-${++nextAttemptId.current}`;

      if (exactPresetQuery) revealedPresets.current.add(presetId);
      if (evidenceEligible) {
        appendEvents([
          {
            kind: "prediction",
            eventId: eventId(),
            attemptId,
            presetId,
            prediction,
          },
          {
            kind: "run",
            eventId: eventId(),
            attemptId,
            presetId,
          },
        ]);
      }

      setExploring(false);
      setChangedValue(null);
      play();
      revealFigure(stageRef.current);
      setRun(nextRun);
      setAttempt({ attemptId, presetId, correct: grade.correct, evidenceEligible });
      setSelectedSlotId(nextRun.topSlotIds[0]);
      setInspectedThisRun([]);
      setCounterfactualPrediction("");
      setCounterfactualContext(null);
      setCounterfactualRevealed(false);
      setStage("scores");
      setRuntimeError("");
      setFeedbackTone(grade.correct ? "correct" : "error");
      const top = nextRun.slotIds.indexOf(grade.expected);
      const picked = nextRun.slotIds.indexOf(grade.predicted);
      const freshId = attentionPresetIds.find(id => !revealedPresets.current.has(id));
      const fresh = freshId ? attentionPresets[freshId] : null;
      const retry = fresh
        ? t(`새 예측을 기록하려면 ‘${fresh.labelKo}’를 고르세요.`, `Choose “${fresh.labelEn}” to record a new prediction.`)
        : t("모든 기본 예시를 봤습니다. 새로 시작하려면 ‘Attention 실습 전체 초기화’로 기록을 지우세요.", "All preset results have been shown. Reset the Attention lab to clear your progress and start over.");
      const scores = nextRun.scores[0];
      const tied = scores[picked] === scores[top];
      setFeedback(grade.correct
        ? t(
          `예측이 맞았습니다. ${slotLabels[top]} 행을 가장 많이 읽습니다. ${evidenceEligible ? "이제 서로 다른 두 value의 기여를 살펴보세요." : "이번 실행은 연습용입니다. " + retry}`,
          `Correct. The ${slotLabels[top]} row is top. ${evidenceEligible ? "Now inspect two different value contributions." : "This run is practice-only. " + retry}`,
        )
        : t(
          `예측은 ${slotLabels[picked]}(${format(scores[picked])}), 실제 top은 ${slotLabels[top]}(${format(scores[top])})입니다. ${tied ? "동점이면 앞쪽 행을 먼저 고릅니다." : "점수가 클수록 더 큰 비중을 받습니다."} ${retry}`,
          `You predicted ${slotLabels[picked]} (${format(scores[picked])}). The top row is ${slotLabels[top]} (${format(scores[top])}). ${tied ? "The first row wins a tie." : "A higher score receives more weight."} ${retry}`,
        ));
    } catch {
      setRun(null);
      setAttempt(null);
      setRuntimeError(t(
        `query [${queryValues.map((value) => value || "빈 값").join(", ")}]는 유한한 두 숫자여야 합니다. 외부 runtime 없이 고정 preset으로 복구할 수 있습니다.`,
        `Query [${queryValues.map((value) => value || "empty").join(", ")}] must contain two finite numbers. Return to the fixed example query.`,
      ));
      setFeedbackTone("error");
      setFeedback(t("Attention 계산이 중간에 멈췄습니다.", "The Attention calculation stopped."));
    }
  }

  function pickInFigure(slotId: AttentionMemorySlotId) {
    if (run) inspectSlot(slotId, true);
    else setPrediction(slotId);
  }

  function inspectSlot(slotId: AttentionMemorySlotId, inFigure = false) {
    if (!run) return;
    const slotIndex = attentionMemorySlots.findIndex(({ id }) => id === slotId);
    const nextInspected = inspectedThisRun.includes(slotId)
      ? inspectedThisRun
      : [...inspectedThisRun, slotId];
    setSelectedSlotId(slotId);
    setInspectedThisRun(nextInspected);
    setStage("contributions");

    if (attempt?.correct && attempt.evidenceEligible && !inspectedThisRun.includes(slotId)) {
      appendEvents([{
        kind: "inspect",
        eventId: eventId(),
        attemptId: attempt.attemptId,
        presetId: attempt.presetId,
        slotId,
      }]);
    }

    setFeedbackAtResult(!inFigure);
    setFeedbackTone(exploring ? "idle" : "correct");
    setFeedback(t(
      `${attentionMemorySlots[slotIndex].labelKo} 행: weight ${format(run.weights[0][slotIndex])} × value [${run.values[slotIndex].map(format).join(", ")}]가 context에 [${run.valueContributions[0][slotIndex].map(format).join(", ")}]를 보냅니다.`,
      `${attentionMemorySlots[slotIndex].labelEn} row: weight ${format(run.weights[0][slotIndex])} × value [${run.values[slotIndex].map(format).join(", ")}] contributes [${run.valueContributions[0][slotIndex].map(format).join(", ")}] to context.`,
    ));
  }

  function runValueCounterfactual() {
    if (!run) return;
    setFeedbackAtResult(false);
    revealFigure(stageRef.current);
    if (!counterfactualPrediction) {
      setFeedbackTone("error");
      setFeedback(t(
        "value만 바꿀 때 score, weight, context 중 무엇이 변할지 먼저 예측하세요.",
        "First predict what changes among scores, weights, and context when only a value changes.",
      ));
      return;
    }

    try {
      const slotIndex = attentionMemorySlots.findIndex(({ id }) => id === selectedSlotId);
      const replacementValue = run.values[slotIndex].map((value) => Number((1 - value).toFixed(3)));
      const nextValues = copyMatrix(run.values);
      nextValues[slotIndex] = replacementValue;
      const counterfactual = runCrossAttention({
        queries: copyMatrix(run.queries),
        keys: copyMatrix(run.keys),
        values: nextValues,
        slotIds: [...run.slotIds],
      });
      const eligible = attempt?.correct && attempt.evidenceEligible && !counterfactualRevealed;

      if (attempt && eligible) {
        appendEvents([{
          kind: "value-counterfactual",
          eventId: eventId(),
          attemptId: attempt.attemptId,
          presetId: attempt.presetId,
          slotId: selectedSlotId,
          replacementValue,
          prediction: counterfactualPrediction,
        }]);
      }

      setCounterfactualContext(counterfactual.contexts[0]);
      setChangedValue({ slot: selectedSlotId, value: replacementValue });
      setCounterfactualRevealed(true);
      setStage("context");
      const correct = counterfactualPrediction === "scores-and-weights-stay-context-changes";
      setFeedbackTone(correct ? "correct" : "error");
      setFeedback(correct
        ? t(
          `맞았습니다. K와 q는 그대로라 score·weight는 같고, ${attentionMemorySlots[slotIndex].labelKo} value만 바뀌어 context가 [${counterfactual.contexts[0].map(format).join(", ")}]로 이동했습니다.`,
          `Correct. K and q stayed fixed, so scores and weights stayed fixed; changing only the ${attentionMemorySlots[slotIndex].labelEn} value moved context to [${counterfactual.contexts[0].map(format).join(", ")}].`,
        )
        : t(
          `K와 q를 바꾸지 않았으므로 score·weight는 그대로입니다. value는 주소가 아니라 전달 내용이어서 context [${counterfactual.contexts[0].map(format).join(", ")}]만 달라집니다. 새 증거가 필요하면 아직 열지 않은 preset을 고르거나 lab 전체를 초기화하세요.`,
          `K and q did not change, so scores and weights stay fixed. A value is delivered content, not an address; only context changes to [${counterfactual.contexts[0].map(format).join(", ")}]. For fresh evidence, choose an unrevealed preset or reset the entire lab.`,
        ));
    } catch {
      setRuntimeError(t(
        "value만 바꾼 경우를 계산하지 못했습니다. 고정 예시로 되돌리세요.",
        "The value-only change could not be computed. Return to the fixed example.",
      ));
      setFeedbackTone("error");
    }
  }

  const selectedSlotIndex = attentionMemorySlots.findIndex(({ id }) => id === selectedSlotId);
  const showBelow = run && feedbackAtResult;
  const feedbackPanel = (
    <p className={`attention-live-feedback ff-verdict is-${feedbackTone}`} data-tone={feedbackTone} role="status" aria-live="polite">
      {feedback}
    </p>
  );
  const hasValidCounterfactual = evidence.events.some((event) => (
    event.kind === "value-counterfactual"
    && event.prediction === "scores-and-weights-stay-context-changes"
  ));

  return (
    <InteractiveLab
      className="attention-pipeline attention-routing-lab figure-first"
      kicker={t("필수 LAB · PREDICT → ROUTE → INSPECT", "REQUIRED LAB · PREDICT → ROUTE → INSPECT")}
      title={t("질문에 따라 어떤 단어에 더 주목할까요?", "Which word gets more attention for this query?")}
      description={t(
        "질문 q와 비슷한 방향의 단서일수록 비중이 커집니다. 가장 큰 비중을 받을 단서를 그림에서 누르고 실행하세요.",
        "A clue that points the same way as the query q gets a larger share. Tap the clue that will get the most, then run it.",
      )}
      resetAction={(
        <button type="button" className="button button-ghost attention-lab-reset" onClick={resetLab}>
          {t("Attention 실습 전체 초기화", "Reset the Attention lab")}
        </button>
      )}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"}>
        {interactiveReady
          ? t("Attention 실습을 조작할 수 있습니다", "Attention lab controls ready")
          : t("Attention 실습을 준비하는 중", "Preparing the Attention lab")}
      </span>

      <div className="attention-preset-bar" role="group" aria-label={t("decoder query preset", "Decoder query examples")}>
        {attentionPresetIds.map((candidate) => (
          <button
            type="button"
            data-attention-preset={candidate}
            aria-pressed={candidate === presetId}
            onClick={() => choosePreset(candidate)}
            key={candidate}
          >
            <strong>{isKo ? attentionPresets[candidate].labelKo : attentionPresets[candidate].labelEn}</strong>
            <span>q=[{attentionPresets[candidate].query.map((value) => value.toFixed(1)).join(", ")}]</span>
          </button>
        ))}
      </div>

      <figure className="ff-stage" ref={stageRef}>
        <AttentionPlane
          query={query.every(Number.isFinite) ? [query[0], query[1]] : null}
          onQuery={run && !exploring ? null : (next) => changeQueryValues(next.map(String))}
          weights={run ? run.weights[0] : null}
          progress={progress}
          prediction={prediction}
          onPick={pickInFigure}
          selected={run ? selectedSlotId : null}
          changed={changedValue}
        />
        <figcaption>{!showBelow && feedbackPanel}</figcaption>
      </figure>

      <div className="attention-prediction-workspace">
        <fieldset className="attention-query-controls">
          <legend>{t("query 직접 조작", "Manipulate the query")}</legend>
          {queryValues.map((value, index) => (
            <label key={`q-${index}`}>
              <span>q{index}</span>
              <input
                className="attention-query-input"
                type="number"
                step="0.1"
                inputMode="decimal"
                value={value}
                disabled={Boolean(run) && !exploring}
                aria-label={t(`query 성분 q${index}`, `Query component q${index}`)}
                onChange={(event) => changeQuery(index, event.currentTarget.value)}
              />
            </label>
          ))}
          <small>{exactPresetQuery
            ? t("고정 예시 · 새로 시작하면 완료 증거로 기록", "Fixed example · counts toward completion on a fresh attempt")
            : t("직접 바꾼 query · 원인과 결과 살펴보기 연습", "Custom query · cause-and-effect practice")}</small>
        </fieldset>

        <fieldset className="attention-prediction-controls">
          <legend>{t("실행 전에 가장 큰 비중을 받을 단서 예측", "Predict the top source row before running")}</legend>
          <DirectChoice
            compact
            groupRef={predictionRef}
            label={t("질문과 곱해 더한 점수(내적)가 가장 클 단서", "Key with the largest dot product with q")}
            ariaLabel={t("가장 큰 비중을 받을 단서 예측", "Top source row prediction")}
            value={prediction}
            disabled={Boolean(run)}
            options={attentionMemorySlots.map((slot) => ({ value: slot.id, label: isKo ? slot.labelKo : slot.labelEn }))}
            onChange={setPrediction}
          />
          <div className="attention-run-actions">
            <button type="button" className="button button-primary attention-run-button" onClick={runAttention}>
              {t("Attention 실행", "Run Attention")}
            </button>
            <button type="button" className="button button-secondary" aria-pressed={exploring} onClick={() => explore(queryValues)}>
              {t("바로 보기", "Just show me")}
            </button>
            <button type="button" className="button button-ghost attention-retry-button" onClick={() => clearCurrentRun()}>
              {t("현재 설정 다시 예측", "Retry current setup")}
            </button>
          </div>
        </fieldset>
      </div>

      {runtimeError ? (
        <div className="attention-runtime-fallback" role="alert">
          <strong>{t("브라우저에서 Attention을 실행하지 못했습니다", "Attention failed to run in the browser")}</strong>
          <p>{runtimeError}</p>
          <button type="button" className="button button-ghost attention-runtime-recover" onClick={recoverFromRuntimeError}>
            {t("고정 예시로 되돌리기", "Return to the fixed example")}
          </button>
        </div>
      ) : null}

      {run ? (
        <section className="attention-counterfactual" aria-labelledby="attention-counterfactual-title">
          <div>
            <span>CHANGE V ONLY</span>
            <h4 id="attention-counterfactual-title">{t("선택한 행의 값(V)만 바꾸면 무엇이 변할까요?", "What changes if only the selected row's value changes?")}</h4>
            <p>{t(
              "질문(Q)과 모든 키(K)는 고정합니다. 선택한 행의 값(V)만 하나씩 1에서 뺍니다. 예를 들어 0.2는 0.8로 바뀝니다. 가중치와 최종 결과에 어떤 변화가 생길까요?",
              "Keep the query (Q) and every key (K) fixed. Subtract each number in the selected value row (V) from 1. For example, 0.2 becomes 0.8. What happens to the weights and output?",
            )}</p>
          </div>
          <DirectChoice
            compact
            label={t("변화 예측", "Change prediction")}
            ariaLabel={t("값(V)만 바꿨을 때의 결과 예측", "Predict the effect of changing only V")}
            value={counterfactualPrediction}
            disabled={counterfactualRevealed}
            options={counterfactualOrder.map((candidate) => ({
              value: candidate,
              label: candidate === "scores-and-weights-stay-context-changes"
                ? t("score·weight는 같고 context만 변한다", "scores and weights stay; only context changes")
                : candidate === "scores-change"
                  ? t("score부터 변해 weight도 변한다", "scores change, so weights change too")
                  : t("아무것도 변하지 않는다", "nothing changes"),
            }))}
            onChange={setCounterfactualPrediction}
          />
          <button type="button" className="button button-secondary attention-counterfactual-run" onClick={runValueCounterfactual}>
            {t("값(V)만 바꿔 실행", "Run with only V changed")}
          </button>
        </section>
      ) : null}

      <StepExplorer
        stages={stages[locale]}
        activeStage={stage}
        onStageChange={chooseStage}
        ariaLabel={t("Attention 계산 단계", "Attention calculation stages")}
        panelId="attention-stage-panel"
      />

      <div className="attention-pipeline-workspace" id="attention-stage-panel">
        {stage === "memory" || !run ? (
          <div className="attention-memory-stage">
            <div className="attention-query-vector"><span>QUERY · q[2]</span><strong>[{queryValues.map((value) => value || "?").join(", ")}]</strong><p>{isKo ? preset.labelKo : preset.labelEn}</p></div>
            <MatrixGrid values={attentionMemorySlots.map(({ key }) => [...key])} label="KEYS · K [3,2]" rowLabels={slotLabels} columnLabels={["k0", "k1"]} tone="indigo" />
            <MatrixGrid values={attentionMemorySlots.map(({ value }) => [...value])} label="VALUES · V [3,3]" rowLabels={slotLabels} columnLabels={["v0", "v1", "v2"]} tone="forest" />
          </div>
        ) : stage === "scores" ? (
          <div className="attention-stage-visual">
            <MathFormula latex={String.raw`s=qK^{\mathsf T}`} display className="attention-stage-formula" />
            <MatrixGrid values={copyMatrix(run.scores)} label="SCORES · [1,3]" rowLabels={["q"]} columnLabels={slotLabels} selectedCell={{ row: 0, column: selectedSlotIndex }} tone="terra" />
            <p>{t("부호와 크기를 읽으세요. 이 장에서는 아직 √dₖ scaling을 적용하지 않습니다.", "Read signs and magnitudes. This chapter does not apply square-root d_k scaling yet.")}</p>
          </div>
        ) : stage === "weights" ? (
          <div className="attention-stage-visual">
            <MathFormula latex={String.raw`\alpha_j=\operatorname{softmax}_{\mathrm{keys}}(s)_j`} display className="attention-stage-formula" />
            <MatrixGrid values={copyMatrix(run.weights)} label="WEIGHTS · [1,3]" rowLabels={["q"]} columnLabels={slotLabels} selectedCell={{ row: 0, column: selectedSlotIndex }} formatValue={(value) => `${(value * 100).toFixed(1)}%`} tone="indigo" />
            <p>{t(`이 query의 weight 합은 ${format(run.weights[0].reduce((sum, value) => sum + value, 0))}입니다.`, `This query's weights sum to ${format(run.weights[0].reduce((sum, value) => sum + value, 0))}.`)}</p>
          </div>
        ) : stage === "contributions" ? (
          <div className="attention-contribution-stage">
            <MathFormula latex={String.raw`\text{contribution}_j=\alpha_jv_j`} display className="attention-stage-formula" />
            <div className="attention-slot-inspections" role="group" aria-label={t("검사할 value 기여", "Value contribution to inspect")}>
              {attentionMemorySlots.map((slot, index) => (
                <button
                  type="button"
                  className="attention-slot-inspect"
                  data-slot={slot.id}
                  aria-pressed={selectedSlotId === slot.id}
                  onClick={() => inspectSlot(slot.id)}
                  key={slot.id}
                >
                  <span>{isKo ? slot.labelKo : slot.labelEn}</span>
                  <strong>α={format(run.weights[0][index])}</strong>
                  <small>{inspectedThisRun.includes(slot.id) ? t("검사함", "inspected") : t("기여 검사", "inspect contribution")}</small>
                </button>
              ))}
            </div>
            <MatrixGrid
              values={copyMatrix(run.valueContributions[0])}
              label="ROW CONTRIBUTIONS · [3,3]"
              rowLabels={slotLabels}
              columnLabels={["c0", "c1", "c2"]}
              selectedRow={selectedSlotIndex}
              tone="forest"
            />
          </div>
        ) : (
          <div className="attention-context-stage">
            <MathFormula latex={String.raw`c=\sum_j\alpha_jv_j=\alpha V`} display className="attention-stage-formula" />
            <MatrixGrid values={copyMatrix(run.contexts)} label="CONTEXT · [1,3]" rowLabels={["c(q)"]} columnLabels={["c0", "c1", "c2"]} tone="forest" />
            {counterfactualContext ? (
              <MatrixGrid values={[[...counterfactualContext]]} label="CHANGE V ONLY · [1,3]" rowLabels={["c'(q)"]} columnLabels={["c0", "c1", "c2"]} tone="terra" />
            ) : null}
          </div>
        )}
      </div>

      <div className="attention-evidence" data-mastered={mastery.mastered ? "true" : "false"}>
        <strong>{t("진행", "PROGRESS")}</strong>
        <span className={mastery.correctPresetIds.length >= 2 ? "is-complete" : undefined}>
          {mastery.correctPresetIds.length >= 2 ? "✓" : "○"} {t(`서로 다른 올바른 예측 ${mastery.correctPresetIds.length}/2`, `Distinct correct predictions ${mastery.correctPresetIds.length}/2`)}
        </span>
        <span className={mastery.inspectedSlotIds.length >= 2 ? "is-complete" : undefined}>
          {mastery.inspectedSlotIds.length >= 2 ? "✓" : "○"} {t(`value 기여 검사 ${mastery.inspectedSlotIds.length}/2`, `Value contributions inspected ${mastery.inspectedSlotIds.length}/2`)}
        </span>
        <span className={hasValidCounterfactual ? "is-complete" : undefined}>
          {hasValidCounterfactual ? "✓" : "○"} {t("값(V)만 바꿔 비교", "Compare after changing only V")}
        </span>
      </div>

      {showBelow && feedbackPanel}
    </InteractiveLab>
  );
}
