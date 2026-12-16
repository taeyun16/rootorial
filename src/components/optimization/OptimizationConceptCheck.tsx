import { optimizationQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { MathFormula } from "../MathFormula";

type QuestionId = keyof typeof optimizationQuestions;

export function OptimizationConceptCheck({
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
      id: "loss-role",
      hints: {
        "accuracy-label": t("맞힌 수가 같아도 오차 크기가 다르면요?", "What if equally accurate models make errors of different sizes?"),
        "parameter-vector": t("한 번 평가하면 가중치 개수만큼 값이 나오나요?", "How many values does one loss evaluation return?"),
      },
      hintExample: t(
        "오차가 −1과 3이면 제곱한 값은 1과 9입니다. 둘의 평균을 구하고 결과가 몇 개인지 세어 보세요.",
        "For errors of −1 and 3, the squares are 1 and 9. Take their mean. How many numbers do you get?",
      ),
      review: { href: "#measure", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "01",
      prompt: t(
        "세 점에서 예측값과 실제 값의 차이(잔차)가 [0, −3, −6]입니다. 이 값들로 손실 MSE를 어떻게 구할까요?",
        "For three points, the differences between predictions and actual values (residuals) are [0, −3, −6]. How do you compute the MSE loss?",
      ),
      options: [
        { value: "scalar-summary", label: t("오차를 각각 제곱하고 평균을 낸다", "Square each error and take the mean") },
        { value: "accuracy-label", label: t("맞은 점과 틀린 점의 개수를 센다", "Count correct and incorrect predictions") },
        { value: "parameter-vector", label: t("세 오차를 그대로 새 가중치로 쓴다", "Use the three errors as the new weights") },
      ],
      correctAnswer: optimizationQuestions["loss-role"].correctAnswer,
      correctFeedback: t(
        "오차 −6은 −3보다 두 배 크지만 제곱하면 36과 9로 네 배 차이가 납니다. 이처럼 큰 실수가 평균에 더 큰 영향을 줍니다.",
        "The error −6 has twice the magnitude of −3. Squaring gives 36 and 9, so it contributes four times as much to the average.",
      ),
      incorrectFeedback: t(
        "오차를 각각 제곱하면 0, 9, 36입니다. 평균은 (0+9+36)÷3 = 15입니다. 이 숫자 하나로 예측이 얼마나 빗나갔는지 비교합니다.",
        "Squaring the errors gives 0, 9 and 36. Their mean is (0+9+36)÷3 = 15. That single number lets you compare how far predictions missed.",
      ),
    },
    {
      id: "gradient-direction",
      hints: {
        "add-gradient": t("기울기 −6을 그대로 더하면 첫 값이 작아집니다. 기울기가 음수인 지점에서 첫 값을 조금 줄이면 손실은 어떻게 될까요?", "Adding a negative slope moves the first parameter left. At a slope of −6, what happens to loss if that parameter decreases slightly?"),
        "ignore-gradient": t("현재 두 기울기 중 0인 값이 있나요? 두 값을 그대로 두면 손실은 변할까요?", "Is either slope zero? Can the loss change if you leave both parameters untouched?"),
      },
      hintExample: t(
        "첫 기울기 −6은 첫 값을 조금 키우면 손실이 줄어든다는 뜻입니다. 지금 값이 0이라면 0 + 0.1×(−6)과 0 − 0.1×(−6) 중 어느 쪽이 커지나요?",
        "A slope of −6 means a small increase in the first parameter lowers the loss. Starting at 0, which moves right, 0 + 0.1×(−6) or 0 − 0.1×(−6)?",
      ),
      review: { href: "#gradient", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "02",
      prompt: isKo
        ? <>현재 손실의 기울기가 <MathFormula latex={String.raw`\nabla L(\mathbf{W})=[-6,-4]`} />입니다. 학습률을 η라고 할 때 손실을 줄이려면 W를 어떻게 바꿀까요?</>
        : <>The current gradient is <MathFormula latex={String.raw`\nabla L(\mathbf{W})=[-6,-4]`} />. With learning rate η, how should W change to reduce the loss?</>,
      options: [
        { value: "add-gradient", label: "W ← W + η∇L" },
        { value: "ignore-gradient", label: t("W를 바꾸지 않음", "Leave W unchanged") },
        { value: "subtract-gradient", label: "W ← W − η∇L" },
      ],
      correctAnswer: optimizationQuestions["gradient-direction"].correctAnswer,
      correctFeedback: t(
        "기울기는 손실이 가장 빠르게 커지는 방향입니다. 반대쪽으로 조금 움직이려면 기울기에 학습률 η를 곱한 만큼 뺍니다. 여기서는 두 수가 음수라 둘 다 빼면 커집니다.",
        "The gradient points toward the steepest rise in loss. Subtract a small multiple of it to move downhill. Both entries here are negative, so both parameters increase.",
      ),
      incorrectFeedback: t(
        "기울기는 손실이 가장 빠르게 커지는 방향을 가리킵니다. 학습률이 0.1이면 W에서 0.1×[−6, −4]를 빼므로 두 값은 각각 0.6과 0.4만큼 커집니다.",
        "The gradient points toward the steepest increase in loss. At a learning rate of 0.1, subtracting 0.1×[−6, −4] from W increases its entries by 0.6 and 0.4.",
      ),
    },
    {
      id: "learning-rate",
      hints: {
        "changes-minimum": t("걸음 폭을 바꾸면 그래프 자체도 달라지나요?", "Does the step size reshape the curve?"),
        "always-faster": t("최저점을 지나쳐 반대편에 도착하면요?", "What if the step overshoots the minimum?"),
      },
      hintExample: t(
        "바닥이 0인 골짜기에서 2부터 왼쪽으로 갑니다. 한 칸 가면 1, 다섯 칸 가면 −3입니다. 어느 쪽이 바닥에서 더 먼가요?",
        "Start at 2 with the bottom of the valley at 0. One step left lands at 1 and five steps land at −3. Which is farther from the bottom?",
      ),
      review: { href: "#descent", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "03",
      prompt: t(
        "손실이 줄어드는 쪽으로 출발해도 한 번에 너무 멀리 가면(학습률이 너무 크면) 손실은 어떻게 될 수 있을까요?",
        "What can happen to loss if the step starts downhill but the learning rate makes it too large?",
      ),
      options: [
        { value: "changes-minimum", label: t("손실이 가장 작은 지점이 옮겨 간다", "The minimum itself moves") },
        { value: "overshoot-diverge", label: t("최저점을 오가거나 점점 멀어진다", "Steps may overshoot or diverge") },
        { value: "always-faster", label: t("손실이 항상 더 빨리 0에 도달한다", "Loss always reaches zero faster") },
      ],
      correctAnswer: optimizationQuestions["learning-rate"].correctAnswer,
      correctFeedback: t(
        "손실이 x²이면 x가 0일 때 가장 작습니다. 1에서 한 걸음에 −2까지 가면 손실은 1에서 4로 커집니다. 한 번에 너무 멀리 간 셈입니다.",
        "Suppose the loss is the square of the distance from zero. A step from 1 to −2 raises the loss from 1 to 4. The step went too far.",
      ),
      incorrectFeedback: t(
        "학습률은 한 번에 움직이는 거리를 조절합니다. 너무 멀리 가면 최저점을 지나칠 수 있고, 다음 걸음에서도 반대쪽으로 지나칠 수 있습니다.",
        "The learning rate controls step size. A large step can take you past the minimum, and the next step can carry you back past it in the other direction.",
      ),
    },
    {
      id: "gradient-shape",
      hints: {
        "one-scalar": t("각 가중치에 서로 다른 수정량을 줄 수 있을까요?", "Could each weight receive a different correction?"),
        "same-as-batch": t("표본 수가 달라지면 가중치의 개수도 달라질까요?", "Does batch size change the number of weights?"),
      },
      hintExample: t(
        "b만 살짝 바꾼 결과와 w만 살짝 바꾼 결과를 따로 기록합니다. 각 변화율을 한 칸에 적으면 몇 칸이 필요한가요?",
        "Nudge b alone, then w alone. If you write down one rate of change per parameter, how many slots do you need?",
      ),
      review: { href: "#gradient", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "04",
      prompt: isKo
        ? <>파라미터가 <MathFormula latex={String.raw`\mathbf{W}=[b,w]`} />인 선형 모델에서 <MathFormula latex={String.raw`\nabla L(\mathbf{W})`} />의 성분은 몇 개일까요?</>
        : <>For a linear model with parameters <MathFormula latex={String.raw`\mathbf{W}=[b,w]`} />, what is the shape of <MathFormula latex={String.raw`\nabla L(\mathbf{W})`} />?</>,
      options: [
        { value: "same-as-weights", label: t("b와 w에 하나씩, 총 2개", "Two entries, one for b and one for w") },
        { value: "one-scalar", label: t("손실처럼 숫자 한 개", "One number, like the loss") },
        { value: "same-as-batch", label: t("데이터 세 점에 하나씩, 총 3개", "Three entries, one per data point") },
      ],
      correctAnswer: optimizationQuestions["gradient-shape"].correctAnswer,
      correctFeedback: t(
        "b를 조금 바꿀 때와 w를 조금 바꿀 때 손실의 변화가 다를 수 있습니다. 두 기울기를 W와 같은 순서로 적습니다.",
        "Changing b and changing w can affect loss differently. Record one derivative for each, in the same order as W.",
      ),
      incorrectFeedback: t(
        "손실은 숫자 하나여도 조절할 값은 b와 w 두 개입니다. 각 값을 얼마나 움직일지 정하려면 기울기도 두 개가 필요합니다.",
        "The loss is one number, but there are two parameters to adjust. Each needs its own gradient entry.",
      ),
    },
    {
      id: "sse-mse-scale",
      hints: {
        "multiply-by-batch-size": t("합을 평균으로 바꿀 때 쓰는 연산을 떠올리세요.", "How do you turn a sum into a mean?"),
        "unchanged": t("같은 자료를 두 번 복사하면 합과 평균에 어떤 차이가 생기나요?", "Duplicate the data. What changes in the sum and the mean?"),
      },
      hintExample: t(
        "표본 두 개의 손실 기울기가 각각 2와 6이라면 합은 8입니다. 두 값의 평균은 합의 몇 배인가요?",
        "Suppose two examples contribute slopes of 2 and 6. Their sum is 8. What fraction of that sum is their mean?",
      ),
      review: { href: "#measure", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "05",
      prompt: t(
        "표본 n개의 오차를 제곱해 더한 값이 SSE입니다. 합 대신 평균(MSE)을 쓰면 같은 가중치 W에서 기울기는 어떻게 달라질까요?",
        "SSE adds up the squared errors of n samples. If you use their average (MSE) instead, how does the gradient at the same weights W change?",
      ),
      options: [
        { value: "multiply-by-batch-size", label: t("원래 기울기에 n을 곱한다", "Multiply the original gradient by n") },
        { value: "unchanged", label: t("원래 기울기를 그대로 쓴다", "Keep the original gradient") },
        { value: "divide-by-batch-size", label: t("원래 기울기를 n으로 나눈다", "Divide the original gradient by n") },
      ],
      correctAnswer: optimizationQuestions["sse-mse-scale"].correctAnswer,
      correctFeedback: t(
        "예를 들어 표본이 3개이고 합의 기울기가 12이면 평균의 기울기는 4입니다. 학습률이 같아도 한 걸음의 크기는 3분의 1로 줄어듭니다.",
        "With three samples, a gradient of 12 for the sum becomes 4 for the mean. At the same learning rate, the step is one third as large.",
      ),
      incorrectFeedback: t(
        "표본 수 n은 가중치가 변해도 일정합니다. 손실을 n으로 나누면 손실이 변하는 속도인 기울기도 똑같이 n으로 나뉩니다.",
        "The sample count n stays fixed when the weights change. Dividing the loss by n also divides its rate of change, the gradient, by n.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "READ THE UPDATE",
        title: t("손실과 기울기를 보고 한 번에 얼마나 움직일지 정해 보세요", "Use the loss and gradient to decide how far to step"),
        description: t("다섯 문제와 필수 학습률 복구 실습을 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and the required learning-rate repair lab to complete the chapter."),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("최적화 흐름 확인하기", "Check the optimization loop"),
        completed: t("이해 확인 완료 — 필수 학습률 복구 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required learning-rate repair lab is done."),
        idle: t("다섯 답을 고른 뒤 학습 루프를 확인하세요.", "Choose all five answers, then check the learning loop."),
      }}
    />
  );
}
