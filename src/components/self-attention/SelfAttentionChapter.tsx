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
  selfAttentionForwardTraceCode,
  selfAttentionForwardTraceSupportCode,
  selfAttentionMaskRepairCode,
  selfAttentionMaskRepairSupportCode,
} from "../../data/selfAttentionNotebook";
import {
  canCompleteSelfAttentionChapter,
  canonicalSelfAttentionConfig,
  runSelfAttention,
  selfAttentionTokens,
} from "../../features/self-attention/self-attention-model";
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
import { SelfAttentionConceptCheck } from "./SelfAttentionConceptCheck";
import { SelfAttentionDebuggerLab } from "./SelfAttentionDebuggerLab";
import { SelfAttentionLab } from "./SelfAttentionLab";
import { SelfAttentionPracticeDeck } from "./SelfAttentionPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "boundary", label: "Attention에서 Self-Attention으로" },
    { id: "projections", label: "한 단어의 세 역할" },
    { id: "scaling", label: "점수 조절하기" },
    { id: "mask", label: "미래 단어 가리기" },
    { id: "heads", label: "묶음별 결과 이어 붙이기" },
    { id: "worked-trace", label: "sat query 수치 추적" },
    { id: "self-attention-lab", label: "핵심 과제 3개" },
    { id: "numpy-bridge", label: "선택 · NumPy로 재현" },
    { id: "debug", label: "선택 · 정보 누출·shape 디버깅" },
    { id: "practice", label: "선택 · 독립 수행" },
    { id: "transfer", label: "Transformer block으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "boundary", label: "From Attention to Self-Attention" },
    { id: "projections", label: "One X, distinct Q, K, and V" },
    { id: "scaling", label: "Scaled dot product" },
    { id: "mask", label: "Causal masking" },
    { id: "heads", label: "Multi-head split and concat" },
    { id: "worked-trace", label: "Trace the sat query" },
    { id: "self-attention-lab", label: "Three core challenges" },
    { id: "numpy-bridge", label: "Optional NumPy bridge" },
    { id: "debug", label: "Optional · Debug leaks and shapes" },
    { id: "practice", label: "Optional · Independent practice" },
    { id: "transfer", label: "Transfer to the Transformer block" },
    { id: "check", label: "Concept check" },
  ],
} as const;

const maskCells = Array.from({ length: 4 }, (_, queryIndex) => (
  Array.from({ length: 4 }, (_, keyIndex) => keyIndex <= queryIndex)
));

function FutureMaskExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [row, setRow] = useState(1);
  const [causal, setCausal] = useState(true);
  const { input, projected, heads } = runSelfAttention({ ...canonicalSelfAttentionConfig, causal });
  const head = heads[1];
  const words = selfAttentionTokens.filter((_, i) => head.rowSums[i] > 0);
  const shares = head.weights[row].map(weight => (weight * 100).toFixed(1) + "%");
  const visible = words.filter((_, i) => head.allowed[row][i]);
  return (
    <NumberExample
      question={t("cat까지 읽었는데 sat가 보인다면?", "Can you see “sat” while still at “cat”?")}
      lab="#self-attention-lab"
      practice={t(
        `지금 ‘${words[row]}’ 행에서 보이는 범위는 ‘${visible.join(" ")}’입니다. 실습 ①에서는 단어 하나로 만든 질문(Q), 단서(K), 값(V)을 비교합니다. ③에서 다시 미래를 가려 보세요.`,
        `The row for “${words[row]}” can read “${visible.join(" ")}”. In task 1, compare the query (Q), key (K) and value (V) made from one word. Revisit future words in task 3.`,
      )}
      calculation={<>
        <p>{t("한 단어의 숫자 네 개를 세 가지 순서로 읽는 예입니다. Q는 질문, K는 비교할 단서, V는 가져올 값입니다.", "This example reads four numbers in three orders. Q asks a question, K gives a clue, and V holds the content.")}</p>
        <code>{words[row]} = [{input[row].join(", ")}]<br />
          Q = [{projected.q[row].join(", ")}]<br />
          K = [{projected.k[row].join(", ")}]<br />
          V = [{projected.v[row].join(", ")}]</code>
        <p>{t("표에는 뒤 두 숫자를 쓰는 두 번째 묶음(헤드)의 결과를 표시했습니다. sat의 키와 비교한 점수를 따라가세요.", "The table shows the second group (head), which uses the last two numbers. Follow the score against the key for “sat”.")}</p>
        <code>{head.q[row][0]} × {head.k[2][0]} + {head.q[row][1]} × {head.k[2][1]} = {head.rawScores[row][2]}</code>
        <p>{t("각 점수를 √2로 나누고 읽을 수 있는 단어끼리만 소프트맥스로 비율을 구합니다. 합은 100%이지만 표시할 때 반올림해 조금 달라 보일 수 있습니다.", "Divide each score by √2 and apply softmax only to the visible words. The shares sum to 100% before rounding.")}</p>
      </>}
    >
      <p>{t("the cat sat에서 cat을 고르고 ‘보이기’를 누르세요. 다음 단어인 sat의 비율이 얼마나 될까요?", "In “the cat sat”, select “cat” and reveal the future. How much weight does the next word, “sat”, get?")}</p>
      <NumberOptions label={t("지금 읽는 단어", "Current word")} selected={row} onSelect={setRow}
        options={words.map((label, value) => ({ value, label }))} />
      <NumberOptions label={t("미래 단어", "Future words")} selected={Number(causal)} onSelect={value => setCausal(value === 1)}
        options={[{ value: 1, label: t("가리기", "Hide") }, { value: 0, label: t("보이기", "Reveal") }]} />
      <table>
        <thead><tr><th>{t("단어", "Word")}</th><th>{t("원점수", "Raw score")}</th><th>{t("읽기", "Visible")}</th><th>{t("비율", "Weight")}</th></tr></thead>
        <tbody>{words.map((word, i) => (
          <tr key={word} data-highlight={i === row}>
            <th scope="row">{word}</th><td>{head.rawScores[row][i]}</td>
            <td>{head.allowed[row][i] ? t("허용", "Yes") : t("차단", "No")}</td><td>{shares[i]}</td>
          </tr>
        ))}</tbody>
      </table>
      <p role="status">{t("읽는 범위", "Visible words")} · {visible.join(" ")}.{" "}
        {row === words.length - 1
          ? t("sat 뒤에는 실제 단어가 없어 가려도 비율이 같습니다.", "No real word follows “sat”, so masking changes nothing.")
          : causal
            ? t("현재 단어까지 읽습니다. 뒤에 있는 sat의 비율은 0%입니다.", "You can read through the current word. The future word “sat” gets 0%.")
            : t(`미래의 sat가 ${shares[2]}를 차지합니다. 다음 단어를 예측할 때는 미래를 가려야 합니다.`, `The future word “sat” gets ${shares[2]}. Hide future words for next-token prediction.`)}
      </p>
    </NumberExample>
  );
}

