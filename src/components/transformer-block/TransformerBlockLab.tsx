import { useEffect, useMemo, useRef, useState } from "react";
import {
  TRANSFORMER_BLOCK_LAYER_NORM_EPSILON,
  emptyTransformerBlockLabEvidence,
  evaluateTransformerBlockLabMastery,
  gradeTransformerBlockChallenge,
  isValidTransformerBlockInspection,
  probePositionWiseFfnContract,
  runTransformerBlock,
  transformerBlockChallengeDefaults,
  transformerBlockChallengeIds,
  transformerBlockCoreChallengeIds,
  transformerBlockChallengeRequirements,
  transformerBlockTokens,
  type TransformerBlockChallengeId,
  type TransformerBlockConfig,
  type TransformerBlockInspectStage,
  type TransformerBlockLabEvidenceEvent,
  type TransformerBlockPrediction,
  type TransformerBlockTrace,
} from "../../features/transformer-block/transformer-block-model";
import { useLocale } from "../../features/localization/localization";
import { DirectChoice } from "../interactive/DirectChoice";
import { focusChoiceGroup } from "../interactive/DirectChoiceGroup";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { MatrixGrid } from "../interactive/MatrixGrid";
import { StepExplorer } from "../interactive/StepExplorer";
import { usePlayback } from "../../features/learning/usePlayback";
import { revealFigure } from "../../features/learning/revealFigure";
import { BlockFlow } from "./BlockFlow";
import "../interactive/figure-first.css";

type Feedback = { correct: boolean; title: string; message: string };
type SuccessfulAttempt = {
  attemptId: string;
  challengeId: TransformerBlockChallengeId;
  config: TransformerBlockConfig;
};

function configCopy(config: TransformerBlockConfig): TransformerBlockConfig {
  return { ...config };
}

function formatValue(value: number) {
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value) >= 10) return value.toFixed(2);
  return value.toFixed(3);
}

const firstChallenge = transformerBlockCoreChallengeIds[0];
const firstDefaults = transformerBlockChallengeDefaults[firstChallenge];
const firstStage = transformerBlockChallengeRequirements[firstChallenge].requiredInspection.stage;

