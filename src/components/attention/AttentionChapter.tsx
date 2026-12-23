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
  attentionThreeQueryCode,
  attentionValueReadRepairCode,
} from "../../data/attentionNotebook";
import { calculateAttentionRows, canCompleteAttentionChapter } from "../../features/attention/attention-model";
import { useLocale } from "../../features/localization/localization";
import { AttentionPipelineExplorer } from "../AttentionPipelineExplorer";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { MatrixGrid } from "../interactive/MatrixGrid";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LabRecall, TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { AttentionConceptCheck } from "./AttentionConceptCheck";
import { AttentionDebuggerLab } from "./AttentionDebuggerLab";
import { AttentionPracticeDeck } from "./AttentionPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "bottleneck", label: "RNN 병목에서 직접 읽기로" },
    { id: "roles", label: "질문 · 키 · 값" },
    { id: "routing", label: "점수로 비율 정하기" },
    { id: "attention-lab", label: "필수 Attention 실습" },
    { id: "causal-ledger", label: "Q·K·V를 바꾸면 생기는 일" },
    { id: "numpy-bridge", label: "NumPy routing bridge" },
    { id: "debug", label: "선택 · routing 규칙 디버깅" },
    { id: "practice", label: "선택 · 독립 Attention 연습" },
    { id: "transfer", label: "Self-Attention으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "bottleneck", label: "From RNN bottleneck to direct reads" },
    { id: "roles", label: "Query, key, and value" },
    { id: "routing", label: "From scores to weights" },
    { id: "attention-lab", label: "Required Attention lab" },
    { id: "causal-ledger", label: "Q/K/V causal ledger" },
    { id: "numpy-bridge", label: "NumPy routing bridge" },
    { id: "debug", label: "Optional · Debug routing rules" },
    { id: "practice", label: "Optional · Independent Attention practice" },
    { id: "transfer", label: "Transfer to Self-Attention" },
    { id: "check", label: "Concept check" },
  ],
} as const;

const workedQuery = [[1, 0]];
const workedKeys = [[1.5, 0], [0, 1], [-0.5, 0.5]];
const workedValues = [[1, 0, 0.2], [0, 1, 0.1], [0.2, 0.8, 1]];
const queries = [workedQuery[0], [0, 1], [0, 0]];

function AttentionExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [queryIndex, setQueryIndex] = useState(0);
  const [red, setRed] = useState(1);
  const q = queries[queryIndex];
  const words = locale === "ko" ? ["빨간", "자동차", "달린다"] : ["red", "car", "moves"];
  const { scores: [scores], weights: [weights], contexts: [context], values } = calculateAttentionRows({
    queries: [q],
    keys: workedKeys,
    values: workedValues.map(([x, y, z], i) => [i === 0 ? red : x, y, z]),
  });
  const equalShares = weights.every(weight => weight === weights[0]);
  const leadingWord = words[weights.indexOf(Math.max(...weights))];
  const shares = weights.map(weight => weight.toFixed(3));
  const result = context.map(value => value.toFixed(3));
  return (
    <NumberExample
      question={t("값만 바꿔도 섞는 비율이 달라질까요?", "Does changing a value change the mixing weights?")}
      lab="#attention-lab"
      practice={t(
        `여기서 질문 [${q.join(", ")}]으로 구한 결과의 첫 수는 ${result[0]}입니다. 실습은 ‘누가?’로 시작합니다. 어떤 단서의 비율이 가장 클지 고르고 실행 후 가중치 표를 확인하세요.`,
        `Query [${q.join(", ")}] gives ${result[0]} as the first output here. The lab starts with “Who?”. Predict which clue gets the greatest weight, then check the weights after running.`,
      )}
      calculation={<>
        <p>{t("‘빨간’의 점수는 질문과 단서(키)의 같은 자리끼리 곱한 뒤 더합니다.", "For the score of “red”, multiply matching entries of the query and its key, then add.")}</p>
        <code>{q[0]} × {workedKeys[0][0]} + {q[1]} × {workedKeys[0][1]} = {scores[0]}</code>
        <p>{t("결과의 첫 칸은 각 비율에 값의 첫 숫자를 곱해 더합니다. 화면에만 반올림해서 표시합니다.", "For the first output, multiply each weight by the first number of its value and add. Only the display is rounded.")}</p>
        <code>{shares.map((share, i) => `${share} × ${values[i][0]}`).join(" + ")} ≈ {result[0]}</code>
      </>}
    >
      <p>{t("먼저 질문을 바꿔 가장 긴 막대를 찾으세요. 그다음 질문은 그대로 두고 ‘빨간’의 첫 값만 2로 바꿔 보세요.", "Change the query and find the longest bar. Then keep the query fixed and change only the first value of “red” to 2.")}</p>
      <NumberOptions label={t("질문", "Query")} selected={queryIndex} onSelect={setQueryIndex}
        options={queries.map((query, value) => ({ value, label: `[${query.join(", ")}]` }))} />
      <NumberOptions label={t("‘빨간’의 첫 값", "First value of “red”")} selected={red} onSelect={setRed}
        options={[1, 2].map(value => ({ value, label: String(value) }))} />
      <table>
        <thead><tr><th>{t("단어", "Word")}</th><th>{t("점수", "Score")}</th><th>{t("비율", "Weight")}</th><th>{t("첫 값", "Value 1")}</th></tr></thead>
        <tbody>{words.map((word, i) => (
          <tr key={word}>
            <th scope="row">{word}</th><td>{scores[i]}</td>
            <td>{shares[i]}<span className="number-bar" style={{ width: `${weights[i] * 100}%` }} /></td>
            <td>{values[i][0]}</td>
          </tr>
        ))}</tbody>
      </table>
      <div role="status" aria-atomic="true">
        <p><strong>{t("섞은 결과", "Output")} [{result.join(", ")}]</strong></p>
        <p>{equalShares
          ? t("점수가 같아 세 단어를 ⅓씩 섞습니다.", "Equal scores give each word one third.")
          : t(`‘${leadingWord}’의 비율이 가장 큽니다.`, `“${leadingWord}” has the largest share.`)}
          {" "}{red === 2 && t("첫 값을 1에서 2로 바꿔도 비율은 그대로입니다. 결과의 첫 숫자만 커집니다.", "Changing 1 to 2 keeps the weights fixed. Only the first output increases.")}</p>
      </div>
    </NumberExample>
  );
}

