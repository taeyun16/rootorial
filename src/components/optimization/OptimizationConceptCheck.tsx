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
      review: { href: "#measure", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "01",
      prompt: t(
        "세 데이터 점의 잔차가 [0, -3, -6]일 때 MSE 손실이 하는 일은 무엇일까요?",
        "When the residuals for three data points are [0, -3, -6], what does MSE loss do?",
      ),
      options: [
        { value: "scalar-summary", label: t("여러 오차를 비교 가능한 스칼라 하나로 요약", "Summarize many errors as one comparable scalar") },
        { value: "accuracy-label", label: t("각 점을 정답/오답으로만 분류", "Mark each point simply correct or incorrect") },
        { value: "parameter-vector", label: t("잔차를 새 파라미터 벡터로 사용", "Use the residuals as a new parameter vector") },
      ],
      correctAnswer: optimizationQuestions["loss-role"].correctAnswer,
      answerLabel: t("정답: 스칼라 손실", "Answer: a scalar loss"),
      correctFeedback: t(
        "맞았습니다. 제곱한 잔차의 평균은 파라미터 후보들을 같은 기준으로 비교할 수 있는 숫자 하나가 됩니다.",
        "Right. The mean of squared residuals becomes one number for comparing parameter candidates on the same scale.",
      ),
      incorrectFeedback: t(
        "MSE는 파라미터도 accuracy도 아닙니다. 잔차 벡터를 제곱·평균해 하나의 연속적인 비용으로 압축합니다.",
        "MSE is neither a parameter nor accuracy. It squares and averages the residual vector into one continuous cost.",
      ),
    },
    {
      id: "gradient-direction",
      hints: {
        "add-gradient": t("기울기가 양수일 때 더하면 손실은 어느 쪽으로 움직일까요?", "With a positive slope, what would adding do to loss?"),
        "ignore-gradient": t("경사의 부호가 바뀌면 이동 방향도 바뀌어야 할까요?", "Should reversing the slope reverse the step?"),
      },
      review: { href: "#gradient", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "02",
      prompt: isKo
        ? <>현재 gradient가 <MathFormula latex={String.raw`\nabla L(\mathbf{W})=[-6,-4]`} />입니다. 손실을 줄이는 기본 업데이트는?</>
        : <>The current gradient is <MathFormula latex={String.raw`\nabla L(\mathbf{W})=[-6,-4]`} />. Which basic update aims to lower loss?</>,
      options: [
        { value: "add-gradient", label: "W ← W + η∇L" },
        { value: "ignore-gradient", label: t("W를 바꾸지 않음", "Leave W unchanged") },
        { value: "subtract-gradient", label: "W ← W − η∇L" },
      ],
      correctAnswer: optimizationQuestions["gradient-direction"].correctAnswer,
      answerLabel: t("정답: gradient를 뺀다", "Answer: subtract the gradient"),
      correctFeedback: t(
        "맞았습니다. gradient는 가장 빠른 증가 방향이므로 음의 방향으로 이동합니다. 음수 성분을 빼면 해당 파라미터는 증가합니다.",
        "Right. The gradient points toward fastest increase, so the update goes in the negative direction. Subtracting a negative component increases that parameter.",
      ),
      incorrectFeedback: t(
        "gradient 자체는 내리막이 아니라 오르막 방향입니다. 학습률을 곱한 gradient를 현재 W에서 빼야 합니다.",
        "The gradient itself points uphill, not downhill. Multiply it by the learning rate and subtract it from W.",
      ),
    },
    {
      id: "learning-rate",
      hints: {
        "changes-minimum": t("걸음 폭을 바꾸면 그래프 자체도 달라지나요?", "Does the step size reshape the curve?"),
        "always-faster": t("최저점을 지나쳐 반대편에 도착하면요?", "What if the step overshoots the minimum?"),
      },
      review: { href: "#descent", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "03",
      prompt: t(
        "업데이트 방향은 맞지만 학습률이 지나치게 크면 loss trace에 어떤 일이 생길 수 있을까요?",
        "If the update direction is correct but the learning rate is too large, what can happen to the loss trace?",
      ),
      options: [
        { value: "changes-minimum", label: t("손실함수의 최솟값 위치가 이동", "Move the location of the loss minimum") },
        { value: "overshoot-diverge", label: t("진동하거나 발산", "Oscillation or divergence") },
        { value: "always-faster", label: t("항상 더 빠르게 0에 도달", "Always reach zero faster") },
      ],
      correctAnswer: optimizationQuestions["learning-rate"].correctAnswer,
      answerLabel: t("정답: overshoot·발산", "Answer: overshoot and divergence"),
      correctFeedback: t(
        "맞았습니다. 학습률은 곡면을 바꾸지 않지만 한 번에 움직이는 거리를 키워 최솟값을 계속 건너뛸 수 있습니다.",
        "Right. The learning rate does not change the surface, but it can make each step large enough to keep crossing the minimum.",
      ),
      incorrectFeedback: t(
        "같은 loss 곡면에서도 보폭이 너무 크면 이전보다 높은 곳에 도착할 수 있습니다. 큰 값이 항상 빠른 것은 아닙니다.",
        "On the same loss surface, an oversized step can land higher than before. Larger is not always faster.",
      ),
    },
    {
      id: "gradient-shape",
      hints: {
        "one-scalar": t("각 가중치에 서로 다른 수정량을 줄 수 있을까요?", "Could each weight receive a different correction?"),
        "same-as-batch": t("표본 수가 달라지면 가중치의 개수도 달라질까요?", "Does batch size change the number of weights?"),
      },
      review: { href: "#gradient", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "04",
      prompt: isKo
        ? <>파라미터가 <MathFormula latex={String.raw`\mathbf{W}=[b,w]`} />인 선형 모델에서 <MathFormula latex={String.raw`\nabla L(\mathbf{W})`} />의 shape는?</>
        : <>For a linear model with parameters <MathFormula latex={String.raw`\mathbf{W}=[b,w]`} />, what is the shape of <MathFormula latex={String.raw`\nabla L(\mathbf{W})`} />?</>,
      options: [
        { value: "same-as-weights", label: t("W와 같은 2성분 벡터", "A two-component vector matching W") },
        { value: "one-scalar", label: t("loss와 같은 스칼라 하나", "One scalar like the loss") },
        { value: "same-as-batch", label: t("데이터 점 수와 같은 3성분 벡터", "A three-component vector matching the data points") },
      ],
      correctAnswer: optimizationQuestions["gradient-shape"].correctAnswer,
      answerLabel: t("정답: W와 같은 shape", "Answer: the same shape as W"),
      correctFeedback: t(
        "맞았습니다. bias와 slope마다 편미분 하나가 필요하므로 gradient는 W와 같은 두 성분을 가집니다.",
        "Right. Bias and slope each need one partial derivative, so the gradient has the same two components as W.",
      ),
      incorrectFeedback: t(
        "loss는 스칼라이지만 각 파라미터를 얼마나 움직일지는 따로 필요합니다. 따라서 gradient shape는 파라미터 shape와 같습니다.",
        "Loss is a scalar, but each parameter needs its own movement signal. The gradient therefore matches the parameter shape.",
      ),
    },
    {
      id: "sse-mse-scale",
      hints: {
        "multiply-by-batch-size": t("합을 평균으로 바꿀 때 쓰는 연산을 떠올리세요.", "How do you turn a sum into a mean?"),
        "unchanged": t("같은 자료를 두 번 복사하면 합과 평균에 어떤 차이가 생기나요?", "Duplicate the data. What changes in the sum and the mean?"),
      },
      review: { href: "#measure", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "05",
      prompt: t(
        "표본 n개의 squared error를 더한 SSE에서 평균을 낸 MSE로 바꾸면 같은 W에서 gradient는 어떻게 달라질까요?",
        "When a sum of squared errors over n samples is changed from SSE to its mean, MSE, how does the gradient at the same W change?",
      ),
      options: [
        { value: "multiply-by-batch-size", label: t("SSE gradient에 표본 수 n을 곱한다", "Multiply the SSE gradient by the sample count n") },
        { value: "unchanged", label: t("최솟값이 같으므로 gradient도 그대로다", "It stays unchanged because the minimum is the same") },
        { value: "divide-by-batch-size", label: t("SSE gradient를 표본 수 n으로 나눈다", "Divide the SSE gradient by the sample count n") },
      ],
      correctAnswer: optimizationQuestions["sse-mse-scale"].correctAnswer,
      answerLabel: t("정답: n으로 나눈다", "Answer: divide by n"),
      correctFeedback: t(
        "맞았습니다. MSE = SSE / n이므로 gradient도 같은 1/n 배율을 받습니다. 최솟값 위치는 같지만 update 보폭은 달라집니다.",
        "Right. Because MSE = SSE / n, its gradient receives the same 1/n factor. The minimum stays put, but the update step scale changes.",
      ),
      incorrectFeedback: t(
        "평균은 loss 전체에 1/n을 곱합니다. 미분해도 그 상수는 남으므로 MSE gradient는 SSE gradient의 1/n입니다.",
        "Taking a mean multiplies the entire loss by 1/n. That constant survives differentiation, so the MSE gradient is 1/n of the SSE gradient.",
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
        title: t("손실·gradient·학습률을 하나의 학습 루프로 연결하세요", "Connect loss, gradient, and learning rate into one learning loop"),
        description: t("다섯 문제와 필수 학습률 복구 실습을 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and the required learning-rate repair lab to complete the chapter."),
        correct: t("학습 흐름을 정확히 읽었습니다", "You read the training loop correctly"),
        incorrect: t("업데이트 근거를 다시 확인하세요", "Check the update again"),
        checkAnswers: t("최적화 흐름 확인하기", "Check the optimization loop"),
        completed: t("이해 확인 완료 — 필수 학습률 복구 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required learning-rate repair lab is done."),
        retry: t("아직 섞인 역할이 있습니다. loss는 값, gradient는 방향, η는 보폭입니다.", "Some roles are still mixed up: loss is a value, the gradient gives direction, and η sets step size."),
        idle: t("다섯 답을 고른 뒤 학습 루프를 확인하세요.", "Choose all five answers, then check the learning loop."),
      }}
    />
  );
}
