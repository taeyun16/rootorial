import { PredictionPair, type PredictionTask } from "./interactive/PredictionPair";
import { ChapterHeroAction } from "./ChapterHeroAction";
import { Link } from "@tanstack/react-router";
import { vectorReadiness } from "../features/vectors/vector-readiness";
import { useEffect, useState } from "react";
import { ChapterToc } from "./ChapterToc";
import { CitationSection } from "./CitationSection";
import { CompleteChapter } from "./CompleteChapter";
import { FoundationTransferCheck } from "./FoundationTransferCheck";
import { ConceptCheck } from "./ConceptCheck";
import { ConceptLearningStage } from "./ConceptLearningStage";
import { Discussable } from "./DiscussionPanel";
import { NotebookCell } from "./NotebookCell";
import { PythonCode } from "./PythonCode";
import { TensorShapeExplorer } from "./TensorShapeExplorer";
import { TransformerLearningGuide } from "./TransformerLearningGuide";
import { VectorExplorer } from "./VectorExplorer";
import { LearningDisclosure, OptionalLearningSection } from "./OptionalLearningSection";
import { VectorFirstAction } from "./vectors/VectorFirstAction";
import { VectorBasicsLab } from "./VectorBasicsLab";
import { VectorNotationGuide } from "./VectorNotationGuide";
import { ShapeDebuggingLab } from "./ShapeDebuggingLab";
import { ReshapeBlocksLab } from "./ReshapeBlocksLab";
import { AxisBuilderLab } from "./AxisBuilderLab";
import { RootorialMark } from "./RootorialMark";
import { MathFormula } from "./MathFormula";
import { AuthControls } from "./AuthControls";
import { PublicLearningProof } from "./PublicLearningProof";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { VectorsPracticeDeck } from "./vectors/VectorsPracticeDeck";
import { useLocale } from "../features/localization/localization";
import { chaptersEn, chaptersKo } from "../data/curriculum";
import {
  cosineCurveCode,
  vectorMagnitudeCode,
  vectorMagnitudeCodeEn,
} from "../data/vectorNotebook";

const tocItemsKo = [
  { id: "meaning", label: "벡터의 의미" },
  { id: "basics", label: "기본 연산" },
  { id: "orientation", label: "행·열과 전치" },
  { id: "tensor-shape", label: "텐서 shape" },
  { id: "dot-product", label: "내적" },
  { id: "practice", label: "선택 · 독립 연습" },
  { id: "check", label: "이해 확인" },
];

const tocItemsEn = [
  { id: "meaning", label: "What vectors mean" },
  { id: "basics", label: "Basic operations" },
  { id: "orientation", label: "Rows, columns, transpose" },
  { id: "tensor-shape", label: "Tensor shape" },
  { id: "dot-product", label: "Dot product" },
  { id: "practice", label: "Optional · Independent practice" },
  { id: "check", label: "Concept check" },
];

function useChapterTopbarVisibility() {
  const [topbarHidden, setTopbarHidden] = useState(false);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let frameId: number | null = null;

    const updateVisibility = () => {
      const nextScrollY = window.scrollY;
      const scrollDelta = nextScrollY - lastScrollY;

      if (nextScrollY < 48) {
        setTopbarHidden(false);
      } else if (scrollDelta > 8 && nextScrollY > 96) {
        setTopbarHidden(true);
      } else if (scrollDelta < -8) {
        setTopbarHidden(false);
      }

      if (Math.abs(scrollDelta) > 8) {
        lastScrollY = nextScrollY;
      }
      frameId = null;
    };

    const handleScroll = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateVisibility);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return [topbarHidden, setTopbarHidden] as const;
}