export function AttentionChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "attention");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labComplete, setLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteAttentionChapter({
    labComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell attention-chapter-shell">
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
            <div className="mini-progress">
              <span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} />
            </div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />

        <article className="lesson-article">
          <header className="lesson-hero attention-lesson-hero">
            <p className="eyebrow">
              {t("질문에 따라 달라지는 단서의 비중", "How a question changes the weights")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">07</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="attention" ko="질문에 맞는 단어를 찾으세요" en="Find a word that matches the query" />
            <p className="lesson-deck">{t(
              "같은 문장에 ‘누가?’와 ‘어디서?’라는 질문을 던지면 어떤 단어에 주목하게 될까요? 질문(Query)을 각 단어의 키(Key)와 비교하고, 그 점수에 따라 값(Value)을 얼마나 가져오는지 계산해 봅니다.",
              "Ask “who?” and “where?” about the same sentence. Which words matter each time? Compare a query with each key, then calculate how much each value contributes.",
            )}</p>
            <NumberExampleLink href="#routing" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("질문, 질문과 비교할 단서(키), 가져올 값의 역할을 구분합니다.", "Distinguish the question, the clues it matches (keys), and the values to retrieve.")}</li>
                <li>{t("질문을 바꾸면 어떤 단어가 높은 점수를 받을지 예측합니다.", "Predict which word scores highest when the query changes.")}</li>
                <li>{t("점수를 합이 1인 비율로 바꿉니다.", "Turn the scores into shares that add up to one.")}</li>
                <li>{t("각 단어의 값을 그 비율로 섞어 결과의 첫 숫자를 구합니다.", "Mix values in those proportions to get the first output number.")}</li>
                <li>{t("키를 그대로 두고 값만 바꾸면 무엇이 달라지는지 확인합니다.", "Change a value while keeping the keys fixed and check what changes.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="attention" />

          <section className="article-section" id="bottleneck">
            <div className="margin-label">01 — FROM RECURRENT BOTTLENECK TO DIRECT READ</div>
            <h2>{t("다음 단어를 쓸 때마다 원문을 다시 살펴봅니다", "Look back at the input for each new word")}</h2>
            <p>{t(
              "긴 문장을 읽은 뒤 마지막 메모 한 장만 보고 번역한다고 상상해 보세요. 앞부분의 세부 내용을 놓치기 쉽습니다. 직전 장의 순환 신경망(RNN)도 마지막 상태 하나에 문장 전체를 담으면 이런 문제가 생깁니다. 어텐션을 쓰면 입력을 읽는 인코더가 각 단어에 남긴 메모를, 번역을 쓰는 디코더가 필요할 때마다 다시 살펴볼 수 있습니다.",
              "Imagine translating a long sentence from a single note written at the end. Early details can get lost. The previous chapter’s recurrent network (RNN) faces this problem when only the last state is kept. With attention, the encoder keeps a note for each input word. The decoder can consult these notes as it writes the translation.",
            )}</p>
            <div className="attention-path-comparison" role="group" aria-label={t("RNN의 병목과 Attention의 경로 비교", "Comparison of the RNN bottleneck and Attention path")}>
              <article><span>RNN</span><strong>source rows → h<sub>final</sub> → decoder</strong><p>{t("마지막 메모 하나에 의존", "every generation step starts from the same compression")}</p></article>
              <article><span>ATTENTION</span><strong>q → source K/V → c(q)</strong><p>{t("질문마다 각 메모를 얼마나 읽을지 다시 계산", "recompute source routing for each query")}</p></article>
            </div>
            <div className="concept-callout attention-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "벡터 장에서 배운 내적으로 두 줄의 숫자를 비교하고, 훈련 장에서 배운 소프트맥스로 점수를 비율로 바꿉니다. 여기서는 질문(Q), 단서(K), 값(V)을 미리 줍니다. 다음 장에서 이 숫자들을 만드는 방법을 배웁니다.",
                  "Use a dot product to compare two rows of numbers, then use softmax from the training chapter to turn scores into shares. The query (Q), keys (K), and values (V) are given here. The next chapter shows how to make them.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("가장 긴 막대가 가리키는 단어 외에 다른 단어도 결과에 기여합니다", "Other words contribute alongside the one with the longest bar")}</strong>
                <p>{t(
                  "가장 높은 비율이 0.7이라면 나머지 단어의 비율을 더한 값은 0.3입니다. 번역에 꼭 필요한 단어가 항상 가장 높은 비율을 받는 것도 아닙니다.",
                  "If the largest weight is 0.7, the other weights add up to 0.3. The word a translation needs most can still receive a small share.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="roles">
            <div className="margin-label">02 — QUERY · KEY · VALUE</div>
            <h2>{t("각 단어에는 찾을 단서와 가져올 값이 있습니다", "Separate how a row is found from the content it contributes")}</h2>
            <p>{t(
              "‘빨간 자동차가 달린다’에서 색을 묻는다고 해 봅시다. 질문(q)을 각 단어의 단서인 키와 비교해 ‘빨간’에 높은 점수를 줍니다. 그 비율만큼 가져올 내용이 값입니다. 키 표(K)와 값 표(V)에서 같은 행은 같은 단어를 가리킵니다. 한 표만 섞으면 ‘빨간’을 찾고도 ‘자동차’의 값을 가져올 수 있습니다.",
              "Ask about the color in “a red car moves”. Compare the query q with each word’s clue, called its key. Here “red” scores highest, so its value gets the largest share. Row by row, keys (K) and values (V) must describe the same words. Shuffle just one table and the key for “red” might retrieve the value for “car”.",
            )}</p>
            <div className="attention-role-grid">
              <article><span>QUERY · q[dₖ]</span><strong>{t("무엇을 찾을까요?", "What are we looking for?")}</strong><p>{t("처음 질문은 색을 묻는 숫자 2개", "Two numbers ask about color")}</p></article>
              <article><span>KEYS · K[S,dₖ]</span><strong>{t("질문과 비교할 단서", "Clues to match the query")}</strong><p>{t("질문처럼 숫자 2개씩", "Two numbers per word, just like the query")}</p></article>
              <article><span>VALUES · V[S,dᵥ]</span><strong>{t("결과에 섞을 내용", "Content to mix")}</strong><p>{t("여기서는 단어마다 숫자 3개", "Three numbers per word here")}</p></article>
            </div>
            <div className="attention-worked-inputs">
              <ArrayDiagram values={workedQuery} shape={[1, 2]} label={t("처음 질문 q", "Starting query q")} rowLabels={["decoder"]} columnLabels={["q0", "q1"]} tone="terra" compact />
              <MatrixGrid values={workedKeys} label="K [3,2]" rowLabels={isKo ? ["빨간", "자동차", "달린다"] : ["red", "car", "moves"]} columnLabels={["k0", "k1"]} tone="indigo" />
              <MatrixGrid values={workedValues} label={t("처음 값 V [3,3]", "Starting values V [3,3]")} rowLabels={isKo ? ["빨간", "자동차", "달린다"] : ["red", "car", "moves"]} columnLabels={["v0", "v1", "v2"]} tone="forest" />
            </div>
          </section>

          <section className="article-section" id="routing">
            <div className="margin-label">03 — SCORE → KEY-AXIS SOFTMAX → CONTEXT</div>
            <h2>{t("점수가 비율로, 비율이 결과로 바뀌는 과정을 따라가세요", "Follow one score through to the final mixture")}</h2>
            <AttentionExample />
            <p>{t(
              "각 단어의 위치를 j라고 씁니다. 질문 q와 그 단어의 키 kⱼ를 같은 자리끼리 곱해 더한 수가 점수 sⱼ입니다. 여기서는 점수를 그대로 소프트맥스에 넣어 합이 1인 비율 αⱼ로 바꿉니다. 각 비율을 해당 단어의 값 vⱼ에 곱해서 모두 더하면 결과 c가 됩니다.",
              "At each position j, multiply matching entries of the query q and key kⱼ and add to get score sⱼ. Here softmax turns the unscaled scores into weights αⱼ that sum to one. Multiply each value vⱼ by its weight and add to get the output c.",
            )}</p>
            <div className="attention-routing-formulas">
              <MathFormula latex={String.raw`s_j=q\cdot k_j,\qquad s=qK^{\mathsf T}\in\mathbb{R}^{S}`} display />
              <MathFormula latex={String.raw`m=\max_j s_j,\qquad \alpha_j=\frac{e^{s_j-m}}{\sum_{\ell=1}^{S}e^{s_\ell-m}}`} display />
              <MathFormula latex={String.raw`c=\sum_{j=1}^{S}\alpha_jv_j=\alpha V\in\mathbb{R}^{d_v}`} display />
            </div>
            <div className="attention-shape-ladder" role="group" aria-label={t("query 하나짜리 Attention의 shape 흐름", "Shape flow for single-query Attention")}>
              <article><span>SCORE</span><strong>[dₖ] @ [dₖ,S] → [S]</strong><p>q @ Kᵀ</p></article>
              <span aria-hidden="true">→</span>
              <article><span>WEIGHTS</span><strong>[S] · Σα=1</strong><p>{t("key 축 softmax", "key-axis softmax")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>CONTEXT</span><strong>[S] @ [S,dᵥ] → [dᵥ]</strong><p>α @ V</p></article>
            </div>
            <p className="attention-precision-note">{t(
              "가장 큰 점수 m을 먼저 빼면 비율을 유지하면서 계산 중 수가 너무 커지는 일을 막습니다. Σ는 각 항을 모두 더하라는 뜻입니다. 비율은 각 값을 얼마나 섞을지 나타냅니다. 그 단어가 정답일 확률로 해석하면 안 됩니다.",
              "Subtracting the largest score m keeps the weights unchanged and prevents overflow. Σ means to add all the terms. A weight measures a value’s share in the mixture. It cannot tell you the probability that the word is correct.",
            )}</p>
          </section>

          <div id="attention-lab" className="lab-entry">
            <LabRecall
              question={t("앞에서 본 정보를 어떻게 다시 찾을까요?", "How can we find an earlier clue again?")}
              explanation={t(
                "앞 장에서는 기억을 한 단계씩 넘겼습니다. 여기서는 질문과 각 단서의 내적을 바로 구합니다. 예제의 색깔 대신 실습은 ‘누가?’라는 질문 [1.4, 0.1]으로 시작해요. 주체·장소·행동의 점수를 비율로 바꾸고, 각 단서에 담긴 값을 그 비율로 섞습니다.",
                "Previously, memory passed from step to step. Now take a dot product directly with each clue. The example asks about color. The lab starts with “Who?” and the query [1.4, 0.1]. Turn the subject, place and action scores into shares and use them to mix the values.",
              )}
              example="#routing"
            />
            <AttentionPipelineExplorer onCompletionChange={setLabComplete} />
          </div>

          <section className="article-section" id="causal-ledger">
            <div className="margin-label">05 — Q · K · V CAUSAL LEDGER</div>
            <h2>{t("역할 하나만 바꾸고 score, weight, context가 어떻게 움직이는지 봅니다", "Change one role at a time and trace scores, weights, and context")}</h2>
            <p>{t(
              "Attention을 디버깅할 때는 마지막 context만 비교하면 원인을 놓치기 쉽습니다. scores=QKᵀ, weights=softmax(scores), context=weights·V를 세 개의 연속된 장부로 두고, 어느 입력을 바꿨는지에 따라 처음 달라져야 하는 장부를 찾으세요.",
              "When you debug Attention, looking only at the final context can hide the cause. Treat scores = QK transpose, weights = softmax(scores), and context = weights times V as three stages, and work out which stage should change first for the input you edited.",
            )}</p>
            <div className="attention-causal-ledger" role="list" aria-label={t("Q K V 변화에 따른 Attention 인과관계", "Attention causality under Q, K, and V edits")}>
              <article role="listitem">
                <span>CHANGE Q</span>
                <strong>scores → weights → context</strong>
                <p>{t(
                  "질문 방향을 바꾸면 모든 key와의 비교가 다시 계산됩니다. 따라서 top slot과 혼합 비율이 달라지고, 같은 V에서도 보통 다른 context를 읽습니다.",
                  "Changing the question direction recomputes every key comparison. The top slot and mixture can therefore move, usually producing a different context even with the same V.",
                )}</p>
              </article>
              <article role="listitem">
                <span>CHANGE K</span>
                <strong>routing changes first</strong>
                <p>{t(
                  "key는 주소입니다. 한 key를 바꾸면 그 열의 score가 먼저 바뀌고 softmax routing이 다시 배분되므로, value 내용이 그대로여도 context가 달라질 수 있습니다.",
                  "Keys are addresses. Editing one key first changes its score column and redistributes softmax routing, so context can change even when value content stays fixed.",
                )}</p>
              </article>
              <article role="listitem">
                <span>CHANGE V ONLY</span>
                <strong>scores = · weights = · context ≠</strong>
                <p>{t(
                  "질문과 키가 같으면 어느 단어에 얼마나 주목할지도 같습니다. 가중치가 0이 아닌 행의 값만 바꾸면, 그 값을 섞어 만든 최종 결과가 달라집니다.",
                  "With Q and K fixed, scores and weights must stay identical. If the edited value had nonzero weight, changing only V must change context and nothing upstream.",
                )}</p>
              </article>
              <article role="listitem">
                <span>REORDER K + V TOGETHER</span>
                <strong>{t("열 순서 ≠ 의미 변화", "column order is not a meaning change")}</strong>
                <p>{t(
                  "같은 permutation으로 K와 V row를 함께 옮기면 score·weight 열도 함께 재정렬되지만 주소-내용 결합은 보존되고 context는 같습니다. K 또는 V만 옮기면 그 결합이 깨집니다.",
                  "Applying the same permutation to K and V rows reorders score and weight columns together, but preserves address-content pairing and the resulting context. Moving only K or only V breaks that pairing.",
                )}</p>
              </article>
            </div>
            <div className="attention-ledger-example">
              <strong>{t("두 row 미니 증명", "TWO-ROW MINI PROOF")}</strong>
              <p>{t(
                "원래 읽기가 0.7A+0.3B라면 K/V를 함께 뒤집은 뒤 weight와 value는 각각 [0.3,0.7], [B,A]가 됩니다. 가중합은 0.3B+0.7A로 같지만, V만 [B,A]로 뒤집으면 0.7B+0.3A가 되어 의미가 달라집니다.",
                "If the original read is 0.7A+0.3B, jointly reversing K and V yields weights [0.3,0.7] over values [B,A]. The sum 0.3B+0.7A is unchanged; reversing only V instead yields 0.7B+0.3A and changes the meaning.",
              )}</p>
            </div>
          </section>

          <section className="article-section attention-python-bridge" id="numpy-bridge">
            <div className="margin-label">06 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("세 query의 weight 계산과 value 읽기를 실제 NumPy로 이어 봅니다", "Connect three-query routing to value reads in real NumPy")}</h2>
            <p>{t(
              "첫 셀은 subject, place, action query를 Q[3,2] 하나에 쌓고 QKᵀ, query마다 key 축으로 stable softmax, weights·V를 차례로 실행합니다. 둘째 셀에서는 weight로 value 대신 key를 읽는 버그를 한 줄 고치고, V만 바꿨을 때의 shape와 결과를 assertion으로 확인합니다.",
              "The first cell stacks subject, place, and action queries into Q[3,2], then executes QK transpose, stable key-axis softmax per query, and weights times V. The second repairs a one-line bug that reads key addresses with the weights, then asserts the shape and causality of a V-only counterfactual.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 챕터 완료와는 상관없습니다", "Optional; does not affect chapter completion")}</strong>
                <p>{t(
                  "각 셀은 Q·K·V와 stable softmax를 모두 다시 정의하므로 서로의 Python 상태에 의존하지 않습니다. 공유 Pyodide·NumPy 런타임은 실행할 때만 불러오며, 다운로드에 실패해도 필수 실습, 디버거, 이해 확인, 챕터 완료는 막히지 않습니다.",
                  "Each cell rebuilds Q, K, V, and stable softmax, so neither depends on Python state left by the other. The shared Pyodide and NumPy runtime loads lazily only when run; a download failure does not block the required routing lab, debugger, concept check, or chapter completion.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("세 query의 Attention 계산 추적", "Trace Attention routing for three queries")}
              initialCode={attentionThreeQueryCode}
              description={<p>{t(
                "scores, weights, contexts가 모두 [3,3]인지, weight 세 행의 합이 각각 1인지, 가장 많이 읽는 slot이 subject, place, action 순서인지 확인하세요. 출력 context는 하나만 꺼낸 값이 아니라 세 value를 섞은 값입니다.",
                "Verify that scores, weights, and contexts are all [3,3], every weight row sums to one, and top slots are subject, place, then action. Each output context is a soft mixture of three values, not a hard lookup.",
              )}</p>}
              hint={<p>{t(
                "Q의 첫 두 row를 맞바꾸거나 마지막 query를 [-0.2,-0.2]로 약하게 만들어 top slot과 mixture가 어떻게 변하는지 비교한 뒤 셀을 초기화하세요.",
                "Swap the first two Q rows or weaken the final query to [-0.2,-0.2], compare how top slots and mixtures change, then reset the cell.",
              )}</p>}
              editorMinHeight={790}
              ariaLabel={t("세 query의 Attention을 계산하는 NumPy 코드", "NumPy code for three-query Attention routing")}
            />
            <NotebookCell
              title={t("weights·V로 context를 만드는 한 줄 고치기", "Fix the weights-times-V context in one line")}
              initialCode={attentionValueReadRepairCode}
              description={<p>{t(
                "처음 실행하면 read_context가 weights@K를 반환해 context.shape=(3,2)가 되고, V만 바꾼 것도 context에 나타나지 않아 assertion이 실패합니다. REPAIR 아래의 K를 올바른 인자로 바꿔, [3,3] shape로 value를 읽고 V의 변화가 context에 나타나게 하세요.",
                "The initial read_context returns weights@K, producing context.shape=(3,2) and hiding the V-only edit, so the assertion fails. Replace K below REPAIR with the correct function argument to restore both the [3,3] value read and the context change.",
              )}</p>}
              hint={<p>{t(
                "함수는 weights와 values를 인자로 받지만 현재 values를 사용하지 않습니다. score 비교용 주소와 context에 보낼 내용을 다시 구분하세요.",
                "The function receives weights and values but currently ignores values. Separate the addresses used for score comparisons from the content sent into context.",
              )}</p>}
              editorMinHeight={820}
              ariaLabel={t("Attention의 value 읽기를 고치는 NumPy 코드", "NumPy code for fixing the Attention value read")}
            />
          </section>

          <section className="article-section" id="debug">
            <div className="margin-label">07 — OPTIONAL REMEDIATION · ROUTING DEBUGGER</div>
            <h2>{t("Softmax 축, QK 방향, context 재료, query 독립을 실행 결과로 바로잡습니다", "Fix the softmax axis, QK direction, context source, and query independence by running them")}</h2>
            <p>{t(
              "그럴듯한 이름을 고르는 활동이 아닙니다. 고정된 Q·K·V로 후보 연산을 하나씩 실제로 실행하고, 네 사례에서 score의 shape, query마다 weight 행의 합, 가장 많이 읽는 source 행, context의 폭을 봅니다. 이것으로 key 축 Softmax, QKᵀ, αV, query 행끼리의 독립이라는 규칙을 확인합니다.",
              "You are not choosing labels that sound right. Every operation you pick is run against fixed Q, K, and V. Across four incidents, the score shape, each query's weight sum, the top source row, and the context width decide whether you restored softmax over the key axis, QK transpose, alpha V, and the independence of query rows.",
            )}</p>
            <AttentionDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>

          <section className="article-section" id="practice">
            <div className="margin-label">08 — OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE</div>
            <AttentionPracticeDeck />
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER TO SELF-ATTENTION</div>
            <h2>{t("문장의 모든 단어가 질문을 하나씩 만든다면?", "What if every word had its own query?")}</h2>
            <p>{t("지금은 미리 주어진 질문으로 세 단어를 비교했습니다. 다음 장에서는 the cat sat의 각 단어가 질문(Q), 단서(K), 값(V)을 만듭니다. 한 문장 안에서 이 세 역할을 모두 만드는 방식이 셀프 어텐션입니다.", "So far a supplied query has compared three words. Next, each word in “the cat sat” produces a query (Q), key (K) and value (V). Deriving all three from the same sequence is self-attention.")}</p>
            <div className="attention-transfer-task">
              <strong>{t("생각해 보기", "Try it")}</strong>
              <p>{t("먼저 질문 두 개로 연습해 보세요. 색깔을 묻고 물체를 물으면 각각 세 단어에 점수를 주므로 두 행, 세 열입니다. 질문마다 자기 행의 비율을 더하면 1입니다. 결과도 질문마다 한 행이고, 한 행의 길이는 값 벡터의 길이와 같아요.", "Start with two queries, one about color and one about the object. Each scores three words, giving two rows and three columns. The shares in each row sum to one. Each query produces a row with as many numbers as a value vector.")}</p>
              <div className="attention-transfer-shapes" aria-label={t("두 query의 예상 shape", "Expected shapes for two queries")}>
                <span>Q [2,2]</span><span aria-hidden="true">→</span><span>scores [2,3]</span><span aria-hidden="true">→</span><span>context [2,3]</span>
              </div>
            </div>
            <AppliedTransferCheck chapterSlug="attention" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">10 — CONCEPT CHECK</div>
            <AttentionConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="attention-completion-checklist" role="status" aria-live="polite">
              <span className={labComplete ? "is-complete" : undefined}>{labComplete ? "✓" : "○"} {t("필수 Attention 실습", "Required Attention lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("routing 규칙 복구", "Routing-rule repairs")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: labComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="attention"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 Attention 실습과 이해 확인 다섯 문제를 마치세요. Attention 디버거는 선택 보강입니다.",
                "Complete the required Attention lab and all five concept checks. The routing debugger is optional extra practice.",
              )}
            />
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

        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#routing",
      topic: ["가중치와 가중합", "attention weights and weighted sums"],
      example: ["값이 8과 20이고 가중치가 각각 0.75와 0.25라면 8 × 0.75 + 20 × 0.25 = 11입니다. 각 값 옆에 그 값의 가중치를 적어 보세요.", "With values 8 and 20 and weights 0.75 and 0.25, the sum is 8 × 0.75 + 20 × 0.25 = 11. Pair each value with its own weight."],
    },
    prompt: ["두 값 6과 10은 그대로 두고 가중치만 각각 0.25와 0.75로 바꿨습니다. 가중합은 얼마인가요?", "Keep the values 6 and 10 but change their weights to 0.25 and 0.75 respectively. What is the weighted sum?"],
    answer: 9,
    reasons: [
      ["두 값이 그대로라서 단순 평균을 낸다.", "Use a plain average because the values are unchanged."],
      ["각 값에 새 가중치를 곱해 더한다.", "Multiply each value by its new weight and sum."],
    ],
    correct: 1,
    hint: ["두 번째 값은 첫 번째 값보다 몇 배의 가중치를 받나요?", "How much more weight does the second value receive?"],
    explanation: ["6 × 0.25 + 10 × 0.75 = 1.5 + 7.5 = 9입니다.", "6 × 0.25 + 10 × 0.75 = 1.5 + 7.5 = 9."],
  },
  title: ["가중치는 고정하고 값만 바꾸면?", "What if only the values change?"],
  prompt: ["두 행의 가중치는 각각 0.75와 0.25입니다. 두 번째 행의 값만 바꿀 때 가중합을 구하세요.", "The rows have weights 0.75 and 0.25. Find the weighted sum as only the second value changes."],
  scenarios: [
    { condition: "V = [4, 8]", answer: 5 },
    { condition: "V = [4, 16]", answer: 7 },
  ],
  example: {
    question: ["값이 12이고 가중치가 0.25인 행 하나가 가중합에 보태는 양은 얼마일까요?", "A row has value 12 and weight 0.25. How much does this row contribute to the weighted sum?"],
    choices: ["9", "3"],
    correct: 1,
    hint: ["9는 12의 4분의 3입니다. 이 행의 가중치를 분수로 바꿔 보세요.", "Nine is three quarters of 12. What fraction does this row’s weight represent?"],
    explanation: ["12 × 0.25 = 3입니다. 각 행에 자기 가중치를 곱한 뒤 결과를 더하세요.", "12 × 0.25 = 3. Multiply each row by its own weight before adding the contributions."],
  },
  commonMistake: {
    values: [6, 10],
    hint: ["두 행을 똑같이 평균한 값입니다. 각 행이 차지하는 비중을 다시 확인하세요.", "This is the unweighted mean. Check how much weight each row actually gets."],
  },
  hint: ["각 행의 값에 그 행의 가중치를 곱하세요. 첫 행의 기여량은 두 경우에 같습니다.", "Multiply each value by its own weight. The first row contributes the same amount both times."],
  explanation: ["첫 행은 항상 3을 보탭니다. 둘째 행의 기여량만 2에서 4로 늘어 출력은 5에서 7이 됩니다.", "The first row always contributes 3. The second contribution rises from 2 to 4, moving the output from 5 to 7."],
} satisfies PredictionTask;