export function SelfAttentionChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "self-attention");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labComplete, setLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteSelfAttentionChapter({
    labComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell self-attention-chapter-shell">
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
          <header className="lesson-hero self-attention-lesson-hero">
            <p className="eyebrow">
              {t("한 문장 안에서 서로 참고하는 단어들", "How words read one another")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">08</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="self-attention" ko="① 한 단어의 세 역할을 비교하세요" en="1 · Compare three roles of one word" />
            <p className="lesson-deck">
              {t(
                "the cat 다음에 올 말을 맞힐 때 뒤에 적힌 sat를 볼 수 있다면 어떨까요? 같은 문장의 단어들이 서로를 얼마나 참고하는지, 뒤에 있는 단어를 가리면 그 비율이 어떻게 달라지는지 확인하세요.",
                "What if you could see “sat” while predicting the word after “the cat”? See how much each word draws on the others and how hiding future words changes those shares.",
              )}
            </p>
            <NumberExampleLink href="#projections" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("한 단어의 숫자에서 질문, 비교할 단서, 가져올 값을 만듭니다.", "Turn one token into a query, a clue to match, and a value to retrieve.")}</li>
                <li>{t("점수를 작게 조절하면 한 단어에 쏠리던 비율이 어떻게 달라지는지 봅니다.", "See how scaling scores down spreads attention across words.")}</li>
                <li>{t("미래 단어를 가리고 남은 비율의 합이 1인지 확인합니다.", "Hide future words and check that the remaining weights sum to one.")}</li>
                <li>{t("여러 묶음에서 따로 구한 결과를 같은 단어끼리 이어 붙입니다.", "Join the results from separate groups for the same word.")}</li>
                <li>{t("미래를 가리는 일과 단어의 위치를 알려 주는 일을 구분합니다.", "Distinguish hiding the future from telling the model the position of a word.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="self-attention" />

          <section className="article-section" id="boundary">
            <div className="margin-label">01 — SAME SEQUENCE, ALL QUERY ROWS</div>
            <h2>{t("Self-Attention의 self는 자기 자신만 읽는다는 뜻이 아닙니다", "Self in Self-Attention does not mean reading only oneself")}</h2>
            <p>{t(
              "앞 장에서는 번역을 쓰는 쪽이 질문하고 원문에서 단서와 값을 찾았습니다. 셀프 어텐션에서는 한 문장 안의 각 단어가 질문도 하고 다른 단어가 참고할 단서와 값도 제공합니다. self는 세 역할이 같은 문장에서 나온다는 뜻입니다.",
              "In the previous chapter, a query from the translation looked for clues and values in the source. In self-attention, each word in one sentence supplies a query, a key, and a value. “Self” refers to their shared source.",
            )}</p>
            <div className="self-attention-boundary-grid" role="group" aria-label={t("Attention과 Self-Attention이 읽는 곳 비교", "Where Attention and Self-Attention read from")}>
              <article><span>CROSS-ATTENTION</span><strong>Q<sub>decoder</sub> · K/V<sub>source</sub></strong><p>{t("서로 다른 두 정보원", "two different sources")}</p></article>
              <article><span>SELF-ATTENTION</span><strong>Q/K/V ← X<sub>tokens</sub></strong><p>{t("같은 X, 서로 다른 투영", "one X, distinct projections")}</p></article>
            </div>
            <div className="concept-callout self-attention-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "앞 장처럼 질문과 단서의 같은 자리끼리 곱해 더하면 점수가 나옵니다. 점수를 비율로 바꾸고 그 비율에 따라 값을 섞습니다. 이번에는 이 계산을 각 단어에서 반복합니다.",
                  "As before, multiply matching entries of the query and key and add them to get a score. Turn scores into shares and mix values accordingly. Now repeat for each word.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
          </section>

          <section className="article-section" id="projections">
            <div className="margin-label">02 — ONE X, THREE LEARNED ROLES</div>
            <h2>{t("한 줄에서 질문, 키, 값을 만듭니다", "Make a query, key and value from one row")}</h2>
            <FutureMaskExample />
            <p>{t(
              "실습에서는 각 역할의 가중치 표에 0과 1을 써서 숫자를 고르고 순서를 바꿉니다. 일반적으로는 입력 표 X에 서로 다른 가중치 표 W를 곱해 숫자를 섞습니다. 이런 변환을 투영이라고 합니다.",
              "The lab uses zeros and ones in each weight table to select and reorder numbers. More generally, each role mixes the numbers by multiplying the input X by its own weight table W. This transformation is called a projection.",
            )}</p>
            <div className="self-attention-formula-stack">
              <MathFormula latex={String.raw`Q=XW_Q,\qquad K=XW_K,\qquad V=XW_V`} display />
              <MathFormula latex={String.raw`X\in\mathbb{R}^{T\times d_{model}},\quad Q,K,V\in\mathbb{R}^{T\times d_{model}}`} display />
              <MathFormula latex={String.raw`Q\rightarrow[H,T,d_h],\qquad d_h=d_{model}/H`} display />
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div><strong>{t("Q=K=V=X가 기본 규칙은 아닙니다", "Q=K=V=X is not the general rule")}</strong><p>{t("같은 row가 질문·주소·내용 역할에서 다른 숫자가 될 수 있습니다. 특정 head가 반드시 문법이나 의미를 담당한다는 보장도 없습니다.", "The same row may carry different numbers as question, address, and content. A particular head is not guaranteed to represent syntax or semantics.")}</p></div>
            </div>
          </section>

          <section className="article-section" id="scaling">
            <div className="margin-label">03 — SCALED DOT-PRODUCT</div>
            <h2>{t("점수를 조절해 한 단어에 너무 쏠리지 않게 합니다", "Keep wider-head dot products from saturating softmax")}</h2>
            <p>{t(
              "한 토큰의 숫자를 여러 묶음으로 나눠 병렬로 비교합니다. 각 묶음을 헤드라고 부릅니다. 위 실험은 숫자 4개를 헤드 2개로 나누므로 한 헤드의 폭 dₕ는 2입니다. sat에서 the를 볼 때 두 번째 헤드의 점수 2를 √2로 나누면 약 1.414입니다. 점수 순서는 같지만 소프트맥스가 가장 큰 점수에 지나치게 쏠리는 현상이 줄어듭니다.",
              "Split each token’s features into groups that compare tokens in parallel. Each group is a head. Here four numbers split across two heads give each head width dₕ = 2. In the second head, “sat” looking at “the” scores 2. Dividing by √2 gives about 1.414. This preserves the ordering and helps keep softmax from concentrating too much weight on the top score.",
            )}</p>
            <div className="self-attention-formula-stack">
              <MathFormula latex={String.raw`S^{(h)}=\frac{Q^{(h)}K^{(h)\mathsf T}}{\sqrt{d_h}}\in\mathbb{R}^{T\times T}`} display />
              <MathFormula latex={String.raw`A^{(h)}=\operatorname{softmax}_{key}(S^{(h)})`} display />
            </div>
          </section>

          <section className="article-section" id="mask">
            <div className="margin-label">04 — MASK BEFORE SOFTMAX</div>
            <h2>{t("다음 단어를 맞힐 때는 미래를 가립니다", "Prevent generation step i from reading a future j greater than i")}</h2>
            <p>{t(
              "미래 가리기(causal mask)는 현재 위치 i보다 뒤에 있는 위치 j의 점수를 소프트맥스 계산에서 뺍니다. 현재 단어는 그대로 보입니다. 비율을 먼저 구한 뒤 미래의 몫만 지우면 남은 비율의 합이 1보다 작아질 수 있습니다. 아래 표는 네 위치가 모두 실제 단어인 경우입니다. 실습의 마지막 빈칸은 별도로 가립니다.",
              "A causal mask excludes positions j after the current position i before softmax. The current word stays visible. Erasing future weights after softmax can leave a sum below one. The table assumes four real tokens. The lab also hides its final padding slot.",
            )}</p>
            <div className="self-attention-mask-table-wrap">
              <table className="self-attention-mask-table">
                <caption>{t("token 4개의 causal mask · 행=query, 열=key", "Causal mask for four tokens · rows are queries, columns are keys")}</caption>
                <thead><tr><th scope="col">q\k</th>{[0, 1, 2, 3].map((index) => <th scope="col" key={index}>k{index}</th>)}</tr></thead>
                <tbody>{maskCells.map((row, queryIndex) => <tr key={queryIndex}><th scope="row">q{queryIndex}</th>{row.map((allowed, keyIndex) => <td className={allowed ? "is-allowed" : "is-blocked"} aria-label={allowed ? t(`query ${queryIndex}에서 key ${keyIndex} 허용`, `key ${keyIndex} allowed for query ${queryIndex}`) : t(`query ${queryIndex}에서 미래 key ${keyIndex} 차단`, `future key ${keyIndex} blocked for query ${queryIndex}`)} key={keyIndex}>{allowed ? t("허용", "allowed") : t("차단", "blocked")}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="self-attention-precision-note">{t("mask는 무엇이 보이는지를 정하는 규칙입니다. token의 순서를 vector에 새겨 넣는 위치 표현은 다음 장에서 따로 다룹니다.", "A mask is a visibility rule. Positional representation, which puts order information into token vectors, remains a separate rule for the next chapter.")}</p>
          </section>

          <section className="article-section" id="heads">
            <div className="margin-label">05 — SPLIT · RUN · CONCAT</div>
            <h2>{t("head마다 작은 feature 공간에서 따로 읽고, token 행에 맞춰 다시 합칩니다", "Each head reads in a smaller feature space, then the heads rejoin by token row")}</h2>
            <div className="self-attention-shape-ladder" role="group" aria-label={t("Multi-head Self-Attention shape 흐름", "Multi-head Self-Attention shape flow")}>
              <article><span>PROJECT</span><strong>[T,d_model]</strong><p>Q · K · V</p></article><span aria-hidden="true">→</span>
              <article><span>SPLIT</span><strong>[H,T,d_h]</strong><p>d_model=H·d_h</p></article><span aria-hidden="true">→</span>
              <article><span>ATTEND</span><strong>[H,T,T]</strong><p>{t("head별 weights", "weights per head")}</p></article><span aria-hidden="true">→</span>
              <article><span>CONCAT</span><strong>[T,H·d_h]</strong><p>[T,d_model]</p></article>
            </div>
            <p>{t(
              "head 출력을 평균 내거나 token 축으로 이어 붙이지 않습니다. 같은 token의 head feature를 정해진 순서로 concat하고 output projection을 거쳐 [T,d_model]을 유지합니다. 이 shape 덕분에 다음 장에서 residual로 더할 수 있지만, residual 덧셈 자체는 아직 하지 않습니다.",
              "Do not average head outputs or concatenate along the token axis. Concatenate each token's head features in a fixed order and apply the output projection to preserve [T,d_model]. That shape is what the residual addition in the next chapter needs; no residual is added here.",
            )}</p>
          </section>

          <section className="article-section" id="worked-trace">
            <div className="margin-label">06 — FIXED NUMERIC TRACE</div>
            <h2>{t("sat query 한 행을 score부터 concat까지 끝까지 따라갑니다", "Trace one sat query row from scores through concatenation")}</h2>
            <p>{t(
              "필수 실습과 같은 the · cat · sat · <pad> 예시에서, 0부터 센 head 1(두 번째 head)의 sat query를 고릅니다. 한 행을 끝까지 계산하면 scaling과 mask가 어디에 들어가는지, weight가 어떤 V 행을 섞는지, 두 head가 어느 축으로 합쳐지는지가 숫자로 이어집니다.",
              "Use the same the · cat · sat · <pad> example as the required lab and fix the sat query in zero-based head 1, the second head. Following one row from start to finish shows where scaling and masking happen, which V rows the weights mix, and along which axis the two heads are joined again.",
            )}</p>
            <div className="self-attention-worked-trace" role="group" aria-label={t("sat query Self-Attention 수치 추적", "Numeric self-attention trace for the sat query")}>
              <article>
                <span>QUERY · HEAD 1</span>
                <strong><code>tokens = [the, cat, sat, &lt;pad&gt;]</code></strong>
                <p>{t("head 1의 sat query는 [0,1]이고, 네 key와의 내적(scaling 전)은 다음과 같습니다.", "The sat query in head 1 is [0,1], producing these raw dot products with the four keys.")}</p>
                <code>raw = [2, 1, 0, 1]</code>
              </article>
              <article>
                <span>SCALE · MASK</span>
                <strong><code>raw / √2 = [1.414214, 0.707107, 0, 0.707107]</code></strong>
                <p>{t("sat는 index 2이므로, causal 규칙과 padding key 규칙을 적용하면 마지막 key의 logit은 -∞(-inf)가 됩니다.", "Because sat is index 2, the final key logit becomes -∞ (-inf) after applying the causal and padding-key rules.")}</p>
                <code>masked = [1.414214, 0.707107, 0, -inf]</code>
              </article>
              <article>
                <span>ROW SOFTMAX · CONTEXT</span>
                <strong><code>weights = [0.575975, 0.283995, 0.140029, 0]</code></strong>
                <p>{t("허용된 key 세 개만 합이 1이 되게 정규화하고, 그 비율대로 head 1의 V 행을 섞습니다.", "Renormalize only the three allowed keys to unit mass, then take the weighted sum of head 1's V rows.")}</p>
                <code>context₁ = [0.716005, 0.424025]</code>
              </article>
              <article>
                <span>CONCAT · FEATURE AXIS</span>
                <strong><code>context₀ = [0.744765, 0.503490]</code></strong>
                <p>{t("같은 sat token의 head 0 뒤에 head 1 feature를 이어 붙입니다. token 축 길이 T는 바뀌지 않습니다.", "Append head 1 features after head 0 for the same sat token. The token-axis length T does not change.")}</p>
                <code>concat = [0.744765, 0.503490, 0.716005, 0.424025]</code>
              </article>
            </div>
            <div className="concept-callout self-attention-mask-boundaries">
              <span className="callout-mark">3×</span>
              <div>
                <strong>{t("미래 key, padding key, padding 위치의 query는 서로 다른 세 조건입니다", "Causal keys, padding keys, and inactive padding queries are three distinct conditions")}</strong>
                <p>{t(
                  "causal mask는 실제 query i가 j>i인 미래 key를 보지 못하게 합니다. padding key mask는 query 위치와 상관없이 모든 실제 query에서 <pad> 열을 뺍니다. 반면 query 쪽 mask는 <pad>가 query인 마지막 행 전체를 0으로 만들 뿐, 앞의 실제 query들의 Softmax 분모에 무언가를 넣거나 빼는 규칙이 아닙니다.",
                  "The causal mask prevents active query i from seeing future keys j>i. The padding-key mask removes the <pad> column from every active query regardless of query position. The query-active mask instead zeros the entire final row whose query is <pad>; it is not a rule that adds or removes a padding query from an earlier active query's softmax denominator.",
                )}</p>
              </div>
            </div>
          </section>

          <div id="self-attention-lab" className="lab-entry">
            <LabRecall
              question={t("세 단어인데 표에는 왜 네 줄이 있을까요?", "Why are there four rows for three words?")}
              explanation={t(
                "예제의 the cat sat 세 단어에 실습에서는 길이를 맞추는 빈칸 <pad>가 붙습니다. 그래서 표가 네 줄이에요. 앞 장의 질문(Q), 단서(K), 값(V)을 이번에는 각 단어에서 만듭니다. 기본 설정에서는 빈칸의 정보를 가져오지 않아요.",
                "The lab adds one placeholder, <pad>, to the three words in “the cat sat” to fill four rows. Each word now supplies a query (Q), key (K) and value (V). The default settings exclude the placeholder when reading values.",
              )}
              example="#projections"
            />
            <SelfAttentionLab onCompletionChange={setLabComplete} />
          </div>

          <section className="article-section self-attention-python-bridge" id="numpy-bridge">
            <div className="margin-label">07 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("위의 수치 추적과 mask 고치기를 실제 NumPy로 다시 실행합니다", "Rerun the worked trace and the mask fix in real NumPy")}</h2>
            <p>{t(
              "첫 셀은 X에서 Q/K/V를 투영하고 feature를 두 head로 나눈 뒤 scaled causal Attention과 concat을 한 번에 재현합니다. 둘째 셀은 모든 key에 Softmax를 적용한 다음 막을 weight만 0으로 바꾸는 버그에서 시작합니다. 막은 몫을 지워도 남은 weight가 저절로 다시 정규화되지는 않으므로, mask를 Softmax 앞으로 옮겨야 합니다.",
              "The first cell projects Q, K, and V from X, splits features into two heads, then reproduces scaled causal attention and concatenation. The second starts with the bug of applying softmax over every key and only then zeroing blocked weights. Removing blocked mass does not automatically renormalize the allowed weights, so the mask must move before softmax.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 챕터 완료와는 상관없습니다", "Optional; does not affect chapter completion")}</strong>
                <p>{t(
                  "실행 버튼을 누를 때만 공유 Pyodide와 NumPy를 지연 로드합니다. 다운로드가 실패해도 필수 실습, 디버거, 이해 확인에는 영향이 없습니다. 두 셀은 필요한 예시를 각자 처음부터 만들므로 서로의 실행 상태에 기대지 않습니다.",
                  "The shared Pyodide runtime and NumPy load lazily only after you run a cell. A download failure does not affect the required lab, debugger, or concept check. Both English-only cells rebuild a complete example and do not depend on each other's execution state.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("Q/K/V projection부터 head 두 개의 concat까지 실행", "Run Q/K/V projections through two-head concat")}
              initialCode={selfAttentionForwardTraceCode}
              supportCode={selfAttentionForwardTraceSupportCode}
              description={<p>{t("[4,4] 입력을 Q/K/V로 projection하고 [2,4,2] head로 나눕니다. sat의 head 1 score [2,1,0,1](scaling 전), mask 뒤의 weight, context, [4] concat이 위의 수치 추적과 같은지 확인하세요.", "Project the [4,4] input into Q/K/V and split it into [2,4,2] heads. Verify that sat's head 1 raw scores [2,1,0,1], masked weights, context, and [4] concatenation match the worked trace above.")}</p>}
              hint={<p>{t("key_visible의 마지막 값(PAD)만 True로 바꾸세요. sat은 미래의 PAD를 볼 수 없어 weights_sat의 끝은 0입니다. 인과 마스크를 뺀 비교값 padding_weight_without_causal은 어떻게 바뀌나요? 원래대로 돌리고 두 번째 값(cat)만 False로 바꿔 sat의 가중치와 context를 비교하세요.", "Set only the final key_visible entry (PAD) to True. In weights_sat the future PAD still gets zero. What changes in padding_weight_without_causal when the causal mask is removed? Restore the original, then set only the second entry (cat) to False and compare sat’s weights and context.")}</p>}
              editorMinHeight={850}
              ariaLabel={t("Self-Attention의 projection과 concat NumPy 코드", "NumPy code for self-attention projections and concatenation")}
            />
            <NotebookCell
              title={t("Softmax 뒤에 mask하는 버그 고치기", "Fix the mask-after-softmax bug")}
              initialCode={selfAttentionMaskRepairCode}
              supportCode={selfAttentionMaskRepairSupportCode}
              description={<p>{t("처음 실행하면 실제 행의 합 [0.097785,0.330238,0.778819]를 출력한 뒤 assertion이 실패합니다. REPAIR의 boolean 한 줄을 True로 바꿔, 합 [1,1,1], 미래 key의 몫 0, padding key의 몫 0, padding query 행의 몫 0이 모두 되게 하세요.", "The default run prints active row sums [0.097785,0.330238,0.778819] and then fails its assertion. Change the one REPAIR boolean to True to restore sums [1,1,1], zero future mass, zero padding-key mass, and zero inactive-query mass together.")}</p>}
              hint={<p>{t("0으로 지우는 자리가 아니라 정규화하는 순서를 고칩니다. mask_before_softmax = True 한 줄이면 masked_row_softmax가 허용된 key만 분모에 넣습니다.", "Repair the order of normalization, not the place where zeros are assigned. One line, mask_before_softmax = True, makes masked_row_softmax include only allowed keys in its denominator.")}</p>}
              editorMinHeight={730}
              ariaLabel={t("Self-Attention에서 mask를 Softmax 앞으로 옮기는 NumPy 코드", "NumPy code that moves the self-attention mask before softmax")}
            />
          </section>

          <section className="article-section" id="debug">
            <div className="margin-label">08 — OPTIONAL REMEDIATION · REPAIR CONSOLE</div>
            <h2>{t("projection, scaling, mask, head 합치기를 실행 결과로 바로잡습니다", "Fix projections, scaling, masks, and head merging by running them")}</h2>
            <p>{t(
              "네 사례 모두 후보 연산을 고정 예시에 실제로 적용합니다. Q/K/V의 shape, scaling한 score, 미래와 padding의 몫, query 행의 합, 합친 출력의 shape를 다시 계산해 규칙이 되살아났는지 확인합니다.",
              "Each of four incidents executes candidate operations against the fixed example. It recomputes Q/K/V shapes, scaled scores, future and padding mass, query-row sums, and merged-output shape to judge whether the rule is restored.",
            )}</p>
            <SelfAttentionDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>

          <section className="article-section" id="practice">
            <div className="margin-label">09 — OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE</div>
            <SelfAttentionPracticeDeck />
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">10 — TRANSFER TO A TRANSFORMER BLOCK</div>
            <h2>{t("다른 단어에서 읽은 정보를 원래 입력에 어떻게 더할까요?", "How do we add the information we read back to the input?")}</h2>
            <div className="self-attention-transfer-task">
              <strong>{t("생각해 보기", "Try it")}</strong>
              <p>{t("the cat sat에서 단어마다 숫자가 네 개라면 입력은 3행 4열입니다. 여러 갈래에서 읽어 온 결과도 3행 4열로 맞추면 같은 자리끼리 더할 수 있어요. 실습처럼 빈칸 한 줄을 붙이면 4행 4열입니다. 다음 장에서는 각 행에 그 단어의 위치를 나타내는 숫자 네 개도 더합니다.", "If each word in “the cat sat” has four numbers, the input has three rows and four columns. Combining the heads into the same shape lets us add corresponding entries. Adding a padding row as in the lab gives four rows and four columns. Next you will also add four numbers to each row to indicate the token’s position.")}</p>
            </div>
            <div className="concept-callout misconception-callout"><span className="callout-mark">!</span><div><strong>{t("색이 진한 칸 읽기", "Reading a heatmap")}</strong><p>{t("색이 진한 칸은 한 갈래에서 그 단어에 높은 비율을 주었다는 뜻입니다. 이 그림만 보고 모델이 정답을 골랐는지 판단하기는 어렵습니다.", "A dark cell shows a large weight in one head. By itself that tells us little about whether the model chose the correct answer.")}</p></div></div>
            <AppliedTransferCheck chapterSlug="self-attention" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">11 — CONCEPT CHECK</div>
            <SelfAttentionConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="self-attention-completion-checklist" role="status" aria-live="polite">
              <span className={labComplete ? "is-complete" : undefined}>{labComplete ? "✓" : "○"} {t("핵심 과제 3개", "Three core challenges")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("causal multi-head 바로잡기", "Causal multi-head repairs")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter steps={{ lab: labComplete, quiz: conceptsMastered }} curriculumSlug={TRANSFORMER_CURRICULUM_SLUG} slug="self-attention" canComplete={canComplete} lockedMessage={t("핵심 과제 세 개와 이해 확인 다섯 문제를 마치세요. 나머지 과제와 디버거는 선택입니다.", "Complete the three core challenges and all five concept checks. The remaining challenges and debugger are optional.")} />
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
                title: "LLM Cutaway — Real GPU-backed transformer",
                url: "https://github.com/Letemoin/llm-cutaway",
              },
            ]}
          />

          <noscript>{t("Self-Attention 활동에는 JavaScript가 필요합니다. 위 설명과 수식은 계속 읽을 수 있습니다.", "The Self-Attention activities require JavaScript. The explanation and formulas above remain readable.")}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#mask",
      topic: ["인과 마스크와 보이는 위치", "the causal mask"],
      example: ["값 [4, 12, 90]에서 두 번째 토큰은 90을 볼 수 없습니다. 보이는 값에 같은 가중치를 주면 (4 + 12) ÷ 2 = 8입니다. 평균을 내기 전에 읽을 위치부터 표시하세요.", "For values [4, 12, 90], the second token cannot see 90. Equal weights on visible values give (4 + 12) ÷ 2 = 8. Mark visible positions before averaging."],
    },
    prompt: ["값은 [2, 4, 12, 80]입니다. 이번에는 세 번째 토큰이 자신과 앞선 토큰을 같은 가중치로 읽습니다. 인과 마스크를 적용한 출력은?", "Values are [2, 4, 12, 80]. The third token now reads itself and earlier tokens with equal weights. What is its causally masked output?"],
    answer: 6,
    reasons: [
      ["세 번째까지 세 값을 평균 낸다.", "Average the first three values."],
      ["자기 자신을 포함해 네 값을 평균 낸다.", "Average all four values including the token itself."],
    ],
    correct: 0,
    hint: ["세 번째 위치에서 아직 보이지 않는 값은 무엇인가요?", "Which value is still in the future at position three?"],
    explanation: ["80은 가려집니다. (2 + 4 + 12) ÷ 3 = 6입니다.", "The mask hides 80. (2 + 4 + 12) ÷ 3 = 6."],
  },
  title: ["미래 토큰이 앞 행을 바꿀까요?", "Can a future token change an earlier row?"],
  prompt: ["두 번째 토큰은 인과 마스크 덕분에 자신과 첫 번째 토큰만 읽습니다. 두 가중치가 각각 0.5라면 두 번째 행의 출력은 얼마일까요?", "With a causal mask, the second token sees only itself and the first token. Each has weight 0.5. Find the output of row two."],
  scenarios: [
    { condition: "V = [2, 6, 8]", answer: 4 },
    { condition: "V = [2, 6, 80]", answer: 4 },
  ],
  example: {
    question: ["인과 마스크를 쓴 첫 토큰이 읽는 값은 [7, 9] 중 무엇일까요?", "With a causal mask, which values in [7, 9] can the first token read?"],
    choices: ["7", "7, 9"],
    correct: 0,
    hint: ["두 번째 위치의 값은 첫 번째 토큰 기준으로 과거일까요, 미래일까요?", "Is the second value in the past or the future relative to the first token?"],
    explanation: ["첫 토큰은 자신만 읽습니다. 위치가 한 칸씩 뒤로 갈 때마다 읽을 수 있는 범위도 한 칸씩 늘어납니다.", "The first token can read only itself. Each step to the right brings one more position into view."],
  },
  commonMistake: {
    values: [8, 44],
    hint: ["세 값 모두에 0.5를 곱해 더하면 이 값이 나옵니다. 미래 위치를 가린 뒤 남은 두 값은 무엇인가요?", "This is what you get by weighting all three values by 0.5. Which two remain after masking the future?"],
  },
  hint: ["두 번째 행에서 읽을 수 있는 값에만 밑줄을 그어 보세요. 두 답이 같아도 됩니다.", "Underline only the values visible to row two. The answers may be equal."],
  explanation: ["두 경우 모두 (2 + 6) ÷ 2입니다. 바뀐 값은 미래 위치에 있어 가중치가 0입니다.", "Both cases give (2 + 6) ÷ 2. The changed value sits in the future and gets zero weight."],
} satisfies PredictionTask;
