import { useEffect, useMemo, useRef, useState } from "react";
import {
  canonicalSelfAttentionConfig,
  emptySelfAttentionLabEvidence,
  evaluateSelfAttentionLabMastery,
  gradeSelfAttentionChallenge,
  isValidSelfAttentionInspection,
  runSelfAttention,
  selfAttentionChallengeDefaults,
  selfAttentionChallengeIds,
  selfAttentionCoreChallengeIds,
  selfAttentionTokens,
  type SelfAttentionChallengeId,
  type SelfAttentionInspectStage,
  type SelfAttentionLabEvidenceEvent,
  type SelfAttentionPrediction,
  type SelfAttentionRunConfig,
  type SelfAttentionTrace,
} from "../../features/self-attention/self-attention-model";
import { useLocale } from "../../features/localization/localization";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { DirectChoice } from "../interactive/DirectChoice";
import { focusChoiceGroup } from "../interactive/DirectChoiceGroup";
import { MatrixGrid } from "../interactive/MatrixGrid";
import { StepExplorer } from "../interactive/StepExplorer";

type Feedback = { correct: boolean; title: string; message: string };
type SuccessfulAttempt = { attemptId: string; challengeId: SelfAttentionChallengeId; config: SelfAttentionRunConfig };

const requiredInspection: Readonly<Record<SelfAttentionChallengeId, SelfAttentionInspectStage>> = {
  projection: "projections",
  scaling: "scores",
  "causal-mask": "mask",
  "padding-key": "weights",
  "multi-head": "output",
};

const challengeView: Readonly<Record<SelfAttentionChallengeId, { head: number; query: number }>> = {
  projection: { head: 1, query: 0 },
  scaling: { head: 1, query: 2 },
  "causal-mask": { head: 1, query: 1 },
  "padding-key": { head: 1, query: 0 },
  "multi-head": { head: 0, query: 2 },
};

function configCopy(config: SelfAttentionRunConfig): SelfAttentionRunConfig {
  return { ...config };
}

function formatValue(value: number) {
  return Math.abs(value) >= 10 ? value.toFixed(1) : value.toFixed(3);
}

