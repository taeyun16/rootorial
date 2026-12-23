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
  embeddingsLookupMaskedMeanCode,
  embeddingsScatterAddRepairCode,
} from "../../data/embeddingsNotebook";
import {
  baseEmbeddingTable,
  canCompleteEmbeddingsChapter,
  cosineSimilarity,
  embeddingVocabulary,
  lookupEmbeddings,
  multiplyOneHotByTable,
  oneHotVector,
  meanPool,
} from "../../features/embeddings/embedding-model";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { OptionalLearningSection } from "../OptionalLearningSection";
import { CosineExplorer } from "../formula-explorers/FormulaExplorers";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LabRecall, TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { EmbeddingDebuggerLab } from "./EmbeddingDebuggerLab";
import { EmbeddingLookupLab } from "./EmbeddingLookupLab";
import { EmbeddingsConceptCheck } from "./EmbeddingsConceptCheck";
import { EmbeddingsPracticeDeck } from "./EmbeddingsPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "tokenizer", label: "문장에서 토큰 번호로" },
    { id: "lookup", label: "토큰 번호로 행 읽기" },
    { id: "lookup-lab", label: "필수 임베딩 실습" },
    { id: "gradient", label: "같은 행에 변화 쌓기" },
    { id: "geometry", label: "벡터의 방향 비교" },
    { id: "pooling", label: "빈칸을 뺀 평균" },
    { id: "numpy-bridge", label: "NumPy로 다시 증명" },
    { id: "debug", label: "선택 · 규칙 디버깅" },
    { id: "practice", label: "선택 · 독립 연습" },
    { id: "transfer", label: "순서로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "tokenizer", label: "Text to token IDs" },
    { id: "lookup", label: "Read a row by ID" },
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

const catDogCosine = cosineSimilarity(baseEmbeddingTable[2], baseEmbeddingTable[3]) ?? 0;
const catDogPool = meanPool([2, 3]);
const forwardPool = meanPool([3, 5, 2]);
const reversePool = meanPool([2, 5, 3]);

function LookupExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [id, setId] = useState(2);
  const positions = ["first", "middle", "last"];
  const ids = [2, id, 5];
  const rows = lookupEmbeddings(ids);
  const oneHot = oneHotVector(id);
  return (
    <NumberExample
      question={t("가운데 토큰을 바꾸면 어느 줄이 달라질까요?", "Which row changes when you replace the middle token?")}
      lab="#lookup-lab"
      practice={t(
        `지금 가운데 단어는 ‘${embeddingVocabulary[id].token}’입니다. 실습에서는 ‘kitten sleeps’의 조각 수와 한 행의 숫자 수를 예측하세요. 그런 다음 ‘반복 토큰’을 눌러 두 cat이 읽은 행을 비교하세요.`,
        `Your middle word is “${embeddingVocabulary[id].token}”. For “kitten sleeps”, predict the number of pieces and the number of values per row. Then choose “Repeated token” and compare the rows read by the two cats.`,
      )}
      calculation={<>
        <p>{t("윗줄은 0부터 센 표의 행 번호입니다. 아랫줄에서 가운데 토큰의 번호에만 1이 있습니다.", "The top row lists IDs starting at zero. Only the middle token’s ID has a 1 below it.")}</p>
        <table className="number-mask" aria-label={t("행 번호와 원핫 표시", "Row IDs and one-hot markers")}>
          <thead><tr>{embeddingVocabulary.map(token => (
            <th scope="col" key={token.id}>{token.id}</th>
          ))}</tr></thead>
          <tbody><tr>{embeddingVocabulary.map(token => (
            <td key={token.id} data-active={token.id === id}>{oneHot[token.id]}</td>
          ))}</tr></tbody>
        </table>
        <p>{t("이 표시를 원핫(one-hot)이라고 합니다. 각 행에 표시한 수를 곱해 더하면 1을 곱한 행만 남습니다.", "This is a one-hot vector. Multiply each row by its marker and add. Only the row marked 1 remains.")}</p>
        <code>one_hot({id})ᵀ E<br />= E[{id}, :] = [{multiplyOneHotByTable(oneHot).join(", ")}]</code>
        <p>{t("문장 1개에 토큰 3개, 각 위치에 숫자 2개가 생깁니다.", "One sequence of three tokens now has two numbers per position.")} [1,3] → [1,3,2]</p>
      </>}
    >
      <p>{t("토큰 번호는 임베딩 표에서 한 줄을 찾는 주소입니다. 가운데 번호를 2에서 5로 바꿔 같은 숫자 쌍이 어디에 나타나는지 보세요.", "Each token ID points to a row in the embedding table. Switch the middle ID from 2 to 5 and look for a repeated pair of numbers.")}</p>
      <NumberOptions label={t("가운데 토큰 번호", "Middle token ID")} selected={id} onSelect={setId}
        options={[2, 3, 5].map(value => ({ value, label: `${value} · ${embeddingVocabulary[value].token}` }))} />
      <table>
        <thead><tr><th>{t("위치", "Position")}</th><th>{t("번호", "ID")}</th><th>{t("읽은 숫자", "Row read")}</th></tr></thead>
        <tbody>{rows.map((row, i) => (
          <tr key={positions[i]} data-highlight={positions[i] === "middle"}>
            <th scope="row">{i + 1}</th><td>{ids[i]} · {embeddingVocabulary[ids[i]].token}</td><td>[{row.join(", ")}]</td>
          </tr>
        ))}</tbody>
      </table>
      <p role="status">[{ids.join(", ")}] · {id === 3
        ? t("세 번호가 달라 서로 다른 행을 읽습니다.", "Three different IDs read three different rows.")
        : id === 2 ? t("첫째와 둘째 위치에서 2번 행을 두 번 읽습니다.", "Positions 1 and 2 both read row 2.")
        : t("둘째와 셋째 위치에서 5번 행을 두 번 읽습니다.", "Positions 2 and 3 both read row 5.")}</p>
    </NumberExample>
  );
}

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
            <TransformerStartLink chapterSlug="embeddings" ko="문장이 몇 조각이 될지 예측하세요" en="Predict the number of tokens" />
            <p className="lesson-deck">
              {isKo ? (
                <>글을 나눈 조각을 토큰이라고 합니다. 토큰마다 숫자 한 줄을 둔 것이 <em>임베딩 표</em>입니다. 같은 조각이 두 번 나오면 어느 줄을 읽을까요?</>
              ) : (
                <>A token is a piece of text. An <em>embedding table</em> stores one row of numbers per token. Which row do you read when the same piece appears twice?</>
              )}
            </p>
            <NumberExampleLink href="#lookup" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("문장을 작은 조각인 토큰으로 나누고 각 토큰의 번호를 찾습니다.", "Split text into pieces called tokens and find their IDs.")}</li>
                <li>{t("토큰 번호로 표에서 숫자 한 줄을 가져옵니다.", "Use a token ID to look up a row of numbers.")}</li>
                <li>{t("같은 토큰이 두 번 나오면 그 행에 두 번의 변화가 어떻게 쌓이는지 봅니다.", "Trace how two uses of a token contribute to one row during training.")}</li>
                <li>{t("숫자 두 줄이 비슷한 방향을 가리키는지 비교합니다.", "Compare the directions of two rows of numbers.")}</li>
                <li>{t("빈칸을 빼고 평균을 내면 어떤 순서 정보가 사라지는지 확인합니다.", "Leave out padding and see what averaging loses about word order.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="embeddings" />

          <section className="article-section" id="tokenizer">
            <div className="margin-label">01 — TOKENIZER RULE</div>
            <h2>{t("한 단어가 여러 토큰으로 나뉠 수 있습니다", "One word can become several tokens")}</h2>
            <p>{t(
              "문장을 작은 조각으로 나누는 도구를 토크나이저라고 합니다. 조각 하나가 토큰이고, 각 토큰에는 사전의 번호(ID)가 붙습니다. 아래 예시에서 kitten은 kit와 ##ten으로 나뉩니다. ##은 앞 조각에 이어진다는 표시입니다. 다른 사전이나 규칙을 쓰면 kitten 하나로 읽거나 모르는 조각을 뜻하는 [UNK]로 처리할 수도 있습니다.",
              "A tokenizer splits text into pieces called tokens. Each gets a vocabulary number (ID). Here kitten becomes kit and ##ten. The ## marks a continuation. Other rules or vocabularies could keep kitten whole or use [UNK] for an unknown piece.",
            )}</p>
            <div className="concept-callout embeddings-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "표에서 한 줄을 읽으면 벡터가 됩니다. 벡터 장에서 다룬 길이와 내적으로 두 줄을 비교하고, 훈련 장에서 배운 기울기로 각 행을 바꿉니다.",
                  "Each row is a vector. Use lengths and dot products to compare rows, then use gradients from the training chapter to update them.",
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
                  "번호 8은 7 바로 다음 행을 가리킵니다. 번호가 이웃해도 뜻은 멀 수 있습니다. 두 토큰이 얼마나 비슷한지 살펴보려면 각 행에 담긴 숫자들의 방향과 거리를 비교합니다.",
                  "ID 8 points to the row after 7. Neighbors in the table can have unrelated meanings. Compare the directions and distances of their vectors to investigate similarity.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="lookup">
            <div className="margin-label">02 — LOOKUP</div>
            <h2>{t("토큰 번호로 표에서 한 행을 고릅니다", "Select a row by token ID")}</h2>
            <LookupExample />
            <p>{t(
              "표 E의 행 수를 V, 각 행의 숫자 개수를 D라고 씁니다. 여기서는 V=11, D=2입니다. E[i, :]는 i번 행의 모든 열을 읽으라는 뜻입니다. 위첨자 T는 세로로 쓴 원핫 표시를 가로로 돌려 표에 곱한다는 뜻입니다.",
              "V counts the rows in table E and D counts the numbers in each row. Here V=11 and D=2. E[i, :] reads all columns of row i. The superscript T turns the one-hot column into a row for multiplication.",
            )}</p>
            <MathFormula latex={String.raw`\mathrm{one\_hot}(i)^{\mathsf T}E=E_{i,:}\qquad [V]\,[V,D]\rightarrow[D]`} display />
            <div className="embeddings-shape-ladder" aria-label={t("embedding lookup shape", "Embedding lookup shape")}>
              <article><span>IDS</span><strong>[B,T]</strong><p>{t("문장 B개에 번호가 각각 T개", "B sequences of T IDs")}</p></article>
              <span className="formula-transition">{t("E에서 행 가져오기", "lookup E[V,D]")}</span>
              <article><span>VECTORS</span><strong>[B,T,D]</strong><p>{t("각 위치에 숫자 D개", "D numbers at each position")}</p></article>
            </div>
            <p className="embeddings-precision-note">{t(
              "이 장의 2차원 좌표는 원리를 보이기 위한 작은 학습 table입니다. 실제 embedding은 훨씬 큰 D를 쓰며 개별 축 하나를 사람의 단일 의미로 이름 붙일 수 없습니다.",
              "The two-dimensional coordinates in this chapter are a small table chosen to make the mechanism visible. Real embeddings use a much larger D, and a single axis does not carry one meaning a person could name.",
            )}</p>
          </section>

          <div id="lookup-lab" className="lab-entry">
            <LabRecall
              question={t("같은 토큰을 두 번 읽으면 어느 행을 고칠까요?", "Which row learns from a repeated token?")}
              explanation={t(
                "앞 장에서는 가중치 표를 고쳤습니다. 이번 표에는 글을 나눈 조각인 토큰마다 숫자 한 줄이 있어요. 처음에는 kitten sleeps가 나옵니다. 반복 예제를 보려면 ‘반복 토큰’을 눌러 cat cat runs로 바꾸세요. 두 cat에서 온 기울기가 같은 행에 더해집니다.",
                "Last time you updated a table of weights. Here each token, a piece of text, has a row of numbers. The lab starts with kitten sleeps. Choose “Repeated token” for cat cat runs. The two occurrences of cat contribute gradients to the same row.",
              )}
              example="#lookup"
            />
            <EmbeddingLookupLab onCompletionChange={setLookupLabComplete} />
          </div>

          <section className="article-section" id="gradient">
            <div className="margin-label">04 — ROW GRADIENT</div>
            <h2>{t("backward의 기여는 forward에서 읽은 행으로 돌아갑니다", "Backward contributions return to the rows read in the forward pass")}</h2>
            <p>{t(
              "IDs [2,2,5]는 row 2를 두 위치에서, row 5를 한 위치에서 읽습니다. 각 위치의 upstream gradient는 해당 row에 scatter-add됩니다. 같은 벡터가 두 번 들어오면 그 벡터의 두 배가 되고, 반대 방향이면 일부 또는 전부 상쇄될 수 있습니다.",
              "IDs [2,2,5] read row 2 at two positions and row 5 at one. Each position's upstream gradient is scatter-added into that row. Two identical contributions double the vector; opposing contributions may partially or fully cancel.",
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
              "batch를 직사각형 [B,T]로 만들기 위해 짧은 문장에 PAD를 붙일 수 있습니다. masked mean은 PAD row를 합과 분모 모두에서 빼고 실제 token 수로 나눕니다. 이 식은 실제 토큰이 하나 이상일 때만 정의됩니다.",
              "To form a rectangular [B,T] batch, shorter sentences may receive PAD. A masked mean removes PAD rows from both sum and denominator, dividing by the real-token count. This formula requires at least one non-PAD token.",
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
              "forward의 E[ids]는 token 위치마다 table의 행을 모아 옵니다(gather). backward는 그 길을 거꾸로 따라 위치마다 받은 upstream gradient를 원래 행에 더합니다(scatter-add). 같은 ID가 여러 번 나오면 그 행에 기여가 모두 쌓여야 합니다. 첫 셀에서는 lookup과 one-hot 곱의 결과를 비교한 뒤 문장별로 PAD를 뺀 평균을 구하고, 둘째 셀에서는 반복되는 index를 한 번만 더하는 버그를 직접 고칩니다.",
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
              title={t("lookup과 one-hot 곱을 비교하고 PAD를 뺀 평균 계산", "Compare lookup with one-hot multiplication, then compute a masked mean")}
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
            <h2>{t("순서를 바꿔도 평균이 같은 이유는 무엇일까요?", "Why does reversing the words leave the mean unchanged?")}</h2>
            <p>{t("dog와 cat의 자리를 바꾸면 첫 행과 마지막 행이 서로 바뀝니다. 같은 숫자를 순서만 바꿔 더했으므로 세 행의 평균은 같습니다.", "Swap dog and cat and the first and last rows trade places. The mean stays the same because the sum uses the same numbers in a different order.")}</p>
            <div className="embeddings-order-transfer">
              <article><span>dog · runs · cat</span><strong>{`[${forwardPool.map((value) => value.toFixed(3)).join(", ")}]`}</strong></article>
              <span aria-hidden="true">= mean =</span>
              <article><span>cat · runs · dog</span><strong>{`[${reversePool.map((value) => value.toFixed(3)).join(", ")}]`}</strong></article>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">→</span>
              <div>
                <strong>{t("생각해 보기", "Try it")}</strong>
                <p>{t("다음 장에서는 한 행에 숫자 하나만 둡니다. 1, 0, −1을 거꾸로 읽어도 평균은 0입니다. 새 숫자를 읽을 때마다 이전까지의 기억을 함께 계산한다면 마지막 값도 같을까요?", "In the next chapter each row holds just one number. The mean of 1, 0, −1 is zero in either order. If you combine each new input with what you remember so far, will the final values still match?")}</p>
              </div>
            </div>
            <AppliedTransferCheck chapterSlug="embeddings" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">11 — CHECK</div>
            <EmbeddingsConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("같은 토큰이 두 번 나오면 무엇이 두 번 더해질까요?", "What gets added twice when a token repeats?")}</h2>
            <p>{t(
              "토큰 번호로 같은 행을 찾는 과정과 그 행에 기울기가 모이는 과정을 설명하세요. 두 문장에서 같은 단어의 순서를 바꾸면 평균이 어떻게 되는지도 확인하세요.",
              "Explain how a token ID selects a row and how gradients accumulate there. What happens to the mean when you rearrange the same words?",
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