export function VectorsChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const [mastered, setMastered] = useState(false);
  const [axisPracticeComplete, setAxisPracticeComplete] = useState(false);
  const [shapePracticeComplete, setShapePracticeComplete] = useState(false);
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const chapter = (isKo ? chaptersKo : chaptersEn).find(({ slug }) => slug === "vectors")!;
  const t = (ko: string, en: string) => isKo ? ko : en;
  const tocItems = isKo ? tocItemsKo : tocItemsEn;
  const [topbarHidden, setTopbarHidden] = useChapterTopbarVisibility();
  const readiness = vectorReadiness({ axis: axisPracticeComplete, shape: shapePracticeComplete, concepts: mastered }, locale);

  return (
    <main
      className={`chapter-shell vectors-chapter-shell${topbarHidden ? " chapter-shell-topbar-hidden" : ""}`}
    >
      <header
        className={`chapter-topbar${topbarHidden ? " chapter-topbar-hidden" : ""}`}
        onFocusCapture={() => setTopbarHidden(false)}
      >
        <Link className="wordmark" to="/" aria-label={isKo ? "Rootorial 홈" : "Rootorial home"}>
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status">
            <span className="status-dot" aria-hidden="true" /> Python · NumPy
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER 01</span>
            <div className="mini-progress"><span /></div>
            <span>1 / 10</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={tocItems} />

        <article className="lesson-article">
          <header className="lesson-hero">
            <p className="eyebrow">
              {t("숫자로 나타낸 방향과 길이", "Direction and length")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">01</div>
            <h1>{isKo ? "벡터와 텐서" : "Vectors and Tensors"}</h1>
            <ChapterHeroAction href="#vector-first-action">{t("지금 시작하기 · 벡터를 두 배로", "Start now · double a vector")}</ChapterHeroAction>
            <p className="lesson-deck">
              {isKo ? (
                <>Transformer가 읽는 문장은 결국 숫자의 묶음입니다. 첫 챕터에서는 그 숫자가 어떻게 <em>크기</em>, <em>방향</em>, 그리고 <em>관계</em>를 갖게 되는지 직접 움직이며 확인합니다.</>
              ) : (
                <>A sentence read by a Transformer is ultimately a collection of numbers. In this first chapter, you will move those numbers yourself to see how they gain <em>magnitude</em>, <em>direction</em>, and <em>relationships</em>.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <LearningDisclosure title={t("학습 목표 · 크기와 방향에서 배열 구조까지", "Learning objectives · magnitude, direction, and shape")}>
            <div className="lesson-objectives">
              <span>{isKo ? "학습 목표" : "LEARNING OBJECTIVES"}</span>
              {isKo ? (
                <ul>
                  <li>벡터를 방향과 크기로 설명할 수 있다.</li>
                  <li>덧셈, 뺄셈, 스칼라 배와 정규화를 해석할 수 있다.</li>
                  <li>NumPy의 rank-1 배열, 행·열벡터와 reshape를 구분할 수 있다.</li>
                  <li>stack, axis, 브로드캐스팅으로 batch, tokens, d_model shape를 읽고 오류를 고칠 수 있다.</li>
                  <li>내적을 두 벡터의 정렬 정도로 해석할 수 있다.</li>
                </ul>
              ) : (
                <ul>
                  <li>Explain a vector in terms of direction and magnitude.</li>
                  <li>Interpret addition, subtraction, scalar multiplication, and normalization.</li>
                  <li>Distinguish NumPy rank-1 arrays, row and column vectors, and reshape operations.</li>
                  <li>Use stack, axis, and broadcasting to read and repair batch, tokens, and d_model shapes.</li>
                  <li>Interpret the dot product as the alignment between two vectors.</li>
                </ul>
              )}
            </div>
            </LearningDisclosure>
          </header>

          <VectorFirstAction />
          <TransformerLearningGuide chapterSlug="vectors" />

          <section className="article-section" id="meaning">
            <div className="margin-label">01 — VECTOR</div>
            <h2>{t("숫자 두 개가 방향이 되는 순간", "When two numbers become a direction")}</h2>
            <p>
              {isKo ? <>벡터 <PythonCode>v = [3, 2]</PythonCode>는 단순히 숫자 두 개가 아닙니다. 원점에서 오른쪽으로 3, 위로 2만큼 이동하는 화살표입니다. 숫자의 개수가 늘어나면 눈으로 그릴 수 없을 뿐, 같은 규칙이 계속됩니다.</> : <>The vector <PythonCode>v = [3, 2]</PythonCode> is not just two numbers. It is an arrow that moves 3 units right and 2 units up from the origin. With more numbers it becomes impossible to draw, but the same rules still apply.</>}
            </p>
            <p>
              {isKo ? <>중요한 것은 숫자 하나하나의 이름보다 <strong>벡터 전체가 어떤 상태를 표현하는가</strong>입니다. 이미지의 픽셀, 사용자의 취향, 토큰의 의미처럼 서로 다른 대상을 같은 계산 규칙으로 다룰 수 있게 해 주는 공통 언어가 벡터입니다.</> : <>What matters is not the name of each number, but <strong>the state represented by the vector as a whole</strong>. Vectors are a common language that lets us apply the same math rules to very different things: image pixels, user preferences, and token meanings.</>}
            </p>
            <ConceptLearningStage locale={locale} variant="lesson" />
            <Discussable scopeId="transformer-from-zero.vectors.meaning" subjectLabel={t("벡터를 읽는 세 관점", "Three ways to read a vector")}>
              <div className="concept-definition-grid" aria-label={t("벡터를 읽는 세 관점", "Three ways to read a vector")}>
                <article>
                  <span>MAGNITUDE</span>
                  <h3>{t("크기", "Magnitude")}</h3>
                  <p>{t("원점에서 얼마나 멀리 떨어져 있는지를 하나의 값으로 요약합니다.", "A single value summarizing how far the vector reaches from the origin.")}</p>
                </article>
                <article>
                  <span>DIRECTION</span>
                  <h3>{t("방향", "Direction")}</h3>
                  <p>{t("어떤 특징의 조합을 향하는지, 다른 벡터와 얼마나 정렬되는지 말합니다.", "Shows which combination of features it points toward and how closely it aligns with other vectors.")}</p>
                </article>
                <article>
                  <span>DIMENSION</span>
                  <h3>{t("차원", "Dimension")}</h3>
                  <p>{t("벡터를 표현하는 숫자의 개수입니다. 모델에서는 보통 d_model로 표시합니다.", "The number of values used to represent the vector, commonly written as d_model in a model.")}</p>
                </article>
              </div>
            </Discussable>
            <VectorNotationGuide />
            <p>
              {t("임베딩 벡터도 같습니다. 각 차원이 단어의 특징 하나와 정확히 대응하지는 않지만, 벡터 사이의 상대적인 방향과 거리가 의미를 표현합니다.", "Embedding vectors work the same way. Individual dimensions do not map cleanly to single word features, but relative directions and distances between vectors express meaning.")}
            </p>
            <div className="notebook-stack notebook-stack-inset">
              <Discussable
                scopeId="transformer-from-zero.vectors.notebook.vector-magnitude"
                subjectLabel={t("벡터 크기 코드 셀", "Vector magnitude code cell")}
                variant="code-cell"
              >
                <NotebookCell
                  title={t("벡터를 만들고 크기와 방향 확인하기", "Create a vector and inspect its magnitude and direction")}
                  initialCode={isKo ? vectorMagnitudeCode : vectorMagnitudeCodeEn}
                  predictionPrompt={t("실행 전 예측: 이 벡터의 shape와 크기는 얼마일까요?", "Predict before running: what are this vector’s shape and magnitude?")}
                  description={
                    <p>
                      {isKo ? <>배열의 <PythonCode>shape</PythonCode>와 크기를 출력하고, 같은 벡터를 좌표 평면의 화살표로 그립니다.</> : <>Print the array <PythonCode>shape</PythonCode> and magnitude, then draw the same vector as an arrow on a coordinate plane.</>}
                    </p>
                  }
                  hint={
                    <p>
                      {isKo ? <><PythonCode>v = [3, 2]</PythonCode>를 <PythonCode> [6, 4]</PythonCode>로 바꾸면 방향과 크기 중 무엇이 유지되는지 비교해 보세요.</> : <>Change <PythonCode>v = [3, 2]</PythonCode> to <PythonCode> [6, 4]</PythonCode> and compare which of direction and magnitude stays the same.</>}
                    </p>
                  }
                  editorMinHeight={250}
                  figureAlt={t("벡터 v의 크기와 방향을 나타낸 좌표 차트", "Coordinate chart showing the magnitude and direction of vector v")}
                />
              </Discussable>
            </div>
          </section>

          <section className="article-section full-bleed-section vector-basics-section" id="basics">
            <div className="margin-label">02 — OPERATIONS</div>
            <div className="section-intro">
              <div>
                <h2>{t("벡터 연산은 “이동하고, 비교하고, 크기를 맞추는” 규칙입니다", "Vector operations are rules for moving, comparing, and scaling")}</h2>
                <p>
                  {t("같은 차원의 벡터는 좌표별로 더하고 뺍니다. 양수를 곱하면 방향이 유지되고 음수를 곱하면 방향이 뒤집힙니다. 길이(노름)로 나누면 길이 1인 단위벡터가 됩니다. 영벡터는 길이가 0이라 이렇게 나눌 수 없습니다.", "Vectors with the same dimensions are added and subtracted coordinate by coordinate. A positive factor preserves direction and a negative factor reverses it. Dividing by the length (norm) gives a unit vector. The zero vector has length zero, so it cannot be normalized this way.")}
                </p>
                <p>
                  {isKo ? <>아래 실험실은 원본 노트북의 덧셈 <PythonCode>[1, 2] + [5, -4]</PythonCode>, 스칼라 배, 단위벡터 예제를 한곳에 모았습니다. 결과를 보기 전에 먼저 종이나 머릿속으로 예측해 보세요.</> : <>The lab below brings together the original notebook&apos;s addition example <PythonCode>[1, 2] + [5, -4]</PythonCode>, scalar multiplication, and unit vectors. Predict each result on paper or in your head before revealing it.</>}
                </p>
              </div>
              <span className="live-badge"><span /> LIVE</span>
            </div>
            <VectorBasicsLab />
            <div className="concept-definition-grid vector-rule-grid" aria-label={t("벡터 기본 연산 규칙", "Basic vector operation rules")}>
              <article>
                <span>SAME SHAPE</span>
                <h3>{t("덧셈·뺄셈", "Addition and subtraction")}</h3>
                <p>{t("같은 좌표계에서는 두 화살표의 방향이 달라도 더하고 뺄 수 있습니다. x는 x끼리, y는 y끼리 계산하세요.", "Vectors in the same coordinate system can point in different directions. Add or subtract x from x and y from y.")}</p>
              </article>
              <article>
                <span>SCALE</span>
                <h3>{t("스칼라 배", "Scalar multiplication")}</h3>
                <p>{t("양수는 방향을 유지하고, 음수는 방향을 뒤집으며, 0은 영벡터를 만듭니다.", "A positive scalar preserves direction, a negative scalar reverses it, and zero produces the zero vector.")}</p>
              </article>
              <article>
                <span>UNIT VECTOR</span>
                <h3>{t("정규화와 v̂", "Normalization and v̂")}</h3>
                <p>{isKo ? <><MathFormula latex={String.raw`\widehat{\mathbf{v}}`} />는 “브이 햇”이라고 읽습니다. <MathFormula latex={String.raw`\widehat{\mathbf{v}} = \frac{\mathbf{v}}{\lVert \mathbf{v} \rVert_2}`} />로 길이를 1로 만들며, 영벡터에는 정의되지 않습니다.</> : <><MathFormula latex={String.raw`\widehat{\mathbf{v}}`} />, read “v hat,” is <MathFormula latex={String.raw`\widehat{\mathbf{v}} = \frac{\mathbf{v}}{\lVert \mathbf{v} \rVert_2}`} /> with its length scaled to 1. It is undefined for the zero vector.</>}</p>
              </article>
            </div>
          </section>

          <section className="article-section" id="orientation">
            <div className="margin-label">03 — ORIENTATION</div>
            <h2>{t("원소 수가 같아도 shape는 다를 수 있습니다", "The same number of elements can have different shapes")}</h2>
            <p>
              {isKo ? <>
                숫자 세 개를 담은 배열을 보세요. <PythonCode>(3,)</PythonCode>의 쉼표는 길이 3인 축이 하나뿐이라는 표시입니다.
                축이 둘이면 앞은 행 수, 뒤는 열 수입니다. <PythonCode>(1, 3)</PythonCode>은 가로 한 줄, <PythonCode>(3, 1)</PythonCode>은 세로 한 줄입니다.
                NumPy에서 <PythonCode>.T</PythonCode>로 두 축을 맞바꿔 보세요. 축이 하나뿐인 배열은 모양이 그대로입니다.
              </> : <>
                Take an array of three numbers. The comma in <PythonCode>(3,)</PythonCode> marks a single axis of length three.
                With two axes, read rows first and columns second. <PythonCode>(1, 3)</PythonCode> is one row and <PythonCode>(3, 1)</PythonCode> is one column.
                Try swapping the axes with <PythonCode>.T</PythonCode> in NumPy. A one-axis array keeps its shape.
              </>}
            </p>
            <p>
              {isKo ? <>수학에서는 전치를 <MathFormula latex={String.raw`\mathbf{v}^{\mathsf{T}}`} />, “브이 전치”라고 읽습니다. 위 첨자 T는 값을 바꾸는 것이 아니라 행과 열의 방향을 바꾸라는 표시입니다.</> : <>In mathematics, the transpose is written <MathFormula latex={String.raw`\mathbf{v}^{\mathsf{T}}`} /> and read “v transpose.” The superscript T says to swap row and column orientation, not to change the values.</>}
            </p>
            <ReshapeBlocksLab />
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("수학 규칙과 NumPy 동작을 구분하세요", "Distinguish mathematical rules from NumPy behavior")}</strong>
                <p>
                  {isKo ? <>열벡터 <PythonCode>(3, 1)</PythonCode>과 행벡터 <PythonCode>(1, 3)</PythonCode>의 덧셈은 수학의 벡터 덧셈이 아닙니다. NumPy는 두 축을 브로드캐스팅해 <PythonCode>(3, 3)</PythonCode> 행렬을 만듭니다.</> : <>Adding a column vector <PythonCode>(3, 1)</PythonCode> and a row vector <PythonCode>(1, 3)</PythonCode> is not mathematical vector addition. NumPy broadcasts both axes and creates a <PythonCode>(3, 3)</PythonCode> matrix.</>}
                </p>
              </div>
            </div>
            <ShapeDebuggingLab onCompletionChange={setShapePracticeComplete} />
          </section>

          <section className="article-section full-bleed-section tensor-shape-section" id="tensor-shape">
            <div className="margin-label">04 — TENSOR SHAPE</div>
            <div className="section-intro">
              <div>
                <h2>{t("벡터를 쌓으면 Transformer의 입력이 됩니다", "Stack vectors to create Transformer input")}</h2>
                <p>
                  {isKo ? <>토큰 하나는 벡터이고, 문장은 토큰 벡터의 행렬입니다. 문장을 여러 개 묶으면 <PythonCode>[batch, tokens, d_model]</PythonCode> 순서의 텐서가 됩니다.</> : <>One token is a vector, and one sentence is a matrix of token vectors. Group several sentences together and you get a tensor ordered as <PythonCode>[batch, tokens, d_model]</PythonCode>.</>}
                </p>
                <p>
                  {isKo ? <>여기서 shape는 데이터의 내용이 아니라 <strong>계산이 통과할 수 있는 구조</strong>를 설명합니다. Transformer 디버깅의 많은 오류는 값이 아니라 축의 순서를 잘못 읽어서 생깁니다.</> : <>Here, shape describes not the contents of the data but <strong>the structure through which computation can flow</strong>. Many Transformer bugs come from misreading axis order rather than from incorrect values.</>}
                </p>
              </div>
              <span className="live-badge"><span /> LIVE</span>
            </div>
            <Discussable
              scopeId="transformer-from-zero.vectors.tensor-shape.explorer"
              subjectLabel={t("텐서 shape 탐색기", "Tensor shape explorer")}
            >
              <TensorShapeExplorer />
            </Discussable>
            <AxisBuilderLab onCompletionChange={setAxisPracticeComplete} />
          </section>

          <section className="article-section full-bleed-section" id="dot-product">
            <div className="margin-label">05 — EXPLORE</div>
            <div className="section-intro">
              <div>
                <h2>{t("두 벡터를 움직여 보세요", "Move the two vectors")}</h2>
                <p>
                  {isKo ? <>슬라이더로 <strong>v</strong>와 <strong>w</strong>를 바꾸면 내적, 각도, 코사인 유사도가 함께 변합니다. 먼저 내적의 부호를 예측한 뒤 벡터를 움직여 확인해 보세요.</> : <>Use the sliders to change <strong>v</strong> and <strong>w</strong>; the dot product, angle, and cosine similarity change together. Predict the sign of the dot product before moving the vectors to check.</>}
                </p>
                <p>
                  {t("내적은 크기와 방향을 동시에 포함합니다. 크기의 영향을 제거한 코사인 유사도는 두 벡터가 같은 방향인지에만 집중하며, 임베딩 검색과 Attention 점수의 직관으로 이어집니다.", "The dot product combines magnitude and direction. Cosine similarity removes the magnitude effect and focuses only on whether two vectors point the same way, providing intuition for embedding search and Attention scores.")}
                </p>
              </div>
              <span className="live-badge"><span /> LIVE</span>
            </div>
            <Discussable
              scopeId="transformer-from-zero.vectors.dot-product.explorer"
              subjectLabel={t("내적 탐색기", "Dot product explorer")}
            >
              <VectorExplorer />
            </Discussable>
            <div className="notebook-stack">
              <Discussable
                scopeId="transformer-from-zero.vectors.notebook.cosine"
                subjectLabel={t("코사인 유사도 코드 셀", "Cosine similarity code cell")}
                variant="code-cell"
              >
                <NotebookCell
                  title={t("각도를 코사인 유사도로 바꾸기", "Convert angles to cosine similarity")}
                  initialCode={cosineCurveCode}
                  description={
                    <p>
                      {t("0°에서 180°까지 각도를 움직이며 같은 방향, 직각, 반대 방향이 각각 1, 0, -1에 대응하는지 확인합니다.", "Move through angles from 0° to 180° and verify that the same direction, perpendicular, and opposite directions correspond to 1, 0, and -1.")}
                    </p>
                  }
                  hint={
                    <p>
                      {t("그래프에 60°와 120° 지점을 표시하고 두 값의 부호가 왜 다른지 설명해 보세요.", "Mark 60° and 120° on the graph and explain why the two values have different signs.")}
                    </p>
                  }
                  editorMinHeight={330}
                  figureAlt={t("각도에 따른 코사인 유사도 곡선", "Cosine similarity curve by angle")}
                />
              </Discussable>
            </div>
            <div
              className="concept-definition-grid vector-transfer-grid"
              aria-label={t("벡터에서 학습과 Attention으로의 전이", "Transfer from vectors to learning and Attention")}
            >
              <article>
                <span>NEXT · CHAPTER 02</span>
                <h3>{t("같은 shape의 벡터가 파라미터를 갱신합니다", "Same-shaped vectors update parameters")}</h3>
                <p>
                  {t("파라미터와 gradient는 같은 shape입니다. 다음 장의 업데이트는 gradient에 학습률을 곱하고 각 좌표에서 빼는 벡터 연산입니다. 아래의 새 입력으로 먼저 예측해 보세요.", "Parameters and gradients have the same shape. The next chapter's update multiplies the gradient by a learning rate, then subtracts it coordinate by coordinate. Predict with fresh inputs below.")}
                </p>
              </article>
              <article>
                <span>LATER · CHAPTERS 07–08</span>
                <h3>{t("내적이 token 관계 점수가 됩니다", "A dot product becomes a token-relation score")}</h3>
                <p>{t("두 벡터의 내적은 관계를 하나의 점수로 바꿉니다. Attention에서는 query와 key의 내적을 여러 token에 대해 계산하고, 그 점수를 어느 value를 얼마나 읽을지 결정하는 weight로 바꿉니다.", "A dot product turns the relationship between two vectors into one score. Attention computes query-key dot products across tokens, then turns those scores into weights that decide how much of each value to read.")}</p>
              </article>
            </div>
          </section>

          <FoundationTransferCheck chapterSlug="vectors" />

          <OptionalLearningSection title={t("선택 심화: 독립 연습", "Optional depth: independent practice")}>
          <section className="article-section" id="practice">
            <div className="margin-label">{t("06 — 선택 실습", "06 — OPTIONAL PRACTICE")}</div>
            <h2>{t(
              "도움 없이 shape 규칙을 다시 만드세요",
              "Rebuild the shape rules without the walkthrough",
            )}</h2>
            <p>{t(
              "앞선 실습과 다른 숫자로 reshape 추론, broadcasting 실패 경계, Attention score shape를 각각 독립적으로 증명합니다.",
              "Use fresh numbers to independently prove reshape inference, a broadcasting failure boundary, and Attention score shape.",
            )}</p>
            <VectorsPracticeDeck />
          </section>
          </OptionalLearningSection>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">07 — CHECK</div>
            <h2>{isKo ? "이해 확인: 계산 전에 구조를 예측하기" : "Concept check: predict the structure before calculating"}</h2>
            <p>
              {isKo
                ? "Transformer 코드를 읽을 때는 계산값뿐 아니라 방향, 예외 조건, 각 축의 의미를 먼저 추적하는 습관이 중요합니다."
                : "When reading Transformer code, build the habit of tracing directions, edge cases, and the meaning of each axis before calculating values."}
            </p>
            <Discussable scopeId="transformer-from-zero.vectors.check" subjectLabel={t("shape 이해 확인", "Shape concept check")}>
              <ConceptCheck onMasteryChange={setMastered} readinessMessage={readiness.message} />
            </Discussable>
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{isKo ? "이제 숫자의 모양과 관계를 먼저 읽을 수 있습니다." : "You can now read shape and relationships before values."}</h2>
            <p>
              {isKo
                ? "벡터의 방향과 크기를 설명하고, reshape와 axis를 이용해 batch, tokens, d_model shape를 추적하며, 내적의 부호를 예측할 수 있다면 첫 챕터의 목표를 달성했습니다."
                : "If you can explain vector direction and magnitude, use reshape and axis to trace batch, tokens, d_model shapes, and predict the sign of a dot product, you have reached this chapter's goal."}
            </p>
            <CompleteChapter
              steps={{ lab: shapePracticeComplete, followUp: axisPracticeComplete, quiz: mastered }}
              slug="vectors"
              canComplete={readiness.ready}
              lockedMessage={readiness.message}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "3Blue1Brown — Essence of Linear Algebra",
                url: "https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab",
                description: isKo
                  ? "벡터, span, basis, 내적을 그림으로 직관적으로 설명합니다."
                  : "Covers vectors, span, basis, and dot products with visual intuition.",
              },
              {
                title: "Understanding Deep Learning (Prince, 2023)",
                url: "https://udlbook.github.io/udlbook/",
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
      href: "#orientation",
      topic: ["배열의 축과 브로드캐스팅", "axes and broadcasting"],
      example: ["예를 들어 (4, 1)과 (1, 5)를 더하면 첫 배열의 한 열은 옆으로, 둘째 배열의 한 행은 아래로 반복됩니다. 결과는 4행 5열, 모두 20칸입니다.", "Add (4, 1) and (1, 5). The column repeats across and the row repeats down. The result has 4 rows and 5 columns, or 20 entries."],
    },
    prompt: ["이미지 한 장의 밝기 배열 (3, 4)에 행마다 보정값 하나씩 담은 (3, 1)을 더합니다. 결과의 전체 원소 수는?", "Add a (3, 1) column of row adjustments to a (3, 4) image. How many elements are in the result?"],
    answer: 12,
    reasons: [
      ["두 배열의 열 수를 더한다.", "Add the column counts."],
      ["각 행의 보정값을 그 행의 모든 열에 적용한다.", "Apply each adjustment across its row."],
    ],
    correct: 1,
    hint: ["각 행에 새 열이 필요한지 생각해 보세요.", "Does applying an adjustment require an extra column?"],
    explanation: ["세 행의 네 칸에 각각 값을 더하므로 3 × 4 = 12칸입니다.", "Each of 3 rows keeps its 4 cells, giving 3 × 4 = 12."],
  },
  title: ["축이 늘어나면 원소는 몇 개일까요?", "How many elements after broadcasting?"],
  prompt: ["(2, 1) 배열에 아래 배열을 더합니다. 브로드캐스팅한 결과의 전체 원소 수를 각각 적으세요.", "Add each array below to an array of shape (2, 1). How many elements does each result contain after broadcasting?"],
  scenarios: [
    { condition: "(1, 4)", answer: 8 },
    { condition: "(1, 3)", answer: 6 },
  ],
  example: {
    question: ["(3, 1)과 (1, 5)를 더하면 결과의 모양은 무엇일까요?", "What shape do you get when you add arrays of shape (3, 1) and (1, 5)?"],
    choices: ["(3, 1)", "(3, 5)"],
    correct: 1,
    hint: ["첫 배열은 열이 하나입니다. 둘째 배열의 다섯 열에 맞추면 어떻게 될까요?", "The first array has one column. How does it expand to match the five columns in the second array?"],
    explanation: ["첫 배열에서 행 3개, 둘째 배열에서 열 5개를 가져옵니다. 전체 원소 수는 행 수와 열 수를 곱해 구합니다.", "The first array supplies three rows and the second supplies five columns. Multiply the two counts to get the total number of elements."],
  },
  commonMistake: {
    values: [4, 3],
    hint: ["이 값은 결과의 열 수와 같습니다. 행마다 그만큼의 원소가 있다면 전체는 몇 개일까요?", "This matches the column count. How many rows contain that many elements?"],
  },
  hint: ["오른쪽 축부터 맞춰 보세요. 길이가 1인 축은 상대 축의 길이만큼 반복할 수 있습니다.", "Line up the axes from the right. An axis of length 1 can repeat to match the other length."],
  explanation: ["두 경우 모두 첫 배열에서 행 2개를 가져옵니다. 열은 1개에서 각각 4개와 3개로 늘어나므로 원소는 각각 2 × 4개와 2 × 3개입니다.", "Both results keep the two rows of the first array. Its single column expands to four or three columns, giving 2 × 4 and 2 × 3 elements."],
} satisfies PredictionTask;