export function SelfAttentionLab({ onCompletionChange }: { onCompletionChange: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [challengeId, setChallengeId] = useState<SelfAttentionChallengeId>("projection");
  const [configState, setConfigState] = useState(() => configCopy(selfAttentionChallengeDefaults.projection));
  const [gainInput, setGainInput] = useState("1");
  const [prediction, setPrediction] = useState<SelfAttentionPrediction | "">("");
  const [trace, setTrace] = useState<SelfAttentionTrace | null>(null);
  const [activeStage, setActiveStage] = useState<SelfAttentionInspectStage>("projections");
  const [selectedHead, setSelectedHead] = useState(1);
  const [selectedQuery, setSelectedQuery] = useState(0);
  const [selectedCell, setSelectedCell] = useState<{ row: number; column: number } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [runtimeFailure, setRuntimeFailure] = useState(false);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [evidence, setEvidence] = useState(emptySelfAttentionLabEvidence);
  const [successfulAttempt, setSuccessfulAttempt] = useState<SuccessfulAttempt | null>(null);
  const eventCounter = useRef(0);
  const attemptCounter = useRef(0);
  const predictionRef = useRef<HTMLDivElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const recoveryButtonRef = useRef<HTMLButtonElement>(null);

  const mastery = useMemo(() => evaluateSelfAttentionLabMastery(evidence), [evidence]);
  const nextCore = selfAttentionCoreChallengeIds.find(id => !mastery.completedChallengeIds.includes(id));
  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => onCompletionChange(mastery.mastered), [mastery.mastered, onCompletionChange]);
  useEffect(() => {
    if (runtimeFailure) requestAnimationFrame(() => recoveryButtonRef.current?.focus());
  }, [runtimeFailure]);

  const challengeCopy = {
    projection: {
      label: t("1 · 같은 입력에서 Q·K·V 만들기", "1 · One X, distinct roles"),
      prompt: t("한 단어에서 질문(Q), 열쇠(K), 값(V)을 만듭니다. 같은 단어에 서로 다른 계산을 적용하면 세 결과도 같을까요?", "Make a query (Q), key (K) and value (V) from one word. Will different calculations on the same input give identical results?"),
      predictions: [
        ["qkv-identical", t("Q=K=V로 모두 같다", "Q=K=V everywhere")],
        ["same-x-separate-qkv", t("같은 X지만 projection이 달라 값이 다르다", "one X, but separate projections produce different values")],
        ["only-v-differs", t("Q=K이고 V만 다르다", "Q=K, and only V differs")],
      ],
    },
    scaling: {
      label: t("2 · 점수 크기 조절", "2 · Score scaling"),
      prompt: t("√d_h scaling이 가장 큰 key와 분포의 entropy를 어떻게 바꿀지 예측하고 scaling을 되살리세요.", "Predict how sqrt(d_h) scaling affects the top key and entropy, then repair scaling."),
      predictions: [
        ["top-changes", t("가장 큰 key가 바뀐다", "the top key changes")],
        ["scaled-is-sharper", t("scaling한 분포가 더 뾰족하다", "the scaled distribution is sharper")],
        ["same-top-higher-entropy", t("가장 큰 key는 같고, scaling한 분포가 덜 쏠린다", "the top stays while the scaled distribution is less saturated")],
      ],
    },
    "causal-mask": {
      label: t("3 · 미래 가리기", "3 · Causal visibility"),
      prompt: t("두 번째 단어(행 1)는 뒤의 칸 2와 3을 읽어도 될까요? 미래를 가리는 설정을 켜고 실행한 뒤, 행 1의 마지막 두 비율을 확인하세요.", "Can the second word (row 1) read positions 2 and 3? Enable causal masking, run the model, then check the last two weights in row 1."),
      predictions: [
        ["future-small-positive", t("미래 weight가 작지만 양수로 남는다", "future weights remain small and positive")],
        ["future-zero-row-renormalized", t("미래는 0이고 허용 key 합은 1이다", "future weights are zero and allowed keys renormalize to one")],
        ["current-also-blocked", t("현재 token도 함께 차단된다", "the current token is blocked too")],
      ],
    },
    "padding-key": {
      label: t("4 · 빈칸을 보이게 하면", "4 · Padding-key counterfactual"),
      prompt: t("padding key를 일부러 보이게 하면, 실제 query와 padding 위치의 query가 각각 어떻게 달라질지 예측하세요.", "Predict what changes when the padding key is deliberately exposed while its padding query stays inactive."),
      predictions: [
        ["padding-query-activates", t("padding 위치의 query도 함께 살아난다", "the padding query activates too")],
        ["nothing-changes", t("어떤 weight도 바뀌지 않는다", "no weight changes")],
        ["padding-gains-mass-active-renormalizes-pad-query-zero", t("실제 행에서 padding이 몫을 가져가지만, padding query 행은 0이다", "padding gains mass in active rows, but the padding query row stays zero")],
      ],
    },
    "multi-head": {
      label: t("5 · 헤드 합치기", "5 · Head merge"),
      prompt: t("[T,2] head context 두 개를 합쳐 다음 장으로 넘길 shape를 예측하세요.", "Predict the handoff shape made from two [T,2] head contexts."),
      predictions: [
        ["average-heads-to-two", t("head를 평균 내 [T,2]", "average heads into [T,2]")],
        ["concat-preserves-token-shape", t("token마다 feature를 concat해 [T,4]", "concatenate features per token into [T,4]")],
        ["concat-weight-tables", t("두 [T,T] weight 표를 붙여 [T,8]", "concatenate two [T,T] weight tables into [T,8]")],
      ],
    },
  } satisfies Record<SelfAttentionChallengeId, { label: string; prompt: string; predictions: Array<[SelfAttentionPrediction, string]> }>;

  const stages = [
    { id: "projections", index: "01", label: t("Q · K · V", "Q · K · V") },
    { id: "scores", index: "02", label: t("raw · scaled", "raw · scaled") },
    { id: "mask", index: "03", label: t("mask", "mask") },
    { id: "weights", index: "04", label: t("weights", "weights") },
    { id: "output", index: "05", label: t("heads · output", "heads · output") },
  ];

  const currentConfig = (): SelfAttentionRunConfig => ({ ...configState, inputGain: Number(gainInput) });

  const invalidateRun = () => {
    setTrace(null);
    setSuccessfulAttempt(null);
    setSelectedCell(null);
    setFeedback(null);
    setRuntimeFailure(false);
  };

  const chooseChallenge = (next: SelfAttentionChallengeId) => {
    const defaults = configCopy(selfAttentionChallengeDefaults[next]);
    const view = challengeView[next];
    setChallengeId(next);
    setConfigState(defaults);
    setGainInput(String(defaults.inputGain));
    setSelectedHead(view.head);
    setSelectedQuery(view.query);
    setActiveStage(requiredInspection[next]);
    setPrediction("");
    invalidateRun();
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  };

  const updateConfig = (patch: Partial<SelfAttentionRunConfig>) => {
    setConfigState((current) => ({ ...current, ...patch }));
    invalidateRun();
  };

  const nextEventId = () => `sa-e${++eventCounter.current}`;

  const runChallenge = () => {
    if (!prediction) return;
    const config = currentConfig();
    try {
      const nextTrace = runSelfAttention(config);
      const grade = gradeSelfAttentionChallenge(challengeId, prediction, config);
      const attemptId = `sa-a${++attemptCounter.current}`;
      const base = { attemptId, challengeId, config: Object.freeze({ ...config }) };
      const events: SelfAttentionLabEvidenceEvent[] = [
        { ...base, eventId: nextEventId(), kind: "prediction", prediction },
        { ...base, eventId: nextEventId(), kind: "run" },
      ];
      setEvidence((current) => ({ events: Object.freeze([...current.events, ...events]) }));
      setTrace(nextTrace);
      setRuntimeFailure(false);
      setSuccessfulAttempt(grade.correct ? { attemptId, challengeId, config } : null);
      const configHint = challengeId === "scaling" && !config.scaleScores
        ? t("√d_h scaling을 켠 뒤 다시 실행하세요.", "Turn on sqrt(d_h) scaling and run again.")
        : challengeId === "causal-mask" && !config.causal
          ? t("causal mask를 켜서 미래 key를 score 단계에서 막으세요.", "Enable the causal mask to block future keys at the score stage.")
          : challengeId === "padding-key" && (!config.exposePaddingKey || config.causal)
            ? t("causal mask는 끄고, padding key를 보이게 하는 설정을 켜세요.", "Turn causal masking off and expose the padding key for this counterfactual.")
            : config.inputGain !== 1
              ? t("완료 증거는 입력 gain이 1.0인 기준 예시에서만 기록합니다.", "Progress is recorded only for the reference example at input gain 1.0.")
              : t("예측과 현재 설정을 다시 점검하세요.", "Recheck the prediction and current setup.");
      setFeedback(grade.correct ? {
        correct: true,
        title: t("예측과 실행 규칙이 맞았습니다", "Prediction and executed rule match"),
        message: t(`이제 ${requiredInspection[challengeId]} 단계의 수치를 직접 살펴 이 과제를 기록하세요.`, `Inspect the numeric ${requiredInspection[challengeId]} stage to record this challenge.`),
      } : {
        correct: false,
        title: grade.predictionCorrect ? t("설정 규칙이 아직 깨져 있습니다", "The setup rule is still broken") : t("예측과 실행 결과가 다릅니다", "The prediction differs from the executed result"),
        message: configHint,
      });
      requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
    } catch {
      setTrace(null);
      setSuccessfulAttempt(null);
      setRuntimeFailure(true);
      setFeedback(null);
    }
  };

  const recordInspection = (stage: SelfAttentionInspectStage, cell?: { row: number; column: number }) => {
    if (cell) {
      setSelectedCell(cell);
      setSelectedQuery(cell.row);
    }
    if (!successfulAttempt || successfulAttempt.challengeId !== challengeId) {
      setFeedback({
        correct: false,
        title: t("먼저 예측과 실행을 완료하세요", "Complete the prediction and run first"),
        message: t("올바른 설정으로 실행한 뒤에야 필요한 수치를 살펴 기록할 수 있습니다.", "Run with the correct setup before you record the required numbers."),
      });
      return;
    }
    if (requiredInspection[challengeId] !== stage) {
      setFeedback({
        correct: false,
        title: t("이 과제에서 꼭 볼 단계를 살펴보세요", "Inspect this challenge's required stage"),
        message: t(`${requiredInspection[challengeId]} 단계에서 의미 있는 행이나 칸을 고르세요.`, `Choose a meaningful row or cell in the ${requiredInspection[challengeId]} stage.`),
      });
      return;
    }
    const inspection = {
      stage,
      headIndex: selectedHead,
      queryIndex: cell?.row ?? selectedQuery,
      keyIndex: cell?.column ?? null,
    };
    if (!isValidSelfAttentionInspection(challengeId, successfulAttempt.config, inspection)) {
      const message = challengeId === "projection"
        ? t("Q·K·V 세 행이 실제로 서로 다른, 실제 token과 head 조합을 고르세요.", "Choose an active token/head slice whose Q, K, and V rows are actually distinct.")
        : challengeId === "scaling"
          ? t("scaling 전후의 값, 가장 큰 key, entropy 차이를 함께 견줄 수 있는 실제 행을 고르세요.", "Choose an active row where raw/scaled values, top key, and entropy can all be compared.")
          : challengeId === "causal-mask"
            ? t("query 1 행에서 막힌 미래 key 2 또는 3의 칸을 고르세요.", "Choose blocked future key 2 or 3 in query row 1.")
            : challengeId === "padding-key"
              ? t("query 0 행에서 padding key 3의 weight를 고르세요.", "Choose padding-key weight 3 in active query row 0.")
              : t("실제 token 행에서 두 head가 [T,4]로 합쳐진 출력을 확인하세요.", "Inspect an active token row where both heads merge into the [T,4] output.");
      setFeedback({
        correct: false,
        title: t("아직 이 과제에서 볼 수치가 아닙니다", "These are not the numbers this challenge needs yet"),
        message,
      });
      return;
    }
    const event: SelfAttentionLabEvidenceEvent = {
      eventId: nextEventId(),
      attemptId: successfulAttempt.attemptId,
      challengeId,
      config: Object.freeze({ ...successfulAttempt.config }),
      kind: "inspect",
      stage,
      headIndex: inspection.headIndex,
      queryIndex: inspection.queryIndex,
      keyIndex: inspection.keyIndex,
    };
    setEvidence((current) => ({ events: Object.freeze([...current.events, event]) }));
    setSuccessfulAttempt(null);
    setFeedback({
      correct: true,
      title: t("살펴본 결과를 기록했습니다", "Inspection recorded"),
      message: t("다른 과제로 넘어가 projection, mask, head에서 무엇이 바뀔지 예측하세요.", "Move to another challenge and predict what changes in the projection, mask, or heads."),
    });
  };

  const resetCurrent = () => {
    chooseChallenge(challengeId);
  };

  const resetAll = () => {
    eventCounter.current = 0;
    attemptCounter.current = 0;
    setEvidence(emptySelfAttentionLabEvidence);
    setChallengeId("projection");
    setConfigState(configCopy(canonicalSelfAttentionConfig));
    setGainInput("1");
    setPrediction("");
    setTrace(null);
    setActiveStage("projections");
    setSelectedHead(1);
    setSelectedQuery(0);
    setSelectedCell(null);
    setFeedback(null);
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
    requestAnimationFrame(() => resetButtonRef.current?.focus());
  };

  const recoverRuntime = () => {
    const defaults = configCopy(selfAttentionChallengeDefaults[challengeId]);
    setConfigState(defaults);
    setGainInput("1");
    setPrediction("");
    setTrace(null);
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  };

  const head = trace?.heads[selectedHead];
  const rowLabels = [...selfAttentionTokens];
  const headColumns = ["d0", "d1"];
  const keyColumns = selfAttentionTokens.map((_, index) => `k${index}`);
  const targetCell = successfulAttempt?.challengeId === challengeId
    ? challengeId === "causal-mask"
      ? { row: 1, column: 2 }
      : challengeId === "padding-key"
        ? { row: 0, column: 3 }
        : null
    : null;

  return (
    <InteractiveLab
      kicker={t("CORE LAB · 핵심 3 + 선택 2 · PREDICT → CONFIGURE → RUN → INSPECT", "CORE LAB · 3 CORE + 2 OPTIONAL · PREDICT → CONFIGURE → RUN → INSPECT")}
      title={t("Self-Attention Workbench", "Self-Attention Workbench")}
      description={t("1번 Q·K·V 만들기, 3번 미래 가리기, 5번 헤드 합치기를 마치면 통과합니다. scaling과 padding 과제는 더 확인하고 싶을 때 하세요.", "Complete tasks 1, 3 and 5 to project Q, K and V, mask future tokens and join heads. The scaling and padding challenges are optional, for a closer look.")}
      className="self-attention-workbench"
      actions={<button ref={resetButtonRef} type="button" className="button button-ghost" aria-label={t("실습 전체 초기화 · Self-Attention 실습 전체 초기화", "Reset entire lab · Reset the entire Self-Attention lab")} onClick={resetAll}>{t("실습 전체 초기화", "Reset entire lab")}</button>}
    >
      <div data-interactive-ready={interactiveReady ? "true" : "false"}>
        <div className="self-attention-preset-row" role="group" aria-label={t("Self-Attention challenge preset", "Self-Attention challenges")}>
          <span>{t("CHALLENGE PRESETS", "CHALLENGE PRESETS")}</span>
          {selfAttentionChallengeIds.map((id) => {
            const core = selfAttentionCoreChallengeIds.some((coreId) => coreId === id);
            return <button type="button" data-self-attention-preset={id} data-core-challenge={core ? "true" : "false"} aria-pressed={challengeId === id} onClick={() => chooseChallenge(id)} key={id}>{core ? t("핵심", "Core") : t("선택", "Optional")} · {challengeCopy[id].label}</button>;
          })}
        </div>

        <div className="self-attention-control-panel">
          <p className="challenge-control-summary">{t("이 과제에서 바꾸는 설정만 보여 줍니다. 나머지 조건은 기준 값으로 고정됩니다.", "Only the setting this challenge changes is shown; every other condition stays at its reference value.")}</p>
          {challengeId === "scaling" ? <DirectChoice compact label={t("Self-Attention score scaling", "Self-Attention score scaling")} value={configState.scaleScores ? 1 : 0} options={[{ value: 0, label: t("나누지 않음", "unscaled") }, { value: 1, label: "÷ √d_h" }]} onChange={(value) => updateConfig({ scaleScores: value === 1 })} /> : null}
          {challengeId === "causal-mask" ? <DirectChoice compact label={t("Self-Attention causal mask", "Self-Attention causal mask")} value={configState.causal ? 1 : 0} options={[{ value: 0, label: t("양방향", "bidirectional") }, { value: 1, label: "causal · j≤i" }]} onChange={(value) => updateConfig({ causal: value === 1 })} /> : null}
          {challengeId === "padding-key" ? <DirectChoice compact label={t("Self-Attention padding key visibility", "Self-Attention padding key visibility")} value={configState.exposePaddingKey ? 1 : 0} options={[{ value: 0, label: t("차단", "masked") }, { value: 1, label: t("일부러 보이게", "exposed on purpose") }]} onChange={(value) => updateConfig({ exposePaddingKey: value === 1 })} /> : null}
          {challengeId === "projection" ? <div className="challenge-locked-invariant"><strong>Q/K/V</strong><span>{t("같은 X에서 서로 다른 projection을 계산", "Separate projections are computed from the same X")}</span></div> : null}
          {challengeId === "multi-head" ? <div className="challenge-locked-invariant"><strong>[T, d_model]</strong><span>{t("head feature를 concat한 뒤 Wₒ를 거쳐 넘김", "Concatenate head features, then hand off through W_O")}</span></div> : null}
          <details className="challenge-advanced-settings">
            <summary>{t("고급 검사 설정", "Advanced inspection settings")}</summary>
            <div>
              <DirectChoice compact label={t("관찰할 query token", "Query token to inspect")} value={selectedQuery} options={selfAttentionTokens.slice(0, 3).map((token, index) => ({ value: index, label: `${index} · ${token}` }))} onChange={(value) => { setSelectedQuery(value); setSelectedCell(null); }} />
              <DirectChoice compact label={t("관찰할 Self-Attention head", "Self-Attention head to inspect")} value={selectedHead} options={[{ value: 0, label: "head 0" }, { value: 1, label: "head 1" }]} onChange={(value) => { setSelectedHead(value); setSelectedCell(null); }} />
              <label><span>{t("입력 gain · 극단값 시험", "Input gain · stress test")}</span><input aria-label={t("Self-Attention 입력 gain", "Self-Attention input gain")} type="number" inputMode="decimal" min="0.25" max="4" step="0.25" value={gainInput} onChange={(event) => { setGainInput(event.currentTarget.value); invalidateRun(); }} /></label>
            </div>
          </details>
          <DirectChoice className="direct-choice-prediction" groupRef={predictionRef} label={t("실행 전 예측", "Prediction before running")} ariaLabel={t("Self-Attention 과제 예측", "Self-Attention challenge prediction")} value={prediction} options={challengeCopy[challengeId].predictions.map(([value, label]) => ({ value, label }))} onChange={(value) => { setPrediction(value as SelfAttentionPrediction); invalidateRun(); }} />
          <div className="self-attention-run-actions">
            <button type="button" className="button button-primary" disabled={!prediction} aria-label={t("예측 고정 · 실행 · Self-Attention 계산 실행", "Lock prediction · run pipeline · Run the Self-Attention pipeline")} onClick={runChallenge}>{t("예측 고정 · 실행", "Lock prediction · run pipeline")}</button>
            <button type="button" className="button button-secondary" aria-label={t("현재 설정 초기화 · 현재 Self-Attention 과제 설정 초기화", "Reset current setup · Reset the current Self-Attention challenge setup")} onClick={resetCurrent}>{t("현재 설정 초기화", "Reset current setup")}</button>
          </div>
        </div>

        <div className={`self-attention-live-feedback${feedback ? feedback.correct ? " is-correct" : " is-incorrect" : ""}`} role="status" aria-live="polite" aria-atomic="true">
          <strong>{feedback?.title ?? t("실행 전 예측과 설정을 고정하세요", "Lock a prediction and setup before running")}</strong>
          <span>{feedback?.message ?? challengeCopy[challengeId].prompt}</span>
        </div>

        {runtimeFailure ? <div className="self-attention-runtime-fallback" role="alert"><strong>{t("브라우저에서 Self-Attention을 계산하지 못했습니다", "Self-Attention failed to compute in the browser")}</strong><p>{t("입력 gain이나 계산한 값이 유한한 범위를 벗어났습니다. 이미 기록한 완료 증거는 그대로이고, 이 과제의 시작 설정으로 되돌릴 수 있습니다.", "The input gain or a value computed from it is no longer finite. Your completed work is unchanged, and you can return to this challenge's starting setup.")}</p><button ref={recoveryButtonRef} type="button" className="button button-secondary" onClick={recoverRuntime}>{t("이 과제의 시작 설정으로 되돌리기", "Return to this challenge's starting setup")}</button></div> : null}

        <StepExplorer stages={stages} activeStage={activeStage} onStageChange={(stage) => { setActiveStage(stage as SelfAttentionInspectStage); setSelectedCell(null); }} ariaLabel={t("Self-Attention 계산 단계", "Self-Attention computation stages")} panelId="self-attention-stage-panel" />

        <div className="self-attention-stage-panel" id="self-attention-stage-panel">
          {!trace ? <header><span>{activeStage.toUpperCase()}</span><strong>{t("아직 실행한 결과가 없습니다", "No executed trace yet")}</strong><p>{t("예측을 고른 뒤 실행하면 이 단계의 실제 행렬이 나타납니다.", "Choose a prediction and run the pipeline to reveal the actual matrices for this stage.")}</p></header> : null}
          {trace && head && activeStage === "projections" ? <>
            <header><span>PROJECTIONS · HEAD {selectedHead}</span><strong>{t("같은 token 행의 Q·K·V 역할을 비교하세요", "Compare Q, K, and V roles for the same token row")}</strong><p>{t("색이 아니라 행 이름과 수치를 읽으세요. 이 예시의 W는 고정되어 있지만 실제 모델에서는 학습됩니다.", "Read row labels and values, not color alone. W is fixed in this example but learned in a real model.")}</p></header>
            <div className="self-attention-matrix-stack"><MatrixGrid values={head.q as number[][]} label={`Q head ${selectedHead} [4,2]`} rowLabels={rowLabels} columnLabels={headColumns} selectedRow={selectedQuery} tone="terra" /><MatrixGrid values={head.k as number[][]} label={`K head ${selectedHead} [4,2]`} rowLabels={rowLabels} columnLabels={headColumns} selectedRow={selectedQuery} tone="indigo" /><MatrixGrid values={head.v as number[][]} label={`V head ${selectedHead} [4,2]`} rowLabels={rowLabels} columnLabels={headColumns} selectedRow={selectedQuery} tone="forest" /></div>
            <button type="button" className="button button-secondary" onClick={() => recordInspection("projections")}>{t("고른 token의 Q/K/V 행 살펴보기", "Inspect the selected token's Q/K/V rows")}</button>
          </> : null}
          {trace && head && activeStage === "scores" ? <>
            <header><span>RAW QKᵀ → SCALED</span><strong>{t("가장 큰 key와 분포의 쏠림을 나눠서 보세요", "Separate top-key order from distribution saturation")}</strong><p>{t("같은 query 행을 ÷√d_h 전과 후로 비교합니다.", "Compare the same query row before and after division by sqrt(d_h).")}</p></header>
            <div className="self-attention-matrix-stack"><MatrixGrid values={head.rawScores as number[][]} label={`raw scores · head ${selectedHead}`} rowLabels={rowLabels} columnLabels={keyColumns} selectedRow={selectedQuery} tone="terra" formatValue={formatValue} /><MatrixGrid values={head.scaledScores as number[][]} label={`${trace.config.scaleScores ? "÷√d_h" : "unscaled"} · head ${selectedHead}`} rowLabels={rowLabels} columnLabels={keyColumns} selectedRow={selectedQuery} tone="indigo" formatValue={formatValue} /></div>
            <button type="button" className="button button-secondary" onClick={() => recordInspection("scores")}>{t("고른 행의 scaling 전후 score 비교", "Compare raw and scaled scores for the selected row")}</button>
          </> : null}
          {trace && head && activeStage === "mask" ? <>
            <header><span>MASKED LOGITS</span><strong>{t("막힌 칸은 0점이 되는 것이 아니라 Softmax 후보에서 빠집니다", "A blocked cell is excluded from softmax, not assigned a score of zero")}</strong><p>{t("causal 과제에서는 query 1 행의 미래 key 칸을 직접 누르세요.", "For the causal challenge, select a future-key cell in query row 1.")}</p></header>
            <div className="self-attention-masked-grid-wrap"><table className="self-attention-masked-grid"><caption>{t(`head ${selectedHead}의 mask 적용 score · 행=query, 열=key`, `head ${selectedHead} masked scores · rows=query, columns=key`)}</caption><thead><tr><th scope="col">q\k</th>{selfAttentionTokens.map((token, index) => <th scope="col" key={token}>k{index}</th>)}</tr></thead><tbody>{head.maskedScores.map((row, rowIndex) => <tr key={rowIndex}><th scope="row">q{rowIndex}</th>{row.map((value, columnIndex) => { const blocked = value === null; const pressed = selectedCell?.row === rowIndex && selectedCell.column === columnIndex; const target = targetCell?.row === rowIndex && targetCell.column === columnIndex; return <td key={columnIndex}><button type="button" className={[blocked ? "is-blocked" : "", target ? "matrix-cell-target" : ""].filter(Boolean).join(" ") || undefined} aria-pressed={pressed} aria-label={blocked ? t(`query ${rowIndex}의 미래 또는 padding key ${columnIndex} 차단`, `future or padding key ${columnIndex} blocked for query ${rowIndex}`) : t(`query ${rowIndex}, key ${columnIndex} scaled score ${formatValue(value)}`, `query ${rowIndex}, key ${columnIndex}, scaled score ${formatValue(value)}`)} onClick={() => recordInspection("mask", { row: rowIndex, column: columnIndex })}>{blocked ? t("차단", "blocked") : formatValue(value)}</button></td>; })}</tr>)}</tbody></table></div>
          </> : null}
          {trace && head && activeStage === "weights" ? <>
            <header><span>ROW SOFTMAX WEIGHTS</span><strong>{t("실제 query가 key마다 나눠 준 몫과 padding query 행을 함께 확인하세요", "Inspect active-query key mass and the inactive padding query together")}</strong><p>{t("padding 과제에서는 query 0, key 3의 weight를 직접 고르세요.", "For the padding challenge, select the weight at query 0, key 3.")}</p></header>
            <MatrixGrid values={head.weights as number[][]} label={`weights · head ${selectedHead}`} rowLabels={rowLabels} columnLabels={keyColumns} selectedRow={selectedQuery} selectedCell={selectedCell} targetCell={challengeId === "padding-key" ? targetCell : null} tone="indigo" formatValue={formatValue} onSelectCell={(row, column) => recordInspection("weights", { row, column })} />
            <div className="self-attention-stage-inspection">{t(`고른 query 행의 합: ${head.rowSums[selectedQuery].toFixed(6)} · padding query 행의 합: ${head.rowSums[3].toFixed(6)}`, `Selected query row sum: ${head.rowSums[selectedQuery].toFixed(6)} · padding query row sum: ${head.rowSums[3].toFixed(6)}`)}</div>
          </> : null}
          {trace && activeStage === "output" ? <>
            <header><span>HEAD CONTEXTS → CONCAT → OUTPUT</span><strong>{t("같은 token 행의 head feature를 이어 붙여 [T,4]를 유지합니다", "Concatenate head features for the same token row to preserve [T,4]")}</strong><p>{t("residual로 더할 수 있는 shape인지만 확인하고, residual, LayerNorm, FFN은 실행하지 않습니다.", "Verify only the residual-compatible shape; residual, LayerNorm, and FFN do not run here.")}</p></header>
            <div className="self-attention-matrix-stack"><MatrixGrid values={trace.heads[0].contexts as number[][]} label="head 0 context [4,2]" rowLabels={rowLabels} columnLabels={headColumns} selectedRow={selectedQuery} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.heads[1].contexts as number[][]} label="head 1 context [4,2]" rowLabels={rowLabels} columnLabels={headColumns} selectedRow={selectedQuery} tone="indigo" formatValue={formatValue} /><MatrixGrid values={trace.concatenated as number[][]} label="concat [4,4]" rowLabels={rowLabels} columnLabels={["h0d0", "h0d1", "h1d0", "h1d1"]} selectedRow={selectedQuery} tone="forest" formatValue={formatValue} /><MatrixGrid values={trace.attentionOutput as number[][]} label="attention output [4,4]" rowLabels={rowLabels} columnLabels={["o0", "o1", "o2", "o3"]} selectedRow={selectedQuery} tone="forest" formatValue={formatValue} /></div>
            <button type="button" className="button button-secondary" onClick={() => recordInspection("output")}>{t("고른 token의 두 head와 넘겨줄 [T,4] 살펴보기", "Inspect both heads and the [T,4] handoff for the selected token")}</button>
          </> : null}
        </div>

        <div className="self-attention-evidence" data-mastered={mastery.mastered ? "true" : "false"} role="status" aria-live="polite">
          <strong>{t("과제 진행 · 예측 → 실행 → 수치 확인", "CHALLENGE PROGRESS · prediction → run → numeric inspection")}</strong>
          {selfAttentionChallengeIds.map((id) => {
            const core = selfAttentionCoreChallengeIds.some((coreId) => coreId === id);
            const complete = mastery.completedChallengeIds.includes(id);
            return <span className={`${core ? "is-core" : "is-optional"}${complete ? " is-complete" : ""}`} key={id}>{complete ? "✓" : core ? "○" : t("선택", "Optional")} {challengeCopy[id].label}</span>;
          })}
        </div>
        {nextCore && mastery.completedChallengeIds.includes(challengeId) && (
          <button type="button" className="button button-secondary next-core-task" onClick={() => chooseChallenge(nextCore)}>
            {t("다음 필수 과제", "Next core task")} · {challengeCopy[nextCore].label}
          </button>
        )}
      </div>
    </InteractiveLab>
  );
}
