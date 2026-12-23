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
  miniTransformerGenerationRepairCode,
  miniTransformerLmHeadUpdateCode,
  miniTransformerLmHeadUpdateSupportCode,
} from "../../data/miniTransformerNotebook";
import {
  MINI_TRANSFORMER_TRAINING_TEXT,
  canCompleteMiniTransformerChapter,
  createShiftedNextTokenTargets,
  meanNextTokenCrossEntropy,
  miniTransformerVocabulary,
  runMiniTransformer,
} from "../../features/mini-transformer/mini-transformer-model";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LabRecall, TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { MiniTransformerConceptCheck } from "./MiniTransformerConceptCheck";
import { MiniTransformerDebuggerLab } from "./MiniTransformerDebuggerLab";
import { MiniTransformerLab } from "./MiniTransformerLab";
import { MiniTransformerPracticeDeck } from "./MiniTransformerPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "boundary", label: "블록에서 언어 모델로" },
    { id: "shift", label: "입력과 다음 정답" },
    { id: "forward", label: "번호에서 점수까지" },
    { id: "loss", label: "확률과 손실" },
    { id: "decode", label: "한 단어씩 생성하기" },
    { id: "mini-transformer-lab", label: "핵심 과제 3개" },
    { id: "numpy-bridge", label: "선택 · NumPy로 확인" },
    { id: "debug", label: "선택 · 모델 디버깅" },
    { id: "practice", label: "선택 · 독립 수행" },
    { id: "transfer", label: "실제 모델로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "boundary", label: "From a block to a language model" },
    { id: "shift", label: "Shift inputs and targets" },
    { id: "forward", label: "From IDs to logits" },
    { id: "loss", label: "Softmax, loss, one update" },
    { id: "decode", label: "Autoregressive decoding" },
    { id: "mini-transformer-lab", label: "Three core challenges" },
    { id: "numpy-bridge", label: "Verify boundaries in NumPy" },
    { id: "debug", label: "Optional · Debug model boundaries" },
    { id: "practice", label: "Optional · Independent performance" },
    { id: "transfer", label: "Transfer to real models" },
    { id: "check", label: "Concept check" },
  ],
} as const;

function tokenLabel(id: number) {
  const token = miniTransformerVocabulary[id];
  return token.kind === "bos" || token.kind === "eos" ? token.kind.toUpperCase() : token.text;
}

function NextTokenExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [row, setRow] = useState(1);
  const [trace] = useState(() => runMiniTransformer(MINI_TRANSFORMER_TRAINING_TEXT));
  const targets = createShiftedNextTokenTargets(trace.tokenIds);
  const target = targets[row];
  const allowed = trace.block.attention.heads[0].allowed[row];
  const prefix = trace.tokenIds.filter((_, i) => allowed[i]).map(tokenLabel);
  const probabilities = trace.probabilities[row];
  const best = probabilities.indexOf(Math.max(...probabilities));
  const loss = meanNextTokenCrossEntropy([trace.logits[row]], [target]);
  return (
    <NumberExample
      question={t("모델의 첫 선택이 항상 정답일까요?", "Is the top prediction always correct?")}
      lab="#mini-transformer-lab"
      practice={t(
        `‘${prefix.join(" ")}’ 다음의 정답은 ‘${tokenLabel(target)}’입니다. 실습 ③에서는 ‘the’ 다음을 예측합니다. ‘the’ 행이 어느 단어까지 볼 수 있어야 할까요?`,
        `After “${prefix.join(" ")}”, the target is “${tokenLabel(target)}”. Task 3 predicts what comes after “the”. How far should the row for “the” be able to see?`,
      )}
      calculation={<>
        <table className="mini-transformer-shift-example">
          <caption>{t("한 칸 뒤의 토큰이 정답입니다.", "The next token is the target.")}</caption>
          <tbody>
            <tr><th scope="row">{t("입력", "Input")}</th>{trace.tokenIds.map((id, i) => (
              <td key={id} data-current={i === row}>{tokenLabel(id)}</td>
            ))}</tr>
            <tr><th scope="row">{t("정답", "Target")}</th>{targets.map((id, i) => (
              <td key={id} data-current={i === row}>{tokenLabel(id)}</td>
            ))}</tr>
          </tbody>
        </table>
        <p>{t("위치는 0부터 셉니다. 지금 위치를 t라고 쓰면 정답은 한 칸 뒤인 t+1에 있습니다.", "Count from zero. At position t, the target is one place ahead at t+1.")}</p>
        <code>t = {row} · {tokenLabel(trace.tokenIds[row])} → {tokenLabel(target)}</code>
        <p>{t("정답에 준 확률이 낮을수록 손실이 커집니다. ln은 자연로그입니다. 계산에는 반올림 전 확률을 씁니다.", "A lower probability for the target means a higher loss. ln is the natural logarithm. Calculation uses the unrounded probability.")}</p>
        <code>−ln({probabilities[target].toFixed(4)}) ≈ {loss.toFixed(3)}</code>
      </>}
    >
      <p>{t("‘the cat sat.’에서 어디까지 읽을지 고르세요. BOS는 문장 시작, EOS는 끝입니다. 마침표도 한 칸을 차지합니다.", "Choose where to stop reading “the cat sat.”. BOS marks the start and EOS the end. The period takes a position too.")}</p>
      <NumberOptions label={t("여기까지 읽기", "Read through")} selected={row} onSelect={setRow}
        options={trace.tokenIds.map((id, value) => ({ value, label: tokenLabel(id) }))} />
      <div role="status" aria-atomic="true">
        <p>{t("보이는 입력", "Visible input")} · <strong>{prefix.join(" ")}</strong></p>
        <table>
          <thead><tr><th>{t("기준", "Source")}</th><th>{t("토큰", "Token")}</th><th>{t("모델 확률", "Probability")}</th></tr></thead>
          <tbody>
            <tr data-highlight="true"><th scope="row">{t("실제 정답", "Target")}</th><td>{tokenLabel(target)}</td><td>{(probabilities[target] * 100).toFixed(1)}%</td></tr>
            <tr><th scope="row">{t("모델의 첫 선택", "Top prediction")}</th><td>{tokenLabel(best)}</td><td>{(probabilities[best] * 100).toFixed(1)}%</td></tr>
          </tbody>
        </table>
        <p>{best === target
          ? t("정답에 가장 높은 확률을 줬습니다. 100%보다 낮으므로 손실은 남습니다.", "The target ranks first. Its probability is below 100%, so the loss is still positive.")
          : t("이 작은 모델의 첫 선택이 틀렸습니다. 학습할 때는 문장에 실제로 이어진 토큰의 확률로 손실을 구합니다.", "This small model’s top choice is wrong. Training measures loss from the probability of the token that actually follows.")}</p>
      </div>
    </NumberExample>
  );
}

