import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  chaptersEn,
  chaptersKo,
  TRANSFORMER_CURRICULUM_SLUG,
} from "../../data/curriculum";
import {
  transformerBlockResidualRepairCode,
  transformerBlockStageLedgerCode,
  transformerBlockStageLedgerSupportCode,
} from "../../data/transformerBlockNotebook";
import { canCompleteTransformerBlockChapter } from "../../features/transformer-block/transformer-block-model";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { OptionalLearningSection } from "../OptionalLearningSection";
import { LayerNormExplorer, PositionWaveExplorer } from "../formula-explorers/FormulaExplorers";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { TransformerBlockConceptCheck } from "./TransformerBlockConceptCheck";
import { TransformerBlockDebuggerLab } from "./TransformerBlockDebuggerLab";
import { TransformerBlockLab } from "./TransformerBlockLab";
import { TransformerBlockPracticeDeck } from "./TransformerBlockPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "boundary", label: "Self-Attention에서 블록으로" },
    { id: "position", label: "위치 신호를 한 번 더하기" },
    { id: "prenorm", label: "Pre-norm 두 sublayer" },
    { id: "residual", label: "Residual 경로" },
    { id: "layernorm", label: "Token별 LayerNorm" },
    { id: "ffn", label: "Position-wise FFN" },
    { id: "transformer-block-lab", label: "핵심 과제 3개" },
    { id: "numpy-bridge", label: "선택 · NumPy로 블록 추적" },
    { id: "debug", label: "선택 · 블록 규칙 디버깅" },
    { id: "practice", label: "선택 · 독립 수행" },
    { id: "transfer", label: "Mini Transformer로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "boundary", label: "From Self-Attention to a block" },
    { id: "position", label: "Add position once" },
    { id: "prenorm", label: "Two pre-norm sublayers" },
    { id: "residual", label: "Residual paths" },
    { id: "layernorm", label: "LayerNorm per token" },
    { id: "ffn", label: "Position-wise FFN" },
    { id: "transformer-block-lab", label: "Three core challenges" },
    { id: "numpy-bridge", label: "NumPy block ledger" },
    { id: "debug", label: "Optional · Debug block rules" },
    { id: "practice", label: "Optional · Independent practice" },
    { id: "transfer", label: "Transfer to the Mini Transformer" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function TransformerBlockChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "transformer-block");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labComplete, setLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteTransformerBlockChapter({ labComplete, debuggerComplete, conceptsMastered });

  return (
    <main className="chapter-shell transformer-block-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}>
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span>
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
          <header className="lesson-hero transformer-block-lesson-hero">
            <p className="eyebrow">{t("단어마다 계산하고 원래 값 더하기", "Updating each word and adding the input back")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">09</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="transformer-block" ko="② 한 행을 정규화해 보세요" en="2 · Normalize one row" />
            <p className="lesson-deck">{t(
              "같은 단어가 두 번 나오면 모델은 순서를 어떻게 구별할까요? 입력에 위치 정보를 더하고, 한 행의 값이 정규화와 두 번의 잔차 덧셈을 거쳐 어떻게 달라지는지 따라갑니다. 이 장에서는 pre-LayerNorm 구조를 씁니다.",
              "How does a model tell two occurrences of the same word apart? Add position information and follow one row through normalization and two residual additions in a pre-LayerNorm block.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("token embedding에 absolute sinusoidal position을 한 번 더해, 같은 token도 순서로 구분할 수 있다.", "Add an absolute sinusoidal position once to token embeddings so identical tokens can be distinguished by order.")}</li>
                <li>{t("한 단어의 원래 숫자 네 개를 남겨 두고, 정규화와 행별 변환을 거친 결과를 같은 자리끼리 더한다.", "Keep the four original values of one token. Normalize and transform the row, then add each update back in its matching position.")}</li>
                <li>{t("LayerNorm이 token마다 feature 축에서 평균과 분산을 구한다는 것을 수치로 확인할 수 있다.", "Verify numerically that LayerNorm computes mean and variance over each token's feature axis.")}</li>
                <li>{t("모든 token이 함께 쓰는 d_model→d_ff→d_model ReLU FFN을 token 행마다 따로 실행하고, token끼리 섞는 계산과 구분할 수 있다.", "Run a shared d_model-to-d_ff-to-d_model ReLU FFN independently per token row and distinguish it from token mixing.")}</li>
                <li>{t("residual 두 번 뒤에도 [T,d_model]을 지켜, 다음 block이나 LM head 앞 단계로 넘길 수 있다.", "Preserve [T,d_model] through both residuals for the next block or the stage before the language-model head.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="transformer-block" />

          <section className="article-section" id="boundary">
            <div className="margin-label">01 — ASSEMBLY BOUNDARY</div>
            <h2>{t("Attention은 token 사이를 읽고, block은 그 결과를 학습할 수 있는 state로 이어 줍니다", "Attention reads across tokens; the block carries that result into a learnable state")}</h2>
            <p>{t(
              "Self-Attention은 [T,d_model] 출력을 만들었습니다. block은 같은 shape의 skip path를 두 번 남겨 두면서, 정규화한 branch에 Attention과 FFN을 적용합니다. 마지막 장은 tokenizer, block 하나의 전체 실행 경로, final norm, vocab projection, loss, head update를 잇고, block 여러 개로 늘리는 것은 전이 과제로 다룹니다.",
              "Self-attention produced a [T,d_model] routing output. A block applies attention and the FFN to normalized copies of its input and, each time, adds the result back to a skip path of the same shape. The final chapter connects tokenization, an executable one-block model path, final normalization, vocabulary projection, loss, and a head update, then treats multi-block scaling as a transfer task.",
            )}</p>
            <div className="transformer-block-boundary-grid" role="group" aria-label={t("Self-Attention에서 Transformer block으로", "From self-attention to a Transformer block")}>
              <article><span>SELF-ATTENTION</span><strong>token routing</strong><p>Q/K/V · mask · heads</p></article>
              <article><span>TRANSFORMER BLOCK</span><strong>state update</strong><p>position · LN · residual · FFN</p></article>
              <article><span>MINI TRANSFORMER</span><strong>model path</strong><p>one block · logits · loss</p></article>
            </div>
            <figure className="chapter-shape-ledger">
              <figcaption>{t("BLOCK SHAPE LEDGER · 실행하기 전에 단계마다 입력, 출력, 지켜야 할 조건을 읽으세요", "BLOCK SHAPE LEDGER · Before running, read each stage's input, output, and the rule it keeps")}</figcaption>
              <div className="chapter-shape-ledger-scroll">
                <table>
                  <thead><tr><th scope="col">STAGE</th><th scope="col">INPUT</th><th scope="col">OUTPUT</th><th scope="col">PRESERVED RULE</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">E + P</th><td>E, P · [T,d]</td><td>x₀ · [T,d]</td><td>{t("position을 한 번 더함", "add position once")}</td></tr>
                    <tr><th scope="row">LN → MHA</th><td>x₀ · [T,d]</td><td>A · [T,d]</td><td>{t("token 수와 폭은 그대로", "preserve tokens and width")}</td></tr>
                    <tr><th scope="row">ADD 1</th><td>x₀ + A</td><td>x₁ · [T,d]</td><td>{t("같은 좌표끼리 덧셈", "element-wise addition")}</td></tr>
                    <tr><th scope="row">LN → FFN → ADD 2</th><td>x₁ · [T,d]</td><td>y · [T,d]</td><td>{t("행마다 FFN, 다음 block으로 넘김", "row-wise FFN, hand off to next block")}</td></tr>
                  </tbody>
                </table>
              </div>
            </figure>
            <div className="concept-callout transformer-block-prerequisite"><span className="callout-mark">↩</span><div>
              <strong>{t("선행 개념", "Prerequisites")}</strong>
              <p>{t("[T,d_model] embedding 행, causal multi-head 출력, 같은 자리끼리의 덧셈, 평균과 분산, 선형층 두 개와 ReLU를 씁니다.", "Reuse [T,d_model] embedding rows, causal multi-head output, element-wise addition, mean and variance, two linear layers, and ReLU.")}</p>
              <PreviousChapterLink />
            </div></div>
          </section>

          <section className="article-section" id="position">
            <div className="margin-label">02 — POSITION ONCE AT INPUT</div>
            <h2>{t("이 예시에서는 첫 블록 전에 absolute sinusoidal position을 더합니다", "This example adds absolute sinusoidal position before the first block")}</h2>
            <p>{t(
              "causal mask는 미래를 보지 못하게 할 뿐, token의 절대 위치를 담은 vector를 만들지는 않습니다. 이 장은 계산을 손으로 따라가기 쉬운 sinusoidal P를 embedding E와 같은 shape로 한 번 더해 x₀를 만듭니다. 실제 모델은 학습되는 위치 embedding, RoPE, relative bias처럼 다른 방식을 쓰기도 합니다.",
              "A causal mask hides the future but does not create an absolute position vector. This chapter adds a simple sinusoidal P, once, to embeddings E of the same shape to form x0. Real models may instead use learned positions, RoPE, or relative bias.",
            )}</p>
            <div className="transformer-block-formula-stack">
              <MathFormula latex={String.raw`x_0=E+P,\qquad E,P,x_0\in\mathbb{R}^{T\times d_{model}}`} display />
              <MathFormula latex={String.raw`P_{t,2i}=\sin(t/10000^{2i/d}),\quad P_{t,2i+1}=\cos(t/10000^{2i/d})`} display />
            </div>
            <PositionWaveExplorer />
          </section>

          <section className="article-section" id="prenorm">
            <div className="margin-label">03 — ONE EXPLICIT PRE-NORM VARIANT</div>
            <h2>{t("정규화한 branch를 실행하고 원래 state를 skip path로 더합니다", "Run a normalized branch and add the original state through the skip path")}</h2>
            <div className="transformer-block-flow" role="group" aria-label={t("Pre-norm Transformer block 계산 순서", "Pre-norm Transformer block computation order")}>
              <article><span>INPUT</span><strong>x₀=E+P</strong><p>[T,d]</p></article><span aria-hidden="true">→</span>
              <article><span>ATTENTION BRANCH</span><strong>MHA(LN(x₀))</strong><p>causal</p></article><span aria-hidden="true">→</span>
              <article><span>ADD 1</span><strong>x₁=x₀+A</strong><p>[T,d]</p></article><span aria-hidden="true">→</span>
              <article><span>FFN BRANCH</span><strong>FFN(LN(x₁))</strong><p>row-wise</p></article><span aria-hidden="true">→</span>
              <article><span>ADD 2</span><strong>y=x₁+F</strong><p>[T,d]</p></article>
            </div>
            <p className="transformer-block-precision-note">{t("pre-norm도 post-norm도 실제로 쓰입니다. 이 장의 수치, 문제, 디버거는 위의 순서 하나만 확인하므로 두 설계를 섞지 않습니다.", "Both pre-norm and post-norm exist. This chapter's numbers, questions, and debugger grade only the order above so the variants are not mixed.")}</p>
          </section>

          <section className="article-section" id="residual">
            <div className="margin-label">04 — TWO ELEMENT-WISE SKIP PATHS</div>
            <h2>{t("residual은 concat이나 평균이 아니라 같은 자리끼리 더하는 우회로입니다", "A residual is an element-wise bypass, not concatenation or averaging")}</h2>
            <p>{t(
              "Attention branch가 0이어도 x₁=x₀이고, FFN branch가 0이어도 y=x₁입니다. 이렇게 그대로 지나가는 길 덕분에, block을 깊이 쌓아도 state와 gradient가 곧장 오갈 수 있습니다. 더하려면 양쪽이 정확히 [T,d_model]이어야 합니다.",
              "If the attention branch is zero, x1 equals x0; if the FFN branch is zero, y equals x1. This identity path gives state and gradients a direct route through a deep stack. Both sides must be exactly [T,d_model] for addition.",
            )}</p>
            <MathFormula latex={String.raw`\operatorname{shape}(x)=\operatorname{shape}(f(x))=[T,d_{model}]\Rightarrow x+f(x)`} display />
          </section>

          <section className="article-section" id="layernorm">
            <div className="margin-label">05 — FEATURE AXIS, TOKEN BY TOKEN</div>
            <h2>{t("한 토큰의 숫자만으로 평균과 분산을 구합니다", "Compute the mean and variance within one token row")}</h2>
            <p>{t(
              "한 토큰의 숫자가 [2, 4]라면 평균 μ는 3입니다. 각 수에서 평균을 빼면 [−1, 1]입니다. 이 차이를 제곱해서 평균 낸 값이 분산 σ²이고 여기서는 1입니다. 평균을 뺀 두 수를 √(σ²+ε)로 나눕니다. 아주 작은 양수 ε(엡실론)를 더하면 두 수가 같아도 0으로 나누지 않습니다.",
              "Take one token row [2, 4]. Its mean μ is 3. Subtract it to get [−1, 1]. The variance σ² is the average of the squared differences, here 1. Divide the centered values by √(σ²+ε). Adding a tiny positive ε (epsilon) avoids division by zero even when the entries are equal.",
            )}</p>
            <p>{t("마지막으로 각 자리에 γ를 곱하고 β를 더합니다. 실습의 norm1과 norm2는 각각 별도의 값을 갖지만 둘 다 γ=1, β=0으로 시작합니다. 그래서 위 예의 결과는 약 [−1, 1]입니다. 학습으로 γ와 β가 바뀌면 결과의 평균과 분산도 달라질 수 있습니다.", "Finally multiply each feature by its γ and add its β. The lab uses separate parameters for norm1 and norm2, both starting at γ=1 and β=0. That leaves our example close to [−1, 1]. Learning different values can change the output mean and variance.")}</p>
            <div className="transformer-block-formula-stack">
              <MathFormula latex={String.raw`\mu_t=\frac1d\sum_j x_{t,j},\qquad \sigma_t^2=\frac1d\sum_j(x_{t,j}-\mu_t)^2`} display />
              <MathFormula latex={String.raw`\operatorname{LN}(x_t)=\gamma\odot\frac{x_t-\mu_t}{\sqrt{\sigma_t^2+\epsilon}}+\beta`} display />
            </div>
            <LayerNormExplorer />
          </section>

          <section className="article-section" id="ffn">
            <div className="margin-label">06 — SHARED MLP, INDEPENDENT ROWS</div>
            <h2>{t("Attention이 token을 섞은 뒤, FFN은 token마다 feature를 비선형으로 바꿉니다", "After attention mixes tokens, the FFN transforms each token's features nonlinearly")}</h2>
            <p>{t(
              "모든 token 행이 같은 W₁,b₁,W₂,b₂를 쓰지만, 행끼리 곱하지는 않습니다. 이 예시는 작은 d_ff=6과 ReLU를 써서 켜진 hidden unit과 꺼진 hidden unit을 직접 보여 줍니다. GELU나 SiLU를 쓰는 모델도 있지만 여기서는 ReLU로 고정합니다.",
              "The same W1, b1, W2, and b2 are shared across token rows, but rows are never multiplied together. This example uses a small d_ff=6 and ReLU so active and inactive hidden units are directly visible. Some models use GELU or SiLU; this chapter uses ReLU throughout.",
            )}</p>
            <MathFormula latex={String.raw`\operatorname{FFN}(z_t)=\operatorname{ReLU}(z_tW_1+b_1)W_2+b_2`} display />
          </section>

          <div id="transformer-block-lab"><TransformerBlockLab onCompletionChange={setLabComplete} /></div>

          <section className="article-section transformer-block-python-bridge" id="numpy-bridge">
            <div className="margin-label">08 — NUMPY BLOCK LEDGER · OPTIONAL</div>
            <h2>{t("token 하나를 E+P부터 두 번째 residual까지 숫자로 따라갑니다", "Trace one token numerically from E+P through the second residual")}</h2>
            <p>{t(
              "첫 셀은 token 0의 E=[1,0,2,0]과 P=[0,1,0,1]에서 시작합니다. x₀=[1,1,2,1]의 feature 평균 1.25와 분산 0.1875를 직접 계산한 뒤, 정규화한 attention branch와 행마다 도는 ReLU FFN을 거쳐 y=[3.438475,0.113746,1.676509,0.039093]에 이르기까지, 모든 단계가 [4,4] shape를 지키는지 표로 확인합니다.",
              "The first cell starts token 0 at E=[1,0,2,0] and P=[0,1,0,1]. It computes feature mean 1.25 and variance 0.1875 for x0=[1,1,2,1], then checks each stage through the pre-norm attention branch and row-wise ReLU FFN to y=[3.438475,0.113746,1.676509,0.039093], always preserving shape [4,4].",
            )}</p>
            <p>{t(
              "이 고정 예시는 이 장의 축, 순서, shape 규칙을 보여 줄 뿐, 학습된 실제 모델의 품질이나 attention이 무엇을 뜻하는지를 보여 주지는 않습니다. 둘째 셀은 첫 residual에서 만든 x₁을 건너뛰고 x₀를 다시 더하는 버그를 실행해서 실패로 드러냅니다.",
              "This fixed example proves the chapter's axis, order, and shape rule; it does not prove the quality or semantics of a trained model. The second cell looks at one bug more closely: the second residual adds x0 again instead of x1, and you see the run fail.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 실습이며 각 셀은 독립 실행됩니다", "Optional practice; each cell runs independently")}</strong>
                <p>{t(
                  "공유 Pyodide·NumPy 런타임은 처음 실행할 때만 불러옵니다. 다운로드에 실패하거나 고치기를 끝내지 않아도 필수 block 실습, 디버거, 이해 확인, 챕터 완료는 막히지 않습니다.",
                  "The shared Pyodide and NumPy runtime loads only on first run. A failed download or an unfinished repair does not block the required block lab, the debugger, the concept check, or chapter completion.",
                )}</p>
              </div>
            </div>
            <div className="notebook-stack">
              <NotebookCell
                title={t("pre-norm block의 단계별 값 확인", "Check the pre-norm block, stage by stage")}
                initialCode={transformerBlockStageLedgerCode}
                supportCode={transformerBlockStageLedgerSupportCode}
                description={<p>{t("실행한 뒤 token0.LN(x0), token0.x1, token0.FFN, token0.y와 일곱 단계의 [4,4] shape를 손으로 계산한 표와 견줘 보세요.", "Run the cell, then compare token0.LN(x0), token0.x1, token0.FFN, token0.y, and all seven [4,4] stage shapes with the values worked out by hand above.")}</p>}
                hint={<p>{t("TRY 줄의 주석을 풀어 x₀[0,2]에 1을 더하고, 평균, 분산, 정규화한 값과 뒤의 단계들이 함께 어떻게 바뀌는지 본 뒤 초기화하세요.", "Uncomment the TRY line to add one to x0[0,2], observe how the mean, variance, normalized coordinates, and downstream stages move together, then reset.")}</p>}
                editorMinHeight={640}
                ariaLabel={t("Transformer block 단계별 값 NumPy 코드", "NumPy code for the Transformer block, stage by stage")}
              />
              <NotebookCell
                title={t("두 번째 residual에 더하는 값 고치기", "Fix the second residual base")}
                initialCode={transformerBlockResidualRepairCode}
                description={<p>{t("처음 실행하면 y=x₀+F 때문에 max_skip_error=1.732005와 함께 assertion이 실패합니다. REPAIR 아래 한 줄에서 x₀를 x₁으로 바꿔, 첫 attention이 더한 값이 최종 y에 남도록 하세요.", "The initial run fails with max_skip_error=1.732005 because y=x0+F. On the line below REPAIR, replace x0 with x1 so the first attention update is preserved in final y.")}</p>}
                hint={<p>{t("두 번째 skip으로 더하는 값은 FFN 입력을 만든 state와 같습니다: norm2가 x₁을 읽고, residual도 x₁을 더합니다.", "The second skip source is the same state used to form the FFN input: norm2 reads x1, and the residual also adds x1.")}</p>}
                editorMinHeight={720}
                ariaLabel={t("Transformer block의 두 번째 residual을 고치는 NumPy 코드", "NumPy code for fixing the Transformer block's second residual")}
              />
            </div>
          </section>

          <OptionalLearningSection title={t("선택 심화: 원인 찾기", "Optional depth: diagnose a failure")}>
          <section className="article-section" id="debug">
            <div className="margin-label">09 — OPTIONAL REMEDIATION · REPAIR CONSOLE</div>
            <h2>{t("위치, 축, skip으로 더하는 값, FFN의 실수를 실행 결과로 바로잡습니다", "Fix position, axis, skip-source, and FFN mistakes by running them")}</h2>
            <p>{t(
              "사례마다 후보 조립을 같은 예시에 적용하고, 위치에 따른 차이, 행의 통계, residual이 그대로 지나가는지, token끼리 독립인지, 최종 shape를 다시 계산합니다. 선택지 이름이 아니라 결과가 조건에 맞아야 통과합니다.",
              "Each incident applies a candidate assembly to the same example and recomputes positional differences, row statistics, residual identity, token independence, and final shape. The resulting conditions—not an option label—must pass.",
            )}</p>
            <TransformerBlockDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 독립 연습", "Optional depth: independent practice")}>
          <div id="practice">
            <div className="margin-label">10 — OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE</div>
            <TransformerBlockPracticeDeck />
          </div>
          </OptionalLearningSection>

          <section className="article-section" id="transfer">
            <div className="margin-label">11 — TRANSFER TO A MINI TRANSFORMER</div>
            <h2>{t("block 하나의 [T,d_model] state를 logits 앞까지 넘기고, block을 더 쌓는 방법을 설계합니다", "Hand one block's [T,d_model] state to the logits stage and plan a deeper stack")}</h2>
            <div className="transformer-block-transfer-task"><strong>{t("전이 과제", "TRANSFER TASK")}</strong><p>{t(
              "두 번째 block을 쌓는다고 해 봅시다. 위치 P를 다시 더하지 않고 첫 block의 y를 다음 x로 넘긴 뒤, 어떤 LN→sublayer→ADD 두 개가 되풀이되는지 적으세요. 마지막 token에서 다음 token의 logits를 만들려면 block 밖에 final norm과 vocab projection이 더 필요하다는 것도 구분하세요.",
              "Suppose you stack a second block. Pass the first block's y as the next x without adding P again, then state which two LN-to-sublayer-to-ADD paths repeat. Also separate the final normalization and vocabulary projection needed outside the block to create next-token logits.",
            )}</p></div>
          </section>
          <section className="article-section" id="check">
            <div className="margin-label">12 — CONCEPT CHECK</div>
            <TransformerBlockConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-completion-section">
            <div className="transformer-block-completion-checklist" role="status" aria-live="polite">
              <strong>{t("완료 조건", "COMPLETION GATE")}</strong>
              <span className={labComplete ? "is-complete" : undefined}>{labComplete ? "✓" : "○"} {t("핵심 과제 3개", "Three core challenges")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("디버거 사례 4개", "Four debugger incidents")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter steps={{ lab: labComplete, quiz: conceptsMastered }} curriculumSlug={TRANSFORMER_CURRICULUM_SLUG} slug="transformer-block" canComplete={canComplete} lockedMessage={t("핵심 과제 세 개와 이해 확인 다섯 문제를 마치세요. 나머지 과제와 디버거는 선택입니다.", "Complete the three core challenges and all five concept checks. The remaining challenges and debugger are optional.")} />
          </section>

          <CitationSection
            citations={[
              {
                title: "Attention Is All You Need (Vaswani et al., 2017)",
                url: "https://research.google/pubs/attention-is-all-you-need/",
              },
              {
                title: "The Illustrated Transformer",
                url: "https://krugis.github.io/transformer-guide/",
              },
              {
                title: "AnimatedLLM — Step-by-step transformer walkthrough",
                url: "https://animatedllm.github.io",
              },
            ]}
          />

          <noscript>{t("Transformer block 활동에는 JavaScript가 필요합니다. 위 설명과 수식은 계속 읽을 수 있습니다.", "The Transformer block activities require JavaScript. The explanation and formulas above remain readable.")}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#residual",
      topic: ["잔차 연결에서 더하는 값", "residual additions"],
      example: ["입력이 10이고 첫 변환이 −4를 내면 6이 전달됩니다. 다음 변환이 +3을 내면 이 6에 더해 9가 됩니다. 연결마다 출발점이 달라집니다.", "Start at 10. A first transformation of −4 gives 6. If the next transformation returns +3, add it to that 6 to get 9. The starting value changes at each connection."],
    },
    prompt: ["잔차 연결 두 개를 차례로 지납니다. 처음 값은 7이고 각 단계의 변환 결과는 순서대로 +6과 −2입니다. 마지막 값은?", "Start at 7 and pass through two residual additions. The transformations return +6 and −2 in order. What is the final value?"],
    answer: 11,
    reasons: [
      ["첫 연결의 출력을 둘째 연결의 입력으로 쓴다.", "Use the first sum as the input to the second addition."],
      ["둘째 연결에서도 처음 값 7에 더한다.", "Add the second change to the original 7 again."],
    ],
    correct: 0,
    hint: ["첫 단계가 끝났을 때 전달되는 값을 적으세요.", "Write down what is passed on after step one."],
    explanation: ["첫 출력은 7 + 6 = 13입니다. 여기에 −2를 더해 11이 됩니다.", "The first output is 7 + 6 = 13. Adding −2 gives 11."],
  },
  title: ["잔차 연결에 무엇이 남을까요?", "What survives the residual connection?"],
  prompt: ["한 좌표의 입력값은 8입니다. 이 입력에 변환 결과를 더하는 잔차 연결을 지난 뒤의 값을 적으세요.", "One coordinate starts at 8. Enter its value after the residual connection adds the transformation to this input."],
  scenarios: [
    { condition: ["변환 결과 −3", "Transformation −3"], answer: 5 },
    { condition: ["변환 결과 0", "Transformation 0"], answer: 8 },
  ],
  example: {
    question: ["잔차 연결의 입력은 6, 변환 결과는 −2입니다. 두 경로가 합쳐지면 얼마일까요?", "The input is 6 and the transformation produces −2. What comes out of the residual addition?"],
    choices: ["4", "−2"],
    correct: 0,
    hint: ["−2는 변환된 경로의 값입니다. 변환을 건너뛴 경로에는 어떤 값이 남아 있나요?", "−2 comes from the transformed path. What value travels along the path that skips the transformation?"],
    explanation: ["원래 입력도 한 번 더해져 6 + (−2) = 4가 됩니다.", "The original input contributes once, giving 6 + (−2) = 4."],
  },
  commonMistake: {
    values: [-3, 0],
    hint: ["변환 경로의 값만 적었습니다. 이 경로를 건너뛰어 합류하는 값은 무엇인가요?", "This is the transformation alone. What value travels along the skip path to join it?"],
  },
  hint: ["변환 경로와 함께 입력을 그대로 전달하는 경로도 따라가세요.", "Trace the unchanged input path alongside the transformation."],
  explanation: ["A에서는 8 + (−3)을 계산합니다. B에서는 변환이 0이어도 입력 8이 그대로 전달됩니다.", "A adds 8 + (−3). In B a zero transformation leaves the original 8 intact."],
} satisfies PredictionTask;