export function TransformerBlockLab({ onCompletionChange }: { onCompletionChange: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [challengeId, setChallengeId] = useState<TransformerBlockChallengeId>(firstChallenge);
  const [configState, setConfigState] = useState(() => configCopy(firstDefaults));
  const [positionScaleInput, setPositionScaleInput] = useState(String(firstDefaults.positionScale));
  const [epsilonInput, setEpsilonInput] = useState(String(firstDefaults.layerNormEpsilon));
  const [prediction, setPrediction] = useState<TransformerBlockPrediction | "">("");
  const [trace, setTrace] = useState<TransformerBlockTrace | null>(null);
  const [activeStage, setActiveStage] = useState<TransformerBlockInspectStage>(firstStage);
  const [selectedCell, setSelectedCell] = useState<{ row: number; column: number } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [runtimeFailure, setRuntimeFailure] = useState(false);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [evidence, setEvidence] = useState(emptyTransformerBlockLabEvidence);
  const [successfulAttempt, setSuccessfulAttempt] = useState<SuccessfulAttempt | null>(null);
  const [exploring, setExploring] = useState(false);
  const { progress, play } = usePlayback(1800);
  const stageRef = useRef<HTMLElement>(null);
  const eventCounter = useRef(0);
  const attemptCounter = useRef(0);
  const predictionRef = useRef<HTMLDivElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const recoveryButtonRef = useRef<HTMLButtonElement>(null);

  const mastery = useMemo(() => evaluateTransformerBlockLabMastery(evidence), [evidence]);
  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => onCompletionChange(mastery.mastered), [mastery.mastered, onCompletionChange]);
  useEffect(() => {
    if (runtimeFailure) requestAnimationFrame(() => recoveryButtonRef.current?.focus());
  }, [runtimeFailure]);

  const challengeCopy = {
    "position-input": {
      label: t("1 · 위치 정보 입력", "1 · Position input"),
      prompt: t("같은 단어라도 문장 속 자리가 다를 수 있습니다. 그 위치를 나타내는 숫자 P를 어느 단계에서 더해야 할까요?", "The same word can occur in different places. When should you add the numbers P that describe its position?"),
      predictions: [
        ["position-omitted", t("causal mask만으로 충분해 P는 생략한다", "omit P because the causal mask is enough")],
        ["position-added-after-output", t("block 출력 뒤에 P를 더한다", "add P after the block output")],
        ["position-added-before-attention", t("첫 block 전 embedding에 P를 더한다", "add P to embeddings before the first block")],
      ],
    },
    layernorm: {
      label: t("2 · LayerNorm", "2 · Feature-axis LN"),
      prompt: t("한 행에는 단어 하나를 나타내는 숫자 네 개가 있습니다. 크기를 맞추는 정규화에는 어떤 평균을 쓸까요? ε는 0으로 나누는 일을 막는 작은 수입니다. 설정과 예측을 하나씩 고르세요.", "Each row holds four numbers for one word. Which numbers should you average to normalize a row? Epsilon is a small value that prevents division by zero. Choose both a setting and a prediction."),
      predictions: [
        ["token-axis-normalized", t("열마다 여러 단어를 모아 평균을 낸다", "average each column across words")],
        ["epsilon-unnecessary", t("분산이 0이 아니면 ε를 빼고 계산한다", "omit ε when the variance is nonzero")],
        ["feature-axis-centered-with-epsilon", t("단어마다 한 행의 평균을 구하고 분산에 ε를 더한다", "average each word’s row and add ε to its variance")],
      ],
    },
    "attention-residual": {
      label: t("3 · Attention 잔차 연결", "3 · Attention residual"),
      prompt: t("어텐션이 새로 모은 정보와 원래 입력을 모두 남기려 합니다. 새 결과에 무엇을 더해야 할까요?", "Keep both the original input and the information gathered by attention. What should you add to the new result?"),
      predictions: [
        ["attention-replaces-x0", t("Attention 출력이 x₀를 대신한다", "the attention output replaces x0")],
        ["norm1-is-residual-base", t("LN(x₀)에 Attention을 더한다", "add attention to LN(x0)")],
        ["attention-update-adds-to-x0", t("원래 x₀에 Attention을 더한다", "add attention to the original x0")],
      ],
    },
    "positionwise-ffn": {
      label: t("4 · 행별 FFN", "4 · Row-wise FFN"),
      prompt: t("FFN은 한 행의 숫자를 바꾸는 작은 신경망입니다. 모든 단어에 같은 계산 규칙을 쓰면 서로 다른 행의 값도 섞일까요?", "An FFN is a small network that transforms a row of numbers. If all words use the same rule, does it also mix values across rows?"),
      predictions: [
        ["one-ffn-per-position", t("위치마다 다른 FFN parameter를 쓴다", "use separate FFN parameters at every position")],
        ["ffn-mixes-token-rows", t("FFN이 token 행끼리 섞는다", "the FFN mixes token rows")],
        ["shared-rowwise-relu-permutation-equivariant", t("같은 ReLU MLP를 행마다 따로 적용한다", "apply one shared ReLU MLP independently to each row")],
      ],
    },
    "block-handoff": {
      label: t("5 · 다음 블록에 전달", "5 · Second skip · handoff"),
      prompt: t("두 번째 덧셈에서 이전 값과 FFN 결과를 합칩니다. 그 결과를 다음 블록에 건네면 행과 열의 수가 달라질까요?", "Combine the earlier values with the FFN result. Will the next block receive a different number of rows or columns?"),
      predictions: [
        ["ffn-output-replaces-stream", t("FFN 출력이 stream을 대신한다", "the FFN output replaces the stream")],
        ["token-axis-concatenates", t("FFN을 token 축으로 concat한다", "concatenate the FFN on the token axis")],
        ["second-skip-preserves-tokens-and-width", t("x₁+FFN으로 [T,d_model]을 유지한다", "use x1 plus FFN to keep [T,d_model]")],
      ],
    },
  } satisfies Record<TransformerBlockChallengeId, {
    label: string;
    prompt: string;
    predictions: Array<[TransformerBlockPrediction, string]>;
  }>;

  const misconceptionHints: Partial<Record<TransformerBlockPrediction, string>> = {
    "position-omitted": t("causal mask는 미래를 가릴 뿐, 절대 위치를 담은 vector를 만들지 않습니다. 이 예시에서는 첫 block 전에 E와 P를 더하세요.", "A causal mask only limits future visibility; it does not create an absolute position vector. Add E and P before the first block in this example."),
    "position-added-after-output": t("block 출력 뒤에 P를 더하면 Attention과 FFN이 위치를 읽지 못합니다. P는 첫 norm보다 앞, 입력에서 더해야 합니다.", "Adding P after the block keeps attention and the FFN from reading position. P belongs at the input, before the first normalization."),
    "token-axis-normalized": t("세로로 모으면 여러 단어가 섞입니다. 한 단어의 가로 네 칸으로 평균과 분산을 구한 뒤 예측을 다시 고르세요.", "LayerNorm does not group multiple tokens per feature. Compute mean and variance over d_model features within each token row."),
    "epsilon-unnecessary": t("값이 모두 같거나 분산이 아주 작은 행에서는, epsilon이 없으면 분모가 0에 가까워져 무한대나 NaN이 나올 수 있습니다. sqrt(variance+epsilon)을 쓰세요.", "A constant or tiny-variance row can produce a zero-like denominator and non-finite values without epsilon. Use sqrt(variance+epsilon)."),
    "attention-replaces-x0": t("Attention 출력이 stream을 대신하지 않습니다. branch의 결과를 원래 x₀의 같은 [T,d_model] 자리에 더하세요.", "Attention output does not replace the stream. Add the branch update to the original x0 at matching [T,d_model] coordinates."),
    "norm1-is-residual-base": t("LN(x₀)는 Attention branch의 입력이지 residual로 더할 기준이 아닙니다. skip path에는 정규화하기 전의 원래 x₀를 남기세요.", "LN(x0) is the attention-branch input, not the residual base. Preserve the original pre-normalization x0 on the skip path."),
    "one-ffn-per-position": t("위치마다 다른 MLP를 두지 않습니다. 모든 token 행이 같은 W₁,b₁,W₂,b₂를 써야 행 순서를 바꿔도 결과가 똑같이 따라 바뀝니다.", "Do not assign a different MLP to each position. Share W1, b1, W2, and b2 across every token row so row permutations produce matching results."),
    "ffn-mixes-token-rows": t("token을 섞는 것은 Attention의 일입니다. position-wise FFN은 같은 MLP로 행마다 feature만 따로 바꿉니다.", "Token mixing is attention's job. The position-wise FFN independently transforms features within each row using the same MLP."),
    "ffn-output-replaces-stream": t("두 번째 sublayer도 residual로 더합니다. FFN 출력으로 stream을 바꿔치기하지 말고 원래 x₁에 더하세요.", "The second sublayer is also a residual update. Add the FFN output to the original x1 instead of replacing the stream."),
    "token-axis-concatenates": t("residual은 token 축 concat이 아니라 같은 shape끼리 같은 자리를 더하는 것입니다. x₁과 FFN 출력을 [T,d_model] 그대로 더하세요.", "A residual is same-shaped element-wise addition, not token-axis concatenation. Add x1 and the FFN output while preserving [T,d_model]."),
  };

  const stages = [
    { id: "position-input", index: "01", label: t("E + P", "E + P") },
    { id: "norm1", index: "02", label: "LN(x₀)" },
    { id: "residual1", index: "03", label: "x₀ + MHA" },
    { id: "ffn", index: "04", label: "LN(x₁) → FFN" },
    { id: "output", index: "05", label: "x₁ + FFN" },
  ] satisfies Array<{ id: TransformerBlockInspectStage; index: string; label: string }>;

  const currentConfig = (): TransformerBlockConfig => ({
    ...configState,
    positionScale: Number(positionScaleInput),
    layerNormEpsilon: Number(epsilonInput),
  });

  /** Runs the current assembly without a prediction. Nothing seen this way is recorded as progress. */
  const showAssembly = (config: TransformerBlockConfig) => {
    try {
      setTrace(runTransformerBlock(config));
      setExploring(true);
      setRuntimeFailure(false);
    } catch {
      setTrace(null);
      setRuntimeFailure(true);
    }
    setSuccessfulAttempt(null);
    setSelectedCell(null);
    setFeedback(null);
  };

  const invalidateRun = () => {
    setExploring(false);
    setTrace(null);
    setSuccessfulAttempt(null);
    setSelectedCell(null);
    setFeedback(null);
    setRuntimeFailure(false);
  };

  const chooseChallenge = (next: TransformerBlockChallengeId) => {
    const defaults = configCopy(transformerBlockChallengeDefaults[next]);
    const inspection = transformerBlockChallengeRequirements[next].requiredInspection;
    setChallengeId(next);
    setConfigState(defaults);
    setPositionScaleInput(String(defaults.positionScale));
    setEpsilonInput(String(defaults.layerNormEpsilon));
    setPrediction("");
    setActiveStage(inspection.stage);
    invalidateRun();
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  };

  const updateConfig = (patch: Partial<TransformerBlockConfig>) => {
    setConfigState((current) => ({ ...current, ...patch }));
    if (exploring) showAssembly({ ...currentConfig(), ...patch });
    else invalidateRun();
  };

  const updatePositionScale = (next: string) => {
    setPositionScaleInput(next);
    if (exploring) showAssembly({ ...currentConfig(), positionScale: next.trim() === "" ? Number.NaN : Number(next) });
    else invalidateRun();
  };

  const togglePart = () => {
    if (challengeId === "position-input") updatePositionScale(Number(positionScaleInput) === 0 ? "1" : "0");
    else if (challengeId === "layernorm") updateConfig({ preNorm: !configState.preNorm });
    else if (challengeId === "attention-residual") updateConfig({ firstResidual: !configState.firstResidual });
    else if (challengeId === "positionwise-ffn") updateConfig({ sharedFfn: !configState.sharedFfn });
    else updateConfig({ secondResidual: !configState.secondResidual });
  };

  const choosePrediction = (next: TransformerBlockPrediction) => {
    if (next === prediction) return;
    setPrediction(next);
    invalidateRun();
  };

  const nextEventId = () => `tb-e${++eventCounter.current}`;

  const runChallenge = () => {
    if (!prediction) return;
    const config = currentConfig();
    try {
      const nextTrace = runTransformerBlock(config);
      const grade = gradeTransformerBlockChallenge(challengeId, prediction, config);
      const attemptId = `tb-a${++attemptCounter.current}`;
      const frozenConfig = Object.freeze({ ...config });
      const base = { attemptId, challengeId, config: frozenConfig };
      const events: TransformerBlockLabEvidenceEvent[] = [
        { ...base, eventId: nextEventId(), kind: "prediction", prediction },
        { ...base, eventId: nextEventId(), kind: "run" },
      ];
      setEvidence((current) => ({ events: Object.freeze([...current.events, ...events]) }));
      setTrace(nextTrace);
      setExploring(false);
      play();
      revealFigure(stageRef.current);
      setRuntimeFailure(false);
      setSuccessfulAttempt(grade.correct ? { attemptId, challengeId, config: frozenConfig } : null);
      const configHint = config.positionScale !== 1
        ? t("위치 배율을 1로 되돌려 E+P를 실행하세요.", "Restore position scale to 1 and execute E+P.")
        : !config.preNorm
          ? t("지금은 정규화를 건너뜁니다. ‘먼저 정규화’를 고르고 다시 조립해 보세요.", "Choose “Normalize first” to normalize each row before each sublayer. Then assemble again.")
          : !config.firstResidual
            ? t("Attention 출력을 원래 x₀에 더하는 첫 residual을 켜세요.", "Enable the first residual that adds attention to the original x0.")
            : !config.sharedFfn
              ? t("모든 token 행이 같은 FFN parameter를 쓰게 하세요.", "Make every token row share the same FFN parameters.")
              : !config.secondResidual
                ? t("FFN 출력을 x₁에 더하는 두 번째 residual을 켜세요.", "Enable the second residual that adds the FFN output to x1.")
                : config.layerNormEpsilon !== TRANSFORMER_BLOCK_LAYER_NORM_EPSILON
                  ? t("LayerNorm epsilon을 0.00001로 되돌리세요.", "Restore LayerNorm epsilon to 0.00001.")
                  : t("예측과 선택한 block 규칙을 다시 점검하세요.", "Recheck the prediction and selected block rule.");
      const required = transformerBlockChallengeRequirements[challengeId].requiredInspection;
      setActiveStage(required.stage);
      setSelectedCell({ row: required.tokenIndex, column: required.featureIndex });
      setFeedback(grade.correct ? {
        correct: true,
        title: t("예측과 실행 규칙이 맞았습니다", "Prediction and executed rule match"),
        message: t(`이제 token ${required.tokenIndex}, feature ${required.featureIndex}의 ${required.stage} 수치를 직접 눌러 증거를 기록하세요.`, `Now select token ${required.tokenIndex}, feature ${required.featureIndex} in ${required.stage} to record the check.`),
      } : {
        correct: false,
        title: grade.predictionCorrect ? t("예측은 맞았습니다. 조립 설정을 확인하세요", "Your prediction is correct. Check the assembly settings") : t("예측과 실행 결과가 다릅니다", "The prediction differs from the executed result"),
        message: grade.predictionCorrect ? configHint : misconceptionHints[prediction] ?? configHint,
      });
      requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
    } catch {
      setTrace(null);
      setSuccessfulAttempt(null);
      setRuntimeFailure(true);
      setFeedback(null);
    }
  };

  const recordInspection = (stage: TransformerBlockInspectStage, row: number, column: number) => {
    setSelectedCell({ row, column });
    if (!successfulAttempt || successfulAttempt.challengeId !== challengeId) {
      setFeedback({
        correct: false,
        title: t("먼저 예측과 조립 실행을 완료하세요", "Complete the prediction and assembly run first"),
        message: t("정답 설정으로 block을 실행한 뒤 요구된 matrix cell을 직접 선택할 수 있습니다.", "Run the block with the correct setup before selecting the required matrix cell."),
      });
      return;
    }
    const inspection = { stage, tokenIndex: row, featureIndex: column };
    if (!isValidTransformerBlockInspection(challengeId, successfulAttempt.config, inspection)) {
      const required = transformerBlockChallengeRequirements[challengeId].requiredInspection;
      setFeedback({
        correct: false,
        title: t("아직 이 과제에서 볼 수치가 아닙니다", "These are not the numbers this challenge needs yet"),
        message: t(`${required.stage}에서 token ${required.tokenIndex}, feature ${required.featureIndex} 칸을 골라 조건을 확인하세요.`, `Select token ${required.tokenIndex}, feature ${required.featureIndex} in ${required.stage} to inspect the required condition.`),
      });
      return;
    }
    const event: TransformerBlockLabEvidenceEvent = {
      eventId: nextEventId(),
      attemptId: successfulAttempt.attemptId,
      challengeId,
      config: Object.freeze({ ...successfulAttempt.config }),
      kind: "inspect",
      ...inspection,
    };
    setEvidence((current) => ({ events: Object.freeze([...current.events, event]) }));
    setSuccessfulAttempt(null);
    revealFigure(stageRef.current);
    setFeedback({
      correct: true,
      title: t("수치 관찰 증거를 기록했습니다", "Numeric inspection recorded"),
      message: t("다음 과제로 넘어가 block의 다른 부분을 예측하고 고치세요.", "Move to the next challenge to predict and fix another part of the block."),
    });
  };

  const resetCurrent = () => chooseChallenge(challengeId);

  const resetAll = () => {
    const defaults = firstDefaults;
    eventCounter.current = 0;
    attemptCounter.current = 0;
    setEvidence(emptyTransformerBlockLabEvidence);
    setChallengeId(firstChallenge);
    setConfigState(configCopy(defaults));
    setPositionScaleInput(String(defaults.positionScale));
    setEpsilonInput(String(defaults.layerNormEpsilon));
    setPrediction("");
    setTrace(null);
    setActiveStage(firstStage);
    setSelectedCell(null);
    setFeedback(null);
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
    requestAnimationFrame(() => resetButtonRef.current?.focus());
  };

  const recoverRuntime = () => {
    const defaults = transformerBlockChallengeDefaults[challengeId];
    setConfigState(configCopy(defaults));
    setPositionScaleInput(String(defaults.positionScale));
    setEpsilonInput(String(defaults.layerNormEpsilon));
    setPrediction("");
    setTrace(null);
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  };

  const rowLabels = [...transformerBlockTokens];
  const featureLabels = ["d0", "d1", "d2", "d3"];
  const hiddenLabels = ["h0", "h1", "h2", "h3", "h4", "h5"];
  const ffnContract = trace ? probePositionWiseFfnContract(trace.config) : null;
  const attentionInputLabel = trace?.config.preNorm ? "LN(x₀)" : t("x₀ · LN 우회", "x₀ · LN bypassed");
  const ffnInputLabel = trace?.config.preNorm ? "LN(x₁)" : t("x₁ · LN 우회", "x₁ · LN bypassed");
  const firstResidualEquation = trace?.config.firstResidual
    ? `x₀ + MHA(${attentionInputLabel})`
    : t(`MHA(${attentionInputLabel})가 x₀를 교체`, `MHA(${attentionInputLabel}) replaces x₀`);
  const secondResidualEquation = trace?.config.secondResidual
    ? `x₁ + FFN(${ffnInputLabel})`
    : t(`FFN(${ffnInputLabel})이 x₁을 교체`, `FFN(${ffnInputLabel}) replaces x₁`);

  const { row, column } = selectedCell ?? { row: 2, column: 0 };
  const targetGrid = (
    values: readonly (readonly number[])[],
    label: string,
    stage: TransformerBlockInspectStage,
    tone: "forest" | "indigo" | "terra" = "indigo",
  ) => {
    const required = transformerBlockChallengeRequirements[challengeId].requiredInspection;
    const targetCell = successfulAttempt?.challengeId === challengeId && required.stage === stage
      ? { row: required.tokenIndex, column: required.featureIndex }
      : null;
    return <MatrixGrid
      values={values as number[][]}
      label={label}
      rowLabels={rowLabels}
      columnLabels={featureLabels}
      selectedCell={selectedCell}
      targetCell={targetCell}
      tone={tone}
      formatValue={formatValue}
      onSelectCell={(row, column) => recordInspection(stage, row, column)}
    />;
  };

  return (
    <InteractiveLab
      kicker={t("CORE LAB · 핵심 3 + 선택 2 · PREDICT → CONFIGURE → ASSEMBLE → INSPECT", "CORE LAB · 3 CORE + 2 OPTIONAL · PREDICT → CONFIGURE → ASSEMBLE → INSPECT")}
      title={t("한 행을 정규화하고 블록을 조립하세요", "Normalize a row and build a block")}
      description={t("② LayerNorm, ④ 행별 FFN, ⑤ 다음 블록에 전달을 마치면 통과합니다. ①과 ③은 선택 복습입니다.", "Complete the three core challenges: LayerNorm, FFN, and block handoff. The other two are optional.")}
      className="transformer-block-workbench figure-first"
      resetAction={<button ref={resetButtonRef} type="button" className="button button-ghost" aria-label={t("실습 전체 초기화 · Transformer block 실습 전체 초기화", "Reset entire lab · Reset the entire Transformer block lab")} onClick={resetAll}>{t("실습 전체 초기화", "Reset entire lab")}</button>}
    >
      <div data-interactive-ready={interactiveReady ? "true" : "false"}>
        <div className="transformer-block-preset-row" role="group" aria-label={t("Transformer block challenge preset", "Transformer block challenges")}>
          <span>{t("과제 선택", "Choose a task")}</span>
          {transformerBlockChallengeIds.map((id) => {
            const core = transformerBlockCoreChallengeIds.some((coreId) => coreId === id);
            return <button type="button" data-transformer-block-preset={id} data-core-challenge={core ? "true" : "false"} aria-pressed={challengeId === id} onClick={() => chooseChallenge(id)} key={id}>{core ? t("핵심", "Core") : t("선택", "Optional")} · {challengeCopy[id].label}</button>;
          })}
        </div>

        <figure className="ff-stage" ref={stageRef}>
          <BlockFlow challengeId={challengeId} config={currentConfig()} trace={trace} progress={progress} row={row}
            predictions={challengeCopy[challengeId].predictions.map(([value]) => value)} prediction={prediction}
            onPredict={choosePrediction} onToggle={togglePart}
            correct={trace && !exploring && prediction ? gradeTransformerBlockChallenge(challengeId, prediction, trace.config).predictionCorrect : null} />
          <figcaption>
        <div className={`transformer-block-live-feedback ff-verdict${feedback ? feedback.correct ? " is-correct" : " is-incorrect" : ""}`} data-tone={feedback ? feedback.correct ? "correct" : "error" : "idle"} role="status" aria-live="polite" aria-atomic="true">
          <strong>{feedback?.title ?? (exploring ? t("바로 보기", "Just showing") : prediction ? t("예측을 골랐습니다", "Prediction selected") : t("먼저 결과를 예상해 보세요", "Make a prediction first"))}</strong>
          <span>{feedback?.message ?? (exploring
            ? t("강조한 부분을 눌러 켜고 끄면 숫자가 바로 바뀝니다. 완료 기록은 예측하고 실행했을 때만 남습니다.", "Tap the highlighted part to switch it on or off and the numbers follow. Progress is recorded only when you predict and run.")
            : prediction
            ? t("실행한 뒤 예측과 결과를 비교하세요. 맞으면 안내된 수치를 직접 확인해야 과제가 완료됩니다.", "Run the model and compare the result with your prediction. If they match, inspect the requested value to finish the task.")
            : t("그림에서 강조한 부분이 이번 과제입니다. 아래 세 그림 중 하나로 예측하면 실행 버튼이 켜집니다.", "The highlighted part is this task. Predict with one of the three drawings to enable the run button."))}</span>
        </div>
          </figcaption>
        </figure>

        <div className="transformer-block-control-panel">
          <p className="challenge-control-summary">{challengeCopy[challengeId].prompt}</p>
          {challengeId === "position-input" ? <label><span>{t("position scale · reference 1", "Position scale · reference 1")}</span><input aria-label={t("Transformer block position scale", "Transformer block position scale")} type="number" inputMode="decimal" min="0" max="2" step="0.25" value={positionScaleInput} onChange={(event) => updatePositionScale(event.currentTarget.value)} /></label> : null}
          {challengeId === "layernorm" ? <DirectChoice compact label={t("먼저 정규화할지 선택하세요", "Choose whether to normalize first")} value={configState.preNorm ? 1 : 0} options={[{ value: 0, label: t("정규화 건너뛰기", "bypass normalization") }, { value: 1, label: t("먼저 정규화", "Normalize first") }]} onChange={(value) => updateConfig({ preNorm: value === 1 })} /> : null}
          {challengeId === "attention-residual" ? <DirectChoice compact label={t("Transformer block 첫 residual", "Transformer block first residual")} value={configState.firstResidual ? 1 : 0} options={[{ value: 0, label: t("x₀를 대신함", "replace x0") }, { value: 1, label: "x₀ + MHA" }]} onChange={(value) => updateConfig({ firstResidual: value === 1 })} /> : null}
          {challengeId === "positionwise-ffn" ? <DirectChoice compact label={t("Transformer block FFN 공유", "Transformer block FFN sharing")} value={configState.sharedFfn ? 1 : 0} options={[{ value: 0, label: t("위치마다 따로", "separate per position") }, { value: 1, label: t("모든 행이 함께 씀", "shared by every row") }]} onChange={(value) => updateConfig({ sharedFfn: value === 1 })} /> : null}
          {challengeId === "block-handoff" ? <DirectChoice compact label={t("Transformer block 두 번째 residual", "Transformer block second residual")} value={configState.secondResidual ? 1 : 0} options={[{ value: 0, label: t("x₁을 대신함", "replace x1") }, { value: 1, label: "x₁ + FFN" }]} onChange={(value) => updateConfig({ secondResidual: value === 1 })} /> : null}
          <details className="challenge-advanced-settings">
            <summary>{t("고급 수치 설정", "Advanced numeric settings")}</summary>
            <div><label><span>LayerNorm epsilon</span><input aria-label={t("Transformer block LayerNorm epsilon", "Transformer block LayerNorm epsilon")} type="number" inputMode="decimal" min="0" max="0.01" step="0.00001" value={epsilonInput} onChange={(event) => { setEpsilonInput(event.currentTarget.value); invalidateRun(); }} /></label></div>
          </details>
          <DirectChoice className="direct-choice-prediction" groupRef={predictionRef} label={t("실행 전 예측", "Prediction before running")} ariaLabel={t("Transformer block 과제 예측", "Transformer block challenge prediction")} value={prediction} options={challengeCopy[challengeId].predictions.map(([value, label]) => ({ value, label }))} onChange={(value) => choosePrediction(value as TransformerBlockPrediction)} />
          <div className="transformer-block-run-actions">
            <button type="button" className="button button-primary" disabled={!prediction} aria-label={t("예측 고정 · block 조립 · Transformer block 조립 실행", "Lock prediction · assemble block · Assemble and run the Transformer block")} onClick={runChallenge}>{t("예측 고정 · block 조립", "Lock prediction · assemble block")}</button>
            <button type="button" className="button button-secondary" aria-pressed={exploring} onClick={() => showAssembly(currentConfig())}>{t("바로 보기", "Just show me")}</button>
            <button type="button" className="button button-secondary" aria-label={t("현재 설정 초기화 · 현재 Transformer block 과제 초기화", "Reset current setup · Reset the current Transformer block challenge")} onClick={resetCurrent}>{t("현재 설정 초기화", "Reset current setup")}</button>
          </div>
        </div>

        {runtimeFailure ? <div className="transformer-block-runtime-fallback" role="alert"><strong>{t("브라우저에서 Transformer block을 계산하지 못했습니다", "The Transformer block failed to compute in the browser")}</strong><p>{t("위치 배율, epsilon, 또는 계산한 값이 유한한 범위를 벗어났습니다. 이미 기록한 완료 증거는 그대로 두고 이 과제의 시작 설정으로 되돌릴 수 있습니다.", "The position scale, epsilon, or a value computed from them is no longer finite. Your completed work is kept, and you can return to this challenge's starting setup.")}</p><button ref={recoveryButtonRef} type="button" className="button button-secondary" onClick={recoverRuntime}>{t("이 과제의 시작 설정으로 되돌리기", "Return to this challenge's starting setup")}</button></div> : null}

        <StepExplorer stages={stages} activeStage={activeStage} onStageChange={(stage) => { setActiveStage(stage); setSelectedCell(null); }} ariaLabel={t("Transformer block 계산 단계", "Transformer block computation stages")} panelId="transformer-block-stage-panel" />

        <div className="transformer-block-stage-panel" id="transformer-block-stage-panel">
          {!trace ? <header><span>{activeStage.toUpperCase()}</span><strong>{t("아직 조립해 실행한 결과가 없습니다", "No assembly trace yet")}</strong><p>{t("예측을 고르고 block을 실행하면 이 단계의 행렬과 조건이 나타납니다.", "Choose a prediction and run the block to reveal this stage's matrices and conditions.")}</p></header> : null}
          {trace && activeStage === "position-input" ? <>
            <header><span>EMBEDDING + SCALED SINUSOIDAL POSITION</span><strong>{t(`token 1, feature 0에서 실제로 계산된 E + ${trace.config.positionScale}·P = x₀를 확인하세요`, `Inspect the executed E plus ${trace.config.positionScale} times P equals x0 at token 1, feature 0`)}</strong><p>{t("배율 1로 올바르게 실행한 뒤 x₀의 목표 칸을 눌러야 증거가 기록됩니다.", "The check is recorded only when you select the x0 target cell after a correct run at scale 1.")}</p></header>
            <div className="transformer-block-matrix-stack"><MatrixGrid values={trace.tokenEmbeddings as number[][]} label="token embeddings E [4,4]" rowLabels={rowLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.scaledPositionSignal as number[][]} label={`position signal ${trace.config.positionScale}·P [4,4]`} rowLabels={rowLabels} columnLabels={featureLabels} tone="forest" formatValue={formatValue} />{targetGrid(trace.x0, trace.config.positionScale === 1 ? "target x₀ = E + P [4,4]" : `executed x₀ = E + ${trace.config.positionScale}·P [4,4]`, "position-input")}</div>
          </> : null}
          {trace && activeStage === "norm1" ? <>
            <header><span>{trace.config.preNorm ? "FEATURE-AXIS LAYERNORM APPLIED" : "LAYERNORM BYPASSED IN EXECUTED BRANCH"}</span><strong>{trace.config.preNorm ? t("token 1 행의 feature 통계와 d2 값을 살펴보세요", "Inspect token 1's feature-row statistics and d2 value") : t("실행된 Attention 입력은 정규화되지 않은 x₀입니다", "The executed attention input is the unnormalized x0")}</strong><p>{trace.config.preNorm ? t("예시 γ=1, β=0이며 variance 규칙은 σ²/(σ²+ε)입니다.", "The example uses gamma=1 and beta=0; the variance rule is sigma squared divided by sigma squared plus epsilon.") : t("reference LN trace가 계산되어도 branch가 우회했으므로 Attention은 x₀를 직접 읽습니다.", "A reference LN trace is still computed, but the bypassed branch makes attention read x0 directly.")}</p></header>
            <div className="transformer-block-matrix-stack"><MatrixGrid values={trace.x0 as number[][]} label="x₀ before LN [4,4]" rowLabels={rowLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} />{targetGrid(trace.attention.input, trace.config.preNorm ? "target LN(x₀) [4,4]" : "executed Attention input x₀ · LN bypassed [4,4]", "norm1")}</div>
            {trace.config.preNorm
              ? <div className="transformer-block-stat-grid">{trace.norm1.rows.slice(0, 3).map((row) => <span key={row.tokenIndex}><strong>token {row.tokenIndex}</strong> μ={formatValue(row.outputMean)} · var={formatValue(row.outputVariance)}</span>)}</div>
              : <div className="transformer-block-stat-grid"><span><strong>{t("참고용 LN 통계 · 이번 실행에는 쓰이지 않음", "REFERENCE LN STATS · NOT APPLIED")}</strong>{t("branch가 x₀를 직접 읽으므로, 이번 실행에서 Attention에 들어간 값의 통계가 아닙니다.", "The branch reads x0 directly, so these are not the statistics of this execution's attention input.")}</span></div>}
          </> : null}
          {trace && activeStage === "residual1" ? <>
            <header><span>EXECUTED ATTENTION BRANCH + FIRST SKIP</span><strong>{firstResidualEquation}</strong><p>{trace.config.firstResidual ? t(`Attention은 ${attentionInputLabel}을 입력으로 실행되고, residual로 더하는 기준은 원래 x₀입니다.`, `Attention runs on ${attentionInputLabel}, and the residual base is the original x0.`) : t("첫 skip이 꺼져 Attention 출력이 x₀를 대신했습니다.", "With the first skip disabled, attention output replaced x0.")}</p></header>
            <div className="transformer-block-matrix-stack"><MatrixGrid values={trace.x0 as number[][]} label={trace.config.firstResidual ? "residual base x₀ [4,4]" : "discarded x₀ · first skip off [4,4]"} rowLabels={rowLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.attention.output as number[][]} label={`MHA(${attentionInputLabel}) [4,4]`} rowLabels={rowLabels} columnLabels={featureLabels} tone="forest" formatValue={formatValue} />{targetGrid(trace.residual1, "target x₁ [4,4]", "residual1")}</div>
          </> : null}
          {trace && activeStage === "ffn" ? <>
            <header><span>{trace.config.sharedFfn ? "SHARED POSITION-WISE RELU FFN" : "POSITION-SPECIFIC RELU FFN · BROKEN SHARING"}</span><strong>{t("token 2, d1에서 계산된 FFN 출력과 행끼리의 독립을 살펴보세요", "Inspect the executed FFN output at token 2, d1 and row independence")}</strong><p>{trace.config.sharedFfn ? t(`[4,4]→[4,6]→[4,4]이고, 모든 행이 같은 parameter 0번을 씁니다. 입력은 ${ffnInputLabel}입니다.`, `[4,4] to [4,6] to [4,4] uses parameter set 0 for every row. Its input is ${ffnInputLabel}.`) : t(`position마다 다른 parameter set을 사용한 결함 실행입니다. 입력은 ${ffnInputLabel}입니다.`, `This broken execution uses a different parameter set per position. Its input is ${ffnInputLabel}.`)}</p></header>
            <p className="lab-term-help">{t(
              "한 단어의 행을 가로로 읽어 보세요. 숫자 4개가 중간에 6개로 늘었다가 다시 4개로 줄어듭니다. 그래야 원래 행과 같은 자리끼리 더할 수 있습니다.",
              "Follow one word across a row. Its four numbers expand to six, then return to four so each value can be added to its original counterpart.",
            )}</p>
            <div className="transformer-block-matrix-stack"><MatrixGrid values={trace.ffn.input as number[][]} label={`${ffnInputLabel} · executed FFN input [4,4]`} rowLabels={rowLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.ffn.hidden as number[][]} label="ReLU hidden [4,6]" rowLabels={rowLabels} columnLabels={hiddenLabels} tone="forest" formatValue={formatValue} />{targetGrid(trace.ffn.output, "target FFN output [4,4]", "ffn")}</div>
            <div className="transformer-block-stat-grid"><span><strong>{t("순열 오차", "Permutation error")}</strong>{formatValue(ffnContract?.permutationError ?? 0)}</span><span><strong>{t("다른 행으로 새어 나간 값", "Other-row leak")}</strong>{formatValue(ffnContract?.isolationLeak ?? 0)}</span></div>
          </> : null}
          {trace && activeStage === "output" ? <>
            <header><span>EXECUTED SECOND SKIP + BLOCK HANDOFF</span><strong>{secondResidualEquation}</strong><p>{trace.config.secondResidual ? t("이 hidden state는 logits가 아니며, 다음 block이나 final norm으로 갑니다.", "This hidden state is not logits; it goes to the next block or final normalization.") : t("두 번째 skip이 꺼져 FFN 출력이 x₁을 대신한, 잘못된 state입니다.", "With the second skip disabled, the FFN output replaced x1, producing a broken state.")}</p></header>
            <div className="transformer-block-matrix-stack"><MatrixGrid values={trace.residual1 as number[][]} label={trace.config.secondResidual ? "residual base x₁ [4,4]" : "discarded x₁ · second skip off [4,4]"} rowLabels={rowLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.ffn.output as number[][]} label={`FFN(${ffnInputLabel}) [4,4]`} rowLabels={rowLabels} columnLabels={featureLabels} tone="forest" formatValue={formatValue} />{targetGrid(trace.output, "target block output y [4,4]", "output")}</div>
            <div className="block-cell-sum lab-term-help" aria-live="polite">
              <strong>{rowLabels[row]} · {featureLabels[column]}</strong>
              {trace.config.secondResidual ? (
                <>
                  <p>{t("원래 값 + 행별 변환 결과 ≈ 다음 블록으로 넘길 값", "Original + row update ≈ value sent to the next block")}</p>
                  <code>{formatValue(trace.residual1[row][column])} + ({formatValue(trace.ffn.output[row][column])}) ≈ {formatValue(trace.output[row][column])}</code>
                </>
              ) : (
                <p>{t(
                  `덧셈이 꺼져 원래 값 ${formatValue(trace.residual1[row][column])}이 빠졌습니다. 변환 결과 ${formatValue(trace.output[row][column])}만 전달됩니다.`,
                  `Addition is off, so the original value ${formatValue(trace.residual1[row][column])} drops out. Only the update ${formatValue(trace.output[row][column])} passes through.`,
                )}</p>
              )}
              <small>{t("표시한 값은 반올림했습니다. 바로 위 표에서 다른 칸을 눌러 비교해 보세요.", "Values are rounded. Select another cell in the grid above to compare.")}</small>
            </div>
            <div className="transformer-block-handoff-note"><strong>[{trace.handoff.outputShape.join(",")}]</strong><span>{t("token 축 그대로 · model 폭 그대로 · 다음: mini-transformer", "token axis preserved · model width preserved · next: mini-transformer")}</span></div>
          </> : null}
        </div>

        <div className="transformer-block-evidence" data-mastered={mastery.mastered ? "true" : "false"} role="status" aria-live="polite">
          <strong>CHALLENGE PROGRESS · PREDICTION → ASSEMBLY → NUMERIC CELL</strong>
          {transformerBlockChallengeIds.map((id) => {
            const core = transformerBlockCoreChallengeIds.some((coreId) => coreId === id);
            const complete = mastery.completedChallengeIds.includes(id);
            return <span className={`${core ? "is-core" : "is-optional"}${complete ? " is-complete" : ""}`} key={id}>{complete ? "✓" : core ? "○" : t("선택", "Optional")} {challengeCopy[id].label}</span>;
          })}
        </div>
      </div>
    </InteractiveLab>
  );
}
