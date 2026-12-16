import { trainingQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { MathFormula } from "../MathFormula";

type QuestionId = keyof typeof trainingQuestions;

export function TrainingConceptCheck({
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
      id: "epoch-update-count",
      hints: {
        "one-update-per-epoch": t("한 묶음이 끝날 때마다 무엇이 바뀌나요?", "What changes after each batch?"),
        "floor-drop-tail": t("마지막 한 개도 학습에 쓰는지 살펴보세요.", "Is the last single example used?"),
      },
      hintExample: t(
        "표본을 1번부터 7번까지 적고 (1, 2), (3, 4)처럼 둘씩 묶으세요. 남은 표본도 쓸 때 마지막 묶음에는 몇 개가 있나요?",
        "Number the examples 1 to 7 and group them as (1, 2), (3, 4) and so on. If you use every example, how many are in the last group?",
      ),
      review: { href: "#batch-logits", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "표본 7개를 두 개씩 묶어 한 바퀴(epoch) 학습합니다. 마지막 묶음도 버리지 않고 매 묶음마다 optimizer.step()을 호출하면 총 몇 번 호출하고 마지막 묶음은 몇 개인가요?",
        "Process seven samples in batches of two for one epoch. Keep the incomplete batch and call optimizer.step() once per batch. How many calls are there and how many samples are in the last batch?",
      ),
      options: [
        { value: "one-update-per-epoch", label: t("1번 갱신 · 마지막 묶음 7개", "1 update · tail 7") },
        { value: "floor-drop-tail", label: t("3번 갱신 · 남은 표본 버림", "3 updates · tail dropped") },
        { value: "ceil-samples-over-batch", label: t("4번 갱신 · 마지막 묶음 1개", "4 updates · tail 1") },
      ],
      correctAnswer: trainingQuestions["epoch-update-count"].correctAnswer,
      correctFeedback: t(
        "한 바퀴는 표본 7개를 모두 읽는 단위입니다. 가중치는 묶음이 끝날 때마다 바뀌므로 2개씩 세 번, 남은 1개로 한 번 더 바뀝니다.",
        "One pass covers all seven samples. Each batch triggers an update, so three pairs and the last single sample give four updates.",
      ),
      incorrectFeedback: t(
        "표본을 순서대로 묶으면 (1, 2), (3, 4), (5, 6), (7)입니다. 마지막 7번도 혼자 한 묶음이므로 가중치를 총 네 번 바꿉니다.",
        "Group the samples as (1, 2), (3, 4), (5, 6), (7). Sample 7 gets its own batch, so the weights change four times.",
      ),
    },
    {
      id: "softmax-axis",
      hints: {
        "whole-batch-global": t("다른 표본 하나를 바꾸면 내 확률이 달라져야 할까요?", "Should another example change your probabilities?"),
        "samples-down-each-column": t("세로로 내려가면 같은 표본 안에 머물까요?", "Does going down a column stay within one example?"),
      },
      hintExample: t(
        "사진 두 장에 각각 고양이, 개, 새 점수가 있습니다. 첫 사진의 세 확률을 더할 때 둘째 사진의 점수도 필요한가요?",
        "Two photos each have scores for cat, dog and bird. When making the three probabilities for photo one sum to 1, do you need any scores from photo two?",
      ),
      review: { href: "#softmax-ce", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: isKo
        ? <>표본 B개에 각각 후보 K개의 점수(logits)가 있어 표의 모양은 <MathFormula latex={String.raw`[B,K]`} />입니다. 표본마다 후보 확률의 합이 1이 되려면 어느 축에 소프트맥스를 적용할까요?</>
        : <>A table of scores (logits) for B samples and K classes has shape <MathFormula latex={String.raw`[B,K]`} />. Which softmax axis makes the class probabilities sum to one for each sample?</>,
      options: [
        { value: "whole-batch-global", label: t("표 전체의 B × K개 점수", "All B × K scores in the table") },
        { value: "classes-within-each-row", label: t("한 행의 K개 후보", "The K classes within each row") },
        { value: "samples-down-each-column", label: t("한 열의 표본 B개", "The B samples down each column") },
      ],
      correctAnswer: trainingQuestions["softmax-axis"].correctAnswer,
      correctFeedback: t(
        "한 표본의 후보가 셋이면 확률을 0.2, 0.3, 0.5처럼 나눌 수 있습니다. 다음 표본도 자기 후보끼리 따로 계산해 합이 1이 됩니다.",
        "Three classes for one sample might get 0.2, 0.3 and 0.5. The next sample gets its own probabilities that also sum to one.",
      ),
      incorrectFeedback: t(
        "한 행에 한 표본의 후보 K개가 모여 있습니다. 열을 따라 계산하면 서로 다른 표본끼리 확률을 나누게 됩니다.",
        "Each row contains the K choices for one sample. Going down a column would distribute probability across different samples.",
      ),
    },
    {
      id: "fused-cross-entropy",
      hints: {
        "probabilities-argmax-sum": t("가장 큰 점수만 남기면 정답에 준 확률을 복원할 수 있나요?", "Can the winning index recover the true class probability?"),
        "thresholded-classes": t("0과 1로 자르기 전에 있던 확신의 크기는 어디에 남나요?", "Where would thresholding preserve confidence?"),
      },
      hintExample: t(
        "점수 [3, 1]과 [9, 1]에서 가장 큰 값의 위치는 같습니다. 손실 함수가 두 예측의 확신 차이를 계산하려면 어떤 정보를 남겨야 할까요?",
        "The highest score sits in the same place in [3, 1] and [9, 1]. What must you keep so the loss function can tell how confident each prediction was?",
      ),
      review: { href: "#softmax-ce", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "이 실습의 CrossEntropyLoss는 내부에서 log-softmax를 계산합니다. 표본마다 정답이 하나일 때, 묶음의 평균 손실을 구하는 입력과 계산 방법은 무엇인가요?",
        "In this lab CrossEntropyLoss computes log-softmax internally. With one correct class per sample, which inputs and calculation give the mean loss for the batch?",
      ),
      options: [
        { value: "probabilities-argmax-sum", label: t("확률 · 예측한 번호 · 손실의 합", "Probabilities · predicted class · total loss") },
        { value: "raw-logits-true-label-mean", label: t("원래 점수 · 정답 번호 · 손실의 평균", "Raw scores · true class · mean loss") },
        { value: "thresholded-classes", label: t("기준값으로 분류한 결과만 사용", "Use only the decisions made by applying a threshold") },
      ],
      correctAnswer: trainingQuestions["fused-cross-entropy"].correctAnswer,
      correctFeedback: t(
        "함수가 점수를 로그 확률로 바꾸므로 원래 점수를 넣습니다. 정답 번호로 각 행에서 읽을 칸을 고릅니다. 두 행의 손실이 1과 3이면 묶음의 손실은 2입니다.",
        "The function converts raw scores to log probabilities. The true class picks the entry to read in each row. If two rows have losses of 1 and 3, the batch loss is 2.",
      ),
      incorrectFeedback: t(
        "함수가 점수(logits)를 로그 확률로 바꿉니다. 각 표본의 정답 번호에 해당하는 로그 확률에 마이너스를 붙이고, 이렇게 구한 손실을 평균 냅니다.",
        "The function converts raw scores to log probabilities. For each sample, negate the log probability at its true class ID. Average those losses across the batch.",
      ),
    },
    {
      id: "checkpoint-choice",
      hints: {
        "last-epoch-always": t("마지막보다 앞선 시점에 검증 손실이 더 작다면요?", "What if validation loss was lower earlier?"),
        "minimum-training-loss": t("배운 예시를 기억하는 능력과 새 예시의 성능을 구분하세요.", "Distinguish memorization from performance on unseen examples."),
      },
      hintExample: t(
        "처음 보는 문제를 얼마나 잘 푸는지 보려면 학습에 쓰지 않은 점수표를 보세요. 그 표에서 0.58, 0.37, 0.41의 흐름이 어디서 바뀌나요?",
        "To judge performance on unseen examples, use the scores from data held out of training. Where does the trend reverse in 0.58, 0.37, 0.41?",
      ),
      review: { href: "#generalization", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "학습을 다섯 바퀴 돌았습니다. 학습용 데이터의 손실은 0.82 → 0.55 → 0.31 → 0.18 → 0.12, 따로 둔 검증용 데이터의 손실은 0.86 → 0.58 → 0.37 → 0.41 → 0.53입니다. 새 데이터에 쓸 모델로 몇 번째 바퀴의 저장본을 고를까요?",
        "After each of five passes, training loss is 0.82 → 0.55 → 0.31 → 0.18 → 0.12. Loss on a separate validation set is 0.86 → 0.58 → 0.37 → 0.41 → 0.53. Which saved model would you choose for new data?",
      ),
      options: [
        { value: "last-epoch-always", label: t("항상 마지막에 저장한 모델", "always the final epoch") },
        { value: "minimum-training-loss", label: t("5번째 · 학습 손실 최저", "epoch 5 · training minimum") },
        { value: "minimum-validation-loss", label: t("3번째 · 검증 손실 최저", "epoch 3 · validation low") },
      ],
      correctAnswer: trainingQuestions["checkpoint-choice"].correctAnswer,
      correctFeedback: t(
        "3번째 이후에도 학습 손실은 줄지만 검증 손실은 0.37에서 0.41, 0.53으로 커집니다. 익숙한 표본에서만 더 잘 맞히는 과적합의 징후입니다.",
        "After pass three, training loss falls while validation loss rises from 0.37 to 0.41 and then 0.53. Doing better on familiar samples while doing worse on held-out ones suggests overfitting.",
      ),
      incorrectFeedback: t(
        "3번째에 검증 손실이 0.37로 가장 작습니다. 그 뒤에는 학습 손실이 계속 줄어도 검증 손실은 0.41, 0.53으로 커지므로 3번째에 저장한 모델을 고릅니다.",
        "Validation loss is lowest at epoch 3 (0.37). It rises to 0.41 and 0.53 even as training loss keeps falling, so keep the model saved at epoch 3.",
      ),
    },
    {
      id: "dropout-mode",
      hints: {
        "off-in-both": t("학습 중 일부 연결의 출력을 가리는 목적은 무엇인가요?", "Why mask activations during training?"),
        "random-in-both": t("같은 입력을 두 번 평가할 때 결과가 달라져도 될까요?", "Should repeated evaluations of one input vary?"),
      },
      hintExample: t(
        "값 4를 절반의 확률로 0으로 만듭니다. 두 경우의 평균을 4로 유지하려면 살아남을 때 얼마여야 할까요? 평가 때도 추첨이 필요할까요?",
        "A value of 4 is set to 0 half the time. What value should it take when kept so the average stays 4? Do you need a random draw during evaluation?",
      ),
      review: { href: "#generalization", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "학습 중 확률 p로 일부 출력을 끄는 드롭아웃을 씁니다. 출력의 평균을 유지하고 같은 입력을 평가할 때 매번 같은 결과를 얻으려면 어떻게 해야 할까요?",
        "Which mode combination lets inverted dropout preserve expected activations while keeping validation deterministic?",
      ),
      options: [
        { value: "train-random-eval-off", label: t("학습 때 남은 값만 1−p로 나누고 평가 때는 그대로 쓴다", "Scale survivors by 1/(1−p) only in training. Keep all values at evaluation.") },
        { value: "off-in-both", label: t("학습과 평가 모두 아무것도 끄지 않고 원래 값을 쓴다", "Keep every value unchanged during both training and evaluation") },
        { value: "random-in-both", label: t("학습과 평가 모두 일부를 끄고 남은 값을 1−p로 나눈다", "Randomly drop values and scale survivors by 1/(1−p) in training and evaluation") },
      ],
      correctAnswer: trainingQuestions["dropout-mode"].correctAnswer,
      correctFeedback: t(
        "값이 남을 확률은 1−p입니다. 남긴 값을 그 확률로 나누면 여러 번 반복했을 때 평균이 원래 값과 같습니다. 평가할 때는 모든 값을 그대로 통과시킵니다.",
        "A value survives with probability 1−p. Dividing the survivors by that probability restores the original value on average over many trials. During evaluation all values pass through unchanged.",
      ),
      incorrectFeedback: t(
        "학습 때 절반을 무작위로 끈다면 남긴 값은 두 배로 키웁니다. 예를 들어 4는 0 또는 8이 되어 평균은 4입니다. 평가 때는 무작위로 끄거나 키우지 않아 매번 4가 나옵니다.",
        "If training drops half the values on average, double the ones kept. A 4 becomes either 0 or 8, averaging 4. During evaluation, skip both operations so it stays 4 every time.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "READ THE TRAINING LOOP",
        title: t("한 묶음을 학습하고 어느 시점의 모델을 남길지 결정해 보세요", "Train a batch and choose which model to keep"),
        description: t(
          "다섯 문제와 필수 mini-batch 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required mini-batch lab to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("훈련 루프 확인하기", "Check the training loop"),
        completed: t("이해 확인 완료 — 필수 mini-batch 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required mini-batch lab is done."),
        idle: t("다섯 답을 고른 뒤 훈련 루프를 확인하세요.", "Choose all five answers, then check the training loop."),
      }}
    />
  );
}
