import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  chaptersEn,
  chaptersKo,
  TRANSFORMER_CURRICULUM_SLUG,
} from "../../data/curriculum";
import {
  embeddingsLookupMaskedMeanCode,
  embeddingsScatterAddRepairCode,
} from "../../data/embeddingsNotebook";
import {
  baseEmbeddingTable,
  canCompleteEmbeddingsChapter,
  cosineSimilarity,
  embeddingVocabulary,
  meanPool,
} from "../../features/embeddings/embedding-model";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { MatrixGrid } from "../interactive/MatrixGrid";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { OptionalLearningSection } from "../OptionalLearningSection";
import { CosineExplorer } from "../formula-explorers/FormulaExplorers";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { EmbeddingDebuggerLab } from "./EmbeddingDebuggerLab";
import { EmbeddingLookupLab } from "./EmbeddingLookupLab";
import { EmbeddingsConceptCheck } from "./EmbeddingsConceptCheck";
import { EmbeddingsPracticeDeck } from "./EmbeddingsPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "tokenizer", label: "문자열에서 token ID로" },
    { id: "lookup", label: "one-hot과 lookup" },
    { id: "lookup-lab", label: "필수 embedding 실습" },
    { id: "gradient", label: "row gradient" },
    { id: "geometry", label: "cosine geometry" },
    { id: "pooling", label: "masked mean" },
    { id: "numpy-bridge", label: "NumPy로 다시 증명" },
    { id: "debug", label: "선택 · 규칙 디버깅" },
    { id: "practice", label: "선택 · 독립 연습" },
    { id: "transfer", label: "순서로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "tokenizer", label: "Text to token IDs" },
    { id: "lookup", label: "One-hot and lookup" },
    { id: "lookup-lab", label: "Required embedding lab" },
    { id: "gradient", label: "Row gradients" },
    { id: "geometry", label: "Cosine geometry" },
    { id: "pooling", label: "Masked mean" },
    { id: "numpy-bridge", label: "Recheck in NumPy" },
    { id: "debug", label: "Optional · Rule debugging" },
    { id: "practice", label: "Optional · Independent practice" },
    { id: "transfer", label: "Transfer to order" },
    { id: "check", label: "Concept check" },
  ],
} as const;

const displayRows = [2, 3, 4, 5, 7, 8];
const displayTable = displayRows.map((id) => [...baseEmbeddingTable[id]]);
const catDogCosine = cosineSimilarity(baseEmbeddingTable[2], baseEmbeddingTable[3]) ?? 0;
const catDogPool = meanPool([2, 3]);
const forwardPool = meanPool([3, 5, 2]);
const reversePool = meanPool([2, 5, 3]);

