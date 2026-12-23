import { AppliedTransferCheck } from "../AppliedTransferCheck";
import { NumberExample, NumberExampleLink, NumberOptions } from "../formula-explorers/NumberExample";
import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  chaptersEn,
  chaptersKo,
  TRANSFORMER_CURRICULUM_SLUG,
} from "../../data/curriculum";
import {
  sequencesBatchedUnrollCode,
  sequencesTemporalGradientRepairCode,
} from "../../data/sequencesNotebook";
import {
  canCompleteSequencesChapter,
  runSequenceTrace,
  sequencePresets,
} from "../../features/sequences/sequence-model";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LabRecall, TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { SequenceDebuggerLab } from "./SequenceDebuggerLab";
import { SequenceMemoryLab } from "./SequenceMemoryLab";
import { SequencesConceptCheck } from "./SequencesConceptCheck";
import { SequencesPracticeDeck } from "./SequencesPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "order", label: "순서와 기억" },
    { id: "recurrence", label: "한 단계씩 기억하기" },
    { id: "memory-lab", label: "필수 기억 실습" },
    { id: "gradient", label: "선택 · 시간축 gradient" },
    { id: "numpy-bridge", label: "NumPy로 다시 증명" },
    { id: "gates", label: "선택 · LSTM gates" },
    { id: "debug", label: "선택 · 규칙 디버깅" },
    { id: "practice", label: "선택 · 독립 연습" },
    { id: "transfer", label: "Attention으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "order", label: "Order and state" },
    { id: "recurrence", label: "RNN unroll" },
    { id: "memory-lab", label: "Required memory lab" },
    { id: "gradient", label: "Optional · Temporal gradients" },
    { id: "numpy-bridge", label: "Recheck in NumPy" },
    { id: "gates", label: "Optional · LSTM gates" },
    { id: "debug", label: "Optional · Rule debugging" },
    { id: "practice", label: "Optional · Independent practice" },
    { id: "transfer", label: "Transfer to Attention" },
    { id: "check", label: "Concept check" },
  ],
} as const;

const forwardRows = sequencePresets["short-gap"].tokens.map(token => [token.input]);
const reverseRows = sequencePresets.reversed.tokens.map(token => [token.input]);

function MemoryExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [reversed, setReversed] = useState(0);
  const [gain, setGain] = useState(0.5);
  const { steps, finalHidden } = runSequenceTrace(reversed ? "reversed" : "short-gap", "rnn", gain);
  const opposite = runSequenceTrace(reversed ? "short-gap" : "reversed", "rnn", gain);
  const fmt = (n: number) => Number(n.toFixed(3));
  return (
    <NumberExample
      question={t("평균이 0이면 마지막 기억도 0일까요?", "If the mean is zero, is the last memory zero too?")}
      lab="#memory-lab"
      practice={t(
        `세 수를 읽고 남은 기억은 ${fmt(finalHidden)}입니다. 실습의 ‘긴 간격’에서는 1 뒤에 0이 여섯 번 옵니다. 첫 입력을 조금 바꾸면 마지막 기억에 얼마나 영향이 남을까요?`,
        `After three inputs the memory is ${fmt(finalHidden)}. In “Long gap”, six zeros follow the 1. Predict how much a small change to that first input will affect the final memory.`,
      )}
      calculation={<>
        <p>{t("기억은 0에서 시작합니다. 지금 입력에 이전 기억의 일부를 더하고, tanh라는 함수로 결과를 −1과 1 사이로 줄입니다.", "Start with zero memory. Add a fraction of the previous memory to each input. The tanh function squeezes the sum between −1 and 1.")}</p>
        {steps.map(({ tokenId, index, input, hidden }) => (
          <code key={tokenId}>h{index + 1} = tanh({input} + {gain} × ({fmt(index === 0 ? 0 : steps[index - 1].hidden)})) ≈ {fmt(hidden)}</code>
        ))}
        <p>{t("계산에는 반올림 전 기억을 사용합니다. 가운데 입력이 0이어도 첫 기억이 남아 있는 이유를 두 번째 줄에서 찾아보세요.", "The calculation uses unrounded memories. Look at the second line to see why the first memory still matters when the input is zero.")}</p>
      </>}
    >
      <p>{t("1, 0, −1을 차례로 읽으면 매번 새 기억이 생깁니다. 순서를 뒤집고 마지막 기억의 부호를 비교하세요.", "Read 1, 0, −1, updating the memory each time. Reverse the order and compare the sign of the final memory.")}</p>
      <NumberOptions label={t("읽는 순서", "Reading order")} selected={reversed} onSelect={setReversed}
        options={[forwardRows, reverseRows].map((rows, value) => ({ value, label: rows.flat().join(" → ") }))} />
      <NumberOptions label={t("이전 기억에 곱할 수 (r)", "Multiply the previous memory by r")} selected={gain} onSelect={setGain}
        options={[0.25, 0.5, 1].map(value => ({ value, label: String(value) }))} />
      <table>
        <thead><tr><th>{t("순서", "Step")}</th><th>{t("입력", "Input")}</th><th>{t("이전 기억", "Before")}</th><th>{t("새 기억", "After")}</th></tr></thead>
        <tbody>{steps.map(({ tokenId, index, input, hidden }) => (
          <tr key={tokenId} data-highlight={index === steps.length - 1}>
            <th scope="row">{index + 1}</th><td>{input}</td><td>{fmt(index === 0 ? 0 : steps[index - 1].hidden)}</td><td>{fmt(hidden)}</td>
          </tr>
        ))}</tbody>
      </table>
      <p role="status">
        <strong>{t("마지막 기억", "Final memory")} {fmt(finalHidden)} · {t("반대 순서", "Opposite order")} {fmt(opposite.finalHidden)}</strong><br />
        {t("두 순서의 평균은 모두 0입니다. 여기서는 첫 입력의 영향이 점차 작아져 마지막 입력이 기억의 부호를 결정합니다.", "Both orders average to zero. Here the first input’s influence fades, so the last input determines the sign.")}
      </p>
    </NumberExample>
  );
}

