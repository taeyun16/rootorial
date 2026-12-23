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
  trainingAdamEpochCode,
  trainingAdamEpochSupportCode,
  trainingSoftmaxAxisRepairCode,
} from "../../data/trainingNotebook";
import { useLocale } from "../../features/localization/localization";
import {
  canCompleteTrainingChapter,
  softmaxRows,
  crossEntropyFromLogits,
  meanCrossEntropy,
} from "../../features/training/training-simulator";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { ArrayDiagram } from "../interactive/ArrayDiagram";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { MathFormula } from "../MathFormula";
import { NotebookCell } from "../NotebookCell";
import { PublicLearningProof } from "../PublicLearningProof";
import { PythonCode } from "../PythonCode";
import { RootorialMark } from "../RootorialMark";
import { LabRecall, TransformerLearningGuide, TransformerStartLink } from "../TransformerLearningGuide";
import { TrainingBatchLab } from "./TrainingBatchLab";
import { TrainingConceptCheck } from "./TrainingConceptCheck";
import { TrainingLoopDebugger } from "./TrainingLoopDebugger";
import { TrainingPracticeDeck } from "./TrainingPracticeDeck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "batch-logits", label: "표본별 점수" },
    { id: "softmax-ce", label: "점수에서 벌점까지" },
    { id: "loop", label: "한 묶음씩 훈련하기" },
    { id: "batch-lab", label: "필수 mini-batch 실습" },
    { id: "numpy-bridge", label: "선택 · NumPy로 재현" },
    { id: "generalization", label: "검증과 Dropout" },
    { id: "debug", label: "선택 · 훈련 loop 디버깅" },
    { id: "practice", label: "선택 · 독립 훈련 연습" },
    { id: "transfer", label: "Embedding으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "batch-logits", label: "Batch-by-class logits" },
    { id: "softmax-ce", label: "Softmax and CE" },
    { id: "loop", label: "Training loop and Adam" },
    { id: "batch-lab", label: "Required mini-batch lab" },
    { id: "numpy-bridge", label: "NumPy training bridge" },
    { id: "generalization", label: "Validation and dropout" },
    { id: "debug", label: "Optional · Training-loop debugging" },
    { id: "practice", label: "Optional · Independent training practice" },
    { id: "transfer", label: "Transfer to embeddings" },
    { id: "check", label: "Concept check" },
  ],
} as const;

function BatchPenaltyExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [score, setScore] = useState(3);
  const logits = [[score, 1, 0], [0, 2, 1]];
  const labels = [0, 1];
  const probabilities = softmaxRows(logits);
  const losses = logits.map((scores, i) => crossEntropyFromLogits(scores, labels[i]));
  const mean = meanCrossEntropy(logits, labels);
  const shifted = logits[0].map(value => value - Math.max(...logits[0]));
  const exponents = shifted.map(value => Math.exp(value));
  return (
    <NumberExample
      question={t("A의 점수를 바꾸면 B의 벌점도 바뀔까요?", "Does changing a score for A affect the penalty for B?")}
      lab="#batch-lab"
      practice={t(
        `두 표본의 평균 손실은 ${mean.toFixed(3)}입니다. 실습에서는 두 표본으로 한 번 학습한 뒤, 이 둘과 전체 일곱 개의 평균이 각각 오를지 내릴지 예측하세요.`,
        `The mean of ${mean.toFixed(3)} covers two examples. In the lab, predict how one update on two examples will affect their mean loss and the mean over all seven.`,
      )}
      calculation={<>
        <p>{t("A의 세 점수에서 가장 큰 수를 각각 뺍니다. 그다음 e(약 2.718)를 각 결과만큼 거듭제곱합니다. 최댓값을 먼저 빼면 확률은 같고 계산할 수는 작아집니다.", "Subtract A’s largest score from each score, then raise e (about 2.718) to each result. This keeps the numbers small without changing the probabilities.")}</p>
        <code>[{logits[0].join(", ")}] → [{shifted.join(", ")}]<br />→ [{exponents.map(v => v.toFixed(3)).join(", ")}]</code>
        <p>{t("첫 값을 세 값의 합으로 나누면 정답 0번의 확률입니다. 그 확률의 자연로그(ln)에 음수를 붙이면 벌점입니다.", "Divide the first value by the sum of all three for the probability of class 0. Its negative natural log (ln) gives the penalty.")}</p>
        <code>{exponents[0].toFixed(3)} ÷ {exponents.reduce((a, b) => a + b, 0).toFixed(3)} ≈ {probabilities[0][0].toFixed(3)}<br />
          −ln({probabilities[0][0].toFixed(3)}) ≈ {losses[0].toFixed(3)}</code>
        <p>{t("두 벌점을 더해 2로 나눕니다. 화면에만 반올림한 값을 표시합니다.", "Add the two penalties and divide by two. Only the display is rounded.")}</p>
        <code>({losses[0].toFixed(3)} + {losses[1].toFixed(3)}) ÷ 2 ≈ {mean.toFixed(3)}</code>
      </>}
    >
      <p>{t("한 묶음에 표본 A와 B가 있습니다. 세 후보 중 A의 정답은 0번, B의 정답은 1번입니다. A의 정답 점수를 3에서 0으로 낮춰 보세요.", "One batch contains A and B. Of the three classes, A belongs to class 0 and B to class 1. Lower the score for A’s correct class from 3 to 0.")}</p>
      <NumberOptions label={t("A의 0번 점수", "Class 0 score for A")} selected={score} onSelect={setScore}
        options={[3, 1, 0].map(value => ({ value, label: String(value) }))} />
      <table>
        <thead><tr><th>{t("표본", "Sample")}</th><th>{t("점수", "Scores")}</th><th>{t("정답 확률", "Target p")}</th><th>{t("벌점", "Loss")}</th></tr></thead>
        <tbody>{["A", "B"].map((name, i) => (
          <tr key={name} data-highlight={i === 0}>
            <th scope="row">{name}</th><td>[{logits[i].join(", ")}]</td>
            <td>{probabilities[i][labels[i]].toFixed(3)}</td><td>{losses[i].toFixed(3)}</td>
          </tr>
        ))}</tbody>
      </table>
      <p role="status">
        <strong>{t("평균 벌점", "Mean loss")} {mean.toFixed(3)}</strong><br />
        {score === 1
          ? t("A의 0번과 1번 점수가 같아서 확률도 같습니다.", "A gives classes 0 and 1 equal scores, so they get equal probabilities.")
          : score === 0
            ? t("A는 정답보다 1번에 더 높은 확률을 줘서 벌점이 커졌습니다.", "A favors class 1 over the target, increasing the penalty.")
            : t("A는 정답인 0번에 가장 높은 확률을 줍니다.", "A gives its highest probability to the target, class 0.")}
        {" "}{t("확률은 한 행 안에서 구하므로 B의 벌점은 그대로입니다.", "Each row sets its own probabilities, so B’s penalty stays fixed.")}
      </p>
      <table>
        <caption>{t("후보별 확률 · 각 행의 합은 반올림 전 1", "Class probabilities · each row sums to 1 before rounding")}</caption>
        <thead><tr><th>{t("표본", "Sample")}</th>{[0, 1, 2].map(id => <th key={id}>{id}</th>)}</tr></thead>
        <tbody>{["A", "B"].map((name, i) => (
          <tr key={name}><th scope="row">{name}</th>{[0, 1, 2].map(id => (
            <td key={id}>{id === labels[i] ? <strong>{probabilities[i][id].toFixed(3)}</strong> : probabilities[i][id].toFixed(3)}</td>
          ))}</tr>
        ))}</tbody>
      </table>
    </NumberExample>
  );
}