export function MiniTransformerChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "mini-transformer");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labComplete, setLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteMiniTransformerChapter({ labComplete, debuggerComplete, conceptsMastered });

  return (
    <main className="chapter-shell mini-transformer-chapter-shell">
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
          <header className="lesson-hero mini-transformer-lesson-hero">
            <p className="eyebrow">{t("한 단어씩 문장 이어 쓰기", "Writing one word at a time")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">10</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="mini-transformer" ko="③ 미래 단어를 가려 보세요" en="3 · Mask future tokens" />
            <p className="lesson-deck">{t(
              "the cat을 읽은 모델이 다음 단어로 sat를 고를까요? 브라우저에서 작은 언어 모델을 실행해 정답에 얼마나 높은 확률을 주는지 확인하고, 모델이 고른 단어로 문장도 이어 보세요.",
              "After “the cat”, will the model pick “sat”? Run a tiny language model in the browser, check the probability it gives the target, and continue a sentence with its own choices.",
            )}</p>
            <NumberExampleLink href="#shift" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("문장 앞뒤에 시작과 끝 표시를 붙이고 다음 단어를 정답으로 짝짓습니다.", "Pair each input with its next token, including start and end markers.")}</li>
                <li>{t("미래를 가려 정답을 미리 읽지 못하는지 확인합니다.", "Check that the model cannot read the answer in advance.")}</li>
                <li>{t("다음 단어 후보들의 점수를 확률로 바꾸고 정답의 확률을 찾습니다.", "Turn candidate scores into probabilities and find the target’s probability.")}</li>
                <li>{t("마지막 점수 계산만 한 번 바꿔 같은 문장의 손실이 줄었는지 봅니다.", "Update the final scoring step once and check the loss on the same sentence.")}</li>
                <li>{t("단어를 하나씩 덧붙이고 문장 끝이나 길이 한도에서 멈춥니다.", "Append one token at a time until the end marker or length limit.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="mini-transformer" />

          <section className="article-section" id="boundary">
            <div className="margin-label">01 — CAPSTONE BOUNDARY</div>
            <h2>{t("한 단어의 숫자 네 개로 다음 단어 후보 여덟 개에 점수를 줍니다", "Turn four numbers into scores for eight possible next tokens")}</h2>
            <p>{t(
              "앞 장의 블록을 통과하면 단어 하나에 숫자 네 개가 남습니다. 이 숫자의 중심과 크기를 맞춘 뒤 사전에 있는 후보 여덟 개에 점수를 줍니다. 마지막 점수 계산을 언어 모델 헤드(LM head)라고 합니다.",
              "The previous block leaves four numbers per token. After normalizing them, the model scores eight candidates from its vocabulary. This final scoring step is the language model head (LM head).",
            )}</p>
            <div className="mini-transformer-boundary-grid" role="group" aria-label={t("Mini Transformer 전체 구성", "The complete Mini Transformer")}>
              <article><span>TEXT</span><strong>token IDs</strong><p>BOS · vocabulary · EOS</p></article>
              <article><span>DECODER</span><strong>[T,d_model]</strong><p>E+P · causal block · final LN</p></article>
              <article><span>LM HEAD</span><strong>[T,V]</strong><p>logits · probability · loss</p></article>
              <article><span>CONTROLLER</span><strong>next token</strong><p>append · rerun · stop</p></article>
            </div>
            <div className="concept-callout mini-transformer-prerequisite"><span className="callout-mark">↩</span><div>
              <strong>{t("선행 개념", "Prerequisites")}</strong>
              <p>{t("문장을 토큰으로 나누고, 미래를 가린 채 블록을 실행합니다. 훈련 장의 소프트맥스로 점수를 확률로 바꿉니다.", "Split the text into tokens and run the block with the future hidden. Use softmax from the training chapter to turn scores into probabilities.")}</p>
              <PreviousChapterLink />
            </div></div>
          </section>

          <section className="article-section" id="shift">
            <div className="margin-label">02 — TOKENIZE AND SHIFT</div>
            <h2>{t("지금 읽은 단어 바로 다음이 정답입니다", "Predict the next token at each position")}</h2>
            <NextTokenExample />
            <p>{t(
              "입력 줄은 문장 시작(BOS)부터 마침표까지입니다. 정답 줄은 입력을 한 칸 왼쪽으로 옮기고 끝에 EOS를 붙입니다. 둘째 칸에서 the를 읽을 때 정답은 cat입니다.",
              "The input runs from BOS through the period. Shift it one place left and append EOS to get the targets. In the second column the input is “the” and the target is “cat”.",
            )}</p>
            <p>{t(
              "학습할 때 모델이 방금 예측한 단어 대신 실제 앞 단어를 입력으로 주는 방식을 teacher forcing이라고 합니다. 이 실습은 소문자 영단어와 마침표에 번호를 붙이고, 목록에 없는 단어는 UNK로 표시합니다.",
              "Feeding the true preceding words during training is called teacher forcing. The exercise assigns IDs to lowercase English words and periods, using UNK for words outside its vocabulary.",
            )}</p>
            <MathFormula latex={String.raw`x_t=[w_0,\ldots,w_t]\quad\longrightarrow\quad y_t=w_{t+1}`} display />
          </section>

          <section className="article-section" id="forward">
            <div className="margin-label">03 — FORWARD PATH AND SHAPES</div>
            <h2>{t("vocab 크기만 한 폭은 block 안이 아니라 LM head에서 처음 나타납니다", "Vocabulary width first appears at the LM head, not inside the block")}</h2>
            <div className="mini-transformer-flow" role="group" aria-label={t("Mini Transformer forward 계산 순서", "Mini Transformer forward computation order")}>
              <article><span>LOOKUP + POSITION</span><strong>X₀</strong><p>[T,d]</p></article><span aria-hidden="true">→</span>
              <article><span>PRE-LN BLOCK</span><strong>H</strong><p>[T,d]</p></article><span aria-hidden="true">→</span>
              <article><span>FINAL LN</span><strong>Ĥ</strong><p>[T,d]</p></article><span aria-hidden="true">→</span>
              <article><span>VOCAB PROJECTION</span><strong>Z</strong><p>[T,V]</p></article>
            </div>
            <figure className="chapter-shape-ledger">
              <figcaption>{t("END-TO-END SHAPE LEDGER · vocab 폭이 처음 생기는 자리를 따로 짚어 읽으세요", "END-TO-END SHAPE LEDGER · Find where vocabulary width first appears")}</figcaption>
              <div className="chapter-shape-ledger-scroll">
                <table>
                  <thead><tr><th scope="col">STAGE</th><th scope="col">INPUT</th><th scope="col">OUTPUT</th><th scope="col">READ</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">TOKENIZER</th><td>{t("문자열", "text")}</td><td>ids · [T]</td><td>{t("BOS와 고정된 vocab", "BOS and fixed vocabulary")}</td></tr>
                    <tr><th scope="row">DECODER BLOCK</th><td>ids · [T]</td><td>H · [T,d]</td><td>{t("causal hidden state", "causal hidden state")}</td></tr>
                    <tr><th scope="row">LM HEAD</th><td>Ĥ · [T,d]</td><td>Z · [T,V]</td><td>{t("행마다 vocab 후보 점수", "vocabulary candidates per row")}</td></tr>
                    <tr><th scope="row">DECODE</th><td>{t("마지막 행 · [V]", "last row · [V]")}</td><td>{t("다음 token · 스칼라", "next token · scalar")}</td><td>{t("덧붙이기 → prefix 다시 실행", "append → rerun prefix")}</td></tr>
                  </tbody>
                </table>
              </div>
            </figure>
            <div className="mini-transformer-formula-stack">
              <MathFormula latex={String.raw`H=\operatorname{Block}(E[\mathrm{ids}]+P),\qquad \hat H=\operatorname{LN}_{final}(H)`} display />
              <MathFormula latex={String.raw`Z=\hat H W_{vocab}+b_{vocab},\qquad W_{vocab}\in\mathbb{R}^{d_{model}\times V}`} display />
            </div>
          </section>

          <section className="article-section" id="loss">
            <div className="margin-label">04 — STABLE PROBABILITIES AND ONE UPDATE</div>
            <h2>{t("prefix마다 vocab 후보끼리 경쟁시키고, 한 칸 민 target의 loss를 평균합니다", "Make vocabulary candidates compete within each prefix and average the shifted-target loss")}</h2>
            <p>{t(
              "행마다 가장 큰 logit을 먼저 빼도 Softmax 확률은 그대로이고 overflow는 피할 수 있습니다. 활동에서는 hidden state를 고정하고 W_vocab과 b_vocab만 한 번 update합니다. corpus 전체로 처음부터 끝까지 학습하는 것이 아니라, gradient, loss, LM head가 맞물리는지 확인하는 작은 학습 실험입니다.",
              "Subtracting the maximum logit within each row preserves softmax probabilities while avoiding overflow. The activity freezes hidden states and updates only W_vocab and b_vocab once. This is a small experiment with the gradient, the loss, and the LM head. It is not end-to-end training on a corpus.",
            )}</p>
            <div className="mini-transformer-formula-stack">
              <MathFormula latex={String.raw`p_{t,v}=\frac{e^{z_{t,v}-\max_jz_{t,j}}}{\sum_k e^{z_{t,k}-\max_jz_{t,j}}},\qquad L=-\frac1T\sum_t\log p_{t,y_t}`} display />
              <MathFormula latex={String.raw`W'_{vocab}=W_{vocab}-\eta\nabla_W L,\qquad b'_{vocab}=b_{vocab}-\eta\nabla_b L`} display />
            </div>
          </section>

          <section className="article-section" id="decode">
            <div className="margin-label">05 — AUTOREGRESSIVE CONTROLLER</div>
            <h2>{t("학습에서는 모든 행을, 생성에서는 마지막 행만 씁니다", "Training uses every row; generation uses only the last row")}</h2>
            <p>{t(
              "teacher forcing은 한 칸 민 target 여러 개의 loss를 한꺼번에 계산하지만, 생성할 때는 지금 prefix의 마지막 행만 다음 token 분포로 씁니다. 이 예시에는 KV cache가 없어서, token 하나를 덧붙일 때마다 prefix 전체를 다시 실행합니다. EOS를 만나거나 maxNewTokens에 이르면 반드시 멈춥니다.",
              "Teacher forcing computes loss for several shifted targets in parallel, but generation uses only the current prefix's last row as the next-token distribution. This example implements no KV cache, so it reruns the full prefix after appending each token. It must stop on EOS or at maxNewTokens.",
            )}</p>
            <ol className="mini-transformer-decode-steps">
              <li>{t("현재 prefix를 tokenize하고 forward한다.", "Tokenize and run the current prefix.")}</li>
              <li>{t("이 활동에서는 마지막 [V] 행에서 점수가 가장 큰 token을 고른다(greedy argmax).", "In this activity, choose the greedy argmax token from the final [V] row.")}</li>
              <li>{t("token을 덧붙이고, EOS인지 한도에 닿았는지 본 뒤 필요하면 되풀이한다.", "Append the token, check EOS and the limit, then repeat if needed.")}</li>
            </ol>
          </section>

          <div id="mini-transformer-lab" className="lab-entry">
            <LabRecall
              question={t("문장 시작 표시도 한 칸을 차지할까요?", "Does the start marker take a position?")}
              explanation={t(
                "BOS는 문장의 시작을 나타내는 토큰입니다. BOS the cat을 읽으면 앞 장의 블록에서 세 행이 나옵니다. 각 행의 숫자 네 개로 다음 토큰 후보 여덟 개에 점수를 줍니다. ③에서는 각 행이 어디까지 읽었는지 먼저 확인하세요.",
                "BOS marks the start of a sentence. Reading BOS the cat produces three rows from the block you just built. Four numbers per row become scores for eight possible next tokens. In task 3, check which positions each row can see.",
              )}
              example="#shift"
            />
            <MiniTransformerLab onCompletionChange={setLabComplete} />
          </div>

          <section className="article-section mini-transformer-python-bridge" id="numpy-bridge">
            <div className="margin-label">07 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("한 칸 민 loss와 생성 loop를 실제 NumPy로 따로 확인합니다", "Verify shifted loss and the generation controller separately in real NumPy")}</h2>
            <p>{t(
              "첫 셀은 고정 tokenizer가 만든 [BOS,the,cat,sat,.] ID와, 챕터 예시에서 손으로 옮겨 온 final LayerNorm 뒤의 hidden state를 씁니다. [5,8] LM-head logits에서 행마다 stable Softmax와 한 칸 민 cross entropy를 계산한 뒤, hidden state는 고정하고 vocab projection과 bias만 gradient descent로 한 번 갱신합니다. 둘째 셀에서는 \"the cat\" prefix에 greedy token을 덧붙이고, 매번 prefix 전체를 다시 계산하다가 EOS나 최대 길이에서 멈추는 생성 loop를 고칩니다.",
              "The first cell uses IDs from the fixed tokenizer—[BOS, the, cat, sat, .]—and final-LayerNorm hidden states copied by hand from the chapter example. It computes row-wise stable softmax and shifted cross entropy over [5,8] LM-head logits, freezes the hidden states, and applies one gradient-descent update only to the vocabulary projection and bias. The second cell repairs a controller that must append each greedy token to the \"the cat\" prefix, recompute the full prefix, and stop on EOS or at max length.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 각 셀은 독립적입니다", "Optional extension; each cell is independent")}</strong>
                <p>{t(
                  "공유 Pyodide 런타임과 NumPy는 처음 실행할 때만 불러옵니다. 두 셀은 입력, 함수, 확인할 값을 각자 다시 만들며, 필수 실습, 디버거, 이해 확인, 완료 조건에 들어가지 않습니다. 런타임을 받지 못해도 챕터 완료에는 영향이 없습니다.",
                  "The shared Pyodide runtime and NumPy load only on first run. Each cell rebuilds its own inputs, functions, and assertions, and neither is part of the required lab, the debugger, the concept check, or chapter completion. A failed runtime download cannot block chapter completion.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("한 칸 민 cross entropy와 LM head 한 번 갱신", "Shifted cross entropy and one LM-head update")}
              initialCode={miniTransformerLmHeadUpdateCode}
              supportCode={miniTransformerLmHeadUpdateSupportCode}
              description={<p>{t("입력 ID [0,1,2,3,4]를 target [1,2,3,4,5]와 맞춥니다. logits shape (5,8), loss 1.655967, gradient L2 0.728164를 확인하고, learning rate 0.2로 gradient를 빼는 올바른 update가 같은 batch의 loss를 1.552597로 낮추는지 실행해 보세요. 거꾸로 gradient를 더하면 1.764646으로 오릅니다.", "Align input IDs [0,1,2,3,4] with targets [1,2,3,4,5]. Run the cell to verify logits shape (5,8), loss 1.655967, and gradient L2 0.728164, then confirm that a correct subtractive update at learning rate 0.2 lowers same-batch loss to 1.552597. Adding the gradient instead raises it to 1.764646.")}</p>}
              hint={<p>{t("각 행의 정답 위치에서 확률에 1을 빼고 전체를 5로 나눠 G를 만드세요. W의 기울기는 hidden.T @ G, b의 기울기는 G.sum(axis=0)입니다. 각 기울기에 학습률을 곱해 해당 파라미터에서 빼세요. learning_rate를 -0.2로 바꿔 보세요. 초기화한 뒤에는 0.2를 유지하고 updated_projection과 updated_bias의 −를 둘 다 +로 바꾸세요. 두 실행의 방향과 loss를 비교하세요.", "Subtract 1 from each target probability and divide the whole table by 5 to get G. The gradients are hidden.T @ G for W and G.sum(axis=0) for b. Subtract each gradient times the learning rate from its parameter. Try learning_rate = -0.2. Then reset, keep 0.2 and change both minus signs in updated_projection and updated_bias to plus. Compare the directions and losses.")}</p>}
              editorMinHeight={660}
              ariaLabel={t("한 칸 민 cross entropy와 LM head 갱신 NumPy 코드", "NumPy code for shifted cross entropy and an LM-head update")}
            />
            <NotebookCell
              title={t("덧붙이고, 다시 계산하고, 멈추는 생성 loop 고치기", "Fix the append, recompute, and stop generation loop")}
              initialCode={miniTransformerGenerationRepairCode}
              description={<p>{t("기본 코드는 새 token으로 prefix의 마지막 항목을 덮어써서 길이가 계속 3입니다. REPAIR 아래 한 줄을 prefix.append(next_token_id)로 바꾸면 sat → . → cat → cat → cat을 생성하고, prefix 길이가 3→4→5→6→7로 늘다가 최대 길이에서 멈춥니다.", "The default code overwrites the final prefix item, so its length remains three. Change the line below REPAIR to prefix.append(next_token_id): generation becomes sat → . → cat → cat → cat, prefix lengths grow 3→4→5→6→7, and the controller stops at max length.")}</p>}
              hint={<p>{t("greedy argmax는 지금 prefix 전체의 마지막 logits 행에서 고릅니다. 이 예시에는 KV cache가 없으므로, token을 덧붙인 뒤 다음 loop에서 prefix 전체를 다시 넘겨야 합니다.", "Greedy argmax selects from the last logits row of the current full prefix. This example has no KV cache, so append the token and pass the whole enlarged prefix again on the next loop.")}</p>}
              editorMinHeight={780}
              ariaLabel={t("생성 loop를 고치는 NumPy 코드", "NumPy code for fixing the generation loop")}
            />
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("이 두 실험이 보여 주는 것과 보여 주지 않는 것을 구분하세요", "Separate what these two cells show from what they do not")}</strong>
                <p>{t(
                  "이 실행이 보여 주는 것은 한 칸 어긋난 입력과 target의 짝, vocab 축으로 구한 CE, LM head를 한 번 update한 방향, greedy 생성에서 덧붙이고 다시 계산하고 멈추는 조건입니다. tokenizer의 품질, block 전체를 처음부터 끝까지 학습하는 것, 일반적인 문장 생성 품질, 학습된 언어 모델, KV cache가 맞는지는 보여 주지 않습니다. 생성된 token은 학습 결과가 아니라 손으로 정한 예시입니다.",
                  "These runs show four things: inputs and targets are shifted by one, cross entropy is taken over the vocabulary axis, one LM-head update moves in the right direction, and greedy generation appends, recomputes, and stops correctly. They show nothing about tokenizer quality, end-to-end training of the block, the quality of generated text, a learned language model, or the correctness of a KV cache. Generation tokens come from a hand-authored example, not training.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="debug">
            <div className="margin-label">08 — OPTIONAL REMEDIATION · REPAIR CONSOLE</div>
            <h2>{t("tokenizer, causal 조건, LM head, 생성 loop의 실수를 실행 결과로 바로잡습니다", "Fix the tokenizer, causality, the LM head, and the decoding loop by running them")}</h2>
            <p>{t(
              "사례마다 후보 조립을 같은 작은 예시에 실제로 적용하고, 한 칸 민 ID, 미래 정보가 새는지, 행마다 확률의 합, loss 변화, prefix 다시 실행, 멈춘 이유를 다시 계산합니다. 그럴듯하게 들리는 선택지가 아니라 수치가 조건에 맞아야 통과합니다.",
              "Each incident executes a candidate assembly on the same tiny example and recomputes shifted IDs, future leakage, row probability sums, loss movement, prefix replay, and stop reason. What must pass are the numbers, not an option that merely sounds right.",
            )}</p>
            <MiniTransformerDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>

          <section className="article-section" id="practice">
            <div className="margin-label">09 — OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE</div>
            <MiniTransformerPracticeDeck />
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">10 — TRANSFER BEYOND THE EXAMPLE</div>
            <h2>{t("문장을 한 단어 더 이어 쓰면 무엇이 바뀔까요?", "What changes when the model adds one more word?")}</h2>
            <div className="mini-transformer-transfer-task"><strong>{t("생각해 보기", "Try it")}</strong><p>{t("BOS the cat의 세 행에서 각각 후보 여덟 개의 점수를 얻습니다. 생성할 때는 마지막 행을 보고 다음 토큰을 고릅니다. sat를 붙이면 네 행 중 어느 행으로 다음 토큰을 고를까요? 이 예제에서 블록을 더 쌓아도 한 행의 숫자는 네 개이고, 출력층을 거치면 여덟 개가 됩니다.", "BOS the cat gives three rows of eight scores each. During generation the last row chooses the next token. After adding sat, which of the four rows should you use next? Even with more blocks in this example, each row still has four numbers until the output layer turns them into eight scores.")}</p></div>
            <details className="optional-learning-section">
              <summary>{t("선택 심화 · 긴 문장에서 계산을 줄이는 방법", "Optional · Saving work on longer sentences")}</summary>
              <p className="optional-learning-section-content">{t(
                "블록을 열두 개 쌓고 문장을 한 토큰씩 늘린다고 상상해 보세요. 미래를 가리면 앞선 토큰은 뒤에 붙인 토큰을 볼 수 없습니다. 그래서 각 층에서 이미 계산한 단서(K)와 값(V)을 저장해 두었다가 다음 단계에서 다시 쓸 수 있어요. 이를 KV 캐시라고 합니다. 같은 입력과 가중치로 처음부터 계산했을 때와 다음 토큰의 점수가 같은지 비교하면 이 방법을 검증할 수 있습니다.",
                "Imagine twelve blocks generating a sentence one token at a time. With future tokens masked, earlier tokens cannot see the new one. We can save the keys (K) and values (V) already computed in each layer and reuse them on the next step. This is a KV cache. Check it by comparing next-token scores with a full calculation using the same input and weights.",
              )}</p>
            </details>
            <AppliedTransferCheck chapterSlug="mini-transformer" />
          </section>

          <section className="article-section" id="check">
            <div className="margin-label">11 — CONCEPT CHECK</div>
            <MiniTransformerConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-completion-section">
            <div className="mini-transformer-completion-checklist" role="status" aria-live="polite">
              <strong>{t("완료 조건", "COMPLETION GATE")}</strong>
              <span className={labComplete ? "is-complete" : undefined}>{labComplete ? "✓" : "○"} {t("핵심 과제 3개", "Three core challenges")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("디버거 사례 4개", "Four debugger incidents")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter steps={{ lab: labComplete, quiz: conceptsMastered }} curriculumSlug={TRANSFORMER_CURRICULUM_SLUG} slug="mini-transformer" canComplete={canComplete} lockedMessage={t("핵심 과제 세 개와 이해 확인 다섯 문제를 마치세요. 나머지 과제와 디버거는 선택입니다.", "Complete the three core challenges and all five concept checks. The remaining challenges and debugger are optional.")} />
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
                title: "Andrej Karpathy — Neural Networks: Zero to Hero",
                url: "https://karpathy.ai/zero-to-hero.html",
              },
              {
                title: "LLM Cutaway — Real GPU-backed transformer",
                url: "https://github.com/Letemoin/llm-cutaway",
              },
            ]}
          />

          <noscript>{t("Mini Transformer 활동에는 JavaScript가 필요합니다. 위 설명과 수식은 계속 읽을 수 있습니다.", "The Mini Transformer activities require JavaScript. The explanation and formulas above remain readable.")}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#shift",
      topic: ["한 칸씩 옮긴 예측 목표", "next-token targets"],
      example: ["문장 [8, 3, 5, 1]의 입력은 [8, 3, 5]이고 목표는 [3, 5, 1]입니다. 두 줄을 나란히 쓰면 각 입력 위치에서 무엇을 예측할지 보입니다.", "For [8, 3, 5, 1], write inputs [8, 3, 5] above targets [3, 5, 1]. Each column pairs an input with the token it predicts."],
    },
    prompt: ["문장 [4, 2, 7, 9, 6]으로 다음 토큰을 예측합니다. 앞에서 두 번째 입력인 2의 행이 맞혀야 할 토큰 번호는?", "Train on [4, 2, 7, 9, 6] to predict the next token. Which token ID is the target for the second input, 2?"],
    answer: 7,
    reasons: [
      ["문장 마지막 토큰을 모든 행의 목표로 둔다.", "Use the last token as the target for every row."],
      ["각 행에서 바로 다음 위치의 토큰을 목표로 둔다.", "Target the token one position after each input."],
    ],
    correct: 1,
    hint: ["입력과 목표를 한 칸 어긋나게 나란히 적어 보세요.", "Align inputs and targets with a one-position shift."],
    explanation: ["목표는 [2, 7, 9, 6]이므로 두 번째 행의 목표는 7입니다.", "Targets are [2, 7, 9, 6]. The second target is 7."],
  },
  title: ["마지막 입력이 예측할 토큰은?", "Which token follows the final input?"],
  prompt: ["훈련 문장의 처음 세 토큰을 입력합니다. 마지막 입력 위치가 맞혀야 할 다음 토큰의 번호를 적으세요.", "Feed the first three tokens of each training sequence into the model. Which token ID is the target at the last input position?"],
  scenarios: [
    { condition: "[4, 7, 2, 9]", answer: 9 },
    { condition: "[4, 7, 2, 6]", answer: 6 },
  ],
  example: {
    question: ["문장 [5, 8, 3]에서 입력이 [5, 8]입니다. 첫 입력 위치가 예측할 토큰은 무엇일까요?", "For the sequence [5, 8, 3], the input is [5, 8]. Which token should the first input position predict?"],
    choices: ["5", "8"],
    correct: 1,
    hint: ["5는 첫 위치에서 이미 본 토큰입니다. 바로 오른쪽에는 무엇이 있나요?", "The first position has already seen 5. What comes immediately to its right?"],
    explanation: ["입력 5의 목표는 8이고, 입력 8의 목표는 3입니다. 각 위치에서 한 칸씩 오른쪽을 보세요.", "The target for 5 is 8 and the target for 8 is 3. Move one position to the right for each target."],
  },
  commonMistake: {
    values: [2, 2],
    hint: ["입력의 마지막 토큰 번호입니다. 그 위치에서 예측해야 할 토큰은 원래 문장의 어느 칸에 있나요?", "This is the last input token. Where in the original sequence is the token that this position must predict?"],
  },
  hint: ["입력과 같은 길이의 정답 배열을 한 칸 오른쪽에서 시작해 보세요.", "Start the target sequence one position later and keep its length equal to the input length."],
  explanation: ["두 입력은 [4, 7, 2]로 같습니다. 정답 배열은 [7, 2, 9]와 [7, 2, 6]이므로 마지막 목표가 달라집니다.", "Both inputs are [4, 7, 2]. Their targets are [7, 2, 9] and [7, 2, 6], so the final target differs."],
} satisfies PredictionTask;
