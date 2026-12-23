import { NumberExample, NumberExampleLink, NumberOptions } from "../formula-explorers/NumberExample";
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
  neuralNetworksHiddenRepairCode,
  neuralNetworksLinearBoundaryCode,
} from "../../data/neuralNetworksNotebook";
import { useLocale } from "../../features/localization/localization";
import {
  canCompleteNeuralNetworksChapter,
  collapsedXorConfig,
  networkMatrices,
  referenceXorConfig,
  runXorNetwork,
} from "../../features/neural-networks/forward-pass";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { OptionalLearningSection } from "../OptionalLearningSection";
import { SigmoidBceExplorer } from "../formula-explorers/FormulaExplorers";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { PythonCode } from "../PythonCode";
import { RootorialMark } from "../RootorialMark";
import { FoundationTransferCheck } from "../FoundationTransferCheck";
import { LabRecall, TransformerLearningGuide } from "../TransformerLearningGuide";
import { NeuralNetworkBackpropLab } from "./NeuralNetworkBackpropLab";
import { NeuralNetworkDebuggerLab } from "./NeuralNetworkDebuggerLab";
import { NeuralNetworksPracticeDeck } from "./NeuralNetworksPracticeDeck";
import { NeuralNetworksConceptCheck } from "./NeuralNetworksConceptCheck";
import { NeuralNetworkXorLab } from "./NeuralNetworkXorLab";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "logit", label: "점수에서 확률로" },
    { id: "bce", label: "확률과 벌점" },
    { id: "linear-limit", label: "직선 경계의 한계" },
    { id: "hidden", label: "은닉층의 역할" },
    { id: "xor-lab", label: "필수 XOR 실습" },
    { id: "backprop-lab", label: "필수 역전파 실습" },
    { id: "numpy-bridge", label: "선택 · NumPy로 다시 만들기" },
    { id: "debug", label: "선택 · 네트워크 수술" },
    { id: "practice", label: "선택 · 독립 연습" },
    { id: "transfer", label: "batch·class로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "logit", label: "From scores to probabilities" },
    { id: "bce", label: "Loss that reads confidence" },
    { id: "linear-limit", label: "The limit of one line" },
    { id: "hidden", label: "Hidden features" },
    { id: "xor-lab", label: "Required XOR lab" },
    { id: "backprop-lab", label: "Required hidden backprop" },
    { id: "numpy-bridge", label: "Rebuild it in NumPy" },
    { id: "debug", label: "Optional · Network surgery" },
    { id: "practice", label: "Optional · Independent practice" },
    { id: "transfer", label: "Transfer to batches and classes" },
    { id: "check", label: "Concept check" },
  ],
} as const;

function XorExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState(3);
  const config = active ? referenceXorConfig : collapsedXorConfig;
  const { rows, correctCount } = runXorNetwork(config);
  const { firstWeights, firstBias, secondWeights, secondBias } = networkMatrices(config);
  const row = rows[selected];
  const sum = row.input[0] + row.input[1];
  // Sigmoid(12) would round to exactly 1 at four decimal places.
  const [a, b] = row.hiddenActivation.map(value => Number(value.toFixed(6)));
  return (
    <NumberExample
      question={t("중간 점수를 그대로 넘기면 네 쌍을 구분할 수 있을까요?", "Can the network tell the pairs apart if it passes the scores through unchanged?")}
      lab="#xor-lab"
      practice={t(
        `이 설정은 네 점 중 ${correctCount}개를 맞혔습니다. 실습에서는 중간층 없이 직선 하나로 최대 몇 개까지 맞힐지 예측하고 ‘직선 경계 실행’을 누르세요.`,
        `This setup got ${correctCount} of 4 points right. Without a hidden layer, how many can one line get right at best? Predict, then choose “Run linear boundary”.`,
      )}
      calculation={<>
        <p>{t("입력 두 수를 더합니다. 첫 뉴런은 합이 클수록, 둘째는 작을수록 높은 점수를 줍니다.", "Add the inputs. A larger sum raises the first neuron’s score and lowers the second’s.")}</p>
        <code>{row.input.join(" + ")} = {sum}<br />
          {firstWeights[0][0]} × {sum} − {-firstBias[0][0]} = {row.hiddenPreActivation[0]}<br />
          {firstBias[0][1]} − {-firstWeights[0][1]} × {sum} = {row.hiddenPreActivation[1]}</code>
        <p>{active
          ? t("각 점수를 시그모이드로 바꿉니다. 12를 넣으면 1에 아주 가까워집니다.", "Apply sigmoid to each score. A score of 12 gets very close to 1.")
          : t("두 점수를 그대로 넘깁니다.", "Pass both scores through unchanged.")}</p>
        <code>[{row.hiddenPreActivation.join(", ")}] → [{a}, {b}]</code>
        <p>{t("넘겨받은 두 값에 각각 가중치를 곱해 더하고 마지막에 12를 뺍니다. 최종 점수가 0 이상이면 1로 분류합니다.", "Multiply each value by its weight, add the products and subtract 12. A score of zero or higher gives class 1.")}</p>
        <code>{secondWeights[0][0]} × ({a}) + {secondWeights[1][0]} × ({b}) − {Math.abs(secondBias)} ≈ {Number(row.logit.toFixed(3))}</code>
        <p>{t("표시할 때만 반올림합니다. 마지막 점수를 확률로 바꾸는 시그모이드는 두 경우 모두 사용합니다.", "Only the displayed values are rounded. The output uses sigmoid in both cases to convert the final score to a probability.")}</p>
      </>}
    >
      <p>{t("두 수가 다르면 정답은 1입니다. [1, 1]의 예측에 주목하세요. 가중치는 고정하고 중간 점수만 시그모이드로 0과 1 사이에 넣어 보세요.", "Different inputs give a target of 1. Watch the prediction for [1, 1]. Keep the weights fixed and use sigmoid to squeeze the intermediate scores between 0 and 1.")}</p>
      <NumberOptions label={t("중간 점수 처리", "Intermediate scores")} selected={active} onSelect={setActive}
        options={[{ value: 0, label: t("그대로", "Unchanged") }, { value: 1, label: t("시그모이드", "Sigmoid") }]} />
      <NumberOptions label={t("계산할 입력", "Pair to inspect")} selected={selected} onSelect={setSelected}
        options={rows.map(({ input }, value) => ({ value, label: `[${input.join(", ")}]` }))} />
      <table>
        <thead><tr><th>{t("입력", "Input")}</th><th>{t("최종 점수", "Score")}</th><th>{t("예측", "Guess")}</th><th>{t("정답", "Target")}</th></tr></thead>
        <tbody>{rows.map(({ input, logit, predictedClass, label }, index) => (
          <tr key={input.join()} data-highlight={index === selected}>
            <th scope="row">[{input.join(", ")}]</th><td>{Number(logit.toFixed(3))}</td><td>{predictedClass}</td><td>{label}</td>
          </tr>
        ))}</tbody>
      </table>
      <p role="status">{correctCount}/4 · {active
        ? t("두 입력이 다를 때만 중간 값 두 개가 모두 1에 가까워져 최종 점수가 양수가 됩니다.", "Only unequal inputs give two intermediate values near 1, making the final score positive.")
        : t("중간 점수의 합이 항상 8이라서 네 쌍 모두 1로 예측합니다.", "The intermediate scores always add up to 8, so every pair gets a 1.")}
        {" "}[{row.input.join(", ")}] → {row.predictedClass} {row.label === row.predictedClass ? t("(정답)", "(correct)") : t("(오답)", "(incorrect)")}</p>
    </NumberExample>
  );
}