export function TrainingChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? chaptersKo : chaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "training");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [batchLabComplete, setBatchLabComplete] = useState(false);
  const [debuggerComplete, setDebuggerComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteTrainingChapter({
    batchLabComplete,
    debuggerComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell training-chapter-shell">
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
          <header className="lesson-hero training-lesson-hero">
            <p className="eyebrow">
              {t("일부를 학습한 뒤 전체와 비교하기", "One batch and the full dataset")} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">04</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <TransformerStartLink chapterSlug="training" ko="이번 묶음과 전체의 평균 손실을 비교하세요" en="Compare mean loss for the batch and the full set" />
            <p className="lesson-deck">
              {isKo ? (
                <>표본 7개를 두 개씩 묶어 모델을 고칩니다. 마지막 한 개까지 쓰면 <em>몇 번 갱신할까요?</em> 학습에 쓰지 않은 표본으로 어느 시점의 모델이 가장 좋은지도 확인합니다.</>
              ) : (
                <>Train on seven examples, two at a time. <em>How many updates</em> will you make if you include the last example? Use separate validation examples to decide which version of the model to keep.</>
              )}
            </p>
            <NumberExampleLink href="#softmax-ce" />
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("한 표본의 후보별 점수를 합이 1인 확률로 바꿉니다.", "Turn one sample’s scores into probabilities that sum to one.")}</li>
                <li>{t("정답에 준 확률로 벌점을 구하고 한 묶음의 평균을 냅니다.", "Use the probability of each target to calculate a penalty, then average the penalties.")}</li>
                <li>{t("일곱 표본을 두 개씩 나눠 몇 번 가중치를 바꾸는지 셉니다.", "Count updates when seven samples are processed two at a time.")}</li>
                <li>{t("이번 묶음에서 계산한 기울기와 다음 묶음까지 남는 기록을 구분합니다.", "Distinguish the current gradients from the information kept for the next update.")}</li>
                <li>{t("훈련에 쓴 표본과 따로 남겨 둔 표본의 손실을 비교합니다.", "Compare loss on training examples with loss on held-out examples.")}</li>
              </ul>
            </details>
          </header>

          <TransformerLearningGuide chapterSlug="training" />

          <section className="article-section" id="batch-logits">
            <div className="margin-label">01 — BATCH × CLASS</div>
            <h2>{t("선택지가 세 개라면 점수도 세 개가 필요합니다", "Widen last chapter's single output into one logit per class")}</h2>
            <p>{t(
              "앞 장은 점수 하나로 0과 1을 구분했습니다. 이번에는 표본마다 세 후보의 점수(로짓)를 각각 구합니다. 표본을 묶은 것을 배치라고 부릅니다. 표에서 한 행은 표본 하나, 한 열은 후보 하나입니다.",
              "Last time, one score separated 0 from 1. Now each sample gets three scores (logits), one per class. A group of samples is a batch. Each row represents a sample and each column represents a class.",
            )}</p>
            <div className="concept-callout training-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t(
                  "앞 장에서 중간에 은닉층을 두는 방법을 배웠습니다. 아래 그림은 은닉층을 둔 경우입니다. 필수 실습에서는 가중치 변화를 쉽게 추적하도록 입력 두 개에서 점수 세 개를 바로 계산합니다.",
                  "The diagram shows a network with a hidden layer, as in the previous chapter. To make weight changes easy to follow, the required lab computes three scores directly from two inputs.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <div className="training-shape-ladder" aria-label={t("class 3개짜리 mini-batch 신경망의 shape", "Three-class mini-batch network shapes")}>
              <article><span>INPUT</span><strong>X [B, F]</strong><p>{t("B개 표본 · F개 feature", "B samples · F features")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>HIDDEN</span><strong>H [B, D]</strong><p>{t("D개 activation", "D activations")}</p></article>
              <span aria-hidden="true">→</span>
              <article><span>LOGITS</span><strong>Z [B, K]</strong><p>{t("표본마다 K개 점수", "K scores per sample")}</p></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">≠</span>
              <div>
                <strong>{t("batch의 행끼리는 서로 경쟁하지 않습니다", "Rows in a batch do not compete with each other")}</strong>
                <p>{t(
                  "각 행은 독립적인 표본입니다. 다른 행의 큰 logit이 이 행의 확률을 빼앗는다면 softmax 축이 잘못된 것입니다.",
                  "Every row is an independent sample. If a large logit in another row steals this row's probability, the softmax axis is wrong.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="softmax-ce">
            <div className="margin-label">02 — SOFTMAX + CE</div>
            <h2>{t("정답에 준 확률로 표본마다 벌점을 계산합니다", "Use the probability of the correct class to score each sample")}</h2>
            <BatchPenaltyExample />
            <p>{t(
              "점수를 행마다 합이 1인 확률로 바꾸는 계산이 소프트맥스입니다. 정답에 준 확률로 구한 벌점을 교차 엔트로피(CE)라고 합니다. 아래 식에서 i는 표본, yᵢ는 그 표본의 정답 번호입니다. Σ는 벌점을 모두 더하라는 뜻이고 B는 표본 수입니다.",
              "Softmax turns each row of scores into probabilities that sum to one. The penalty from the probability of the correct class is cross entropy (CE). In the loss formula i identifies a sample and yᵢ is its target class. Σ adds the penalties and B counts the samples.",
            )}</p>
            <div className="training-formula-grid">
              <article>
                <span>STABLE SOFTMAX</span>
                <MathFormula latex={String.raw`p_k=\frac{e^{z_k-\max(\mathbf z)}}{\sum_j e^{z_j-\max(\mathbf z)}}`} display />
              </article>
              <article>
                <span>MEAN CROSS ENTROPY</span>
                <MathFormula latex={String.raw`L=-\frac{1}{B}\sum_{i=1}^{B}\log p_{i,y_i}`} display />
              </article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("CrossEntropyLoss에는 확률로 바꾸기 전 점수를 넣으세요", "Pass raw logits to fused CrossEntropyLoss")}</strong>
                <p>{t(
                  "이 함수는 안에서 이미 점수를 확률로 바꾸고 로그를 구하는 계산을 합니다. 밖에서 소프트맥스를 먼저 적용하면 같은 변환을 두 번 해 벌점과 기울기가 달라집니다.",
                  "A typical fused loss already includes a stable log-softmax. Passing probabilities into it applies softmax twice and distorts both loss and gradients.",
                )}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="loop">
            <div className="margin-label">03 — TRAINING LOOP</div>
            <h2>{t("한 묶음을 계산할 때마다 가중치를 갱신합니다", "Backward computes gradients; the Adam step changes parameters")}</h2>
            <p>{t(
              "표본 전체를 한 번씩 읽는 것을 한 에포크(epoch)라고 합니다. 일곱 개를 두 개씩 묶으면 2 + 2 + 2 + 1입니다. 마지막 한 개까지 사용하면 한 에포크에 네 번 갱신합니다. 각 묶음에서 손실의 변화율인 기울기를 구하고, Adam이라는 방법으로 가중치를 조절합니다.",
              "An epoch is one pass over all samples. Seven samples in batches of two give 2 + 2 + 2 + 1. Including the last sample means four updates per epoch. For each batch, compute how loss changes with the weights and use an optimizer called Adam to update them.",
            )}</p>
            <ol className="training-loop-steps">
              <li><span>01</span><div><strong>{t("mini-batch 선택", "Choose mini-batch")}</strong><p>{t("epoch마다 순서를 섞고 마지막 짧은 batch도 처리", "Shuffle each epoch and keep the short tail batch")}</p></div></li>
              <li><span>02</span><div><strong><PythonCode>zero_grad()</PythonCode></strong><p>{t("지난 step의 gradient buffer만 비움", "Clear only the previous step's gradient buffer")}</p></div></li>
              <li><span>03</span><div><strong>{t("forward → mean CE", "Forward → mean CE")}</strong><p>{t("지금 파라미터로 logits와 loss 값 하나를 계산", "Compute logits and a scalar loss with the current parameters")}</p></div></li>
              <li><span>04</span><div><strong><PythonCode>loss.backward()</PythonCode></strong><p>{t("chain rule로 파라미터와 같은 shape의 gradient 계산", "Use the chain rule to compute gradients shaped like the parameters")}</p></div></li>
              <li><span>05</span><div><strong><PythonCode>optimizer.step()</PythonCode></strong><p>{t("Adam의 m·v·t를 이어받아 파라미터를 update", "Carry Adam's m, v, and t forward and update the parameters")}</p></div></li>
            </ol>
            <div className="training-adam-card">
              <div>
                <span>ADAM STATE</span>
                <MathFormula latex={String.raw`m_t=\beta_1m_{t-1}+(1-\beta_1)g_t`} display />
                <MathFormula latex={String.raw`v_t=\beta_2v_{t-1}+(1-\beta_2)g_t^2`} display />
              </div>
              <p>{t(
                "gradient g는 batch마다 새로 계산하지만, m·v와 step 번호 t는 optimizer가 기억해 다음 step으로 넘깁니다. Adam도 최적점이나 일반화를 보장하지 않으므로 learning rate는 여전히 중요합니다.",
                "Gradient g is recomputed per batch, while m, v, and step t persist as optimizer memory. Adam does not find the best point or make the model generalize. Learning rate still matters.",
              )}</p>
            </div>
          </section>

          <div id="batch-lab" className="lab-entry">
            <LabRecall
              question={t("두 표본에 점수가 왜 여섯 개일까요?", "Why do two examples need six scores?")}
              explanation={t(
                "XOR에서는 점수 하나로 두 선택지를 구분했습니다. 여기서는 표본마다 세 후보에 점수를 주므로 2 × 3 = 6칸입니다. 각 행에서 정답의 확률로 벌점을 구하세요. 두 행의 평균과 전체 일곱 행의 평균을 따로 비교합니다.",
                "XOR used one score to choose between two outcomes. Here each example gets three candidate scores, so two rows have 2 × 3 = 6 entries. Use the target probability in each row to find its penalty. Compare the mean over those two rows with the mean over all seven.",
              )}
              example="#softmax-ce"
            />
            <TrainingBatchLab onCompletionChange={setBatchLabComplete} />
          </div>

          <section className="article-section training-python-bridge" id="numpy-bridge">
            <div className="margin-label">05 — NUMPY BRIDGE · OPTIONAL</div>
            <h2>{t("batch 실습에서 틀리기 쉬운 두 곳을 실제 NumPy로 다시 돌려 봅니다", "Rerun two easy-to-miss parts of the batch lab in real NumPy")}</h2>
            <p>{t(
              "첫 셀은 축을 잘못 고른 Softmax가 행의 합과 표본끼리의 독립을 함께 깨는 모습을 보여 주고, 한 줄을 고쳐 평균 CE까지 되돌립니다. 두 번째 셀은 같은 7×2 데이터와 batch 순서로, 마지막 짧은 batch까지 한 epoch 동안 Adam의 상태가 어떻게 바뀌는지 출력합니다.",
              "The first cell shows how choosing the wrong class axis breaks both row sums and sample independence, then repairs one line through mean CE. The second uses the same 7-by-2 data and grouped batch order to run a one-epoch Adam trace through the tail batch.",
            )}</p>
            <div className="concept-callout">
              <span className="callout-mark">Py</span>
              <div>
                <strong>{t("선택 심화이며 필수 완료 조건과 상관없습니다", "Optional; does not affect chapter completion")}</strong>
                <p>{t(
                  "두 셀은 서로가 남긴 Python 상태에 의존하지 않고, 공유 Pyodide·NumPy 런타임을 필요할 때만 불러옵니다. 런타임을 받지 못해도 mini-batch 실습, 디버거, 이해 확인, 챕터 완료는 막히지 않습니다.",
                  "Neither cell depends on Python state left by the other, and the shared Pyodide and NumPy runtime loads only when needed. A runtime download failure does not block the mini-batch lab, debugger, concept check, or chapter completion.",
                )}</p>
              </div>
            </div>
            <NotebookCell
              title={t("Softmax의 class 축 한 줄 고치기", "Fix the Softmax class axis in one line")}
              initialCode={trainingSoftmaxAxisRepairCode}
              description={<p>{t(
                "처음 실행하면 class_axis=0이 row_sums=[1.490457, 1.509543]을 만들고 다른 표본을 바꿀 때 첫 행도 움직여 assertion이 실패합니다. REPAIR 아래 축 한 줄만 고쳐 두 행의 합이 1, 첫 행의 변화가 0, mean_ce=0.288726이 되게 하세요.",
                "The initial class_axis=0 produces row_sums=[1.490457, 1.509543] and lets another sample change the first row, so the assertion fails. Change only the REPAIR axis and pass row sums of one, zero first-row shift, and mean_ce=0.288726 together.",
              )}</p>}
              hint={<p>{t(
                "logits shape [B,K]에서 서로 경쟁하는 K개 class는 어느 축에 놓여 있나요? 표본 축을 따라 정규화하면 batch에 어떤 표본이 들었느냐에 따라 확률이 바뀝니다.",
                "In logits shaped [B,K], which axis holds the K competing classes? Normalizing along the sample axis makes probabilities depend on batch composition.",
              )}</p>}
              editorMinHeight={620}
              ariaLabel={t("Softmax의 class 축을 고치는 NumPy 코드", "NumPy code for fixing the Softmax class axis")}
            />
            <NotebookCell
              title={t("한 epoch 동안의 Adam 상태 추적", "Trace Adam state across one epoch")}
              initialCode={trainingAdamEpochCode}
              supportCode={trainingAdamEpochSupportCode}
              description={<p>{t(
                "grad_logits는 batch마다 새 배열로 만들지만 m·v·step은 loop 밖에 있어 계속 이어집니다. 출력에서 마지막 한 행짜리 batch [6]도 처리되는지, adam_step=4와 final_full_loss=0.225353이 나오는지 확인하세요.",
                "Each batch creates a new grad_logits array while m, v, and step persist outside the loop. Confirm that the final one-row batch [6] runs and reaches adam_step=4 with final_full_loss=0.225353.",
              )}</p>}
              hint={<p>{t(
                "batches의 마지막 배열을 지우거나 reset_moments를 True로 바꿔 매번 두 모멘트를 지워 보세요. update 횟수, 마지막 batch 처리, 최종 loss 가운데 무엇이 먼저 틀어지는지 견줘 볼 수 있습니다.",
                "Remove the final array from batches or set reset_moments to True to clear both moment buffers before each update. Compare which rule breaks first: update count, tail handling, or final loss.",
              )}</p>}
              editorMinHeight={980}
              ariaLabel={t("한 epoch 동안 Adam을 추적하는 NumPy 코드", "NumPy code for a one-epoch Adam trace")}
            />
          </section>

          <section className="article-section" id="generalization">
            <div className="margin-label">06 — VALIDATION</div>
            <h2>{t("train loss가 계속 내려가도 처음 보는 데이터에서는 나빠질 수 있습니다", "Results on unseen data can get worse while training loss keeps falling")}</h2>
            <p>{t(
              "train loss가 낮다는 것만으로는 overfitting이라 할 수 없습니다. train은 좋아지는데 validation이 다시 올라 둘의 차이(generalization gap)가 벌어질 때, 모델이 학습 데이터의 우연한 패턴까지 맞추고 있다고 판단합니다. test set은 checkpoint를 고르는 데 쓰지 않고 마지막 평가에 남겨 둡니다.",
              "Low training loss alone is not proof of overfitting. The sign of overfitting is that training loss keeps improving while validation loss rises and the gap between them widens: the model is fitting accidents of the training set. Keep the test set for final evaluation, not checkpoint selection.",
            )}</p>
            <div className="training-curve-cases">
              <article><span>{t("최적화 실패", "OPTIMIZATION FAILURE")}</span><strong>train ↔ · val ↔</strong><p>{t("둘 다 높고 거의 움직이지 않음", "Both stay high and nearly flat")}</p></article>
              <article><span>UNDERFIT</span><strong>train high · val high</strong><p>{t("표현력이나 학습 시간이 부족할 수 있음", "Capacity or training time may be insufficient")}</p></article>
              <article className="is-warning"><span>OVERFIT</span><strong>train ↓ · val ↑</strong><p>{t("validation loss가 가장 낮은 checkpoint를 보존", "Keep the checkpoint with the lowest validation loss")}</p></article>
            </div>
            <div className="training-checkpoint-strip" aria-label={t("epoch별 train과 validation loss 예시", "Example train and validation loss by epoch")}>
              {[1, 2, 3, 4, 5].map((epoch, index) => {
                const train = [0.82, 0.55, 0.31, 0.18, 0.12][index];
                const validation = [0.86, 0.58, 0.37, 0.41, 0.53][index];
                return (
                  <article className={epoch === 3 ? "is-best" : undefined} key={epoch}>
                    <span>EPOCH {epoch}</span>
                    <strong>train {train.toFixed(2)}</strong>
                    <strong>val {validation.toFixed(2)}</strong>
                    {epoch === 3 ? <small>{t("보존", "KEEP")}</small> : null}
                  </article>
                );
              })}
            </div>
            <div className="training-dropout-contract">
              <div>
                <span>TRAIN</span>
                <strong>{t("random mask · 생존값 ÷ (1-p)", "random mask · survivors ÷ (1-p)")}</strong>
                <p>{t("각 forward마다 mask를 새로 뽑아 activation의 기댓값을 보존", "Draw a new mask on every forward pass; the expected activation is preserved")}</p>
              </div>
              <div>
                <span>EVAL</span>
                <strong>{t("dropout 끔 · 매번 같은 출력", "dropout off · same output every run")}</strong>
                <p>{t("mask와 scaling 없이 같은 입력은 같은 출력", "No mask or scaling; the same input yields the same output")}</p>
              </div>
            </div>
            <p className="training-precision-note">{t(
              "Inverted dropout은 개별 mask에서 activation 합을 고정하는 것이 아니라 여러 mask에 대한 기댓값을 보존합니다. Dropout은 일반화를 보장하는 유일한 방법도 아닙니다.",
              "Inverted dropout preserves expectation across masks; it does not fix the activation sum for every mask. Dropout is not the only route to generalization, nor does it guarantee it.",
            )}</p>
          </section>

          <section className="article-section" id="debug">
            <div className="margin-label">07 — OPTIONAL REMEDIATION · DEBUG</div>
            <h2>{t("훈련 loop의 실수는 실행 결과를 보고 고칩니다", "Fix training-loop mistakes by running the loop")}</h2>
            <p>{t(
              "softmax 축, fused CE 입력, gradient와 Adam state의 수명, dropout train/eval 모드를 각각 고쳐 보세요. 고칠 때마다 실제 수치를 다시 계산하고, 틀렸으면 무엇이 왜 틀렸는지 알려 줍니다.",
              "Repair the softmax axis, fused-CE input, gradient versus Adam-state lifetime, and dropout train/eval mode. Every patch is run on real numbers, and you are told exactly what failed.",
            )}</p>
            <TrainingLoopDebugger onCompletionChange={setDebuggerComplete} />
          </section>

          <section className="article-section" id="practice">
            <div className="margin-label">
              08 — OPTIONAL PRACTICE · REPRODUCE / DIAGNOSE / TRANSFER
            </div>
            <h2>{t(
              "새 batch에서도 gradient와 optimizer state를 다시 맞춰 봅니다",
              "Rebuild gradients and optimizer state on new batches",
            )}</h2>
            <p>{t(
              "한 행에서 Softmax·CE의 출력 gradient를 재현하고, batch를 복제해도 평균 gradient가 그대로인지 진단한 뒤, 매번 새로 계산하는 gradient와 계속 남는 Adam state의 수명 규칙을 새 숫자에 적용합니다.",
              "Reproduce a one-row Softmax-plus-CE output gradient, check that the mean gradient survives batch duplication, then apply the lifetime rule (a new gradient each batch, Adam state kept) to new numbers.",
            )}</p>
            <TrainingPracticeDeck />
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER</div>
            <h2>{t("문장 속에서 같은 토큰을 두 번 만나면 어디를 고칠까요?", "Which row gets updated when a token appears twice?")}</h2>
            <p>{t("모델이 읽는 글의 조각을 토큰이라고 합니다. 토큰에 번호를 붙이고 번호마다 숫자 한 줄을 둔 것이 임베딩 표입니다. 아래에서 문장 A의 처음과 끝은 모두 2번이라서 표의 같은 행을 읽습니다.", "Each piece of text the model reads is a token. An embedding table gives each token ID a row of numbers. Sentence A starts and ends with ID 2, so both positions read the same row.")}</p>
            <div className="training-embedding-transfer">
              <ArrayDiagram
                values={[[2, 5, 2], [1, 5, 4]]}
                shape={[2, 3]}
                label={t("토큰 번호 묶음", "Token-ID batch")}
                rowLabels={[t("문장 A", "sentence A"), t("문장 B", "sentence B")]}
                columnLabels={["t₁", "t₂", "t₃"]}
                tone="indigo"
                compact
              />
              <span className="formula-transition">{t("행 가져오기", "lookup")}</span>
              <div>
                <strong>[2, 3] → [2, 3, 2]</strong>
                <p>{t("문장 두 개에서 토큰 세 개씩을 읽고 각 토큰을 숫자 두 개로 바꿉니다. 2번과 5번은 각각 두 번 등장합니다.", "Each of two sentences has three tokens. Each token becomes two numbers. IDs 2 and 5 each occur twice.")}</p>
              </div>
            </div>
            <div className="concept-callout">
              <span className="callout-mark">→</span>
              <div>
                <strong>{t("생각해 보기", "Try it")}</strong>
                <p>{t("0번과 3번은 어느 문장에도 없습니다. 이 두 문장만 읽어서 생기는 기울기는 두 행에서 모두 0입니다. 반면 2번 행에는 두 위치에서 온 기울기가 더해져요. 두 값이 서로 상쇄될 수도 있습니다.", "Neither sentence contains ID 0 or 3, so the data gradient from these sentences is zero for both rows. Row 2 receives two contributions. They add together and can even cancel.")}</p>
              </div>
            </div>
            <p>{t("다음 장에서는 cat cat runs를 읽으며 두 cat이 같은 행을 가리키는지 확인하세요.", "In the next chapter, read cat cat runs and check whether both occurrences of cat select the same row.")}</p>
            <AppliedTransferCheck chapterSlug="training" />
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">10 — CHECK</div>
            <TrainingConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("한 묶음에서 더 잘 맞히면 전체에서도 좋아질까요?", "Does improving one batch improve the whole set?")}</h2>
            <p>{t(
              "한 묶음의 평균 벌점과 전체 평균 벌점이 다르게 움직였던 순간을 찾아보세요. 가중치 한 칸을 골라 이전 기울기가 다음 갱신에 어떻게 쓰이는지 설명해 보세요.",
              "Find a step where the mean penalty for the batch and the full set moved in different directions. Choose one weight and explain how an earlier gradient affects its next update.",
            )}</p>
            <div className="training-completion-checklist" role="status" aria-live="polite">
              <span className={batchLabComplete ? "is-complete" : undefined}>{batchLabComplete ? "✓" : "○"} {t("필수 mini-batch·Adam 실습", "Required mini-batch and Adam lab")}</span>
              <span className={`is-optional${debuggerComplete ? " is-complete" : ""}`}>{debuggerComplete ? "✓" : t("선택", "Optional")} {t("훈련 규칙 복구 4개", "Four training-rule repairs")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: batchLabComplete, quiz: conceptsMastered }}
              curriculumSlug={TRANSFORMER_CURRICULUM_SLUG}
              slug="training"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 mini-batch 실습과 이해 확인 다섯 문제를 마치면 완료할 수 있습니다. 훈련 loop 복구는 선택 보강입니다.",
                "Finish the required mini-batch lab and all five concept questions. The training-loop repairs are optional extra practice.",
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
      href: "#loop",
      topic: ["마지막 묶음과 갱신 횟수", "updates and the final batch"],
      example: ["표본 17개를 4개씩 묶으면 4 + 4 + 4 + 4 + 1입니다. 묶음마다 갱신할 때 마지막 한 개를 쓰면 다섯 번, 버리면 네 번입니다. 문제에서 어느 규칙을 쓰는지 확인하세요.", "Split 17 samples into batches of 4. You get 4 + 4 + 4 + 4 + 1. With one update per batch, keeping the last sample gives five updates and dropping it gives four. Check which rule applies."],
    },
    prompt: ["표본 13개를 5개씩 묶습니다. 이번에는 마지막 불완전한 묶음을 버립니다. 묶음마다 한 번씩 갱신하면 총 몇 번 갱신할까요?", "Group 13 samples into batches of 5. Drop the last incomplete batch this time. With one update per batch, how many updates run in one pass?"],
    answer: 2,
    reasons: [
      ["남은 표본도 한 번의 갱신으로 센다.", "Count the leftover samples as one update."],
      ["다섯 개가 모두 찬 묶음만 센다.", "Count only batches with all five samples."],
    ],
    correct: 1,
    hint: ["5개씩 나눈 뒤 남은 표본을 이번에도 사용할까요?", "Will the leftover samples be used this time?"],
    explanation: ["5 + 5 + 3에서 마지막 3개를 버려 두 번만 갱신합니다.", "The split is 5 + 5 + 3. Dropping the last 3 leaves two updates."],
  },
  title: ["마지막 묶음도 갱신에 쓰일까요?", "Does the last batch count?"],
  prompt: ["표본 11개를 한 번씩 읽고 묶음마다 한 번 갱신합니다. 남은 표본도 사용하면 총 몇 번 갱신할까요?", "Read 11 samples once. Update once per batch and keep any partial batch. How many updates are there?"],
  scenarios: [
    { condition: ["한 묶음에 3개", "Batch size 3"], answer: 4 },
    { condition: ["한 묶음에 5개", "Batch size 5"], answer: 3 },
  ],
  example: {
    question: ["표본 7개를 4개씩 묶습니다. 남은 표본도 쓴다면 두 번째 묶음의 크기는 얼마일까요?", "Group seven samples into batches of four. If you use every sample, how large is the second batch?"],
    choices: ["4", "3"],
    correct: 1,
    hint: ["첫 묶음에 4개를 넣고 남은 표본을 세세요. 표본을 더 만들지는 않습니다.", "Count what remains after taking four samples. No extra samples are added."],
    explanation: ["7 − 4 = 3입니다. 크기가 작은 마지막 묶음도 한 번의 갱신으로 셉니다.", "7 − 4 = 3. The smaller final batch still counts as one update."],
  },
  commonMistake: {
    values: [3, 2],
    hint: ["가득 찬 묶음만 센 값입니다. 묶고 남은 표본은 몇 개이며, 그 표본은 언제 학습에 쓸까요?", "This counts only full batches. How many samples are left, and when will you train on them?"],
  },
  hint: ["가득 찬 묶음을 그린 다음 남은 표본으로 마지막 묶음을 만드세요.", "Draw the full batches, then group any leftover samples together."],
  explanation: ["A는 3 + 3 + 3 + 2, B는 5 + 5 + 1입니다. 마지막에 한 개만 남아도 한 번 더 갱신합니다.", "The groups are 3 + 3 + 3 + 2 and 5 + 5 + 1. Even a single remaining sample adds one update."],
} satisfies PredictionTask;
