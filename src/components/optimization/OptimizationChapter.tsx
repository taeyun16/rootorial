import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { ChapterHeroAction } from "../ChapterHeroAction";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  chaptersEn,
  chaptersKo,
  TRANSFORMER_CURRICULUM_SLUG,
} from "../../data/curriculum";
import {
  optimizationGradientRepairCode,
  optimizationNumpyCode,
} from "../../data/optimizationNotebook";
import { useLocale } from "../../features/localization/localization";
import { canCompleteOptimizationChapter } from "../../features/optimization/gradient-descent";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { OptionalLearningSection } from "../OptionalLearningSection";
import { FiniteDifferenceExplorer } from "../formula-explorers/FormulaExplorers";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { PythonCode } from "../PythonCode";
import { RootorialMark } from "../RootorialMark";
import { FoundationTransferCheck } from "../FoundationTransferCheck";
import { TransformerLearningGuide } from "../TransformerLearningGuide";
import { OptimizationConceptCheck } from "./OptimizationConceptCheck";
import { OptimizationDebuggerLab } from "./OptimizationDebuggerLab";
import { OptimizationDescentLab } from "./OptimizationDescentLab";
import { OptimizationPracticeDeck } from "./OptimizationPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "predict", label: "벡터가 예측이 되기까지" },
    { id: "measure", label: "여러 오차를 하나의 손실로" },
    { id: "gradient", label: "Gradient 방향" },
    { id: "descent", label: "필수 경사하강 실습" },
    { id: "numpy-check", label: "선택 · NumPy로 재현" },
    { id: "debug", label: "선택 · 업데이트 디버깅" },
    { id: "practice", label: "선택 · 독립 연습 3문제" },
    { id: "transfer", label: "뉴런으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "predict", label: "From vectors to predictions" },
    { id: "measure", label: "Many errors, one loss" },
    { id: "gradient", label: "Gradient direction" },
    { id: "descent", label: "Required descent lab" },
    { id: "numpy-check", label: "Optional · Reproduce with NumPy" },
    { id: "debug", label: "Optional · Debug updates" },
    { id: "practice", label: "Optional · Three independent challenges" },
    { id: "transfer", label: "Transfer to neurons" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function OptimizationChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapter = chapters.find(({ slug }) => slug === "optimization")!;
  const [descentLabComplete, setDescentLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteOptimizationChapter({
    descentLabComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell optimization-chapter-shell">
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
            <span>CHAPTER 02</span>
            <div className="mini-progress"><span style={{ width: "20%" }} /></div>
            <span>2 / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />

        <article className="lesson-article">
          <header className="lesson-hero optimization-lesson-hero">
            <p className="eyebrow">
              {t("예측이 빗나간 만큼 직선 고치기", "Fitting a line")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">02</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterHeroAction href="#descent">{t("시작하기 · 학습률 결과 예측", "Start · predict the learning-rate outcome")}</ChapterHeroAction>
            <p className="lesson-deck">
              {isKo ? (
                <>지금 이 가중치에 대한 손실의 기울기가 양수입니다. 가중치를 아주 조금 키우면 <em>손실</em>은 어떻게 될까요? 직선의 기울기를 조금씩 바꿔 오차를 줄여 보고, 한 번에 너무 멀리 움직이면 어떤 일이 생기는지도 확인합니다.</>
              ) : (
                <>Suppose the loss has a positive derivative with respect to one weight. What happens to the <em>loss</em> if you increase that weight slightly? Adjust a line to reduce its error, then see what happens when a step is too large.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("X[n, 2] · W[2] → ŷ[n]을 행별 내적으로 읽을 수 있다.", "Read X[n, 2] · W[2] → ŷ[n] as one dot product per row.")}</li>
                <li>{t("잔차 벡터가 MSE라는 스칼라 손실로 축약되는 과정을 설명할 수 있다.", "Explain how a residual vector is reduced to the scalar MSE loss.")}</li>
                <li>{t("Gradient가 W와 같은 shape의 가장 빠른 증가 방향임을 해석할 수 있다.", "Read the gradient as the direction of steepest local increase, shaped like W.")}</li>
                <li>{t("W ← W − η∇L을 실행하고 학습률이 너무 작거나 큰 trace를 진단할 수 있다.", "Execute W ← W − η∇L and diagnose traces from learning rates that are too small or too large.")}</li>
                <li>{t("선형 모델의 x·w+b 업데이트를 다음 챕터의 뉴런으로 전이할 수 있다.", "Carry the x·w+b update over to the neurons in the next chapter.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="optimization" />

          <section className="article-section" id="predict">
            <div className="margin-label">01 — PREDICT</div>
            <h2>{t("지난 장의 벡터가 이번에는 예측을 만듭니다", "The vectors from the last chapter now make predictions")}</h2>
            <p>
              {isKo ? <><PythonCode>W = [bias, slope]</PythonCode>도 두 성분 벡터입니다. 데이터 한 행 <PythonCode>[1, xᵢ]</PythonCode>와 W를 내적하면 <PythonCode>ŷᵢ = bias + slope × xᵢ</PythonCode>라는 예측 하나가 나옵니다. 세 행을 쌓은 X와 W의 곱은 세 예측을 한 번에 만듭니다.</> : <><PythonCode>W = [bias, slope]</PythonCode> is another two-component vector. Its dot product with one data row <PythonCode>[1, xᵢ]</PythonCode> produces one prediction, <PythonCode>ŷᵢ = bias + slope × xᵢ</PythonCode>. Stacking three rows in X produces all three predictions at once.</>}
            </p>
            <div className="concept-callout optimization-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("벡터의 방향, 행·열 shape, stack과 내적만 사용합니다. 미적분 과목을 먼저 들을 필요는 없습니다. 미분은 파라미터를 조금 흔들었을 때 loss가 얼마나 변하는지로 시작합니다.", "Use only vector direction, row/column shape, stacking, and dot products. You do not need to have studied calculus. Differentiation is introduced as a question: how much does the loss change when a parameter changes by a tiny amount?")}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="optimization-array-flow">
              <ArrayDiagram
                values={[[1, -1], [1, 0], [1, 1]]}
                shape={[3, 2]}
                label="X"
                rowLabels={["point 1", "point 2", "point 3"]}
                columnLabels={["bias input", "x"]}
                tone="indigo"
                compact
              />
              <span aria-hidden="true">×</span>
              <ArrayDiagram
                values={[[-2], [-1]]}
                shape={[2]}
                label="W = [bias, slope]"
                rowLabels={["bias", "slope"]}
                tone="terra"
                compact
              />
              <span aria-hidden="true">=</span>
              <ArrayDiagram
                values={[[-1], [-2], [-3]]}
                shape={[3]}
                label="ŷ"
                rowLabels={["ŷ₁", "ŷ₂", "ŷ₃"]}
                tone="forest"
                compact
              />
            </div>
            <p>{t("목표 데이터 y=[-1, 1, 3]과 비교하면 첫 예측만 맞고 나머지는 각각 -3, -6만큼 어긋납니다. 이제 여러 오차를 비교 가능한 숫자 하나로 바꿔야 합니다.", "Against the target y=[-1, 1, 3], only the first prediction is correct; the others miss by -3 and -6. We now need one comparable number for these many errors.")}</p>
          </section>

          <section className="article-section" id="measure">
            <div className="margin-label">02 — MEASURE</div>
            <h2>{t("예측이 얼마나 빗나갔는지 한 수로 나타냅니다", "Summarize the prediction errors with one number")}</h2>
            <p>{t(
              "ŷ는 예측값, y는 정답입니다. 둘의 차이 ŷ−y를 잔차라고 합니다. 아래 세 잔차를 각각 제곱하면 0, 9, 36입니다. 이 합을 표본 수 3으로 나눈 15가 평균제곱오차(MSE)입니다. 제곱하므로 양수와 음수가 서로 지워지지 않습니다.",
              "The hat in ŷ marks a prediction. Subtract the target y to get the residual ŷ−y. Squaring the three residuals below gives 0, 9 and 36, so opposite signs cannot cancel. Add them and divide by three samples to get a mean squared error (MSE) of 15.",
            )}</p>
            <div className="optimization-equation-card">
              <MathFormula latex={String.raw`\mathbf{r}=\widehat{\mathbf{y}}-\mathbf{y}=[0,-3,-6]`} display />
              <MathFormula latex={String.raw`L(\mathbf{W})=\operatorname{MSE}=\frac{0^2+(-3)^2+(-6)^2}{3}=15`} display />
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("Loss는 accuracy가 아닙니다", "Loss is not accuracy")}</strong>
                <p>{t("MSE는 연속적인 오차 크기입니다. 원본 강의 노트의 SSE와 이번 MSE는 같은 최솟값을 갖지만, 평균을 내면 gradient 크기와 읽기 좋은 학습률 범위가 달라집니다. 이 챕터에서는 항상 MSE를 사용합니다.", "MSE is a continuous error magnitude. The source notebook's SSE and this chapter's MSE share the same minimum, but averaging changes the scale of the gradient and therefore which learning rates work. This chapter consistently uses MSE.")}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="gradient">
            <div className="margin-label">03 — GRADIENT</div>
            <h2>{t("각 파라미터를 조금 흔들어 오르막 방향을 찾습니다", "Perturb each parameter to find the uphill direction")}</h2>
            <p>{t(
              "직선의 기울기는 입력에 따라 예측값이 얼마나 달라지는지를 나타냅니다. 여기서 구할 기울기(∇L)는 절편과 직선의 기울기를 각각 조금 바꿀 때 손실 L이 얼마나 달라지는지 나타냅니다. 두 변화율을 가중치 W와 같은 순서로 적습니다.",
              "The slope of the line tells you how predictions change with the input. The gradient ∇L tells you how loss L changes as you vary each parameter separately. List those rates in the same order as the weights W, intercept first and slope second.",
            )}</p>
            <div className="optimization-gradient-steps">
              <article><span>01</span><strong>{t("예측", "Predict")}</strong><p><PythonCode>ŷ = X @ W</PythonCode></p></article>
              <article><span>02</span><strong>{t("측정", "Measure")}</strong><p><PythonCode>loss = mean((ŷ-y)²)</PythonCode></p></article>
              <article><span>03</span><strong>{t("방향", "Direction")}</strong><p><PythonCode>gradient = [-6, -4]</PythonCode></p></article>
              <article><span>04</span><strong>{t("업데이트", "Update")}</strong><p><PythonCode>W = W - η*gradient</PythonCode></p></article>
            </div>
            <div className="optimization-equation-card is-dark">
              <MathFormula latex={String.raw`\nabla L(\mathbf{W})=[-6,-4]`} display />
              <MathFormula latex={String.raw`\eta=0.3:\quad \Delta\mathbf{W}=-\eta\nabla L=[1.8,1.2]`} display />
              <MathFormula latex={String.raw`[-2,-1]+[1.8,1.2]=[-0.2,0.2],\quad L:15\rightarrow3.6`} display />
            </div>
            <div className="concept-callout">
              <span className="callout-mark">−</span>
              <div>
                <strong>{t("Gradient는 내리막이 아니라 가장 빠른 오르막입니다", "The gradient is the steepest uphill direction, not downhill")}</strong>
                <p>{t("학습률 η(에타)는 한 번에 움직일 크기를 조절합니다. 첫 번째 값만 따라가 보세요. 변화량 ΔW의 첫 성분은 −0.3 × (−6) = 1.8이므로 절편은 −2에서 −0.2로 늘어납니다.", "The learning rate η (eta) scales the step. Follow just the first weight. Its change is −0.3 × (−6) = 1.8, so the intercept increases from −2 to −0.2.")}</p>
              </div>
            </div>
          </section>

          <div id="descent">
            <OptimizationDescentLab onCompletionChange={setDescentLabComplete} />
          </div>

          <OptionalLearningSection title={t("선택 심화: NumPy로 재현하기", "Optional depth: reproduce with NumPy")}>
          <section className="article-section optimization-notebook-section" id="numpy-check">
            <div className="margin-label">05 — NUMPY · OPTIONAL</div>
            <h2>{t("실제 NumPy로 경사하강 과정과 gradient 식을 함께 확인하세요", "Check the descent trace and the gradient rule in real NumPy")}</h2>
            <p>{t("첫 셀은 필수 실습의 경사하강 과정을 그대로 재현합니다. 두 번째 셀은 식으로 구한 gradient를 중앙차분으로 잰 값과 견주고, SSE 식을 MSE에 그대로 옮겨 쓴 한 줄을 직접 고치게 합니다. 두 셀은 서로 독립이라 실행 순서가 결과를 바꾸지 않습니다.", "The first cell reproduces the descent trace from the required lab. The second compares the analytic gradient with a central finite-difference estimate and asks you to fix one line that wrongly uses the SSE formula for MSE. The cells are independent, so the order you run them in does not change the results.")}</p>
            <div className="concept-callout">
              <span className="callout-mark">ε</span>
              <div>
                <strong>{t("같은 loss를 미분한 두 측정은 일치해야 합니다", "Two measurements of the same loss derivative must agree")}</strong>
                <p>
                  {isKo ? <>
                    중앙차분은 <MathFormula latex={String.raw`g_j\approx\frac{L(W+\epsilon e_j)-L(W-\epsilon e_j)}{2\epsilon}`} />로 각 성분을 흔듭니다. 현재 세 표본에서 수치값은 <PythonCode>[-6, -4]</PythonCode>입니다. <PythonCode>X.T @ residual</PythonCode>만 쓰면 <PythonCode>[-9, -6]</PythonCode>이므로, 제곱의 미분 <PythonCode>2</PythonCode>와 평균의 <PythonCode>1 / n</PythonCode>을 모두 복구해야 합니다.
                  </> : <>
                    Central difference perturbs each component with <MathFormula latex={String.raw`g_j\approx\frac{L(W+\epsilon e_j)-L(W-\epsilon e_j)}{2\epsilon}`} />. For these three samples the numerical result is <PythonCode>[-6, -4]</PythonCode>. Using only <PythonCode>X.T @ residual</PythonCode> gives <PythonCode>[-9, -6]</PythonCode>, so the repair must restore both the square derivative <PythonCode>2</PythonCode> and the mean factor <PythonCode>1 / n</PythonCode>.
                  </>}
                </p>
              </div>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화는 챕터 완료와 상관없습니다", "This optional extension does not affect chapter completion")}</strong>
                <p>{t("두 셀은 공유 Pyodide worker와 NumPy를 처음 실행할 때만 지연 로드합니다. 런타임 다운로드 실패는 필수 실습이나 챕터 완료를 막지 않습니다.", "Both cells load the shared Pyodide worker and NumPy only on first run. If the download fails, the required lab and chapter completion are unaffected.")}</p>
              </div>
            </div>
            <FiniteDifferenceExplorer />
            <div className="notebook-stack">
              <NotebookCell
                title={t("NumPy로 MSE gradient descent 실행", "Run MSE gradient descent with NumPy")}
                initialCode={optimizationNumpyCode}
                description={<p>{t("필수 실습과 같은 X, y, W, η를 사용하고 각 step의 W, loss, gradient를 출력합니다.", "Uses the same X, y, W, and η as the required lab and prints W, loss, and gradient at every step.")}</p>}
                hint={<p>{t("learning_rate를 0.02와 1.10으로 바꾸고 loss 열이 어떻게 달라지는지 비교하세요.", "Change learning_rate to 0.02 and 1.10 and compare the loss column.")}</p>}
                editorMinHeight={360}
                ariaLabel={t("최적화 NumPy 코드", "Optimization NumPy code")}
              />
              <NotebookCell
                title={t("중앙차분으로 MSE gradient 고치기", "Fix the MSE gradient with finite differences")}
                initialCode={optimizationGradientRepairCode}
                description={<p>{t("처음 실행하면 식으로 구한 [-9, -6]과 수치로 잰 [-6, -4]가 달라 assertion이 실패합니다. REPAIR 아래 한 줄만 바꿔 두 gradient를 맞추세요.", "The first run fails because analytic [-9, -6] disagrees with numerical [-6, -4]. Change only the line below REPAIR so the two gradients agree.")}</p>}
                hint={<p>{t("MSE는 오차 제곱의 합이 아니라 평균입니다. gradient = (2 / len(y)) * X.T @ residual을 완성한 뒤 다시 실행하세요.", "MSE is the mean, not the sum, of squared errors. Complete gradient = (2 / len(y)) * X.T @ residual, then run again.")}</p>}
                editorMinHeight={500}
                ariaLabel={t("MSE gradient를 중앙차분으로 고치는 코드", "Code for fixing the MSE gradient with finite differences")}
              />
            </div>
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 원인 찾기", "Optional depth: diagnose a failure")}>
          <section className="article-section" id="debug">
            <div className="margin-label">06 — OPTIONAL REMEDIATION · DEBUG</div>
            <h2>{t("공식을 외우는 대신 다음 loss로 업데이트를 검증합니다", "Verify an update by its next loss, not by memorizing a formula")}</h2>
            <p>{t("올바른 부호만으로는 충분하지 않습니다. gradient와 반대 방향이어도 학습률이 너무 크면 최솟값을 건너뛸 수 있습니다. 아래 활동은 제안한 update를 실제 loss 함수에 넣어 확인합니다.", "The correct sign is not enough. Even a direction opposite the gradient can overshoot when the learning rate is too large. The activity below substitutes each proposed update into the actual loss function.")}</p>
            <OptimizationDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 독립 연습", "Optional depth: independent practice")}>
          <section className="article-section" id="practice">
            <div className="margin-label">07 — OPTIONAL PRACTICE · REPRODUCE / DIAGNOSE / TRANSFER</div>
            <h2>{t("안내 없이 같은 update 원리를 다시 만드세요", "Rebuild the same update rule without the walkthrough")}</h2>
            <p>{t("앞 실습과 다른 숫자를 사용합니다. 고정 코드는 그대로 두고 직접 채우는 작은 영역만 조작한 뒤, 첫 번째 예시와 두 번째 예시의 결과를 같은 자리에서 확인합니다.", "These challenges use different numbers from the walkthrough. The code stays fixed; you fill in one small part, then check the results for both examples side by side.")}</p>
            <OptimizationPracticeDeck />
          </section>
          </OptionalLearningSection>

          <section className="article-section" id="transfer">
            <div className="margin-label">08 — TRANSFER</div>
            <h2>{t("직선의 W가 다음 장에서는 뉴런의 weight가 됩니다", "The line's W becomes a neuron's weights in the next chapter")}</h2>
            <p>{t("이번 장의 예측 ŷ=b+w·x는 다음 장에서 z=b+w·x라는 뉴런의 입력 합으로 다시 나타납니다. 다음 장은 여기에 sigmoid와 여러 뉴런을 더하지만, loss를 측정하고 gradient 반대 방향으로 파라미터를 옮기는 뼈대는 같습니다.", "This chapter's prediction ŷ=b+w·x returns in the next chapter as a neuron's pre-activation z=b+w·x. The next chapter adds sigmoid and multiple neurons, but the loop—measure loss and move parameters opposite the gradient—stays the same.")}</p>
            <div className="optimization-transfer-map" aria-label={t("선형 모델에서 뉴런으로의 개념 전이", "From linear model to neuron")}>
              <article><span>{t("이번 장", "THIS CHAPTER")}</span><strong>ŷ = XW</strong><p>{t("직선의 bias·slope", "Line bias and slope")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>{t("다음 장", "NEXT CHAPTER")}</span><strong>z = x·w + b</strong><p>{t("뉴런의 weight·bias", "Neuron weights and bias")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>{t("그대로 유지", "STAYS THE SAME")}</span><strong>W ← W − η∇L</strong><p>{t("손실 기반 업데이트", "Loss-driven update")}</p></article>
            </div>
            <FoundationTransferCheck chapterSlug="optimization" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">09 — CHECK</div>
            <OptimizationConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("이제 loss trace를 읽고 한 번의 update를 설명할 수 있습니다", "You can now read a loss trace and explain one update")}</h2>
            <p>{t("나쁜 학습률을 관찰해 안정적인 값으로 복구하고 gradient의 shape와 부호를 설명하면 됩니다. 더 연습하고 싶을 때만 optimizer 사례를 이어서 해결하세요.", "Repair a bad learning rate and explain gradient shape and sign. Continue with the optimizer incidents only when you want more practice.")}</p>
            <div className="optimization-completion-checklist" role="status" aria-live="polite">
              <span className={descentLabComplete ? "is-complete" : undefined}>{descentLabComplete ? "✓" : "○"} {t("학습률 복구 실습", "Learning-rate repair lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("업데이트 디버깅 4개", "Four update incidents")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: descentLabComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="optimization"
              canComplete={canComplete}
              lockedMessage={t(
                "학습률 복구 실습과 이해 확인 다섯 문제를 마치면 완료할 수 있습니다. 디버깅은 선택 보강입니다.",
                "Finish the learning-rate repair lab and all five concept questions. The update incidents are optional extra practice.",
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
                title: "3Blue1Brown — Neural Networks Series",
                url: "https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi",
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
      topic: ["기울기와 이동 방향", "the direction of a gradient step"],
      example: ["가중치가 10이고 학습률이 0.1이라면 기울기 20일 때 10 − 2 = 8입니다. 기울기가 −20으로 바뀌면 10 − (−2) = 12가 됩니다.", "Start at weight 10 with learning rate 0.1. A gradient of 20 gives 10 − 2 = 8. A gradient of −20 gives 10 − (−2) = 12."],
    },
    prompt: ["가중치 5에서 시작합니다. 학습률은 0.25이고 기울기는 −8입니다. 경사 하강 한 번 뒤의 가중치는?", "Start at weight 5 with learning rate 0.25 and gradient −8. What is the weight after one gradient descent step?"],
    answer: 7,
    reasons: [
      ["학습률과 기울기를 곱한 값을 뺀다.", "Subtract the learning rate times the gradient."],
      ["학습률과 기울기를 곱한 값을 더한다.", "Add the learning rate times the gradient."],
    ],
    correct: 0,
    hint: ["먼저 곱의 부호를 확인하세요.", "Check the sign of the product first."],
    explanation: ["0.25 × (−8) = −2이므로 5 − (−2) = 7입니다.", "0.25 × (−8) = −2, so 5 − (−2) = 7."],
  },
  title: ["기울기의 부호를 바꾸면?", "What changes when the gradient flips sign?"],
  prompt: ["가중치 3에서 출발합니다. 학습률 0.5로 경사 하강을 한 번 하면 새 가중치는 얼마일까요?", "Start at weight 3. What is the new weight after one gradient descent step with a learning rate of 0.5?"],
  scenarios: [
    { condition: ["기울기 +2", "Gradient +2"], answer: 2 },
    { condition: ["기울기 −2", "Gradient −2"], answer: 4 },
  ],
  example: {
    question: ["가중치가 10이고 기울기는 −6입니다. 학습률이 0.5일 때 한 번 갱신하면 어떻게 될까요?", "The weight is 10, the gradient is −6 and the learning rate is 0.5. What is the weight after one step?"],
    choices: ["13", "7"],
    correct: 0,
    hint: ["기울기에 학습률을 곱하면 −3입니다. 경사 하강에서는 이 값을 더할까요, 뺄까요?", "The gradient times the learning rate is −3. In gradient descent, do you add or subtract that value?"],
    explanation: ["10 − (−3) = 13입니다. 음수를 빼면 가중치가 커집니다.", "10 − (−3) = 13. Subtracting a negative number increases the weight."],
  },
  commonMistake: {
    values: [4, 2],
    hint: ["기울기에 학습률을 곱한 값을 더했을 때 나오는 수입니다. 손실을 줄이려면 기울기를 따라갈까요, 반대로 갈까요?", "Adding the scaled gradient gives this value. To reduce the loss, should the step follow the gradient or go against it?"],
  },
  hint: ["현재 가중치에서 학습률과 기울기의 곱을 빼세요. 음수를 빼면 어느 쪽으로 움직일까요?", "Subtract the learning rate times the gradient from the current weight. Which way does subtracting a negative move you?"],
  explanation: ["A는 3 − 1, B는 3 − (−1)입니다. 이동 거리는 같지만 손실을 줄이려는 방향이 바뀝니다.", "A gives 3 − 1 and B gives 3 − (−1). The steps are equally large and point in opposite directions."],
} satisfies PredictionTask;