export function SequencesChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "sequences");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [memoryLabComplete, setMemoryLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteSequencesChapter({
    memoryLabComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell sequences-chapter-shell">
      <header className="chapter-topbar">
        <Link
          className="wordmark"
          to="/"
          search={isKo ? {} : { lang: "en" }}
          aria-label={t("Rootorial 홈", "Rootorial home")}
        >
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status">
            <span className="status-dot" aria-hidden="true" /> {chapter.runtime}
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />

        <article className="lesson-article">
          <header className="lesson-hero sequences-lesson-hero">
            <p className="eyebrow">
              {t("앞에서 읽은 내용을 기억하는 방법", "Remembering earlier inputs")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">06</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="sequences" ko="첫 신호의 영향이 남을지 예측하세요" en="Predict whether the first signal still matters" />
            <p className="lesson-deck">
              {isKo ? (
                <>숫자 1, 0, −1을 더하면 순서를 뒤집어도 합은 0입니다. 같은 세 숫자를 <em>하나씩 읽고 기억한다면</em> 마지막에 남는 값도 같을까요?</>
              ) : (
                <>The numbers 1, 0, −1 sum to zero in either order. If you <em>remember them one at a time</em>, do you end up with the same number?</>
              )}
            </p>
            <NumberExampleLink href="#recurrence" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("입력의 순서를 뒤집어도 평균이 같은 이유를 설명합니다.", "Explain why reversing the input leaves its mean unchanged.")}</li>
                <li>{t("한 번에 하나씩 읽으며 지금까지의 기억을 숫자로 기록합니다.", "Read one input at a time and record the memory after each step.")}</li>
                <li>{t("이전 기억을 얼마나 반영하는지 바꿔 마지막 결과를 비교합니다.", "Change how much of the previous memory is used and compare final results.")}</li>
                <li>{t("첫 입력이 마지막 기억에 얼마나 영향을 주는지 살펴봅니다.", "Check how much the first input affects the final memory.")}</li>
                <li>{t("긴 문장에서 앞 단어를 직접 다시 읽는 방법이 왜 유용한지 설명합니다.", "Explain why looking back at an earlier word can help with long sentences.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="sequences" />

          <section className="article-section" id="order">
            <div className="margin-label">01 — ORDERED ROWS</div>
            <h2>{t("같은 세 숫자도 읽는 순서가 다를 수 있습니다", "What does the average leave out?")}</h2>
            <p>{t(
              "앞 장에서 토큰마다 숫자 한 줄을 가져왔습니다. 이 줄들을 평균 내면 어떤 토큰이 먼저 왔는지 알 수 없습니다. 순환 신경망(RNN)은 한 줄씩 읽고 지금까지 본 내용을 숫자로 요약합니다. 이 요약을 은닉 상태, 여기서는 기억이라고 부릅니다.",
              "Last time, each token gave us a row of numbers. Their mean loses the order. A recurrent neural network (RNN) reads one row at a time and summarizes what it has read so far. This summary is its hidden state, which we call memory here.",
            )}</p>
            <div className="concept-callout sequences-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "앞 장처럼 한 줄이 한 토큰에 해당합니다. 여기서는 계산을 따라가기 쉽도록 한 줄에 숫자 하나만 넣고, 모든 단계에서 같은 계산 규칙을 씁니다.",
                  "Each row still represents a token. To make the arithmetic easy to follow, use a single number in each row and apply the same rule at every step.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="sequences-order-pair">
              <article>
                <span>{t("처음 순서", "Forward rows")}</span>
                <ArrayDiagram values={forwardRows} shape={[3, 1]} label={t("정방향 입력", "forward input")} rowLabels={["t0", "t1", "t2"]} columnLabels={["x"]} tone="indigo" compact />
                <strong>{t("합 = 0, 순서 = + → 0 → −", "sum = 0, order = + → 0 → −")}</strong>
              </article>
              <article>
                <span>{t("반대 순서", "Reversed rows")}</span>
                <ArrayDiagram values={reverseRows} shape={[3, 1]} label={t("역방향 입력", "reversed input")} rowLabels={["t0", "t1", "t2"]} columnLabels={["x"]} tone="forest" compact />
                <strong>{t("합 = 0, 순서 = − → 0 → +", "sum = 0, order = − → 0 → +")}</strong>
              </article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("기억에는 과거의 일부만 남을 수 있습니다", "Hidden state is not a lossless store of the entire past")}</strong>
                <p>{t(
                  "문장이 길어져도 기억을 담는 숫자의 개수 H는 그대로입니다. 앞에서 읽은 단어의 정보가 다른 단어와 섞이거나 사라질 수 있습니다.",
                  "A prefix is compressed into H numbers, so some information may remain while other information mixes or disappears. Having a state does not by itself give long-term memory.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="recurrence">
            <div className="margin-label">02 — SHARED RECURRENCE</div>
            <h2>{t("입력을 하나 읽을 때마다 기억을 갱신합니다", "Update the memory after each input")}</h2>
            <MemoryExample />
            <p>{t(
              "입력 번호 t는 0부터 셉니다. hₜ는 입력을 t개 읽은 뒤의 기억입니다. x₀을 읽기 전의 기억은 h₀=0입니다. 첫 입력이 1이면 h₁=tanh(1+r×0) ≈ 0.762이고, −1이면 약 −0.762입니다. r은 다음 계산에 이전 기억을 얼마나 반영할지 정합니다.",
              "Inputs are numbered from zero. The state hₜ is the memory after t inputs. Before reading x₀, h₀=0. If the first input is 1, h₁=tanh(1+r×0) ≈ 0.762. Starting with −1 gives about −0.762. The multiplier r controls how much of that memory enters the next step.",
            )}</p>
            <MathFormula latex={String.raw`h_{t+1}=\tanh(x_t+r h_t),\qquad h_0=0`} display />
            <div className="sequences-unroll">
              <article><span>t0</span><strong>h₀ → x₀ → h₁</strong><p>{t("입력 한 개를 읽은 뒤", "after one input")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>t1</span><strong>h₁ → x₁ → h₂</strong><p>{t("입력 두 개를 읽은 뒤", "after two inputs")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>t2</span><strong>h₂ → x₂ → h₃</strong><p>{t("입력 세 개를 읽은 뒤", "after three inputs")}</p></article>
            </div>
            <p className="sequences-precision-note">{t(
              "이 장의 스칼라 state와 미리 정한 gate 값은 원리를 보여 주려고 만든, 늘 같은 결과를 내는 연습장입니다. 실제 RNN/LSTM은 vector state와 학습된 행렬을 쓰고, gate는 sigmoid가 만든 0과 1 사이의 값입니다.",
              "This chapter uses a single number as state and preset gate values, so that the mechanism is easy to see. Real RNNs and LSTMs use vector states and learned matrices, with sigmoid-produced gates between zero and one.",
            )}</p>
          </section>

          <div id="memory-lab" className="lab-entry">
            <LabRecall
              question={t("숫자 세 개가 왜 일곱 개로 바뀌었을까요?", "Why are there seven inputs instead of three?")}
              explanation={t(
                "앞 장의 평균은 순서를 잃었죠. 여기서는 한 번에 숫자 하나를 읽고 기억을 갱신합니다. 처음 선택된 ‘긴 간격’은 1 뒤에 0이 여섯 번 나와요. 예제와 비교하려면 ‘짧은 간격’의 1, 0, −1과 ‘순서 뒤집기’의 −1, 0, 1을 같은 설정으로 실행하세요.",
                "Averaging rows lost their order. Here each number updates a memory. The initial “Long gap” uses 1 followed by six zeros. To match the example, run “Short gap” (1, 0, −1) and “Reverse order” (−1, 0, 1) with the same settings.",
              )}
              example="#recurrence"
            />
            <SequenceMemoryLab onCompletionChange={setMemoryLabComplete} />
          </div>

          <section className="article-section" id="gradient">
            <div className="margin-label">04 — OPTIONAL DEEP DIVE · TEMPORAL GRADIENT</div>
            <h2>{t("첫 입력을 조금 바꾸면 마지막 기억은 얼마나 달라질까요?", "Final-state sensitivity to a distant signal multiplies derivatives through time")}</h2>
            <p>{t(
              "마지막 state h_T가 첫 입력 x₀에 얼마나 민감한지 구하려면 중간 state를 하나도 건너뛸 수 없습니다. recurrent edge를 하나 지날 때마다 tanh의 국소 미분과 recurrent gain이 하나씩 곱해집니다. loss의 gradient는 여기에 upstream ∂L/∂h_T를 한 번 더 곱한 것인데, 이 실습은 state 경로만 보려고 그 값을 1로 둡니다.",
              "How much the final state h_T depends on the first input x_0 is decided by every state in between; none can be skipped. Every recurrent edge contributes a tanh local derivative and the recurrent gain. A loss gradient additionally multiplies the upstream factor ∂L/∂h_T; this lab sets that factor to one to isolate the state path.",
            )}</p>
            <div className="sequences-gradient-formulas">
              <MathFormula latex={String.raw`S_{T\leftarrow0}:=\frac{\partial h_T}{\partial x_0}`} display />
              <MathFormula latex={String.raw`J_t:=\frac{\partial h_t}{\partial h_{t-1}}=r(1-h_t^2)`} display />
              <MathFormula latex={String.raw`S_{T\leftarrow0}=(1-h_1^2)\prod_{t=2}^{T}J_t`} display />
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("gradient 소실은 forward 신호가 즉시 0이라는 뜻이 아닙니다", "A vanishing gradient does not mean the forward signal instantly became zero")}</strong>
                <p>{t(
                  "forward state에는 작은 흔적이 남아도 backward의 긴 곱은 훨씬 작을 수 있습니다. r을 크게 하는 것만으로 해결하면 tanh saturation이나 폭주 경로가 생길 수 있습니다.",
                  "A small forward trace may remain while the long backward product becomes much smaller. Merely increasing r can create tanh saturation or exploding paths.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section sequences-python-bridge" id="numpy-bridge">
            <div className="margin-label">05 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("시간축 recurrence와 gradient 경로를 실제 NumPy로 다시 펼칩니다", "Unroll the recurrence and its gradient path again in real NumPy")}</h2>
            <p>{t(
              "브라우저 실습의 스칼라 recurrence를 batch [B,T,D] 계산으로 옮겨도, 같은 token들을 읽는 순서가 다르면 시점별 hidden과 마지막 state가 달라집니다. backward에서는 첫 입력이 h₁로 들어가는 국소 미분과, 그 뒤 T−1개의 recurrent edge를 구분해야 합니다. 첫 셀은 정방향과 역방향을 한 batch에서 펼치고, 둘째 셀에서는 recurrent gain이 빠져 너무 크게 나온 긴 경로의 gradient를 중앙차분과 견주어 고칩니다.",
              "Moving the browser lab's scalar recurrence into a batched [B,T,D] calculation shows that the same token multiset can produce different hidden traces and final states when read in a different order. When you reason backward, keep the first input's direct step into h_1 apart from the T−1 recurrent steps that follow. The first cell unrolls forward and reverse sequences in one batch; the second uses finite differences to repair a long-path gradient inflated by missing recurrent gains.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 두 셀은 각각 완결된 실험입니다", "Optional extension; both cells are self-contained experiments")}</strong>
                <p>{t(
                  "공유 Pyodide 런타임과 NumPy는 셀을 처음 실행할 때만 지연 로드됩니다. 다운로드가 실패해도 필수 기억 실습, 디버거, 이해 확인, 챕터 완료에는 영향이 없습니다. 각 셀은 입력·함수·검증값을 모두 다시 정의하므로 다른 셀이 남긴 상태에 의존하지 않습니다.",
                  "The shared Pyodide runtime and NumPy load lazily only when a cell first runs. A download failure never blocks the required memory lab, debugger, concept check, or chapter completion. Each cell recreates its inputs, functions, and checks, so neither depends on state left by the other.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("batch에서 순서 민감성 증명", "Prove order sensitivity in a batch")}
              initialCode={sequencesBatchedUnrollCode}
              description={<p>{t("[1,0,−1]과 역순 [−1,0,1]을 [2,3,1] batch로 묶고 r=0.5인 공유 cell을 시간축으로 펼칩니다. 두 row의 원소 multiset은 같지만 trace가 각각 [0.761594,0.363399,−0.674144]와 그 부호 반전이 되고 final [2,1]도 달라지는지 확인하세요.", "Batch [1,0,−1] and its reverse [−1,0,1] as [2,3,1], then unroll one shared cell with r=0.5 over time. Confirm that equal element multisets yield traces [0.761594,0.363399,−0.674144] and its sign reversal, plus different final states with shape [2,1].")}</p>}
              hint={<p>{t("첫 축은 두 sequence를 함께 계산하는 batch이고 둘째 축만 시간입니다. recurrent update는 batch 축을 섞지 않습니다.", "The first axis batches two independent sequences while only the second axis is time. The recurrent update must not mix examples across the batch axis.")}</p>}
              editorMinHeight={640}
              ariaLabel={t("batch RNN unroll NumPy 코드", "NumPy code for a batched RNN unroll")}
            />
            <NotebookCell
              title={t("긴 recurrent 경로의 gradient 고치기", "Fix the gradient through a long recurrent path")}
              initialCode={sequencesTemporalGradientRepairCode}
              description={<p>{t("기본 코드는 첫 입력의 local derivative 뒤에 이어지는 여섯 recurrent edge에서 r=0.5를 빠뜨려 analytic gradient 0.348985를 냅니다. REPAIR 아래 곱셈 한 줄에 recurrent_gain을 추가해 finite-difference 0.005453과 일치시키세요.", "The default code omits r=0.5 on the six recurrent edges after the first input's local derivative, producing analytic gradient 0.348985. Add recurrent_gain to the multiplication below REPAIR so it matches the finite-difference value 0.005453.")}</p>}
              hint={<p>{t("x₀→h₁의 국소 미분에는 r이 없지만, h₁→h₂부터 h₆→h₇까지는 edge마다 r(1−h²)이 필요합니다: recurrent_gain * (1 - current_hidden ** 2).", "The x_0→h_1 local derivative has no r, but every edge from h_1→h_2 through h_6→h_7 needs r(1−h²): recurrent_gain * (1 - current_hidden ** 2).")}</p>}
              editorMinHeight={650}
              ariaLabel={t("긴 시간축 gradient를 고치는 NumPy 코드", "NumPy code for fixing a long temporal gradient")}
            />
          </section>

          <section className="article-section" id="gates">
            <div className="margin-label">06 — OPTIONAL DEEP DIVE · GATED CARRY</div>
            <h2>{t("LSTM은 carry, write, reveal 경로를 서로 다른 gate로 엽니다", "An LSTM opens carry, write, and reveal paths with separate gates")}</h2>
            <p>{t(
              "여기서 아래 첨자 t는 읽은 입력의 개수입니다. 첫 입력 x₀을 읽을 때는 t=1이고, 이전 기억은 c₀입니다. forget gate f는 이전 c를 얼마나 남길지, input gate i는 후보 g를 얼마나 쓸지, output gate o는 현재 c를 hidden h로 얼마나 드러낼지 정합니다.",
              "Here t counts inputs read. For the first input x₀, use t=1 and the previous memory c₀. Forget gate f controls how much prior c remains, input gate i controls how much candidate g is written, and output gate o controls how much current c is revealed as hidden h.",
            )}</p>
            <MathFormula latex={String.raw`c_t=f_t c_{t-1}+i_t g_t,\qquad h_t=o_t\tanh(c_t)`} display />
            <div className="sequences-gate-roles">
              <article><span>f · CARRY</span><strong>{t("이전 cell 유지", "retain prior cell")}</strong><p>f=1 → carry</p></article>
              <article><span>i · WRITE</span><strong>{t("후보 기록", "write candidate")}</strong><p>i=0 → no write</p></article>
              <article><span>o · REVEAL</span><strong>{t("hidden으로 노출", "reveal as hidden")}</strong><p>{t("o=0 → hidden 닫힘 · cell 유지", "o=0 → hidden closed · cell preserved")}</p></article>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">c/h</span>
              <div>
                <strong>{t("output gate는 cell state를 지우지 않습니다", "The output gate does not erase cell state")}</strong>
                <p>{t(
                  "o=0이면 h는 닫히지만 c는 그대로 carry할 수 있습니다. 반대로 이미 c에서 사라진 정보를 output gate가 복원할 수는 없습니다. LSTM은 소실을 완화할 경로를 제공하지만 완전히 없앤다고 보장하지 않습니다.",
                  "With o=0, h closes while c may continue carrying memory. Conversely, an output gate cannot restore information already lost from c. An LSTM offers a path that can reduce vanishing gradients; it does not guarantee that they disappear.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="debug">
            <div className="margin-label">07 — OPTIONAL REMEDIATION · DEBUG</div>
            <h2>{t("순서, prefix, 기억 전달, 드러내기의 실수를 숫자로 바로잡습니다", "Fix order, prefix, carry, and reveal mistakes with numbers")}</h2>
            <p>{t(
              "고친 것은 실제로 state를 넘기고 gate 값을 넣어 실행해 확인합니다. 이름이 그럴듯한지가 아니라, 순서에 따라 결과가 바뀌는지, 앞부분이 뒤 token을 모르는지, cell update가 맞는지, hidden이 맞게 드러나는지를 모두 보세요.",
              "Each repair is graded by running actual state transitions and gate probes. Judge it by whether order still matters, each state depends only on its prefix, the cell is updated correctly, and the output gate controls what is revealed, not by whether its name sounds right.",
            )}</p>
            <SequenceDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>

          <section className="article-section" id="practice">
            <div className="margin-label">08 — OPTIONAL PRACTICE · REPRODUCE / DIAGNOSE / TRANSFER</div>
            <h2>{t(
              "새 sequence로 recurrence, gradient, gate를 다시 맞춰 봅니다",
              "Rebuild the recurrence, gradients, and gates on new sequences",
            )}</h2>
            <p>{t(
              "필수 기억 실습의 예시를 되풀이하지 말고, 새 스칼라 sequence 두 개로 시점별 state를 재현하고, 길이가 다른 두 경로의 시간축 gradient를 수치로 재어 진단하고, 새 gate 값에서 cell에 남는 기억과 hidden으로 드러나는 값을 나눠 보세요.",
              "Without repeating the required memory-lab presets, reproduce state traces on two fresh scalar sequences, diagnose two temporal-gradient path lengths against a numerical probe, and separate cell carry from hidden reveal under fresh gate values.",
            )}</p>
            <SequencesPracticeDeck />
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER</div>
            <h2>{t("첫 단어를 다시 찾으려면 몇 단계를 거칠까요?", "How many steps does it take to reach the first word?")}</h2>
            <p>{t("긴 간격 실습에서 첫 번째 입력의 정보는 일곱 번째 기억까지 여섯 번 전달됩니다. 중간에 정보가 약해질 수 있어요. 다음 장에서는 각 단어의 정보를 따로 두고, 필요할 때 질문과 직접 비교하는 어텐션을 배웁니다.", "In the long gap lab, information from the first input passes through six updates to reach the seventh state. It can fade along the way. Attention keeps a separate entry for each word so a query can compare directly with the entries.")}</p>
            <div className="sequences-transfer-task">
              <strong>{t("생각해 보기", "Try it")}</strong>
              <p>{t("단어가 열두 개로 늘어나면 첫 위치에서 마지막까지 열한 번을 거칩니다. 어텐션에서는 한 층에서 첫 단어까지 바로 참고할 수 있습니다. 질문이 바뀌면 각 단어에서 가져오는 비율은 어떻게 달라질까요?", "With twelve words, the first state takes eleven steps to reach the last. In one attention layer the last position can draw directly on the first word. How might a different question change the share taken from each word?")}</p>
              <div className="sequences-path-comparison" aria-label={t("정보 경로 비교", "information path comparison")}>
                <span>RNN · t0 → t1 → … → t11</span>
                <span>{t("어텐션 · t11에서 t0을 직접 참고", "Attention · t11 reads t0 directly")}</span>
              </div>
            </div>
            <AppliedTransferCheck chapterSlug="sequences" />
          </section>

          <section className="article-section" id="check">
            <div className="margin-label">10 — CONCEPT CHECK</div>
            <SequencesConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="sequences-completion-checklist" aria-label={t("챕터 완료 조건", "Chapter completion requirements")}>
              <span className={memoryLabComplete ? "is-complete" : undefined}>{memoryLabComplete ? "✓" : "○"} {t("필수 sequence 기억 실습", "Required sequence memory lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("시퀀스 규칙 복구 4개", "Four sequence-rule repairs")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: memoryLabComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="sequences"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 기억 실습과 이해 확인 다섯 문제를 마치면 완료할 수 있습니다. 시퀀스 규칙 복구는 선택 보강입니다.",
                "Finish the required memory lab and all five concept questions. The sequence-rule repairs are optional extra practice.",
              )}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "Understanding Deep Learning (Prince, 2023)",
                url: "https://udlbook.github.io/udlbook/",
              },
              {
                title: "Andrej Karpathy — Neural Networks: Zero to Hero",
                url: "https://karpathy.ai/zero-to-hero.html",
              },
            ]}
          />

        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#recurrence",
      topic: ["기억값이 이어지는 과정", "how state carries forward"],
      example: ["이전 기억값을 두 배로 한 뒤 새 수를 더합니다. 처음 값이 2이고 [1, 4]를 읽으면 2 → 5 → 14입니다. 두 번째 계산은 5에서 출발합니다.", "Double the previous state and add the new number. Starting at 2 and reading [1, 4] gives 2 → 5 → 14. The second step starts at 5."],
    },
    prompt: ["처음 기억값이 1입니다. 수를 읽을 때마다 기억값을 두 배로 한 뒤 읽은 수를 더합니다. [2, 3]을 읽은 뒤의 기억값은?", "Memory starts at 1. For each number, double the current memory and then add that number. What remains after reading [2, 3]?"],
    answer: 11,
    reasons: [
      ["첫 계산 결과를 다음 계산의 시작값으로 쓴다.", "Start the next step with the previous result."],
      ["각 숫자를 읽을 때마다 처음 값 1로 돌아간다.", "Return to the initial 1 before each number."],
    ],
    correct: 0,
    hint: ["2를 읽은 직후의 값을 적어 두세요.", "Write down the state immediately after reading 2."],
    explanation: ["1 × 2 + 2 = 4가 되고 다음에는 4 × 2 + 3 = 11입니다.", "1 × 2 + 2 gives 4. Then 4 × 2 + 3 gives 11."],
  },
  title: ["순서만 바꿔도 마지막 값이 달라질까요?", "Does order affect the final state?"],
  prompt: ["여기서는 순서의 효과만 보도록 계산 규칙을 단순화합니다. 처음 기억값은 0입니다. 숫자를 읽을 때마다 이전 값의 두 배에 새 숫자를 더합니다. 마지막 값은 얼마일까요?", "Use a simplified rule to isolate the effect of order. Start with a memory of 0. Each step doubles the previous state and adds the new number. What is the final state?"],
  scenarios: [
    { condition: "1 → 3", answer: 5 },
    { condition: "3 → 1", answer: 7 },
  ],
  example: {
    question: ["현재 기억값이 4입니다. 이전 값의 두 배에 새 숫자 5를 더하면 얼마일까요?", "The stored value is 4. Double the stored value, then add the new digit 5. What do you get?"],
    choices: ["13", "14"],
    correct: 0,
    hint: ["두 배로 만드는 대상이 이전 값인지 새 숫자인지 확인하세요.", "Which value gets doubled, the stored value or the new digit?"],
    explanation: ["2 × 4 + 5 = 13입니다. 다음 숫자가 오면 이번 결과가 이전 값이 됩니다.", "2 × 4 + 5 = 13. This result becomes the stored value for the next step."],
  },
  commonMistake: {
    values: [4, 4],
    hint: ["두 숫자를 그냥 더하면 이 값이 나옵니다. 두 번째 숫자를 읽기 직전의 기억에 어떤 연산을 해야 하나요?", "This is the plain sum. What operation applies to the stored value before adding the second number?"],
  },
  hint: ["첫 숫자를 읽은 직후의 값을 먼저 적으세요. 다음 단계에서 어느 수가 두 배가 되나요?", "Write down the state just after the first number. Which number doubles in the next step?"],
  explanation: ["A는 0 → 1 → 5, B는 0 → 3 → 7입니다. 처음 읽은 수에만 두 배의 가중치가 붙습니다.", "A follows 0 → 1 → 5 and B follows 0 → 3 → 7. Only the first number gets doubled."],
} satisfies PredictionTask;
