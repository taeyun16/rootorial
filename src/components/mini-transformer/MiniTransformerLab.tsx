import { useEffect, useMemo, useRef, useState } from "react";
import {
  MINI_TRANSFORMER_DEFAULT_MAX_NEW_TOKENS,
  MINI_TRANSFORMER_LAB_PROMPT,
  MINI_TRANSFORMER_TRAINING_TEXT,
  emptyMiniTransformerLabEvidence,
  evaluateMiniTransformerLabMastery,
  generateMiniTransformer,
  gradeMiniTransformerChallenge,
  isValidMiniTransformerInspection,
  miniTransformerChallengeDefaults,
  miniTransformerChallengeIds,
  miniTransformerCoreChallengeIds,
  miniTransformerChallengeRequirements,
  miniTransformerVocabulary,
  runMiniTransformer,
  runMiniTransformerLmHeadUpdate,
  type MiniTransformerChallengeId,
  type MiniTransformerConfig,
  type MiniTransformerForwardTrace,
  type MiniTransformerGenerationTrace,
  type MiniTransformerInspectStage,
  type MiniTransformerLabEvidenceEvent,
  type MiniTransformerLmHeadUpdateTrace,
  type MiniTransformerPrediction,
} from "../../features/mini-transformer/mini-transformer-model";
import { useLocale } from "../../features/localization/localization";
import { DirectChoice } from "../interactive/DirectChoice";
import { focusChoiceGroup } from "../interactive/DirectChoiceGroup";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { MatrixGrid } from "../interactive/MatrixGrid";
import { StepExplorer } from "../interactive/StepExplorer";

type Feedback = { correct: boolean; title: string; message: string };
type SuccessfulAttempt = {
  attemptId: string;
  challengeId: MiniTransformerChallengeId;
  config: MiniTransformerConfig;
};

function copyConfig(config: MiniTransformerConfig): MiniTransformerConfig {
  return { ...config };
}

function formatValue(value: number) {
  if (Math.abs(value) >= 10) return value.toFixed(2);
  if (Math.abs(value) < 0.001 && value !== 0) return value.toExponential(2);
  return value.toFixed(3);
}

const firstChallenge = miniTransformerCoreChallengeIds[0];
const firstDefaults = miniTransformerChallengeDefaults[firstChallenge];

