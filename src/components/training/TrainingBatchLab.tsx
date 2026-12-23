import { TraceRail } from "../interactive/SignalReadout";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import {
  advanceTrainingStep,
  createTrainingState,
  evaluateTrainingMastery,
  fullDatasetLoss,
  trainingBatchPlans,
  trainingClassNames,
  type BatchPlanId,
  type ParameterInspection,
  type TrainingPrediction,
  type TrainingStepSnapshot,
} from "../../features/training/training-simulator";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { DirectChoice } from "../interactive/DirectChoice";
import { MatrixGrid } from "../interactive/MatrixGrid";

const predictionOptions: TrainingPrediction[] = [
  "batch-down-full-up",
  "both-down",
  "batch-up-full-down",
  "both-up",
];

const lossDirections: Record<TrainingPrediction, { batch: string; full: string }> = {
  "batch-down-full-up": { batch: "↓", full: "↑" },
  "both-down": { batch: "↓", full: "↓" },
  "batch-up-full-down": { batch: "↑", full: "↓" },
  "both-up": { batch: "↑", full: "↑" },
};

function predictionCopy(prediction: TrainingPrediction, locale: "ko" | "en") {
  const { batch, full } = lossDirections[prediction];
  return locale === "ko"
    ? `현재 batch CE ${batch} · 전체 CE ${full}`
    : `Current batch CE ${batch} · full CE ${full}`;
}

function format(value: number) {
  return value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function TrainingLossTrace({ history, locale }: {
  history: TrainingStepSnapshot[];
  locale: "ko" | "en";
}) {
  if (!history.length) return null;
  const width = 520;
  const height = 220;
  const padding = 36;
  const values = [history[0].fullLossBefore, ...history.map((snapshot) => snapshot.fullLossAfter)];
  const maximum = Math.max(...values, 0.4);
  const points = values.map((value, index) => {
    const x = padding + index / Math.max(1, values.length - 1) * (width - padding * 2);
    const y = height - padding - value / maximum * (height - padding * 2);
    return { x, y, value, update: index };
  });
  return (
    <svg
      className="training-loss-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-labelledby="training-loss-title training-loss-description"
    >
      <title id="training-loss-title">
        {locale === "ko" ? "업데이트별 전체 데이터 cross entropy" : "Full-dataset cross entropy by update"}
      </title>
      <desc id="training-loss-description">
        {locale === "ko"
          ? `초기 ${format(values[0])}에서 현재 ${format(values.at(-1) ?? values[0])}까지의 전체 손실입니다.`
          : `Full loss from the initial ${format(values[0])} to the current ${format(values.at(-1) ?? values[0])}.`}
      </desc>
      <line className="training-chart-axis" x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} />
      <line className="training-chart-axis" x1={padding} y1={padding} x2={padding} y2={height - padding} />
      <polyline className="training-chart-line" points={points.map(({ x, y }) => `${x},${y}`).join(" ")} />
      {points.map((point) => (
        <g key={point.update}>
          <circle className="training-chart-point" cx={point.x} cy={point.y} r="5" />
          <text x={point.x} y={height - 12} textAnchor="middle">{point.update}</text>
        </g>
      ))}
      <text x={padding + 4} y={padding + 12}>CE</text>
      <text x={width - padding - 58} y={height - 12}>{locale === "ko" ? "update" : "update"}</text>
    </svg>
  );
}