export function NeuralNetworksChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "neural-networks");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [xorLabComplete, setXorLabComplete] = useState(false);
  const [backpropLabComplete, setBackpropLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNeuralNetworksChapter({
    xorLabComplete,
    backpropLabComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell neural-networks-chapter-shell">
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
          <header className="lesson-hero neural-networks-hero">
            <p className="eyebrow">
              {t("직선으로 나누기 어려운 네 점", "Four points and a line")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">03</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterHeroAction href="#xor-lab">{t("시작하기 · 직선 경계 예측", "Start · predict a linear boundary")}</ChapterHeroAction>
            <p className="lesson-deck">
              {isKo ? (
                <>두 숫자가 다르면 1, 같으면 0입니다. 이 규칙을 XOR이라고 합니다. 직선 하나로 1인 점과 0인 점을 가를 수 있을까요? 최대 몇 점을 맞힐지 예측하고 예시 직선의 결과를 확인한 뒤, <em>은닉층</em>의 뉴런들이 경계를 만드는 과정을 살펴봅니다.</>
              ) : (
                <>XOR gives 1 when two bits differ and 0 when they match. Can one line separate the 1s from the 0s? Predict the best possible score and test an example line. Then see how neurons in a <em>hidden layer</em> build a boundary.</>
              )}
            </p>
            <NumberExampleLink href="#hidden" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("점수를 확률로 바꾸고, 0.5를 기준으로 0과 1을 구분합니다.", "Turn a score into a probability and classify it using a threshold of 0.5.")}</li>
                <li>{t("같은 오답이라도 더 확신할수록 벌점이 커지는 이유를 설명합니다.", "Explain why a confident mistake costs more than a near miss.")}</li>
                <li>{t("두 수가 다를 때만 1이 되는 XOR을 직선 하나로 풀 수 있는지 확인합니다.", "Check whether one line can solve XOR, which gives 1 only when the inputs differ.")}</li>
                <li>{t("두 뉴런의 중간 결과를 그대로 쓸 때와 변환할 때를 비교합니다.", "Compare passing two intermediate scores through with transforming them first.")}</li>
                <li>{t("오차를 거꾸로 따라가 첫 층의 가중치를 바꾸고 손실을 비교합니다.", "Trace the error back to the first layer, update its weights, and compare losses.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="neural-networks" />

          <section className="article-section" id="logit">
            <div className="margin-label">01 — LOGIT</div>
            <h2>{t("뉴런은 입력에 가중치를 곱해 점수를 만듭니다", "The previous chapter's linear prediction becomes a neuron's logit")}</h2>
            <p><PythonCode>z = x @ w + b</PythonCode>{t(
              "에서 @는 두 벡터의 같은 자리끼리 곱해 더하는 내적이고, b는 마지막에 더하는 값입니다. 예를 들어 x=[1, 2], w=[2, −1], b=0이면 점수 z는 1×2 + 2×(−1) + 0 = 0입니다. 시그모이드 σ가 이 점수를 확률 0.5로 바꿉니다. 마지막 식의 𝟙은 조건이 맞으면 1, 아니면 0입니다. 여기서는 0.5도 1로 분류합니다.",
              " uses @ to multiply matching entries and add the products. Then add the bias b. With x=[1, 2], w=[2, −1] and b=0, the score is 1×2 + 2×(−1) + 0 = 0. The sigmoid σ turns this into a probability of 0.5. In the last formula, 𝟙 gives 1 when the condition holds and 0 otherwise. Exactly 0.5 counts as class 1 here.",
            )}</p>
            <div className="concept-callout neural-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("뉴런 하나는 숫자 한 줄을 받아 점수 하나를 만듭니다. 이 점수를 로짓(logit)이라고 합니다. 먼저 입력에서 예측까지 계산하고, 나중에는 오차를 거꾸로 따라가 가중치를 조절합니다.", "A neuron takes one row of numbers and produces a score called a logit. First work from inputs to predictions. Later, trace errors backward to adjust the weights.")}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="neural-equation-flow">
              <article><span>LOGIT</span><MathFormula latex={String.raw`z=\mathbf{x}\cdot\mathbf{w}+b`} display /><p>{t("제한 없는 점수", "unbounded score")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>PROBABILITY</span><MathFormula latex={String.raw`p=\sigma(z)=\frac{1}{1+e^{-z}}`} display /><p>0 &lt; p &lt; 1</p></article>
              <span aria-hidden="true">→</span>
              <article><span>CLASS</span><MathFormula latex={String.raw`\widehat y=\mathbb{1}[p\ge 0.5]`} display /><p>{t("결정 규칙", "decision rule")}</p></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("sigmoid가 복잡한 경계를 만드는 것은 아닙니다", "Sigmoid alone does not create a complex boundary")}</strong>
                <p>{t("p=0.5가 되는 곳은 z=0, 즉 x·w+b=0인 한 직선입니다. sigmoid는 점수를 확률로 휘지만 그 threshold 경계 자체는 여전히 직선입니다.", "The p=0.5 location is z=0, or x·w+b=0: one line. Sigmoid bends scores into probabilities, but its threshold boundary remains linear.")}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="bce">
            <div className="margin-label">02 — BCE</div>
            <h2>{t("같은 오답도 얼마나 확신했는지에 따라 벌점이 다릅니다", "Why some mistakes cost more than others")}</h2>
            <p>{t("정답이 1일 때 확률 0.49와 0.01은 둘 다 0으로 분류되어 틀립니다. 이진 교차 엔트로피(BCE)는 정답에 준 확률이 낮을수록 큰 벌점을 줍니다. 정답이 1이면 p, 정답이 0이면 1−p의 자연로그에 음수를 붙입니다.", "When the label is 1, both 0.49 and 0.01 predict 0 and miss. Binary cross entropy (BCE) penalizes lower probabilities for the true label more heavily. Take the negative natural log of p for label 1 or of 1−p for label 0.")}</p>
            <div className="neural-bce-grid">
              <article className="is-good"><span>y=1 · p=0.90</span><strong>BCE ≈ 0.105</strong><p>{t("정답에 높은 확률", "High probability on the true class")}</p></article>
              <article><span>y=1 · p=0.49</span><strong>BCE ≈ 0.713</strong><p>{t("조금 틀림", "Barely wrong")}</p></article>
              <article className="is-bad"><span>y=1 · p=0.01</span><strong>BCE ≈ 4.605</strong><p>{t("확신한 오답", "Confidently wrong")}</p></article>
            </div>
            <MathFormula latex={String.raw`\operatorname{BCE}(y,p)=-\left[y\log p+(1-y)\log(1-p)\right]`} display className="neural-bce-formula" />
            <SigmoidBceExplorer />
          </section>

          <section className="article-section" id="linear-limit">
            <div className="margin-label">03 — REPRESENTATION</div>
            <h2>{t("직선 하나로 XOR 네 점을 모두 나눌 수 있을까요?", "Can one straight line separate all four XOR points?")}</h2>
            <p>{t("두 수가 다른 [0, 1]과 [1, 0]을 한쪽에 두고 직선을 그어 보세요. 두 수가 같은 [0, 0]이나 [1, 1]도 적어도 하나는 같은 쪽에 남습니다. 직선 하나가 맞힐 수 있는 점은 최대 세 개입니다.", "XOR is 1 only when the inputs differ. Any half-plane containing both positive points [0,1] and [1,0] also captures a negative point [0,0] or [1,1]. A representative line can reach 3/4 but not 4/4. The limit is what the model can express; no learning rate or number of epochs changes it.")}</p>
            <div className="neural-xor-data">
              <ArrayDiagram
                values={[[0, 0], [0, 1], [1, 0], [1, 1]]}
                shape={[4, 2]}
                label="X"
                rowLabels={["negative", "positive", "positive", "negative"]}
                columnLabels={["x₁", "x₂"]}
                tone="indigo"
                compact
              />
              <span aria-hidden="true">→</span>
              <ArrayDiagram
                values={[[0], [1], [1], [0]]}
                shape={[4, 1]}
                label="y = XOR"
                rowLabels={["00", "01", "10", "11"]}
                columnLabels={["label"]}
                tone="terra"
                compact
              />
            </div>
          </section>

          <section className="article-section" id="hidden">
            <div className="margin-label">04 — HIDDEN FEATURES</div>
            <h2>{t("두 뉴런의 중간 결과를 바꿔 XOR을 풀어 봅니다", "Solve XOR by transforming two intermediate scores")}</h2>
            <XorExample />
            <p>{t("입력과 출력 사이에서 계산하는 층을 은닉층이라고 합니다. 첫 뉴런은 하나라도 1인지(OR), 둘째 뉴런은 둘 다 1인 경우를 피했는지(NAND)를 봅니다. 두 조건이 함께 맞는 경우는 [0, 1]과 [1, 0]뿐입니다. 시그모이드처럼 점수를 바꾸는 규칙을 활성화 함수라고 합니다.", "The hidden layer sits between input and output. One neuron checks if at least one input is 1 (OR). The other checks if at least one is 0 (NAND). Only [0, 1] and [1, 0] meet both conditions. A rule such as sigmoid that transforms a score is called an activation function.")}</p>
            <div className="neural-layer-ladder" aria-label={t("2에서 2를 거쳐 1로 가는 신경망 shape", "Neural-network shapes from 2 through 2 to 1")}>
              <article><span>INPUT</span><strong>X [4, 2]</strong><p>{t("4개 표본 · 2개 feature", "4 samples · 2 features")}</p></article>
              <span aria-hidden="true">× W¹[2,2] + b¹</span>
              <article><span>HIDDEN</span><strong>H [4, 2]</strong><p>{t("변환한 중간 값 2개", "2 activated features")}</p></article>
              <span aria-hidden="true">× W²[2,1] + b²</span>
              <article><span>OUTPUT</span><strong>p [4, 1]</strong><p>{t("표본마다 확률 1개", "1 probability per sample")}</p></article>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">H</span>
              <div>
                <strong>{t("중간 값과 최종 확률을 구분하세요", "A hidden activation is not the final answer probability")}</strong>
                <p>{t("각 뉴런의 중간 값은 다음 계산에 쓰는 단서입니다. 마지막 점수에 시그모이드를 적용한 p가 모델이 1에 준 확률입니다.", "Even when its value lies between 0 and 1, a hidden unit is an intermediate feature. Only p from sigmoid on the final output logit is interpreted as this classifier's final probability.")}</p>
              </div>
            </div>
          </section>

          <div id="xor-lab" className="lab-entry">
            <LabRecall
              question={t("직선에서 나온 수를 어떻게 분류에 쓸까요?", "How can a line help classify a point?")}
              explanation={t(
                "앞 장처럼 입력에 가중치를 곱해 더하고 상수를 더합니다. 이 점수가 0이면 시그모이드라는 함수가 확률 0.5를 줍니다. 점수가 0인 점들을 이으면 직선이 돼요. 이 선을 기준으로 네 점을 두 무리로 나눠 보세요.",
                "As before, multiply inputs by their weights, add the products and add a constant. A function called sigmoid turns a score of 0 into a probability of 0.5. The points scoring 0 lie on a line. Try using that line to divide the four points into two groups.",
              )}
              example="#hidden"
            />
            <NeuralNetworkXorLab onCompletionChange={setXorLabComplete} />
          </div>

          <section className="article-section" id="backprop-lab">
            <div className="margin-label">06 — BACKPROP BRIDGE</div>
            <h2>{t("오차를 거꾸로 따라가 첫 층의 가중치를 바꿉니다", "Reading cached forward values in reverse produces hidden gradients")}</h2>
            <p>{t(
              "forward는 Z¹, H, z², p를 저장합니다. BCE에서 시작한 출력 신호 δ²=p−y는 W²ᵀ를 거쳐 hidden으로 돌아오고, sigmoid의 국소 미분 H⊙(1−H)를 만나 δ¹이 됩니다. 네 행의 기여를 평균하면 각 gradient는 자기가 바꿀 weight와 같은 shape가 됩니다.",
              "Forward caches Z¹, H, z², and p. The output signal δ²=p−y travels through W²ᵀ back to hidden, then meets sigmoid's local derivative H⊙(1−H) to become δ¹. Averaging parameter contributions over four rows gives every gradient the same shape as the weight it updates.",
            )}</p>
            <div className="neural-backprop-symbol-key">
              <strong>{t("기호가 낯설다면 이 순서로 읽으세요", "New to these symbols? Read them in this order")}</strong>
              <ol>
                <li><b>δ² = p − y</b><span>{t("출력에서 본 오차 신호입니다. 예측 확률 p가 정답 y보다 크면 양수, 작으면 음수입니다.", "The error signal at the output. It is positive when the predicted probability p is above the answer y, negative when below.")}</span></li>
                <li><b>δ²(W²)ᵀ</b><span>{t("그 신호를 hidden 뉴런마다 나눠 돌려보냅니다. 출력 weight가 큰 뉴런일수록 더 많이 받습니다.", "Sends that signal back to each hidden neuron. A neuron with a larger output weight receives more of it.")}</span></li>
                <li><b>⊙ · H⊙(1−H)</b><span>{t("⊙는 같은 자리의 값끼리 곱한다는 뜻입니다. H⊙(1−H)는 sigmoid의 기울기라서, hidden 값이 0이나 1에 가까울수록 돌아오는 신호가 작아집니다.", "⊙ multiplies values in the same position. H⊙(1−H) is the slope of sigmoid, so the returning signal shrinks when a hidden value is near 0 or 1.")}</span></li>
                <li><b>δ¹</b><span>{t("이렇게 줄어든 값이 hidden 층의 오차 신호입니다.", "What remains is the error signal of the hidden layer.")}</span></li>
                <li><b>∇<sub>W¹</sub>L = ¼ Xᵀδ¹</b><span>{t("입력과 δ¹을 곱해 네 예시를 평균하면, W¹의 각 칸을 조금 키울 때 loss가 얼마나 변하는지 나옵니다.", "Multiply the inputs by δ¹ and average over the four examples. The result says how the loss changes when each entry of W¹ grows a little.")}</span></li>
              </ol>
            </div>
            <div className="neural-backprop-rule-grid">
              <article>
                <span>OUTPUT SIGNAL</span>
                <MathFormula latex={String.raw`\delta^2=p-y`} display />
                <p>{t("BCE와 출력 sigmoid의 결합", "BCE combined with output sigmoid")}</p>
              </article>
              <article>
                <span>HIDDEN SIGNAL</span>
                <MathFormula latex={String.raw`\delta^1=(\delta^2(W^2)^\top)\odot H\odot(1-H)`} display />
                <p>[4,1] → [4,2]</p>
              </article>
              <article>
                <span>PARAMETER GRADIENT</span>
                <MathFormula latex={String.raw`\nabla_{W^1}L=\frac{1}{4}X^\top\delta^1`} display />
                <p>[2,4] × [4,2] → [2,2]</p>
              </article>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">↪</span>
              <div>
                <strong>{t("계산 그래프의 간선마다 국소 미분을 하나씩 곱합니다", "Multiply by one local derivative at each edge of the computation graph")}</strong>
                <p>{t("출력 weight나 sigmoid의 미분을 하나라도 건너뛰면, 그 값은 W¹이 loss에 미치는 영향이 아닙니다. 다음 장에서는 같은 역방향 경로를 mini-batch마다 만들고, Adam이 그 gradient로 파라미터를 바꿉니다.", "If you leave out either the output weight or the sigmoid derivative, the result no longer measures how W¹ affects the loss. The next chapter builds the same reverse path per mini-batch, then lets Adam consume those gradients.")}</p>
              </div>
            </div>
            <NeuralNetworkBackpropLab onCompletionChange={setBackpropLabComplete} />
          </section>

          <OptionalLearningSection title={t("선택 심화: NumPy로 재현하기", "Optional depth: reproduce with NumPy")}>
          <section className="article-section neural-python-bridge" id="numpy-bridge">
            <div className="margin-label">07 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("시뮬레이터의 XOR을 실제 NumPy 코드로 계산합니다", "Move the simulator's XOR into a real NumPy forward pass")}</h2>
            <p>{t("첫 셀은 많은 직선을 직접 탐색해 단일 affine 경계가 3/4에서 멈추는 것을 확인합니다. 두 번째 셀은 activation이 빠져 2/4로 무너진 2층 네트워크를 한 줄 수정해 4/4와 낮은 BCE로 복구합니다.", "The first cell searches many lines and confirms that one affine boundary stops at 3/4. In the second, repair one missing activation in a two-layer network so it recovers 4/4 with low BCE.")}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 각 셀은 독립적으로 실행됩니다", "Optional extension; each cell runs independently")}</strong>
                <p>{t("브라우저가 공유 Pyodide 런타임과 NumPy를 지연 로드합니다. 다운로드 실패는 두 필수 브라우저 실습이나 챕터 완료를 막지 않습니다. 어느 셀도 다른 셀이 남긴 상태에 의존하지 않으므로 어떤 순서로 실행해도 됩니다.", "The browser loads the shared Pyodide runtime and NumPy only when needed. If the download fails, the required labs and chapter completion are unaffected. The cells share no state, so either can run first.")}</p>
              </div>
            </div>
            <NotebookCell
              title={t("직선 하나로 XOR을 탐색", "Search XOR with one line")}
              initialCode={neuralNetworksLinearBoundaryCode}
              description={<p>{t("대표 직선의 네 확률을 읽은 뒤 작은 정수 weight·bias 공간을 전수 탐색합니다. 기본 설정에서 single_affine_correct와 grid_search_best가 모두 3/4인 이유를 설명하세요. 가중치나 탐색 범위를 바꾸면 이보다 낮을 수도 있습니다.", "Read the representative line's four probabilities, then exhaustively search a small integer weight-and-bias space. Explain why single_affine_correct and grid_search_best both reach 3/4 with the defaults. Other weights or a smaller search can score lower.")}</p>}
              hint={<p>{t("대표 weight나 탐색 범위를 바꿔 보세요. 4/4를 찾았다고 생각하면 predictions와 네 점의 위치를 함께 확인한 뒤 셀을 초기화하세요.", "Change the representative weights or the search range. If you think you found 4/4, inspect the predictions alongside all four points, then reset the cell.")}</p>}
              editorMinHeight={430}
              ariaLabel={t("affine 하나로는 XOR을 풀 수 없음을 보이는 NumPy 코드", "NumPy code for the single-affine XOR limit")}
            />
            <div
              className="concept-definition-grid neural-affine-collapse-trace"
              role="group"
              aria-label={t("activation이 없을 때 두 affine이 하나로 합쳐지는 수치 추적", "Numeric trace of two affine maps collapsing without an activation")}
            >
              <article>
                <span>STEP 1 · COMPOSE</span>
                <h3>{t("두 affine을 하나로 접습니다", "Compose the two affine maps")}</h3>
                <MathFormula
                  latex={String.raw`(XW^1+b^1)W^2+b^2=X(W^1W^2)+(b^1W^2+b^2)`}
                  display
                  ariaLabel={t("괄호 X W1 더하기 b1 괄호 곱하기 W2 더하기 b2는 X 곱하기 괄호 W1 W2 괄호 더하기 괄호 b1 W2 더하기 b2 괄호", "X W one plus b one, times W two plus b two, equals X times W one W two, plus b one W two plus b two")}
                />
              </article>
              <article>
                <span>STEP 2 · EFFECTIVE PARAMETERS</span>
                <h3 aria-label={t("유효 가중치 [0, 0], 유효 편향 52", "Effective weights [0, 0], effective bias 52")}>W<sub>eff</sub> = [0, 0] · b<sub>eff</sub> = 52</h3>
                <p>{t("W¹W²의 두 성분은 각각 8×8 + (−8)×8 = 0이고, b¹W²+b² = (−4)×8 + 12×8 − 12 = 52입니다.", "Each component of W¹W² is 8×8 + (−8)×8 = 0, while b¹W²+b² = (−4)×8 + 12×8 − 12 = 52.")}</p>
              </article>
              <article>
                <span>STEP 3 · XOR CONSEQUENCE</span>
                <h3>logits = [52, 52, 52, 52]</h3>
                <p>{t("네 입력이 모두 같은 확률과 예측 1을 얻습니다. 예측 [1,1,1,1]은 XOR 네 행 중 양성 두 행만 맞혀 2/4에 머뭅니다.", "All four inputs receive the same probability and class 1. Predictions [1,1,1,1] match only the two positive XOR rows, so accuracy stops at 2/4.")}</p>
              </article>
            </div>
            <NotebookCell
              title={t("빠진 hidden activation 넣기", "Restore the missing hidden activation")}
              initialCode={neuralNetworksHiddenRepairCode}
              description={<p>{t("처음 실행하면 hidden activation이 빠져 assertion이 실패합니다. REPAIR 아래 한 줄만 수정해 X[4,2]→hidden[4,2]→logits[4]를 유지하면서 XOR 4/4와 mean_bce<0.1을 통과시키세요.", "The first run fails its assertion because the hidden activation is missing. Change only the line below REPAIR, preserve X[4,2]→hidden[4,2]→logits[4], and reach XOR 4/4 with mean_bce<0.1.")}</p>}
              hint={<p>{t("두 affine 사이에 비선형성이 없으면 하나의 affine으로 합쳐집니다. hidden_logits를 어느 함수에 통과시켜야 OR와 NAND detector가 0–1 feature가 될까요?", "Without a nonlinearity, two affine maps collapse into one. Which function should transform hidden_logits so the OR and NAND detectors become 0–1 features?")}</p>}
              editorMinHeight={560}
              ariaLabel={t("hidden activation을 넣는 NumPy 코드", "NumPy code for restoring the hidden activation")}
            />
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 원인 찾기", "Optional depth: diagnose a failure")}>
          <section className="article-section" id="debug">
            <div className="margin-label">08 — OPTIONAL REMEDIATION · DEBUG</div>
            <h2>{t("망가진 층은 이름이 아니라 실제 forward 결과를 보고 고칩니다", "Fix broken layers by their forward results, not by their names")}</h2>
            <p>{t("shape가 맞는지, activation을 지난 네 행이 서로 달라지는지, 출력이 truth table을 되찾는지, BCE에 들어가는 값이 올바른 확률인지 차례로 보세요. 고친 것마다 같은 수학 모델을 다시 실행해 실제로 맞는지 확인합니다.", "Check that the shapes fit, that the activation makes the four rows differ, that the output matches the truth table again, and that BCE receives valid probabilities. Each fix is checked by rerunning the same math model.")}</p>
            <NeuralNetworkDebuggerLab onCompletionChange={setDebuggerComplete} />
          </section>
          </OptionalLearningSection>

          <OptionalLearningSection title={t("선택 심화: 독립 연습", "Optional depth: independent practice")}>
          <section className="article-section" id="practice">
            <div className="margin-label">09 — OPTIONAL PRACTICE · REPRODUCE / DIAGNOSE / TRANSFER</div>
            <h2>{t(
              "필수 실습과 다른 입력으로 forward와 backward를 다시 계산하세요",
              "Redo the forward and backward passes on inputs the required labs did not use",
            )}</h2>
            <p>{t(
              "스칼라 뉴런 두 개에서 BCE 신호를 재현하고, hidden gradient를 중앙차분으로 검증하고, XOR 출력을 XNOR로 바꿉니다. 세 과제는 서로 독립입니다.",
              "Reproduce the BCE signal on two scalar neurons, check a hidden gradient with finite differences, and turn the XOR output into XNOR. The three tasks are independent.",
            )}</p>
            <NeuralNetworksPracticeDeck />
          </section>
          </OptionalLearningSection>

          <section className="article-section" id="transfer">
            <div className="margin-label">10 — TRANSFER</div>
            <h2>{t("두 가지를 구분하다가 세 가지 중 하나를 고른다면?", "What changes when we have three choices?")}</h2>
            <p>{t("XOR에서는 한 행마다 답이 1일 확률을 구했습니다. 다음 장에서는 한 표본에 후보가 세 개라서 점수도 세 개를 구합니다. 여러 표본을 한 번에 처리하는 작은 묶음을 미니배치라고 해요. 표본 일곱 개를 두 개씩 묶으면 마지막 묶음에는 몇 개가 남을까요?", "For XOR, each row gave the probability of a 1. Next, each example has three choices and gets three scores. A small group of examples processed together is a mini-batch. If you group seven examples in pairs, how many are in the last group?")}</p>
            <div className="neural-transfer-map">
              <article><span>{t("이번 장", "THIS CHAPTER")}</span><strong>4 × 1</strong><p>{t("표본 네 개에 확률 하나씩", "One probability per example")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>{t("후보 세 개", "THREE CHOICES")}</span><strong>7 × 3</strong><p>{t("표본 일곱 개에 점수 세 개씩", "Three scores per example")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>{t("다음 장", "NEXT CHAPTER")}</span><strong>2 + 2 + 2 + 1</strong><p>{t("한 묶음에 한 번씩 갱신", "One update per group")}</p></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("새로운 표본으로 확인하기", "Check with fresh examples")}</strong>
                <p>{t("네 점을 모두 맞힌 모델이 처음 보는 점도 잘 분류할까요? 다음 장에서는 훈련에 쓰지 않은 표본을 따로 두고 확인합니다.", "Will a model that gets all four points right also classify new points well? Next you will check it on examples held out of training.")}</p>
              </div>
            </div>
            <FoundationTransferCheck chapterSlug="neural-networks" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">11 — CHECK</div>
            <NeuralNetworksConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("네 점을 구분하는 데 중간 층이 왜 필요했나요?", "Why did we need a hidden layer to separate four points?")}</h2>
            <p>{t("직선 하나로 분류한 결과와 두 뉴런을 거쳐 분류한 결과를 비교하세요. 틀린 정도가 첫 층의 가중치까지 어떻게 전달되는지도 따라가 보세요.", "Compare one straight line with a network that uses two hidden neurons. Follow the error back to the weights of the first layer.")}</p>
            <div className="neural-completion-checklist" role="status" aria-live="polite">
              <span className={xorLabComplete ? "is-complete" : undefined}>{xorLabComplete ? "✓" : "○"} {t("필수 XOR forward 실습", "Required XOR forward lab")}</span>
              <span className={backpropLabComplete ? "is-complete" : undefined}>{backpropLabComplete ? "✓" : "○"} {t("필수 hidden backprop 실습", "Required hidden backprop lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("네트워크 수술 4개", "Four network surgeries")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: xorLabComplete, followUp: backpropLabComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="neural-networks"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 XOR 실습, hidden backprop 실습과 이해 확인 다섯 문제를 마치면 완료할 수 있습니다. 네트워크 수술은 선택 보강입니다.",
                "Finish the required XOR lab, the hidden backprop lab, and all five concept questions. The network-surgery incidents are optional extra practice.",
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
      href: "#hidden",
      topic: ["활성화 함수와 ReLU", "activation functions and ReLU"],
      example: ["ReLU는 뉴런의 점수와 0 중 큰 값을 내보냅니다. 점수가 −7이면 0, 7이면 7입니다. 출력이 양수라면 입력으로 들어온 점수도 알 수 있습니다.", "ReLU passes on the larger of the score and zero. A score of −7 gives 0 and a score of 7 gives 7. A positive output lets you recover the score."],
    },
    prompt: ["뉴런의 점수는 3x − 11입니다. ReLU를 통과한 출력이 4라면 입력 x는 얼마인가요?", "A neuron scores 3x − 11. Its ReLU output is 4. What was the input x?"],
    answer: 5,
    reasons: [
      ["양수 출력은 ReLU 직전 점수와 같다.", "A positive output equals the score before ReLU."],
      ["ReLU는 음수 점수도 절댓값으로 바꾼다.", "ReLU takes the absolute value of negative scores."],
    ],
    correct: 0,
    hint: ["어떤 점수가 ReLU를 지나면 양수로 남을까요?", "Which scores stay positive after ReLU?"],
    explanation: ["3x − 11 = 4이므로 3x = 15입니다. 따라서 x = 5입니다.", "3x − 11 = 4 gives 3x = 15, so x = 5."],
  },
  title: ["어느 입력에서 뉴런이 켜질까요?", "Which input activates the neuron?"],
  prompt: ["뉴런의 점수는 2x − 3입니다. ReLU를 통과한 뒤의 출력값을 적으세요.", "A neuron scores each input as 2x − 3. Enter its output after ReLU."],
  scenarios: [
    { condition: "x = 1", answer: 0 },
    { condition: "x = 3", answer: 3 },
  ],
  example: {
    question: ["점수가 −5인 뉴런에 ReLU를 적용하면 출력은 얼마일까요?", "A neuron has a score of −5. What does ReLU output?"],
    choices: ["0", "5"],
    correct: 0,
    hint: ["절댓값을 취하면 5가 됩니다. ReLU는 점수와 0 중 큰 값을 고릅니다.", "Taking the absolute value gives 5. ReLU picks the larger of the score and zero."],
    explanation: ["−5보다 0이 큽니다. 먼저 점수를 계산하고 그 값이 음수일 때만 0으로 바꾸세요.", "Zero is greater than −5. Compute the score first, then replace it with zero only if it is negative."],
  },
  commonMistake: {
    values: [-1, 6],
    hint: ["두 단계를 차례대로 확인하세요. 먼저 2x에서 3을 뺀 뒤, 음수인 점수는 ReLU에서 어떻게 바뀌나요?", "Check both steps. Subtract 3 from 2x, then check what ReLU does to a negative score."],
  },
  hint: ["먼저 두 점수를 구하세요. ReLU는 음수를 어떻게 처리하나요?", "Compute the two scores first. What does ReLU do to negative values?"],
  explanation: ["점수는 −1과 3입니다. ReLU는 음수만 0으로 바꾸고 양수는 그대로 통과시킵니다.", "The scores are −1 and 3. ReLU clips the negative score to zero and passes the positive score through."],
} satisfies PredictionTask;
