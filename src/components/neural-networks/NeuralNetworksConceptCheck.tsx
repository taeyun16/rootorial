import { neuralNetworkQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { MathFormula } from "../MathFormula";

type QuestionId = keyof typeof neuralNetworkQuestions;

export function NeuralNetworksConceptCheck({
  onMasteryChange,
}: {
  onMasteryChange: (mastered: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const { recordAnswers } = useLearningAnalytics();

  const questions: Array<ConceptQuestionSpec<QuestionId>> = [
    {
      id: "logit-to-probability",
      hints: {
        "bce-creates-logit": t("손실을 구하려면 어떤 점수가 이미 있어야 할까요?", "Which score must exist before computing the loss?"),
        "threshold-creates-probability": t("임계값을 적용하면 가능한 값은 몇 개인가요?", "How many outputs remain after thresholding?"),
      },
      hintExample: t(
        "점수 0이 확률 0.5가 된 뒤, 기준값 0.6을 넘지 못해 0번으로 분류됐습니다. 0.5가 처음 나온 단계를 찾으세요.",
        "A score of 0 becomes a probability of 0.5. A cutoff of 0.6 then assigns class 0. Which step first produced 0.5?",
      ),
      review: { href: "#logit", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "01",
      prompt: isKo
        ? <>뉴런의 점수 <MathFormula latex={String.raw`z=\mathbf{x}\cdot\mathbf{w}+b`} />를 0과 1 사이 확률로 바꾸는 단계는?</>
        : <>Which step turns a neuron's <MathFormula latex={String.raw`z=\mathbf{x}\cdot\mathbf{w}+b`} /> into a probability between 0 and 1?</>,
      options: [
        { value: "bce-creates-logit", label: t("점수에 손실 함수 BCE를 적용한다", "Apply the loss function BCE to the score") },
        { value: "threshold-creates-probability", label: t("점수를 기준값과 비교해 0이나 1을 고른다", "Compare the score with a threshold to choose 0 or 1") },
        { value: "sigmoid-maps-logit-to-probability", label: t("점수에 시그모이드 함수를 적용한다", "Apply the sigmoid function to the score") },
      ],
      correctAnswer: neuralNetworkQuestions["logit-to-probability"].correctAnswer,
      correctFeedback: t(
        "점수 z는 음수도 될 수 있습니다. 시그모이드 함수는 이 점수를 0과 1 사이의 확률 p로 바꿉니다. 예를 들어 점수 0은 확률 0.5가 됩니다.",
        "A raw score z can be negative. The sigmoid function turns it into a probability p between 0 and 1. A score of zero gives a probability of 0.5.",
      ),
      incorrectFeedback: t(
        "시그모이드로 확률을 구한 뒤 기준값과 비교하면 0 또는 1로 분류할 수 있습니다. BCE는 예측한 확률과 정답을 비교해 벌점을 매깁니다.",
        "Sigmoid gives a probability. A threshold turns that probability into a class decision. BCE measures how much to penalize the prediction given the true label.",
      ),
    },
    {
      id: "bce-penalty",
      hints: {
        "same-accuracy-same-loss": t("정답에 준 확률이 달라도 손실이 같을까요?", "Do different probabilities for the true label cost the same?"),
        "near-threshold-costs-most": t("정답 확률이 0에 가까워질 때 로그를 살펴보세요.", "Follow the log as the true label probability approaches zero."),
      },
      hintExample: t(
        "정답이 1이면 손실은 −ln(p)입니다. p=0.5일 때 약 0.69, p=0.1일 때 약 2.30입니다. p가 더 작아지면 손실은 어느 쪽으로 갈까요?",
        "For a target of 1, loss is −ln(p). It is about 0.69 at p=0.5 and 2.30 at p=0.1. Which way does it move as p falls further?",
      ),
      review: { href: "#bce", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "02",
      prompt: t(
        "정답은 1입니다. 두 모델이 1일 확률을 각각 0.49와 0.01로 예측했습니다. 이진 분류의 손실 함수인 BCE는 어느 예측에 더 큰 벌점을 줄까요?",
        "The correct label is 1. Two models give it probabilities of 0.49 and 0.01. Which prediction gets the larger penalty under binary cross-entropy (BCE)?",
      ),
      options: [
        { value: "confident-wrong-costs-most", label: t("0.01에 더 큰 벌점 · 정답에 1%만 줬다", "0.01 gives the true label only 1%, so it costs more") },
        { value: "same-accuracy-same-loss", label: t("같은 벌점 · 둘 다 0.5보다 작다", "Equal penalties because both predictions fall below 0.5") },
        { value: "near-threshold-costs-most", label: t("0.49에 더 큰 벌점 · 0.5에 더 가깝다", "0.49 gets the larger penalty because it is closer to 0.5") },
      ],
      correctAnswer: neuralNetworkQuestions["bce-penalty"].correctAnswer,
      correctFeedback: t(
        "0.5를 기준으로 분류하면 두 예측 모두 틀립니다. 하지만 BCE는 정답에 준 확률까지 살핍니다. 49%보다 1%가 정답에서 더 멀어 벌점도 큽니다.",
        "A threshold of 0.5 gives two wrong decisions. BCE also uses the probability assigned to the true class. Giving it 1% costs more than giving it 49%.",
      ),
      incorrectFeedback: t(
        "정답이 1이면 손실은 −ln(p)입니다. p=0.49이면 약 0.71, p=0.01이면 약 4.61입니다. 둘 다 오답이어도 정답에 1%만 준 쪽의 벌점이 더 큽니다.",
        "With target 1, the loss is −ln(p). It is about 0.71 for p=0.49 and 4.61 for p=0.01. Both miss, but giving the correct class only 1% costs more.",
      ),
    },
    {
      id: "activation-purpose",
      hints: {
        "depth-alone-solves-xor": t("직선 변환만 두 번 합성하면 경계가 휘나요?", "Can two affine layers alone bend the boundary?"),
        "activation-only-changes-speed": t("학습 속도를 고정하고 경계의 모양을 비교하세요.", "Hold the speed fixed and compare boundary shapes."),
      },
      hintExample: t(
        "첫 층이 2x+1, 다음 층이 입력에 3을 곱한다고 해 보세요. 3×(2x+1)을 펼치면 그래프에 꺾이는 곳이 있나요?",
        "Let the first layer produce 2x+1 and the next multiply by 3. Expand 3(2x+1). Does the graph bend anywhere?",
      ),
      review: { href: "#linear-limit", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "03",
      prompt: t(
        "두 선형층 사이에서 그래프를 꺾어 주는 활성화 함수(activation)를 빼면, XOR의 네 점을 모두 올바르게 나눌 수 있을까요?",
        "If you remove the activation function between two linear layers, can the network still separate all four XOR points?",
      ),
      options: [
        { value: "depth-alone-solves-xor", label: t("가능하다 · 두 층만 쌓아도 경계가 꺾인다", "Yes, stacking two layers bends the boundary") },
        { value: "activation-only-changes-speed", label: t("가능하다 · 활성화 함수는 속도만 바꾼다", "Yes, activation only changes training speed") },
        { value: "nonlinearity-bends-boundaries", label: t("불가능하다 · 두 층을 합쳐도 경계가 직선이다", "No, the combined boundary is a straight line") },
      ],
      correctAnswer: neuralNetworkQuestions["activation-purpose"].correctAnswer,
      correctFeedback: t(
        "두 층의 계산을 하나로 합치면 경계는 여전히 직선입니다. XOR에서 같은 답을 가진 두 점은 대각선 양 끝에 있어 직선 하나로는 네 점을 모두 맞힐 수 없습니다.",
        "Right. Combining the two layers leaves a straight boundary. Matching XOR labels sit at opposite corners, so one line cannot separate all four points.",
      ),
      incorrectFeedback: t(
        "예를 들어 3×(2x+1)은 6x+3으로 합쳐집니다. 이렇게 중간에서 꺾이지 않는 두 층은 직선 경계 하나만 만듭니다. XOR의 대각선끼리 같은 답을 갖도록 나누려면 경계를 꺾어야 합니다.",
        "For example, 3×(2x+1) simplifies to 6x+3. With no bend between layers, the boundary stays straight. XOR needs a bend because opposite corners share a label.",
      ),
    },
    {
      id: "xor-hidden-features",
      hints: {
        "average-labels": t("레이블을 평균내면 네 점의 위치가 남나요?", "Does averaging labels retain the four locations?"),
        "copy-first-input": t("첫 입력이 같은 두 점의 정답을 비교하세요.", "Compare labels for two points with the same first input."),
      },
      hintExample: t(
        "입력이 00, 01, 10, 11일 때 OR의 출력은 0, 1, 1, 1이고 NAND는 1, 1, 1, 0입니다. 가운데 두 경우만 어떤 공통점이 있나요?",
        "For inputs 00, 01, 10, 11, OR gives 0, 1, 1, 1 and NAND gives 1, 1, 1, 0. What do only the middle two cases have in common?",
      ),
      review: { href: "#xor-lab", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "04",
      prompt: t(
        "XOR은 입력 두 개가 서로 다를 때만 1입니다. 은닉층의 두 뉴런이 각각 OR과 NAND의 결과를 냅니다. 출력 뉴런은 이 두 결과를 어떻게 합쳐야 할까요?",
        "XOR returns 1 only when the two inputs differ. One hidden neuron computes OR and the other computes NAND. How should the output neuron combine their results?",
      ),
      options: [
        { value: "combine-hidden-features", label: t("두 결과가 모두 1일 때만 1을 낸다", "Return 1 when both signals are on") },
        { value: "average-labels", label: t("네 입력에 대한 정답의 평균을 낸다", "Take the average of all four labels") },
        { value: "copy-first-input", label: t("첫 번째 입력을 그대로 내보낸다", "Copy the first input unchanged") },
      ],
      correctAnswer: neuralNetworkQuestions["xor-hidden-features"].correctAnswer,
      correctFeedback: t(
        "두 입력이 모두 0이면 OR이 꺼지고 모두 1이면 NAND가 꺼집니다. 서로 다를 때만 두 신호가 모두 켜지므로 두 신호에 AND를 적용하면 됩니다.",
        "For two zeros, OR is off. For two ones, NAND is off. Both are on only when the inputs differ, so combining the signals with AND gives XOR.",
      ),
      incorrectFeedback: t(
        "입력이 01 또는 10인 경우에만 OR와 NAND가 둘 다 1입니다. 출력 뉴런이 두 신호가 모두 켜졌을 때만 1을 내면 XOR이 됩니다.",
        "Only inputs 01 and 10 turn on both OR and NAND. If the output neuron fires only when both signals are on, it computes XOR.",
      ),
    },
    {
      id: "layer-shapes",
      hints: {
        "hidden-activation-gradient": t("수정할 대상은 은닉층 출력인가요, 가중치인가요?", "Are you updating activations or weights?"),
        "output-delta-shape": t("마지막 층의 오차를 첫 가중치에 바로 더할 수 있나요?", "Can the output error be added directly to the first weights?"),
      },
      hintExample: t(
        "가중치 표 위에 빈 종이를 대고 각 칸의 수정량을 같은 자리에 씁니다. 종이에 몇 행 몇 열을 그려야 할까요?",
        "Place a blank sheet over the weight table. Write each correction in its matching cell. How many rows and columns must you draw?",
      ),
      review: { href: "#backprop-lab", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "05",
      prompt: isKo
        ? <>가중치 표 W¹[2,2]를 바꿀 때 쓰는 기울기 <MathFormula latex={String.raw`\nabla_{W^1}L`} />의 모양은 무엇일까요?</>
        : <>What is the shape of <MathFormula latex={String.raw`\nabla_{W^1}L`} /> used to update W¹[2,2]?</>,
      options: [
        { value: "hidden-activation-gradient", label: t("표본 네 개와 은닉 뉴런 두 개에 맞춘 [4,2]", "[4,2] for four samples and two hidden neurons") },
        { value: "gradient-matches-first-weights", label: t("가중치의 두 행과 두 열에 맞춘 [2,2]", "[2,2] for two rows and two columns of weights") },
        { value: "output-delta-shape", label: t("표본 네 개와 출력 한 개에 맞춘 [4,1]", "[4,1] for four samples and one output") },
      ],
      correctAnswer: neuralNetworkQuestions["layer-shapes"].correctAnswer,
      correctFeedback: t(
        "가중치 네 개를 각각 얼마나 바꿀지 정해야 합니다. 네 표본에서 온 신호를 가중치별로 모으면 두 행 두 열에 하나씩 기울기가 놓입니다.",
        "Each of the four weights needs its own adjustment. Combine the contributions from all four samples for each weight to fill a two-by-two gradient table.",
      ),
      incorrectFeedback: t(
        "[4,2]나 [4,1]의 첫 숫자 4는 표본 수입니다. 지금 바꾸는 대상은 2행 2열의 가중치이므로 그 네 칸과 하나씩 짝지을 기울기가 필요합니다.",
        "The 4 in [4,2] and [4,1] counts samples. The weights being updated occupy two rows and two columns, and each needs one matching gradient entry.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "READ FORWARD AND BACKWARD",
        title: t("뉴런의 점수가 확률이 되고 학습에 쓰이는 과정을 따라가세요", "Follow a score from prediction to learning"),
        description: t("다섯 문제와 필수 실습 두 개를 마치면 챕터를 완료할 수 있습니다.", "Finish the five questions and both required labs to complete the chapter."),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("신경망 왕복 흐름 확인하기", "Check the round-trip network flow"),
        completed: t("이해 확인 완료 — 필수 실습 두 개도 끝났는지 확인하세요.", "Concept check complete — now make sure both required labs are done."),
        idle: t("다섯 답을 고른 뒤 forward와 backward를 확인하세요.", "Choose all five answers, then check forward and backward."),
      }}
    />
  );
}