export function TrainingBatchLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [batchPlan, setBatchPlan] = useState<BatchPlanId>("grouped");
  const [state, setState] = useState(() => createTrainingState("grouped"));
  const [history, setHistory] = useState<TrainingStepSnapshot[]>([]);
  const [prediction, setPrediction] = useState<TrainingPrediction | "">("");
  const predictionRef = useRef<HTMLDivElement>(null);
  const [inspection, setInspection] = useState<ParameterInspection>(null);
  const [runtimeError, setRuntimeError] = useState("");
  const [idleFeedback, setIdleFeedback] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);
  const mastery = useMemo(
    () => evaluateTrainingMastery(history, inspection),
    [history, inspection],
  );
  const latest = history.at(-1) ?? null;
  const epochComplete = state.cursor >= trainingBatchPlans[batchPlan].length;
  const nextSamples = trainingBatchPlans[batchPlan][state.cursor]?.map(index => index + 1).join(", ");
  const inspectedSnapshot = inspection
    ? history.find((snapshot) => snapshot.update === inspection.update) ?? null
    : null;
  const selectedDetail = inspection && inspectedSnapshot
    ? {
        weightBefore: inspectedSnapshot.stateBefore.weights[inspection.row][inspection.column],
        weightAfter: inspectedSnapshot.stateAfter.weights[inspection.row][inspection.column],
        gradient: inspectedSnapshot.gradientWeights[inspection.row][inspection.column],
        momentBefore: inspectedSnapshot.stateBefore.adam.mWeights[inspection.row][inspection.column],
        momentAfter: inspectedSnapshot.stateAfter.adam.mWeights[inspection.row][inspection.column],
      }
    : null;

  useEffect(() => {
    onCompletionChange?.(mastery.mastered);
  }, [mastery.mastered, onCompletionChange]);

  useEffect(() => setInteractiveReady(true), []);

  function reset(nextPlan: BatchPlanId = batchPlan) {
    setBatchPlan(nextPlan);
    setState(createTrainingState(nextPlan));
    setHistory([]);
    setPrediction("");
    setInspection(null);
    setRuntimeError("");
    setIdleFeedback("");
  }

  function choosePlan(nextPlan: BatchPlanId) {
    reset(nextPlan);
  }

  function runNextBatch() {
    if (state.cursor >= trainingBatchPlans[batchPlan].length) {
      setIdleFeedback(t(
        "한 epoch의 모든 mini-batch를 처리했습니다. 다른 순서를 탐색하려면 preset을 고르거나 초기화하세요.",
        "Every mini-batch in this epoch has run. Choose another order or reset to explore again.",
      ));
      return;
    }
    if (!prediction) {
      setIdleFeedback(t(
        "실행 순간의 예측을 먼저 고르세요. 결과를 본 뒤 바꿔도 이전 증거는 갱신되지 않습니다.",
        "Choose a prediction before running. Changing it afterward does not change earlier results.",
      ));
      return;
    }
    try {
      const result = advanceTrainingStep(state, prediction);
      setState(result.state);
      setHistory((current) => [...current, result.snapshot]);
      setPrediction("");
      setIdleFeedback("");
      setRuntimeError("");
    } catch {
      setRuntimeError(t(
        "훈련 시뮬레이터가 이 상태를 계산하지 못했습니다. 네트워크 없이 실행되는 기본 상태로 초기화해 다시 시도하세요.",
        "The training simulator could not evaluate this state. Reset to the starting state and try again.",
      ));
    }
  }

  function selectParameter(row: number, column: number) {
    if (!latest) return;
    setInspection({ update: latest.update, row, column });
  }

  const latestPredictionCorrect = latest
    ? latest.predictionAtRun === latest.actualOutcome
    : false;
  const retryFirstBatch = batchPlan === "grouped" && history.length === 1 && !latestPredictionCorrect;
  const evidence = {
    firstPrediction: history[0]?.predictionAtRun === "batch-down-full-up"
      && history[0]?.actualOutcome === "batch-down-full-up",
    fullEpoch: history.length === trainingBatchPlans.grouped.length
      && history.every((snapshot, index) => snapshot.batchIndices.join(",") === trainingBatchPlans.grouped[index]?.join(",")),
    tail: history.at(-1)?.batchIndices.length === 1,
    adam: history[1]?.stateBefore.adam.step === 1 && history[1]?.stateAfter.adam.step === 2,
    inspected: Boolean(
      inspection
      && inspection.update >= 2
      && inspectedSnapshot
      && Math.abs(inspectedSnapshot.gradientWeights[inspection.row]?.[inspection.column] ?? 0) > 1e-8
      && Math.abs(inspectedSnapshot.stateBefore.adam.mWeights[inspection.row]?.[inspection.column] ?? 0) > 1e-8,
    ),
    recovered: Boolean(
      history[0]
      && (history.at(-1)?.fullLossAfter ?? Number.POSITIVE_INFINITY) < history[0].fullLossBefore - 0.02,
    ),
  };

  return (
    <InteractiveLab
      preview={<>
        <svg aria-hidden="true" viewBox="0 0 112 72">
          {trainingBatchPlans[batchPlan].map((batch, i) => <g key={batch.join("-")} transform={`translate(${i*28} 0)`}>
            <rect x="1" y="5" width="24" height="62" rx="6" fill={i === state.cursor ? "currentColor" : "#2d6257"}/>
            {batch.map((id,j) => <text key={id} fontSize="15" x="13" y={28+j*23} fill={i === state.cursor ? "#143932" : "white"} textAnchor="middle">{id+1}</text>)}
          </g>)}
        </svg>
        <div><small>{t("갱신한 묶음","Batches updated")}</small><b>{state.cursor} / {trainingBatchPlans[batchPlan].length}</b></div>
      </>}
      className="training-batch-lab"
      kicker={t("필수 LAB · MINI-BATCH → ADAM", "REQUIRED LAB · MINI-BATCH → ADAM")}
      title={t("이번 묶음과 전체 표본의 손실을 비교하세요", "Compare loss on this batch and all samples")}
      description={t(
        "교차 엔트로피(CE)는 정답에 낮은 확률을 줄수록 커지는 벌점입니다. 이번 묶음의 평균과 일곱 표본 전체의 평균을 각각 예측한 뒤, 실행 전후의 두 값을 비교하세요.",
        "Cross-entropy (CE) is a penalty that grows as the model gives the right answer less probability. Predict the change in the average for this batch and for all seven samples. Compare both averages before and after the update.",
      )}
      resetAction={(
        <button type="button" className="button button-ghost" onClick={() => reset()}>
          {t("실습 초기화", "Reset lab")}
        </button>
      )}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"}>
        {interactiveReady
          ? t("mini-batch 실습 조작 준비 완료", "Mini-batch lab controls ready")
          : t("mini-batch 실습 준비 중", "Preparing the mini-batch lab")}
      </span>
      <div className="training-preset-bar" role="group" aria-label={t("mini-batch 순서 preset", "Mini-batch orders")}>
        <span>{t("순서 preset", "ORDER PRESET")}</span>
        <button
          type="button"
          aria-pressed={batchPlan === "grouped"}
          onClick={() => choosePlan("grouped")}
        >
          {t("필수 진단 · 같은 정답끼리 묶기", "Required diagnostic · grouped classes")}
        </button>
        <button
          type="button"
          aria-pressed={batchPlan === "interleaved"}
          onClick={() => choosePlan("interleaved")}
        >
          {t("탐색 · 서로 다른 정답 섞기", "Explore · interleaved")}
        </button>
      </div>
      <p className="training-preset-note">{t(
        "같은 종류끼리 묶은 순서로 먼저 풀어 보세요. 표본을 섞은 순서로 바꾸면 어떤 표본이 한 묶음에 들어가는지 비교할 수 있습니다.",
        "Start with samples grouped by class. Switch to the interleaved order and compare which samples appear together.",
      )}</p>

      <TraceRail title={t("한 epoch의 표본 순서", "Sample order in one epoch")}
        nodes={trainingBatchPlans[batchPlan].map((batch, index) => ({
          name: (batch.length === 1 ? "Tail " : "Batch ") + (index + 1),
          value: batch.map(id => "#" + (id + 1)).join(" · "),
          state: index < state.cursor ? "done" : index === state.cursor ? "active" : undefined,
        }))} />
      <div className="training-batch-planner">
        <div>
          <span>{t("표본", "SAMPLES")}</span>
          <strong>7</strong>
        </div>
        <div>
          <span>{t("batch size", "BATCH SIZE")}</span>
          <strong>2</strong>
        </div>
        <div>
          <span>{t("updates / epoch", "UPDATES / EPOCH")}</span>
          <strong>⌈7 / 2⌉ = 4</strong>
        </div>
        <div>
          <span>{t("마지막 batch", "TAIL BATCH")}</span>
          <strong>1 {t("행", "row")}</strong>
        </div>
      </div>

      <div className="training-run-panel">
        <fieldset className="training-prediction-fieldset">
          <legend>
            {epochComplete
              ? t("한 epoch 완료 · 증거를 검사하거나 순서를 초기화하세요", "Epoch complete · review the results or reset the order")
              : t(
                  `${state.cursor + 1}번째 학습 뒤 평균 손실의 변화를 예측하세요`,
                  `Predict CE after update ${state.cursor + 1}`,
                )}
          </legend>
          {nextSamples && <p className="training-batch-scope">{t(
            `이번 묶음은 ${nextSamples}번 표본입니다. 전체 평균에는 1번부터 7번까지 모두 들어갑니다. ↑는 손실 증가, ↓는 감소입니다.`,
            `This batch uses sample numbers ${nextSamples}. The full average includes samples 1–7. ↑ means loss rises and ↓ means it falls.`,
          )}</p>}
          <DirectChoice
            groupRef={predictionRef}
            label={t("손실 변화 · 이번 묶음과 전체", "Loss change · batch and all samples")}
            ariaLabel={t("다음 update 뒤 batch CE와 전체 CE가 움직일 방향", "Batch and full CE direction for the next update")}
            value={prediction}
            disabled={epochComplete}
            options={predictionOptions.map((option) => {
              const { batch, full } = lossDirections[option];
              return {
                value: option,
                label: t(`이번 묶음 ${batch}`, `Batch ${batch}`),
                description: t(`전체 ${full}`, `All samples ${full}`),
              };
            })}
            onChange={setPrediction}
          />
          <button type="button" className="button button-primary" onClick={runNextBatch}>
            {epochComplete
              ? t("epoch 완료 · 결과 설명 보기", "Epoch complete · review result")
              : t("다음 묶음 학습하기", "Next mini-batch forward → Adam")}
          </button>
        </fieldset>

        <div className="training-live-summary" role="status" aria-live="polite">
          {latest ? (
            <>
              <strong>{latestPredictionCorrect ? t("예측 확인", "Prediction confirmed") : t("예측 수정 필요", "Revise the prediction")}</strong>
              <span>{t("실행 당시 예측", "Prediction at run")}: {predictionCopy(latest.predictionAtRun, locale)}</span>
              <span>{t("실제", "Actual")}: {predictionCopy(latest.actualOutcome, locale)}</span>
              <span>
                batch CE {format(latest.batchLossBefore)} → {format(latest.batchLossAfter)} · full CE {format(latest.fullLossBefore)} → {format(latest.fullLossAfter)}
              </span>
              {retryFirstBatch && <p>{t(
                "첫 두 표본의 손실은 줄었지만 나머지 다섯 표본의 손실 합이 더 많이 늘어 전체 평균은 올랐습니다. 첫 묶음을 다시 예측해 보세요.",
                "The rise in loss across the other five samples outweighed the drop on the first two. That raised the overall average. Try the first batch again.",
              )}</p>}
            </>
          ) : (
            <span>{idleFeedback || t(
              "이번 두 표본의 평균 손실과 전체 일곱 표본의 평균 손실이 같은 방향으로 움직일까요?",
              "Will the average loss for these two samples change in the same direction as the average for all seven?",
            )}</span>
          )}
        </div>
        {retryFirstBatch && (
          <button type="button" className="button button-secondary training-first-retry" onClick={() => {
            reset("grouped");
            predictionRef.current?.querySelector("button")?.focus();
          }}>{t("첫 묶음 다시 예측", "Retry the first batch")}</button>
        )}
      </div>

      {idleFeedback && latest ? <p className="training-idle-feedback" role="status">{idleFeedback}</p> : null}
      {runtimeError ? (
        <div className="training-runtime-fallback" role="alert">
          <strong>{t("수학 모델 fallback", "Math-model fallback")}</strong>
          <p>{runtimeError}</p>
          <button type="button" className="button button-secondary" onClick={() => reset("grouped")}>
            {t("기본 상태 복구", "Restore baseline")}
          </button>
        </div>
      ) : null}

      {latest ? (
        <div className="training-step-workspace">
          <header>
            <div>
              <span>UPDATE {latest.update} / {trainingBatchPlans[batchPlan].length}</span>
              <strong>
                batch [{latest.batchIndices.map((index) => index + 1).join(", ")}] · labels [{latest.labels.join(", ")}]
              </strong>
            </div>
            <span>{latest.batchIndices.length === 1 ? t("tail batch · 1행", "tail batch · 1 row") : t("mean CE · 2행", "mean CE · 2 rows")}</span>
          </header>
          <div className="training-matrix-pair">
            <MatrixGrid
              values={latest.logitsBefore}
              label={t("현재 batch logits", "Current batch logits")}
              rowLabels={latest.batchIndices.map((index) => t(`표본 ${index + 1}`, `sample ${index + 1}`))}
              columnLabels={trainingClassNames.map((name, index) => t(`class ${index}`, name))}
              formatValue={(value) => value.toFixed(3)}
              tone="indigo"
            />
            <MatrixGrid
              values={latest.probabilitiesBefore}
              label={t("row softmax 확률", "Row-softmax probabilities")}
              rowLabels={latest.batchIndices.map((index) => t(`표본 ${index + 1}`, `sample ${index + 1}`))}
              columnLabels={trainingClassNames.map((name, index) => t(`class ${index}`, name))}
              formatValue={(value) => value.toFixed(3)}
              tone="forest"
            />
          </div>
          <p className="training-row-contract">
            {t(
              `각 행은 한 표본입니다. 정답 class 확률만 -log로 읽어 ${latest.rowLossesBefore.map(format).join(" + ")}의 평균을 batch loss로 만듭니다.`,
              `Each row is one sample. Read only the true-class probability with -log, then average ${latest.rowLossesBefore.map(format).join(" + ")} into the batch loss.`,
            )}
          </p>
          <div className="training-parameter-inspector">
            <div>
              <span>{t("직접 검사", "INSPECT DIRECTLY")}</span>
              <h4>{t("W의 칸을 눌러 gradient와 Adam이 기억하는 값을 함께 보세요", "Select a W cell to see its gradient and Adam state together")}</h4>
              <p>{t(
                "update 2 이후, 이전 moment와 이번 gradient가 모두 0이 아닌 셀을 찾아야 완료 증거가 됩니다.",
                "At update 2 or later, find a cell whose prior moment and current gradient are both nonzero.",
              )}</p>
            </div>
            <MatrixGrid
              values={latest.stateAfter.weights}
              label={t(`update ${latest.update} 뒤 W`, `W after update ${latest.update}`)}
              rowLabels={[t("hidden 1", "hidden 1"), t("hidden 2", "hidden 2")]}
              columnLabels={trainingClassNames.map((name, index) => t(`class ${index}`, name))}
              selectedCell={inspection?.update === latest.update
                ? { row: inspection.row, column: inspection.column }
                : null}
              formatValue={(value) => value.toFixed(3)}
              tone="terra"
              onSelectCell={selectParameter}
            />
          </div>
          {selectedDetail && inspection ? (
            <dl className="training-parameter-trace" aria-live="polite" aria-label={t("선택한 파라미터 update trace", "Selected parameter update trace")}>
              <div><dt>W[{inspection.row},{inspection.column}]</dt><dd>{format(selectedDetail.weightBefore)} → {format(selectedDetail.weightAfter)}</dd></div>
              <div><dt>gradient</dt><dd>{format(selectedDetail.gradient)}</dd></div>
              <div><dt>m before</dt><dd>{format(selectedDetail.momentBefore)}</dd></div>
              <div><dt>m after</dt><dd>{format(selectedDetail.momentAfter)}</dd></div>
              <div><dt>ΔW</dt><dd>{format(selectedDetail.weightAfter - selectedDetail.weightBefore)}</dd></div>
            </dl>
          ) : null}
          <TrainingLossTrace history={history} locale={locale} />
        </div>
      ) : null}

      <div className="training-evidence" aria-label={t("필수 실습 완료 증거", "Required lab progress")}>
        <span className={evidence.firstPrediction ? "is-complete" : undefined} aria-label={t(`첫 batch 예측·관찰, ${evidence.firstPrediction ? "완료" : "미완료"}`, `Predict and observe the first batch, ${evidence.firstPrediction ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.firstPrediction ? "✓" : "○"}</b> {history.length ? t("첫 batch의 local↓ / full↑ 예측·관찰", "Predict and observe local↓ / full↑") : t("첫 batch 방향을 결과 전에 예측", "Predict the first batch directions before seeing the result")}</span>
        <span className={evidence.fullEpoch ? "is-complete" : undefined} aria-label={t(`필수 순서 네 update, ${evidence.fullEpoch ? "완료" : "미완료"}`, `Four updates in the required order, ${evidence.fullEpoch ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.fullEpoch ? "✓" : "○"}</b> {t("필수 순서로 4 updates", "Four updates in the required order")}</span>
        <span className={evidence.tail ? "is-complete" : undefined} aria-label={t(`마지막 tail batch, ${evidence.tail ? "완료" : "미완료"}`, `Final tail batch, ${evidence.tail ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.tail ? "✓" : "○"}</b> {t("마지막 1행 tail batch", "Final one-row tail batch")}</span>
        <span className={evidence.adam ? "is-complete" : undefined} aria-label={t(`gradient와 Adam 상태 분리, ${evidence.adam ? "완료" : "미완료"}`, `Separate gradients and Adam state, ${evidence.adam ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.adam ? "✓" : "○"}</b> {t("gradient는 새로 계산, Adam moment는 유지", "New gradient, Adam moments kept")}</span>
        <span className={evidence.inspected ? "is-complete" : undefined} aria-label={t(`파라미터 직접 검사, ${evidence.inspected ? "완료" : "미완료"}`, `Inspect a parameter directly, ${evidence.inspected ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.inspected ? "✓" : "○"}</b> {t("update 2+ 파라미터 직접 검사", "Inspect a parameter from update 2 or later")}</span>
        <span className={evidence.recovered ? "is-complete" : undefined} aria-label={t(`epoch 손실 회복, ${evidence.recovered ? "완료" : "미완료"}`, `Recover the epoch loss, ${evidence.recovered ? "complete" : "incomplete"}`)}><b aria-hidden="true">{evidence.recovered ? "✓" : "○"}</b> {t("epoch가 끝났을 때 전체 CE가 처음보다 낮음", "End-of-epoch full CE below initial")}</span>
      </div>

      <div className={`training-mastery-feedback${mastery.mastered ? " is-complete" : ""}`} role="status" aria-live="polite">
        <strong>{mastery.mastered ? t("Mini-batch 훈련 증거 완성", "Mini-batch training checklist complete") : t("아직 훈련 증거를 모으는 중", "Checklist not complete yet")}</strong>
        <p>{mastery.mastered
          ? t(
              `한 batch에서 전체 CE가 오르는 것을 본 뒤,${history.length}개 update로 ${format(history[0].fullLossBefore)} → ${format(history.at(-1)?.fullLossAfter ?? fullDatasetLoss(state))}까지 회복했습니다.`,
              `After observing a full-CE rise on one batch, ${history.length} updates recovered it from ${format(history[0].fullLossBefore)} to ${format(history.at(-1)?.fullLossAfter ?? fullDatasetLoss(state))}.`,
            )
          : t(
              "필수 grouped preset에서 예측 → 네 batch 실행 → update 2 이후 W 셀 검사를 순서대로 수행하세요.",
              "With the required grouped order, predict, run all four batches, then inspect a W cell at update 2 or later.",
            )}</p>
      </div>
    </InteractiveLab>
  );
}