export function EmbeddingsChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "embeddings");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [lookupLabComplete, setLookupLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteEmbeddingsChapter({
    lookupLabComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell embeddings-chapter-shell">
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
          <header className="lesson-hero embeddings-lesson-hero">
            <p className="eyebrow">
              {t("단어 조각을 숫자로 나타내기", "From pieces of text to numbers")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">05</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="embeddings" ko="토큰 번호로 표의 행을 찾으세요" en="Find a row by token ID" />
            <p className="lesson-deck">
              {isKo ? (
                <>같은 토큰이 두 번 나오면 어디를 두 번 읽을까요? 토큰 번호로 <em>임베딩 표</em>에서 행을 찾고, 같은 행을 반복해 읽으면 학습할 때 어떤 변화가 쌓이는지 추적합니다.</>
              ) : (
                <>When a token appears twice, what is read twice? Use token IDs to find rows in an <em>embedding table</em>, then trace how repeated uses contribute to learning.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("늘 같은 결과를 내는 subword tokenizer로 문자열을 piece와 ID로 나누고, 단어, token, ID, [UNK]를 구분할 수 있다.", "Use a fixed subword tokenizer to split text into pieces and IDs, and tell words, tokens, IDs, and [UNK] apart.")}</li>
                <li>{t("one_hot(id)[V]×E[V,D]=E[id][D]를 계산하고 [B,T]→[B,T,D] lookup shape를 추적할 수 있다.", "Compute one_hot(id)[V]×E[V,D]=E[id][D] and trace lookup shape [B,T]→[B,T,D].")}</li>
                <li>{t("반복된 token에서 온 gradient가 같은 행에 더해지고, 읽지 않은 행은 그대로라는 것을 실행해서 보일 수 있다.", "Show by running it that gradient contributions from a repeated token add into one row while unread rows stay unchanged.")}</li>
                <li>{t("cosine이 크기를 바꿔도 그대로인 이유와 zero vector에서 정의되지 않는 이유를 설명하고, PAD를 뺀 mean pooling을 계산할 수 있다.", "Explain why cosine ignores scale and why it is undefined for a zero vector, then compute mean pooling with PAD excluded.")}</li>
                <li>{t("lookup으로 꺼낸 행들은 순서를 지키지만 단순 평균은 순서를 잃는다는 것을 보고, 순서를 기억하는 상태가 왜 필요한지 설명할 수 있다.", "Observe that lookup rows retain order while a plain mean loses order for the same multiset, motivating sequence state.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="embeddings" />

          <section className="article-section" id="tokenizer">
            <div className="margin-label">01 — TOKENIZER RULE</div>
            <h2>{t("token은 자연어의 보편 단위가 아니라 모델의 입력 규칙입니다", "A token is a model input rule, not a universal language unit")}</h2>
            <p>{t(
              "tokenizer는 문자열을 vocab에 있는 piece로 나누고 piece마다 정수 ID를 붙입니다. 같은 kitten도 vocab과 나누는 규칙에 따라 token 하나, kit+##ten, 또는 [UNK]가 될 수 있습니다.",
              "A tokenizer splits a string into vocabulary pieces and assigns an integer ID to each. The same kitten may become one token, kit+##ten, or [UNK], depending on vocabulary and split rules.",
            )}</p>
            <div className="concept-callout embeddings-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "벡터 장의 shape, 내적, norm과 신경망 장의 학습되는 행렬, 훈련 장의 backward와 행별 gradient를 그대로 씁니다.",
                  "Reuse shapes, dot products, and norms from vectors; trainable matrices from neural networks; and backward row gradients from training.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="embeddings-tokenizer-example" aria-label={t("subword tokenization 예시", "Subword tokenization example")}>
              <span>"kitten sleeps"</span>
              <span aria-hidden="true">→</span>
              <strong>kit · ##ten · sleeps</strong>
              <span aria-hidden="true">→</span>
              <code>[7, 8, 6]</code>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("ID 사이의 숫자 거리는 의미 거리가 아닙니다", "Numeric distance between IDs is not semantic distance")}</strong>
                <p>{t(
                  "ID 8이 ID 7보다 크다는 것은 vocab에서 행이 뒤에 있다는 뜻일 뿐입니다. 뜻을 견주는 일은 ID가 아니라 lookup으로 꺼낸 vector의 방향과 거리에서 시작합니다.",
                  "ID 8 being larger than ID 7 only means its vocabulary row comes later. Semantic comparison starts from post-lookup vector geometry, not IDs.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="lookup">
            <div className="margin-label">02 — LOOKUP</div>
            <h2>{t("토큰 번호로 표에서 한 행을 고릅니다", "Select a row by token ID")}</h2>
            <p>{t(
              "임베딩 표 E에는 토큰 V개가 한 행씩 있고, 각 행에는 숫자 D개가 있습니다. 행 번호는 0부터 셉니다. 예를 들어 세 행 중 1번을 고르는 표시가 [0, 1, 0]입니다. 이처럼 한 자리만 1인 배열을 원핫(one-hot)이라고 합니다. 각 행에 표시한 수를 곱해 더하면 두 번째 행만 남습니다. E[i, :]는 i번 행의 모든 열을 바로 읽으라는 뜻입니다.",
              "The embedding table E has V token rows with D numbers in each. Row numbers start at 0. In a three-row table, [0, 1, 0] selects row 1. This is a one-hot vector because only one entry is 1. Multiply each row by its entry and add. Only the second row remains. E[i, :] reads all columns of row i directly.",
            )}</p>
            <MathFormula latex={String.raw`\mathrm{one\_hot}(i)^{\mathsf T}E=E_{i,:}\qquad [V]\,[V,D]\rightarrow[D]`} display />
            <div className="embeddings-shape-ladder" aria-label={t("embedding lookup shape", "Embedding lookup shape")}>
              <article><span>IDS</span><strong>[B,T]</strong><p>{t("정수 row 주소", "integer row addresses")}</p></article>
              <span className="formula-transition">{t("E에서 행 가져오기", "lookup E[V,D]")}</span>
              <article><span>VECTORS</span><strong>[B,T,D]</strong><p>{t("각 위치의 D-vector", "a D-vector per position")}</p></article>
            </div>
            <div className="embeddings-table-preview">
              <MatrixGrid
                values={displayTable}
                label={t("학습용 embedding table 일부", "Part of the teaching embedding table")}
                rowLabels={displayRows.map((id) => `${id} · ${embeddingVocabulary[id].token}`)}
                columnLabels={["d0", "d1"]}
                tone="indigo"
                formatValue={(value) => value.toFixed(2)}
              />
              <div>
                <ArrayDiagram
                  values={[[2, 2, 5]]}
                  shape={[1, 3]}
                  label={t("token ID sequence", "Token ID sequence")}
                  rowLabels={[t("문장", "sentence")]}
                  columnLabels={["t0", "t1", "t2"]}
                  tone="forest"
                  compact
                />
                <p><strong>[1,3] → [1,3,2]</strong></p>
              </div>
            </div>
            <p className="embeddings-precision-note">{t(
              "이 장의 2차원 좌표는 원리를 보이기 위한 작은 학습 table입니다. 실제 embedding은 훨씬 큰 D를 쓰며 개별 축 하나를 사람의 단일 의미로 이름 붙일 수 없습니다.",
              "The two-dimensional coordinates in this chapter are a small table chosen to make the mechanism visible. Real embeddings use a much larger D, and a single axis does not carry one meaning a person could name.",
            )}</p>
          </section>

          <div id="lookup-lab">
            <EmbeddingLookupLab onCompletionChange={setLookupLabComplete} />
          </div>

          <section className="article-section" id="gradient">
            <div className="margin-label">04 — ROW GRADIENT</div>
            <h2>{t("backward의 기여는 forward에서 읽은 행으로 돌아갑니다", "Backward contributions return to the rows read in the forward pass")}</h2>
            <p>{t(
              "IDs [2,2,5]는 row 2를 두 위치에서, row 5를 한 위치에서 읽습니다. 각 위치의 upstream gradient는 해당 row에 scatter-add됩니다. 같은 방향이면 두 배로 더해지고, 반대 방향이면 일부 또는 전부 상쇄될 수 있습니다.",
              "IDs [2,2,5] read row 2 at two positions and row 5 at one. Each position's upstream gradient is scatter-added into that row. Aligned contributions add to twice the size; opposing contributions may partially or fully cancel.",
            )}</p>
            <div className="embeddings-gradient-trace">
              <article><span>t0 · ID 2</span><strong>g = [0.2,-0.1]</strong></article>
              <article><span>t1 · ID 2</span><strong>g = [0.2,-0.1]</strong></article>
              <article><span>t2 · ID 5</span><strong>g = [0.2,-0.1]</strong></article>
              <span className="formula-transition">{t("같은 행에 더하기", "scatter-add")}</span>
              <article className="is-result"><span>ROW 2</span><strong>[0.4,-0.2]</strong></article>
              <article className="is-result"><span>ROW 5</span><strong>[0.2,-0.1]</strong></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("읽지 않은 행이 0인 것은 데이터에서 오는 gradient에 한한 규칙입니다", "Unread rows are zero only for the gradient that comes from the data")}</strong>
                <p>{t(
                  "weight decay나 다른 optimizer 규칙은 데이터에서 온 gradient가 0인 행도 바꿀 수 있습니다. 여기서는 lookup 경로 하나만 떼어 내 살펴봅니다.",
                  "Weight decay or other optimizer rules can still change a row whose data gradient is zero. Here we look at the lookup path on its own.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="geometry">
            <div className="margin-label">05 — COSINE GEOMETRY</div>
            <h2>{t("cosine은 크기가 아니라 두 vector의 방향을 비교합니다", "Cosine compares vector direction rather than magnitude")}</h2>
            <p>{t(
              "dot product는 방향과 크기를 함께 포함합니다. cosine은 두 norm을 나눠 양의 scale을 제거합니다. 이 table에서 cat과 dog는 비슷한 방향이지만, 높은 cosine이 보편적인 동의어·인과·공정성을 보장하지는 않습니다.",
              "A dot product mixes direction with magnitude. Cosine divides by both norms to remove positive scale. In this table cat and dog point in similar directions, but a high cosine does not mean two words are synonyms everywhere, and it says nothing about causality or fairness.",
            )}</p>
            <div className="embeddings-cosine-card">
              <MathFormula latex={String.raw`\cos(\mathbf a,\mathbf b)=\frac{\mathbf a\cdot\mathbf b}{\lVert\mathbf a\rVert\lVert\mathbf b\rVert}`} display />
              <div><span>cat ↔ dog</span><strong>{catDogCosine.toFixed(4)}</strong></div>
              <p>{t("dog를 7배 해도 같은 값", "Same value after scaling dog by 7")}</p>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">0</span>
              <div>
                <strong>{t("zero vector의 cosine은 0이 아니라 정의되지 않습니다", "Cosine for a zero vector is undefined, not zero")}</strong>
                <p>{t(
                  "norm이 0이면 분모가 0입니다. 이 장의 runtime은 잘못된 숫자를 만들지 않고 null 경계로 처리합니다.",
                  "A zero norm makes the denominator zero. This chapter returns null rather than invent a similarity value.",
                )}</p>
              </div>
            </div>
            <CosineExplorer />
          </section>

          <section className="article-section" id="pooling">
            <div className="margin-label">06 — MASKED MEAN</div>
            <h2>{t("PAD를 제외해 길이가 달라도 같은 내용의 평균을 지킵니다", "Exclude PAD so equivalent content keeps the same mean across lengths")}</h2>
            <p>{t(
              "batch를 직사각형 [B,T]로 만들기 위해 짧은 문장에 PAD를 붙일 수 있습니다. masked mean은 PAD row를 합과 분모 모두에서 빼고 실제 token 수로 나눕니다.",
              "To form a rectangular [B,T] batch, shorter sentences may receive PAD. A masked mean removes PAD rows from both sum and denominator, dividing by the real-token count.",
            )}</p>
            <MathFormula latex={String.raw`\bar{\mathbf e}=\frac{\sum_t m_t\mathbf e_t}{\sum_t m_t}\qquad m_t=0\;\text{for PAD}`} display />
            <div className="embeddings-pooling-cases">
              <article><span>[cat,dog]</span><strong>{`[${catDogPool.map((value) => value.toFixed(3)).join(", ")}]`}</strong></article>
              <article><span>[cat,dog,PAD,PAD]</span><strong>{t("mask 후 동일", "same after masking")}</strong></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("단순 평균은 문맥을 반영한 문장 embedding이 아닙니다", "A plain mean is not a contextual sentence embedding")}</strong>
                <p>{t(
                  "lookup으로 꺼낸 행을 평균하면 간단한 baseline은 되지만, token끼리의 상호작용과 순서는 담지 못합니다. 사전학습된 문맥 모델을 돌린 것과는 다릅니다.",
                  "A mean of static lookup rows is a useful baseline, but it models neither token interactions nor order. It is not what a pretrained contextual model computes.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section embeddings-python-bridge" id="numpy-bridge">
            <div className="margin-label">07 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("forward의 gather와 backward의 scatter-add를 실제 NumPy로 이어 봅니다", "Connect forward gather to backward scatter-add in real NumPy")}</h2>
            <p>{t(
              "forward의 E[ids]는 token 위치마다 table의 행을 모아 옵니다(gather). backward는 그 길을 거꾸로 따라 위치마다 받은 upstream gradient를 원래 행에 더합니다(scatter-add). 같은 ID가 여러 번 나오면 그 행에 기여가 모두 쌓여야 합니다. 첫 셀은 lookup, one-hot, masked mean이 같은 값을 내는지 한 번에 확인하고, 둘째 셀에서는 반복되는 index를 한 번만 더하는 버그를 직접 고칩니다.",
              "Forward E[ids] gathers one table row per token position. Backward follows those paths in reverse and scatter-adds each upstream gradient into its source row, so repeated IDs must accumulate every contribution in one row. The first cell verifies lookup, one-hot equivalence, and masked mean in one trace; the second repairs a repeated-index accumulation bug.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 두 셀은 각각 완결된 실험입니다", "Optional extension; both cells are self-contained experiments")}</strong>
                <p>{t(
                  "브라우저가 공유 Pyodide 런타임과 NumPy를 처음 실행할 때만 지연 로드합니다. 다운로드가 실패해도 필수 lookup 실습, 디버거, 챕터 완료에는 영향이 없습니다. 각 셀은 필요한 예시를 모두 다시 만들므로 다른 셀이 남긴 상태에 의존하지 않습니다.",
                  "The browser lazily loads the shared Pyodide runtime and NumPy only when a cell first runs. A download failure never blocks the required lookup lab, debugger, or chapter completion. Each cell rebuilds every example it needs and does not depend on state left by the other.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("lookup, one-hot, masked mean이 같은 값을 내는지 확인", "Check that lookup, one-hot, and masked mean agree")}
              initialCode={embeddingsLookupMaskedMeanCode}
              description={<p>{t("교육용 E[11,2]와 IDs[2,3]를 직접 실행합니다. direct lookup과 one-hot 곱의 최대 차이가 0인지, PAD 0을 뺀 두 문장의 평균이 [2,2] shape인지 확인하세요.", "Run the small teaching example with E[11,2] and IDs[2,3]. Verify that direct lookup and one-hot multiplication have zero maximum difference, then confirm that excluding PAD 0 produces two means with shape [2,2].")}</p>}
              hint={<p>{t("둘째 문장의 마지막 ID 0을 3으로 바꿔 mask와 분모가 결과에 어떻게 반영되는지 비교한 뒤 셀을 초기화하세요.", "Change the final ID in the second sentence from 0 to 3, compare how the mask and denominator affect the result, then reset the cell.")}</p>}
              editorMinHeight={650}
              ariaLabel={t("embedding lookup과 masked mean NumPy 코드", "NumPy code for embedding lookup and masked mean")}
            />
            <NotebookCell
              title={t("반복되는 token의 scatter-add 고치기", "Fix scatter-add for repeated tokens")}
              initialCode={embeddingsScatterAddRepairCode}
              description={<p>{t("처음 실행하면 gradient[ids] += upstream이 반복 ID 2의 첫 기여를 덮어 row 2가 [0.2,-0.1]에 머물고 assertion이 실패합니다. REPAIR 아래 한 줄을 np.add.at을 쓰도록 바꿔 두 기여를 [0.4,-0.2]로 누적하세요.", "The initial run fails because gradient[ids] += upstream overwrites one contribution for repeated ID 2, leaving row 2 at [0.2,-0.1]. Change the line below REPAIR to use np.add.at so both contributions accumulate to [0.4,-0.2].")}</p>}
              hint={<p>{t("np.add.at의 첫 인자는 더해 넣을 배열, 둘째는 겹칠 수 있는 행 index, 셋째는 위치마다의 upstream 값입니다: np.add.at(destination, ids, values).", "The three np.add.at arguments are the destination, repeated row indices, and per-position upstream values: np.add.at(destination, ids, values).")}</p>}
              editorMinHeight={500}
              ariaLabel={t("반복 token의 embedding gradient를 scatter-add로 고치는 NumPy 코드", "NumPy code for fixing scatter-add of repeated embedding gradients")}
            />
          </section>

          <OptionalLearningSection title={t("선택 심화: 원인 찾기", "Optional depth: diagnose a failure")}>
          <section className="article-section" id="debug">
            <div className="margin-label">08 — OPTIONAL REMEDIATION · DEBUG</div>
            <h2>{t("lookup, gradient, 유사도, pooling의 실수를 숫자로 바로잡습니다", "Fix lookup, gradient, similarity, and pooling mistakes with numbers")}</h2>
            <p>{t(
              "각 사례의 수리는 실제 vector를 다시 계산합니다. softmax로 embedding 좌표를 확률화하거나 반복 token을 dedupe하는 등 그럴듯한 오답이 어떤 조건을 깨는지 확인하세요.",
              "Each incident recomputes real vectors. See which condition is broken by plausible mistakes such as turning embedding coordinates into probabilities or deduplicating repeated tokens.",
            )}</p>
            <EmbeddingDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 독립 연습", "Optional depth: independent practice")}>
          <section className="article-section" id="practice">
            <div className="margin-label">09 — OPTIONAL PRACTICE · REPRODUCE / DIAGNOSE / TRANSFER</div>
            <h2>{t(
              "새 token 예시로 lookup, scatter-add, [UNK]를 다시 맞춰 봅니다",
              "Rebuild lookup, scatter-add, and [UNK] handling on new token examples",
            )}</h2>
            <p>{t(
              "새 ID의 direct lookup을 재현하고, occurrence별 gradient가 부분 또는 완전 상쇄되는 반복 row를 진단한 뒤, 처음 보는 단어가 공용 [UNK] row로 이동하는 규칙을 전이합니다.",
              "Reproduce direct lookup for new IDs, diagnose repeated rows whose occurrence gradients partially or fully cancel, then transfer the rule to unseen words that map to a shared [UNK] row.",
            )}</p>
            <EmbeddingsPracticeDeck />
          </section>
          </OptionalLearningSection>

          <section className="article-section" id="transfer">
            <div className="margin-label">10 — TRANSFER TO SEQUENCES</div>
            <h2>{t("lookup은 순서를 남기지만 단순 평균은 순서를 지웁니다", "Lookup keeps order, but a plain mean erases it")}</h2>
            <p>{t(
              "[dog,runs,cat]과 [cat,runs,dog]는 lookup으로 꺼낸 행의 순서가 다릅니다. 그러나 같은 행들을 더해 평균하면, 덧셈은 순서를 바꿔도 같으므로 결과가 정확히 같습니다.",
              "[dog,runs,cat] and [cat,runs,dog] have different lookup-row arrays. Yet averaging the same row multiset gives exactly the same result because addition is commutative.",
            )}</p>
            <div className="embeddings-order-transfer">
              <article><span>dog · runs · cat</span><strong>{`[${forwardPool.map((value) => value.toFixed(3)).join(", ")}]`}</strong></article>
              <span aria-hidden="true">= mean =</span>
              <article><span>cat · runs · dog</span><strong>{`[${reversePool.map((value) => value.toFixed(3)).join(", ")}]`}</strong></article>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">→</span>
              <div>
                <strong>{t("전이 과제", "Transfer task")}</strong>
                <p>{t(
                  "두 row 배열의 t0와 t2는 어떻게 다른데 평균은 왜 같은지 index와 식으로 설명하세요. 다음 장에서 필요한 최소 장치를 position별 hidden state 또는 order-aware update로 제안하세요.",
                  "Explain with indices and an equation how t0 and t2 differ while the means match. Then propose the smallest addition that would fix this: a hidden state per position, or an update that depends on order.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">11 — CHECK</div>
            <EmbeddingsConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("이제 token을 학습되는 vector 행으로 바꾸고 그 한계를 설명할 수 있습니다", "You can now turn tokens into trainable vector rows and explain their limits")}</h2>
            <p>{t(
              "Shape를 예측하고 one-hot 동치와 반복 gradient를 증명한 뒤 다섯 개념을 연결하면 핵심 목표에 도달합니다. Embedding 사례는 선택 보강입니다.",
              "You reach the core goal once you have predicted shapes, shown one-hot equivalence and repeated gradients, and connected all five concepts. The embedding incidents are optional extra practice.",
            )}</p>
            <div className="embeddings-completion-checklist" role="status" aria-live="polite">
              <span className={lookupLabComplete ? "is-complete" : undefined}>{lookupLabComplete ? "✓" : "○"} {t("필수 lookup·gradient 실습", "Required lookup and gradient lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("embedding 규칙 복구 4개", "Four embedding-rule repairs")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: lookupLabComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="embeddings"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 lookup 실습과 이해 확인 다섯 문제를 마치면 완료할 수 있습니다. embedding 규칙 복구는 선택 보강입니다.",
                "Finish the required lookup lab and all five concept questions. The embedding-rule repairs are optional extra practice.",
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
      href: "#gradient",
      topic: ["같은 행에 쌓이는 기울기", "gradients for repeated tokens"],
      example: ["토큰 번호 [8, 3, 8]의 같은 좌표에 기울기 [6, 4, −1]이 들어오면 8번 행에는 6과 −1이 더해집니다. 가운데 값 4는 3번 행으로 갑니다.", "For token IDs [8, 3, 8] with gradients [6, 4, −1] on one coordinate, row 8 receives both 6 and −1. The middle contribution of 4 goes to row 3."],
    },
    prompt: ["토큰 번호는 [4, 2, 4]입니다. 각 위치에서 첫 좌표로 오는 기울기는 순서대로 [7, 9, −2]입니다. 4번 행의 첫 좌표에 쌓이는 합은?", "Token IDs are [4, 2, 4]. The first-coordinate gradients at these positions are [7, 9, −2]. What total reaches row 4 on this coordinate?"],
    answer: 5,
    reasons: [
      ["4번 토큰이 마지막에 받은 값만 남긴다.", "Keep only the last contribution for token 4."],
      ["4번 토큰이 나온 위치의 값을 부호대로 더한다.", "Add the signed contributions at positions containing token 4."],
    ],
    correct: 1,
    hint: ["가운데 기울기 9는 어느 행으로 가나요?", "Which row receives the middle gradient of 9?"],
    explanation: ["첫 위치와 마지막 위치에서 7과 −2가 와서 7 − 2 = 5입니다.", "The first and last positions send 7 and −2, giving 5."],
  },
  title: ["같은 행을 여러 번 읽으면?", "What if the same row appears twice?"],
  prompt: ["토큰 하나를 읽을 때마다 해당 행의 첫 좌표에 기울기 3이 더해집니다. 각 목록에서 2번 행의 첫 좌표에 더해지는 합은 얼마일까요?", "Each token contributes a gradient of 3 to the first coordinate of its row. What total reaches the first coordinate of row 2 in each list?"],
  scenarios: [
    { condition: "[2, 2, 5]", answer: 6 },
    { condition: "[2, 5, 5]", answer: 3 },
  ],
  example: {
    question: ["토큰 [1, 4, 1]을 읽습니다. 읽을 때마다 해당 행에 5를 더하면 1번 행에는 총 얼마가 더해질까요?", "Read tokens [1, 4, 1]. Each occurrence adds 5 to its row. How much is added to row 1 in total?"],
    choices: ["15", "10"],
    correct: 1,
    hint: ["가운데 토큰은 어느 행으로 갈까요? 1번 행에 도착하는 항만 세세요.", "Which row receives the middle token? Count only contributions to row 1."],
    explanation: ["첫 토큰과 마지막 토큰이 같은 행을 가리켜 5 + 5가 쌓입니다.", "The first and last tokens point to the same row, so it accumulates 5 + 5."],
  },
  commonMistake: {
    values: [2, 1],
    hint: ["이 값은 2번 행을 읽은 횟수입니다. 한 번 읽을 때마다 그 행의 첫 좌표에 얼마나 더해지나요?", "This counts visits to row 2. How much does each visit contribute to the first coordinate?"],
  },
  hint: ["번호 2가 가리키는 행은 하나입니다. 각 목록에서 몇 번 사용했나요?", "ID 2 always points to the same row. Count its uses in each list."],
  explanation: ["A에서는 2번 행에 3 + 3이 쌓입니다. B의 마지막 두 항은 모두 5번 행으로 가므로 2번 행에는 3만 남습니다.", "In A, row 2 gets 3 + 3. In B, the last two contributions both go to row 5, leaving just 3 for row 2."],
} satisfies PredictionTask;