export function MiniTransformerLab({ onCompletionChange }: { onCompletionChange: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [challengeId, setChallengeId] = useState<MiniTransformerChallengeId>(firstChallenge);
  const [configState, setConfigState] = useState(() => copyConfig(firstDefaults));
  const [positionScaleInput, setPositionScaleInput] = useState(String(firstDefaults.positionScale));
  const [prediction, setPrediction] = useState<MiniTransformerPrediction | "">("");
  const [trace, setTrace] = useState<MiniTransformerForwardTrace | null>(null);
  const [training, setTraining] = useState<MiniTransformerLmHeadUpdateTrace | null>(null);
  const [generation, setGeneration] = useState<MiniTransformerGenerationTrace | null>(null);
  const [activeStage, setActiveStage] = useState<MiniTransformerInspectStage>(firstChallenge);
  const [selectedCell, setSelectedCell] = useState<{ row: number; column: number } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [runtimeFailure, setRuntimeFailure] = useState(false);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [evidence, setEvidence] = useState(emptyMiniTransformerLabEvidence);
  const [successfulAttempt, setSuccessfulAttempt] = useState<SuccessfulAttempt | null>(null);
  const eventCounter = useRef(0);
  const attemptCounter = useRef(0);
  const predictionRef = useRef<HTMLDivElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const recoveryButtonRef = useRef<HTMLButtonElement>(null);

  const mastery = useMemo(() => evaluateMiniTransformerLabMastery(evidence), [evidence]);
  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => onCompletionChange(mastery.mastered), [mastery.mastered, onCompletionChange]);
  useEffect(() => {
    if (runtimeFailure) requestAnimationFrame(() => recoveryButtonRef.current?.focus());
  }, [runtimeFailure]);

  const challengeCopy = {
    tokenize: {
      label: t("1 · 토큰 분리와 시작 표시", "1 · Tokenize + BOS"),
      prompt: t("문장 맨 앞을 알리는 표시가 BOS입니다. ‘the cat’을 번호로 바꿀 때 첫 칸에는 무엇이 와야 할까요?", "BOS marks the start of a sentence. When you turn “the cat” into numbers, what should come first?"),
      predictions: [
        ["characters-without-vocabulary", t("문자 코드값(codepoint)을 token ID로 쓴다", "use character codepoints as token IDs")],
        ["prompt-only-no-bos", t("prompt token만 쓰고 BOS는 생략한다", "use prompt tokens and omit BOS")],
        ["bos-and-vocabulary-ids", t("고정 vocab의 ID 앞에 BOS를 둔다", "place BOS before fixed-vocabulary IDs")],
      ],
    },
    "embed-position": {
      label: t("2 · 임베딩과 위치", "2 · Embedding + position"),
      prompt: t("단어 표에서 꺼낸 숫자에 위치 정보를 더합니다. 단어를 하나 더 만들 때 이미 읽은 단어의 위치도 바뀔까요?", "Add position information to the word vectors. Does an earlier word change position when you append a new word?"),
      predictions: [
        ["position-after-logits", t("vocab logits 뒤에 position을 더한다", "add position after vocabulary logits")],
        ["position-every-generation-step", t("생성 step마다 이전 prefix 행에도 position을 다시 더한다", "accumulate position again on old prefix rows at every decoding step")],
        ["embedding-plus-position-once", t("첫 block 입력에서 embedding+position을 한 번 만든다", "form embedding plus position once at the first block input")],
      ],
    },
    "causal-block": {
      label: t("3 · 인과 블록", "3 · Causal block"),
      prompt: t("시작 표시 〈bos〉에서 첫 단어를 예측합니다. 정답인 ‘the’가 보이면 어떻게 될까요? 읽을 범위를 정하고 실행 후 0행 1열을 확인하세요.", "Predict the first word from <bos>. What happens if the model can already see the answer, “the”? Choose how far to read and inspect row 0, column 1 after running."),
      predictions: [
        ["future-token-mixing", t("학습 중에는 정답인 다음 단어까지 미리 읽어도 된다", "attention may read future tokens during training")],
        ["block-outputs-vocab-directly", t("블록을 지나면 각 행이 단어별 확률로 바뀐다", "the block turns each row into word probabilities")],
        ["causal-prefix-preserves-shape", t("현재 단어까지만 읽고 행과 열의 수는 유지한다", "read through the current word and keep the same row and column counts")],
      ],
    },
    "vocab-projection": {
      label: t("4 · 어휘 점수와 손실 계산", "4 · Logits + loss + update"),
      prompt: t("‘the cat’ 다음에 올 후보가 여덟 개입니다. 한 번의 예측에서 어떤 숫자들을 더해야 확률의 합이 1이 될까요?", "There are eight candidates for the next word after “the cat”. Which numbers should add up to one for a single prediction?"),
      predictions: [
        ["softmax-over-sequence", t("token sequence 축으로 Softmax한다", "apply softmax over the token sequence axis")],
        ["argmax-before-projection", t("hidden state에서 먼저 argmax하고 projection한다", "take argmax on hidden state before projection")],
        ["last-hidden-to-vocab-row-softmax", t("마지막 hidden을 [T,V]로 projection하고 행마다 vocab 축으로 Softmax한다", "project final hidden to [T,V] and apply vocabulary softmax per row")],
      ],
    },
    "autoregressive-decode": {
      label: t("5 · 토큰 생성", "5 · Autoregressive decode"),
      prompt: t("‘the cat’ 뒤에 ‘sat’을 붙였다면 그다음 예측에는 어떤 문장을 써야 할까요? EOS는 문장이 끝났다는 표시입니다.", "After adding “sat” to “the cat”, which words should the next prediction use? EOS marks the end of a sentence."),
      predictions: [
        ["reuse-first-prefix-state", t("첫 prefix의 hidden을 모든 step에서 다시 쓴다", "reuse the first prefix hidden state at every step")],
        ["replace-last-prefix-token", t("prefix의 마지막 token을 새 token으로 바꾼다", "replace the last prefix token with the new token")],
        ["append-recompute-stop-eos-or-limit", t("덧붙인 뒤 prefix 전체를 다시 실행하고, EOS나 한도에서 멈춘다", "append, rerun the full prefix, and stop on EOS or the limit")],
      ],
    },
  } satisfies Record<MiniTransformerChallengeId, {
    label: string;
    prompt: string;
    predictions: Array<[MiniTransformerPrediction, string]>;
  }>;

  const misconceptionHints: Partial<Record<MiniTransformerPrediction, string>> = {
    "characters-without-vocabulary": t("문자 코드값은 이 모델의 embedding 행을 가리키지 않습니다. 고정 vocab의 ID와 BOS를 쓰세요.", "Character codepoints do not address this model's embedding rows. Use fixed-vocabulary IDs with BOS."),
    "prompt-only-no-bos": t("BOS는 첫 prefix가 어디서 시작하는지 알려 줍니다. prompt ID 앞에 vocab에 있는 BOS ID를 넣으세요.", "BOS explicitly marks the first causal prefix state. Add the in-vocabulary BOS ID before prompt IDs."),
    "position-after-logits": t("logits 뒤에 더한 position은 Attention과 FFN이 읽을 수 없습니다. embedding lookup 바로 뒤, 첫 block의 입력에서 더하세요.", "Position after logits cannot be read by attention or the FFN. Add it after embedding lookup at the first block input."),
    "position-every-generation-step": t("prefix를 다시 실행하면 위치마다 E+P를 새로 계산할 뿐, 같은 행에 P를 거듭 더하지 않습니다.", "Rerunning a prefix recomputes E+P for each absolute position; it does not accumulate P again on the same row."),
    "future-token-mixing": t("0행에서 미래의 ‘the’를 읽으면 정답이 노출됩니다. 〈bos〉만 읽을 때 0행 1열의 가중치는 얼마여야 할까요?", "Reading the future token “the” from row 0 gives away the answer. What weight should row 0, column 1 have when only <bos> is visible?"),
    "block-outputs-vocab-directly": t("block 출력의 폭은 d_model입니다. block과 별개인 final norm과 d_model×V projection을 지나야 vocab 폭이 생깁니다.", "The block output width is d_model. Vocabulary width appears only after a distinct final norm and d_model-by-V projection."),
    "softmax-over-sequence": t("서로 다른 prefix 행끼리 경쟁시키지 마세요. 행마다 그 안의 다음 token 후보 V개의 합이 1이어야 합니다.", "Do not compete different prefix rows. The V next-token candidates within each row must sum to one."),
    "argmax-before-projection": t("hidden feature의 번호는 token ID가 아닙니다. LM head로 logits V개를 만든 뒤 고르세요.", "A hidden-feature index is not a token ID. Produce V logits with the LM head before selecting."),
    "reuse-first-prefix-state": t("이 예시에는 KV cache가 없습니다. step마다 덧붙인 token까지 포함해 prefix 전체를 다시 실행하세요.", "This example has no KV cache. Rerun the full prefix including the appended token at every step."),
    "replace-last-prefix-token": t("생성은 prefix를 그대로 두고 길이를 1 늘립니다. 마지막 token을 바꿔 버리면 앞의 문맥이 사라집니다.", "Generation preserves the prefix and grows it by one. Replacing the last token discards conditioning context."),
  };

  const stages = miniTransformerChallengeIds.map((id, index) => ({
    id,
    label: challengeCopy[id].label,
    description: challengeCopy[id].prompt,
    index: String(index + 1).padStart(2, "0"),
  }));

  function nextEventId() {
    eventCounter.current += 1;
    return `mini-transformer-event-${eventCounter.current}`;
  }

  function invalidateRun() {
    setTrace(null);
    setTraining(null);
    setGeneration(null);
    setSelectedCell(null);
    setFeedback(null);
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
  }

  function updateConfig(patch: Partial<MiniTransformerConfig>) {
    setConfigState((current) => ({ ...current, ...patch }));
    invalidateRun();
  }

  function chooseChallenge(id: MiniTransformerChallengeId) {
    const defaults = miniTransformerChallengeDefaults[id];
    setChallengeId(id);
    setConfigState(copyConfig(defaults));
    setPositionScaleInput(String(defaults.positionScale));
    setPrediction("");
    setActiveStage(id);
    invalidateRun();
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  }

  function runChallenge() {
    if (!prediction) return;
    const config = { ...configState, positionScale: Number(positionScaleInput) };
    const attemptId = `mini-transformer-attempt-${++attemptCounter.current}`;
    try {
      const nextTrace = runMiniTransformer(MINI_TRANSFORMER_LAB_PROMPT, config);
      const nextTraining = config.probabilityAxis === "vocabulary"
        ? runMiniTransformerLmHeadUpdate(MINI_TRANSFORMER_TRAINING_TEXT, config)
        : null;
      const nextGeneration = generateMiniTransformer(MINI_TRANSFORMER_LAB_PROMPT, config);
      const grade = gradeMiniTransformerChallenge(challengeId, prediction, config);
      const predictionEvent: MiniTransformerLabEvidenceEvent = {
        eventId: nextEventId(), attemptId, challengeId, config: Object.freeze({ ...config }),
        prompt: MINI_TRANSFORMER_LAB_PROMPT, kind: "prediction", prediction,
      };
      const runEvent: MiniTransformerLabEvidenceEvent = {
        eventId: nextEventId(), attemptId, challengeId, config: Object.freeze({ ...config }),
        prompt: MINI_TRANSFORMER_LAB_PROMPT, kind: "run",
      };
      setEvidence((current) => ({ events: Object.freeze([...current.events, predictionEvent, runEvent]) }));
      setTrace(nextTrace);
      setTraining(nextTraining);
      setGeneration(nextGeneration);
      setActiveStage(challengeId);
      setSelectedCell(null);
      setRuntimeFailure(false);
      if (grade.correct) {
        setSuccessfulAttempt({ attemptId, challengeId, config: Object.freeze({ ...config }) });
        setFeedback({
          correct: true,
          title: t("예측과 실행 규칙이 맞았습니다", "Prediction and execution rules match"),
          message: t("이제 안내된 수치 cell을 직접 선택해 이 challenge의 증거를 기록하세요.", "Now select the required numeric cell to record this challenge."),
        });
        return;
      }
      setSuccessfulAttempt(null);
      const hint = misconceptionHints[prediction];
      const observed = grade.observed;
      const configHint = challengeId === "tokenize"
        ? t(`BOS first=${observed.bosFirst}. tokenizer 설정을 고정 vocab+BOS로 되돌리세요.`, `BOS first=${observed.bosFirst}. Repair the tokenizer to fixed vocabulary plus BOS.`)
        : challengeId === "embed-position"
          ? t(`position 오차가 ${formatValue(observed.positionError)}입니다. 배율 1을 쓰세요.`, `Position error is ${formatValue(observed.positionError)}. Use scale 1.`)
          : challengeId === "causal-block"
            ? t(`모든 행과 헤드에서 미래 단어에 준 가중치의 합은 ${formatValue(observed.futureAttentionMass)}입니다. ‘현재까지만 보기’를 고르고 합이 0이 되는지 확인하세요.`, `Across all rows and heads, the weights on future words add up to ${formatValue(observed.futureAttentionMass)}. Choose “Stop at the current word” and check that the sum drops to zero.`)
            : challengeId === "vocab-projection"
              ? t(`행마다 확률 합의 최대 오차가 ${formatValue(observed.maxProbabilityRowSumError)}입니다. vocab 축으로 되돌리세요.`, `Maximum row-probability-sum error is ${formatValue(observed.maxProbabilityRowSumError)}. Restore the vocabulary axis.`)
              : t(
                "첫 계산 결과를 계속 쓰면 방금 덧붙인 단어가 다음 예측에 반영되지 않아 같은 단어가 반복됩니다. ‘덧붙인 뒤 전체 다시 실행’을 고르고 두 번째 단어가 달라지는지 확인하세요.",
                "Reusing the first result ignores the word you just added, so the same word repeats. Choose “rerun full prefix after append” and check whether the second word changes.",
              );
      const advancedHint = !config.stopAtEos || config.maxNewTokens !== MINI_TRANSFORMER_DEFAULT_MAX_NEW_TOKENS
        ? t(
          `이번 실행의 생성 한도는 ${config.maxNewTokens}개입니다. 과제를 완료하려면 고급 생성 설정에서 EOS + maxNewTokens를 고르고 한도를 ${MINI_TRANSFORMER_DEFAULT_MAX_NEW_TOKENS}개로 맞추세요.`,
          `This run allows up to ${config.maxNewTokens} new tokens. To complete the challenge, choose EOS + maxNewTokens in Advanced generation settings and set the limit to ${MINI_TRANSFORMER_DEFAULT_MAX_NEW_TOKENS}.`,
        )
        : null;
      setFeedback({
        correct: false,
        title: grade.predictionCorrect ? t("실행 설정을 더 고치세요", "Fix the run settings") : t("예측을 다시 보세요", "Revisit the prediction"),
        message: hint ?? advancedHint ?? configHint,
      });
    } catch {
      setTrace(null);
      setTraining(null);
      setGeneration(null);
      setSuccessfulAttempt(null);
      setRuntimeFailure(true);
    }
  }

  function recordInspection(stage: MiniTransformerInspectStage, row: number, column: number) {
    setSelectedCell({ row, column });
    if (!successfulAttempt && feedback?.correct && mastery.completedChallengeIds.includes(challengeId)) return;
    if (!successfulAttempt || successfulAttempt.challengeId !== challengeId) {
      setFeedback({ correct: false, title: t("먼저 정답 실행을 만드세요", "Create a correct run first"), message: t("예측과 기준 설정이 통과한 현재 attempt에서만 수치 증거를 기록할 수 있습니다.", "A cell can be recorded only from the current attempt, after the prediction and the reference settings pass.") });
      return;
    }
    const inspection = { stage, rowIndex: row, columnIndex: column };
    if (!isValidMiniTransformerInspection(challengeId, successfulAttempt.config, inspection)) {
      const required = miniTransformerChallengeRequirements[challengeId].requiredInspection;
      setFeedback({
        correct: false,
        title: t("아직 이 과제에서 볼 수치가 아닙니다", "These are not the numbers this challenge needs yet"),
        message: t(`${required.stage}에서 ${required.rowIndex}행 ${required.columnIndex}열 칸을 고르세요.`, `Select row ${required.rowIndex}, column ${required.columnIndex} in ${required.stage}.`),
      });
      return;
    }
    const event: MiniTransformerLabEvidenceEvent = {
      eventId: nextEventId(), attemptId: successfulAttempt.attemptId, challengeId,
      config: Object.freeze({ ...successfulAttempt.config }), prompt: MINI_TRANSFORMER_LAB_PROMPT,
      kind: "inspect", ...inspection,
    };
    setEvidence((current) => ({ events: Object.freeze([...current.events, event]) }));
    setSuccessfulAttempt(null);
    setFeedback({ correct: true, title: t("수치 관찰 증거를 기록했습니다", "Numeric inspection recorded"), message: t("다음 과제로 넘어가 모델의 다른 단계를 예측하고 고치세요.", "Move to the next challenge to predict and fix another stage of the model.") });
  }

  function resetCurrent() {
    chooseChallenge(challengeId);
  }

  function resetAll() {
    const defaults = firstDefaults;
    eventCounter.current = 0;
    attemptCounter.current = 0;
    setEvidence(emptyMiniTransformerLabEvidence);
    setChallengeId(firstChallenge);
    setConfigState(copyConfig(defaults));
    setPositionScaleInput(String(defaults.positionScale));
    setPrediction("");
    setActiveStage(firstChallenge);
    invalidateRun();
    requestAnimationFrame(() => resetButtonRef.current?.focus());
  }

  function recoverRuntime() {
    const defaults = miniTransformerChallengeDefaults[challengeId];
    setConfigState(copyConfig(defaults));
    setPositionScaleInput(String(defaults.positionScale));
    setPrediction("");
    setRuntimeFailure(false);
    setSuccessfulAttempt(null);
    requestAnimationFrame(() => focusChoiceGroup(predictionRef.current));
  }

  const panelRef = useRef<HTMLDivElement>(null);
  const tokenLabels = trace?.tokens.map((token, index) => `${index}:${token}`) ?? [];
  const vocabLabels = miniTransformerVocabulary.map(({ text }) => text);
  const featureLabels = ["d0", "d1", "d2", "d3"];
  const generationProbabilityRows = generation?.steps.map((step) => (
    [...step.forward.probabilities[step.forward.lastRowIndex]]
  )) ?? [];
  const generationRow = miniTransformerChallengeRequirements["autoregressive-decode"].requiredInspection.rowIndex;
  const emitted = generation?.steps[generationRow] ?? generation?.steps[0];
  const trainingRow = miniTransformerChallengeRequirements["vocab-projection"].requiredInspection.rowIndex;
  const inspectionTarget = (stage: MiniTransformerInspectStage) => {
    const required = miniTransformerChallengeRequirements[challengeId].requiredInspection;
    return successfulAttempt?.challengeId === challengeId && required.stage === stage
      ? { row: required.rowIndex, column: required.columnIndex }
      : null;
  };

  const target = inspectionTarget(activeStage);
  const point = selectedCell ?? target ?? { row: 0, column: 0 };
  const coordinates = activeStage === "autoregressive-decode" ? generationProbabilityRows
    : activeStage === "vocab-projection" ? training?.probabilitiesBefore ?? trace?.probabilities
    : activeStage === "causal-block" ? trace?.block.attention.heads[0].weights
    : activeStage === "embed-position" ? trace?.block.x0 : trace?.tokenIds.map(id => [id]);
  const scores = activeStage === "causal-block" ? trace?.block.attention.heads[0].maskedScores : undefined;
  const maskedLabel = (row: number, column: number) => scores?.[row]?.[column] === null
    ? t("미래 단어 가림", "Future key masked") : undefined;
  const rowValues = coordinates?.[point.row] ?? coordinates?.[0] ?? [];
  const columns = activeStage === "causal-block" ? trace?.tokens : activeStage === "tokenize"
    ? ["ID"] : activeStage === "embed-position" ? featureLabels : vocabLabels;
  const sourceToken = activeStage === "autoregressive-decode" ? "step " + point.row
    : activeStage === "vocab-projection" && training ? training.inputTokens[point.row] : trace?.tokens[point.row];
  const scale = Math.max(1, ...rowValues.map(Math.abs));
  const vector = activeStage === "tokenize" || activeStage === "embed-position";

  return (
    <InteractiveLab
      preview={<div className="lab-strip">
        {miniTransformerChallengeIds.map((id, i) => <i key={id} data-current={challengeId === id}>{["IDs","E+P","mask","logits","next"][i]}</i>)}
      </div>}
      kicker={t("CORE LAB · 핵심 3 + 선택 2 · CONFIGURE → PREDICT → RUN → INSPECT", "CORE LAB · 3 CORE + 2 OPTIONAL · CONFIGURE → PREDICT → RUN → INSPECT")}
      title={t("미래를 가리고 다음 단어를 예측하세요", "Hide future words and predict the next one")}
      description={t("③ 인과 블록, ④ 어휘 점수와 손실 계산, ⑤ 토큰 생성을 마치면 통과합니다. ①과 ②는 선택 복습입니다.", "Complete the three core challenges: causal block, LM head, and generation. Tokenization and position are optional review.")}
      className="mini-transformer-workbench"
      resetAction={<button ref={resetButtonRef} type="button" className="button button-ghost" aria-label={t("실습 전체 초기화 · Mini Transformer 실습 전체 초기화", "Reset entire lab · Reset the entire Mini Transformer lab")} onClick={resetAll}>{t("실습 전체 초기화", "Reset entire lab")}</button>}
    >
      <div data-interactive-ready={interactiveReady ? "true" : "false"}>
        <div className="mini-transformer-preset-row" role="group" aria-label={t("Mini Transformer challenge preset", "Mini Transformer challenges")}>
          <span>{t("과제 선택", "Choose a task")}</span>
          {[...miniTransformerCoreChallengeIds, "tokenize", "embed-position"].map((item) => {
            const id = item as MiniTransformerChallengeId;
            const core = miniTransformerCoreChallengeIds.some((coreId) => coreId === id);
            return <button type="button" data-mini-transformer-preset={id} data-core-challenge={core ? "true" : "false"} aria-pressed={challengeId === id} onClick={() => chooseChallenge(id)} key={id}>
              <span aria-hidden="true">{mastery.completedChallengeIds.includes(id) ? "✓" : core ? "◆" : "+"}</span>
              <strong>{core ? t("핵심", "Core") : t("선택", "Optional")} · {challengeCopy[id].label}</strong>
            </button>;
          })}
        </div>

        <div className="mini-transformer-control-panel">
          <div className="mini-setup">
          <h4 className="bench-heading"><b>01</b>{t("입력과 설정", "Input & settings")}</h4>
          <div className="word-tape">
            {configState.addBos && <code>{"<bos>"}</code>}
            {challengeId === "causal-block" ? <>
              <span>→</span><b>?</b>
              <span className="future-words" data-masked={configState.causal}>
                {configState.causal ? t("가림", "Hidden") : t("노출", "Visible")} · the · cat
              </span>
            </> : <>
              <code>the</code><code>cat</code>
              {(challengeId === "vocab-projection" || challengeId === "autoregressive-decode") && <><span>→</span><b>?</b></>}
            </>}
          </div>
          <p className="challenge-control-summary">{challengeCopy[challengeId].prompt}</p>
          {challengeId === "tokenize" ? <DirectChoice compact label={t("Mini Transformer BOS 추가", "Mini Transformer add BOS")} value={configState.addBos ? 1 : 0} options={[{ value: 0, label: t("prompt만", "prompt only") }, { value: 1, label: "BOS + prompt" }]} onChange={(value) => updateConfig({ addBos: value === 1 })} /> : null}
          {challengeId === "embed-position" ? <label><span>{t("position scale · reference 1", "Position scale · reference 1")}</span><input aria-label={t("Mini Transformer position scale", "Mini Transformer position scale")} type="number" inputMode="decimal" min="0" max="2" step="0.25" value={positionScaleInput} onChange={(event) => { setPositionScaleInput(event.currentTarget.value); invalidateRun(); }} /></label> : null}
          {challengeId === "causal-block" ? <DirectChoice compact label={t("어디까지 볼지 선택하세요", "Choose how far to read")} value={configState.causal ? 1 : 0} options={[{ value: 0, label: t("미래도 보기", "Include future words") }, { value: 1, label: t("현재까지만 보기", "Stop at the current word") }]} onChange={(value) => updateConfig({ causal: value === 1 })} /> : null}
          {challengeId === "vocab-projection" ? <DirectChoice compact label={t("Mini Transformer probability axis", "Mini Transformer probability axis")} value={configState.probabilityAxis} options={[{ value: "sequence", label: t("token sequence 축", "token sequence") }, { value: "vocabulary", label: t("행마다 vocab 축", "vocabulary within each row") }]} onChange={(value) => updateConfig({ probabilityAxis: value as MiniTransformerConfig["probabilityAxis"] })} /> : null}
          {challengeId === "autoregressive-decode" ? <DirectChoice compact label={t("Mini Transformer prefix 재실행", "Mini Transformer prefix recomputation")} value={configState.recomputePrefix ? 1 : 0} options={[{ value: 0, label: t("첫 hidden 다시 쓰기", "reuse first hidden") }, { value: 1, label: t("덧붙인 뒤 전체 다시 실행", "rerun full prefix after append") }]} onChange={(value) => updateConfig({ recomputePrefix: value === 1 })} /> : null}
          <details className="challenge-advanced-settings">
            <summary>{t("고급 생성 설정", "Advanced generation settings")}</summary>
            <div>
              <DirectChoice compact label={t("Mini Transformer EOS 정지", "Mini Transformer EOS stopping")} value={configState.stopAtEos ? 1 : 0} options={[{ value: 0, label: t("한도에서만", "limit only") }, { value: 1, label: "EOS + maxNewTokens" }]} onChange={(value) => updateConfig({ stopAtEos: value === 1 })} />
              <DirectChoice compact label="Mini Transformer max new tokens" value={configState.maxNewTokens} options={[1, 2, 3, 4, 5].map((value) => ({ value, label: String(value) }))} onChange={(value) => updateConfig({ maxNewTokens: value })} />
            </div>
          </details>
          </div>
          <div className="mini-predict">
          <h4 className="bench-heading"><b>02</b>{t("결과 예측", "Predict the outcome")}</h4>
          <DirectChoice className="direct-choice-prediction" groupRef={predictionRef} label={t("실행 전 예측", "Prediction before running")} ariaLabel={t("Mini Transformer 과제 예측", "Mini Transformer challenge prediction")} value={prediction} options={challengeCopy[challengeId].predictions.map(([value, label]) => ({ value, label }))} onChange={(value) => { if (value === prediction) return; setPrediction(value as MiniTransformerPrediction); invalidateRun(); }} />
          <div className="mini-transformer-run-actions">
            <button type="button" className="button button-primary" disabled={!prediction} aria-label={t("예측 고정 · 전체 경로 실행 · Mini Transformer 실행", "Lock prediction · run full path · Run the Mini Transformer")} onClick={runChallenge}>{t("예측 고정 · 전체 경로 실행", "Lock prediction · run full path")}</button>
            <button type="button" className="button button-secondary" aria-label={t("현재 설정 초기화 · 현재 Mini Transformer 과제 초기화", "Reset current setup · Reset the current Mini Transformer challenge")} onClick={resetCurrent}>{t("현재 설정 초기화", "Reset current setup")}</button>
          </div>
          </div>
        </div>

        <div className={`mini-transformer-live-feedback${feedback ? feedback.correct ? " is-correct" : " is-incorrect" : ""}`} role="status" aria-live="polite" aria-atomic="true">
          <strong>{feedback?.title ?? (prediction ? t("예측을 골랐습니다", "Prediction selected") : t("먼저 결과를 예상해 보세요", "Make a prediction first"))}</strong>
          <span>{feedback?.message ?? (prediction
            ? t("실행한 뒤 예측과 결과를 비교하세요. 맞으면 안내된 수치를 직접 확인해야 과제가 완료됩니다.", "Run the model and compare the result with your prediction. If they match, inspect the requested value to finish the task.")
            : t("위의 보기에서 하나를 고르면 실행 버튼이 켜집니다.", "Choose one prediction above to enable the run button."))}</span>
        </div>

        {runtimeFailure ? <div className="mini-transformer-runtime-fallback" role="alert"><strong>{t("브라우저에서 Mini Transformer를 계산하지 못했습니다", "The Mini Transformer failed to compute in the browser")}</strong><p>{t("position 배율이나 context 설정이 예시가 다룰 수 있는 범위를 벗어났습니다. 이미 기록한 완료 증거는 그대로 두고 이 과제의 시작 설정으로 되돌릴 수 있습니다.", "The position scale or context settings are outside this example's range. Your completed work is kept, and you can return to this challenge's starting setup.")}</p><button ref={recoveryButtonRef} type="button" className="button button-secondary" onClick={recoverRuntime}>{t("이 과제의 시작 설정으로 되돌리기", "Return to this challenge's starting setup")}</button></div> : null}

        <h4 className="bench-heading"><b>03</b>{t("계산 경로 탐색", "Inspect the computation")}</h4>
        <StepExplorer stages={stages} activeStage={activeStage} onStageChange={(stage) => { setActiveStage(stage); setSelectedCell(null); }} ariaLabel={t("Mini Transformer 계산 단계", "Mini Transformer computation stages")} panelId="mini-transformer-stage-panel" />

        <div className="mini-transformer-stage-panel" id="mini-transformer-stage-panel" ref={panelRef}>
          {trace && rowValues.length > 0 && <section className="mini-reading">
            <div className="mini-coordinate" aria-live="polite">
              <span>{challengeCopy[activeStage].label} · [{point.row}, {point.column}]</span>
              <strong>{sourceToken} → {columns?.[point.column]} <b>{formatValue(rowValues[point.column])}</b></strong>
              {activeStage === "vocab-projection" && training && <span>loss {formatValue(training.meanLossBefore)} → {formatValue(training.meanLossAfter)}</span>}
              {activeStage === "autoregressive-decode" && generation && <span>{generation.steps[point.row].prefixTokens.join(" ")} → <mark>{generation.steps[point.row].emittedToken}</mark></span>}
              {scores && <span>{maskedLabel(point.row, point.column)
                ? t("미래 단어를 가려 가중치가 0입니다.", "The future key is masked, so its weight is zero.")
                : t("참조 가능한 단어입니다.", "The query can attend to this key.")}</span>}
              {!vector && <span>Σ {formatValue(rowValues.reduce((sum, value) => sum + value, 0))}</span>}
            </div>
            <div className="mini-bars">
              {rowValues.map((value, index) => <div key={columns?.[index] + String(index)} data-lit={point.column === index}>
                <span>{columns?.[index]}</span>
                <i><i style={{ width: (100 * Math.abs(value) / scale) + "%" }} /></i>
                <b>{formatValue(value)}</b>
              </div>)}
            </div>
            {target && <button type="button" className="button button-secondary" onClick={() => {
              const cell = panelRef.current?.querySelector<HTMLButtonElement>("button.array-cell-target");
              cell?.focus({ preventScroll: true });
              cell?.scrollIntoView({ block: "center", inline: "center" });
            }}>{t("확인할 행렬 칸으로 이동", "Go to target cell")} [{target.row}, {target.column}] ↓</button>}
          </section>}
          {!trace ? <header><span>{activeStage.toUpperCase()}</span><strong>{t("아직 실행한 결과가 없습니다", "No execution trace yet")}</strong><p>{t("예측을 고르고 모델을 실행하면 이 단계의 ID, 행렬, 조건이 나타납니다.", "Choose a prediction and run the model to reveal IDs, matrices, and conditions for this stage.")}</p></header> : null}
          {trace && activeStage === "tokenize" ? <>
            <header><span>FIXED VOCABULARY TOKEN IDS</span><strong>{trace.tokenization.bosAdded ? t("0행의 BOS ID 칸을 살펴보세요", "Inspect the BOS ID cell in row 0") : t("시작 표시(BOS)가 빠져 첫 단어가 0행에 있습니다.", "BOS is missing, so row 0 holds the first word.")}</strong><p>{t(`prompt “${MINI_TRANSFORMER_LAB_PROMPT}” → [${trace.tokenIds.join(", ")}]`, `Prompt “${MINI_TRANSFORMER_LAB_PROMPT}” becomes [${trace.tokenIds.join(", ")}]`)}</p></header>
            <div className="mini-transformer-matrix-stack"><MatrixGrid values={trace.tokenIds.map((id) => [id]) as number[][]} label="token IDs [T,1]" rowLabels={trace.tokens.map((token, index) => `${index}:${token}`)} columnLabels={["id"]} selectedCell={selectedCell} targetCell={inspectionTarget("tokenize")} tone="terra" formatValue={(value) => String(value)} onSelectCell={(row, column) => recordInspection("tokenize", row, column)} /></div>
          </> : null}
          {trace && activeStage === "embed-position" ? <>
            <header><span>EMBEDDING LOOKUP + SINUSOIDAL POSITION ONCE</span><strong>{t("1행 d0의 E+P 값을 살펴보세요", "Inspect E+P at row 1, d0")}</strong><p>{t(`이번 실행의 position 배율은 ${trace.config.positionScale}입니다.`, `Executed position scale is ${trace.config.positionScale}.`)}</p></header>
            <div className="mini-transformer-matrix-stack"><MatrixGrid values={trace.block.embeddings as number[][]} label="embedding lookup E [T,4]" rowLabels={tokenLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={trace.block.scaledPositionSignal as number[][]} label="scaled position P [T,4]" rowLabels={tokenLabels} columnLabels={featureLabels} tone="forest" formatValue={formatValue} /><MatrixGrid values={trace.block.x0 as number[][]} label="x0 = E + P [T,4]" rowLabels={tokenLabels} columnLabels={featureLabels} selectedCell={selectedCell} targetCell={inspectionTarget("embed-position")} tone="indigo" formatValue={formatValue} onSelectCell={(row, column) => recordInspection("embed-position", row, column)} /></div>
          </> : null}
          {trace && activeStage === "causal-block" ? <>
            <header><span>{trace.config.causal ? "CAUSAL PRE-LN DECODER BLOCK" : "PRE-LN DECODER BLOCK · CAUSAL MASK OFF"}</span><strong>{t("질문 0행이 미래 단어 1열에 준 비중을 확인하세요.", "Check the weight assigned by query 0 to future key 1.")}</strong><p>{t(`hidden handoff [${trace.handoff.hiddenShape.join(",")}] · causal=${trace.config.causal}`, `Hidden handoff [${trace.handoff.hiddenShape.join(",")}] · causal=${trace.config.causal}`)}</p></header>
            <div className="mini-mask-key">
              <span>{t("행 ↓ 질문 · 열 → 참조할 단어", "Rows ↓ queries · columns → keys")}</span>
              {trace.config.causal && <span><i aria-hidden="true" />{t("가린 미래 단어", "Masked future keys")}</span>}
            </div>
            <div className="mini-transformer-matrix-stack"><MatrixGrid maskedLabel={maskedLabel} values={trace.block.attention.heads[0].weights as number[][]} label="head 0 attention weights [T,T]" rowLabels={tokenLabels} columnLabels={[...trace.tokens]} selectedCell={selectedCell} targetCell={inspectionTarget("causal-block")} tone="forest" formatValue={formatValue} onSelectCell={(row, column) => recordInspection("causal-block", row, column)} /><MatrixGrid values={trace.block.output as number[][]} label="block hidden H [T,4]" rowLabels={tokenLabels} columnLabels={featureLabels} tone="indigo" formatValue={formatValue} /></div>
          </> : null}
          {trace && activeStage === "vocab-projection" ? <>
            <header>
              <span>{training ? "FINAL LN → VOCAB LOGITS → SHIFTED CE → ONE HEAD UPDATE" : "FINAL LN → VOCAB LOGITS → SEQUENCE SOFTMAX"}</span>
              <strong>{training ? t(
                `학습 ${trainingRow}행의 정답 ${training.targetTokens[trainingRow]} (ID ${training.targetTokenIds[trainingRow]})의 확률을 확인하세요.`,
                `Inspect the target probability for ${training.targetTokens[trainingRow]} (ID ${training.targetTokenIds[trainingRow]}) at training row ${trainingRow}.`,
              ) : t("각 행에서 후보 단어들의 확률 합이 1인지 확인하세요.", "Check whether the candidate probabilities in each row sum to 1.")}</strong>
              <p>{training ? t(`loss ${formatValue(training.meanLossBefore)} → ${formatValue(training.meanLossAfter)} · hidden은 고정 · LM head만 갱신`, `Loss ${formatValue(training.meanLossBefore)} → ${formatValue(training.meanLossAfter)} · hidden fixed · LM head only`) : t("sequence 축으로 Softmax하면 한 칸 민 CE로 update하지 않습니다.", "The shifted-CE update does not run with sequence-axis softmax.")}</p>
            </header>
            <div className="mini-transformer-matrix-stack"><MatrixGrid values={(training?.hidden ?? trace.finalNorm.output) as number[][]} label={training ? "training final normalized hidden [T,4]" : "final normalized hidden [T,4]"} rowLabels={training ? [...training.inputTokens] : tokenLabels} columnLabels={featureLabels} tone="terra" formatValue={formatValue} /><MatrixGrid values={(training?.probabilitiesBefore ?? trace.probabilities) as number[][]} label={training ? "vocabulary probabilities [T,8]" : "sequence-axis softmax [T,8]"} rowLabels={training ? [...training.inputTokens] : tokenLabels} columnLabels={vocabLabels} selectedCell={selectedCell} targetCell={inspectionTarget("vocab-projection")} tone="indigo" formatValue={formatValue} onSelectCell={(row, column) => recordInspection("vocab-projection", row, column)} /></div>
            {training ? <div className="mini-transformer-stat-grid"><span><strong>{t("shifted targets", "SHIFTED TARGETS")}</strong>{training.targetTokens.join(" → ")}</span><span><strong>{t("loss 감소", "LOSS DECREASE")}</strong>{formatValue(training.meanLossBefore)} → {formatValue(training.meanLossAfter)}</span><span><strong>{t("변경 범위", "UPDATED SCOPE")}</strong>{training.updatedOnly}</span></div> : null}
          </> : null}
          {trace && activeStage === "autoregressive-decode" && generation ? <>
            <header>
              <span>{trace.config.recomputePrefix ? "LAST ROW → APPEND → FULL PREFIX RERUN" : "REUSE FIRST HIDDEN"}</span>
              <strong>{trace.config.probabilityAxis !== "vocabulary"
                ? t("현재는 열마다 합이 1입니다. 다음 단어의 확률을 보려면 어휘 축으로 바꾸세요.", "Each column sums to 1. Switch to the vocabulary axis for next-token probabilities.")
                : emitted && t(
                  `생성 step ${emitted.stepIndex}에서 고른 ${emitted.emittedToken} (ID ${emitted.emittedTokenId})의 확률을 확인하세요.`,
                  `Inspect the probability of ${emitted.emittedToken} (ID ${emitted.emittedTokenId}) at generation step ${emitted.stepIndex}.`,
                )}</strong>
              <p>{t(`stop=${generation.stopReason} · generated [${generation.steps.map((step) => step.emittedToken).join(", ")}]`, `Stop=${generation.stopReason} · generated [${generation.steps.map((step) => step.emittedToken).join(", ")}]`)}</p>
            </header>
            <div className="mini-transformer-matrix-stack"><MatrixGrid values={generationProbabilityRows as number[][]} label={trace.config.probabilityAxis === "vocabulary" ? "last-row next-token probabilities by generation step" : "last-row sequence-axis scores by generation step"} rowLabels={generation.steps.map((step) => `step ${step.stepIndex}`)} columnLabels={vocabLabels} selectedCell={selectedCell} targetCell={inspectionTarget("autoregressive-decode")} tone="indigo" formatValue={formatValue} onSelectCell={(row, column) => recordInspection("autoregressive-decode", row, column)} /></div>
            <div className="mini-transformer-generation-trace">{generation.steps.map((step) => <span key={step.stepIndex}><strong>step {step.stepIndex}</strong>{step.prefixTokens.join(" ")} → {step.emittedToken} · {step.recomputedFromFullPrefix ? t("전체 prefix 재실행", "full prefix rerun") : t("첫 hidden 재사용", "first hidden reused")}</span>)}</div>
          </> : null}
        </div>

        <div className="mini-transformer-evidence" data-mastered={mastery.mastered ? "true" : "false"} role="status" aria-live="polite">
          <strong>CHALLENGE PROGRESS · PREDICTION → EXECUTION → NUMERIC CELL</strong>
          {miniTransformerChallengeIds.map((id) => {
            const core = miniTransformerCoreChallengeIds.some((coreId) => coreId === id);
            const complete = mastery.completedChallengeIds.includes(id);
            return <span className={`${core ? "is-core" : "is-optional"}${complete ? " is-complete" : ""}`} key={id}>{complete ? "✓" : core ? "○" : t("선택", "Optional")} {challengeCopy[id].label}</span>;
          })}
        </div>
      </div>
    </InteractiveLab>
  );
}
