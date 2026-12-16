import { miniTransformerQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";

type QuestionId = keyof typeof miniTransformerQuestions;

export function MiniTransformerConceptCheck({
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
      id: "shifted-target",
      hints: {
        "row-copies-current-token": t("입력을 그대로 맞히면 새로운 단어를 배울까요?", "Would copying teach the next word?"),
        "final-row-predicts-first-token": t("문장 끝에 붙이는 종료 기호를 찾아보세요.", "Find the end marker appended to the sentence."),
      },
      hintExample: t(
        "‘시작 → the → cat → 끝’을 적고 각 칸에서 오른쪽으로 화살표를 그리세요. ‘the’에서 출발한 화살표가 가리키는 단어는 무엇인가요?",
        "Write “start → the → cat → end”. Draw an arrow one step right from each input. Which word does the arrow from “the” point to?",
      ),
      review: { href: "#shift", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "학습할 때는 실제 문장의 토큰을 순서대로 입력합니다(teacher forcing). 각 행에서 무엇을 예측하도록 정답을 짝지어야 할까요?",
        "During training you feed in the tokens of the actual sentence in order (teacher forcing). Which target should each row learn to predict?",
      ),
      options: [
        { value: "row-copies-current-token", label: t("지금 읽고 있는 토큰", "The token in the current row") },
        { value: "final-row-predicts-first-token", label: t("마지막 행에서는 맨 처음 토큰", "The first token as the target of the last row") },
        { value: "prefix-row-predicts-following-token", label: t("바로 다음 토큰", "The next token") },
      ],
      correctAnswer: miniTransformerQuestions["shifted-target"].correctAnswer,
      correctFeedback: t(
        "‘the cat sat’을 학습할 때 the 행의 정답은 cat, cat 행의 정답은 sat입니다. 이렇게 정답을 한 칸씩 옮기면 같은 문장에서 여러 번 다음 단어를 예측해 볼 수 있습니다.",
        "In “the cat sat”, the row for “the” predicts “cat”, and the row for “cat” predicts “sat”. Shifting targets by one produces several next-word examples from one sentence.",
      ),
      incorrectFeedback: t(
        "현재 행까지 읽은 내용으로 다음 토큰을 맞힙니다. 문장 시작 표시(BOS) 다음에는 첫 단어를, 문장 마지막 토큰 다음에는 끝 표시(EOS)를 예측합니다.",
        "Each row reads through its own position and predicts what follows. The start marker (BOS) predicts the first word. The last token predicts the end marker (EOS).",
      ),
    },
    {
      id: "lm-head-boundary",
      hints: {
        "block-output-is-probability": t("블록의 출력 한 행과 후보 단어 목록을 나란히 놓으세요. 후보마다 대응하는 칸이 이미 있나요?", "Compare one block output row with the list of candidate tokens. Is there already one slot per candidate?"),
        "tokenizer-creates-logits": t("번호로 바꾸는 시점과 점수를 만드는 시점을 비교하세요.", "Separate token lookup from scoring."),
      },
      hintExample: t(
        "이 실습에서 블록이 건네는 한 행에는 숫자 4개가 있고 후보는 8개입니다. 후보마다 점수 하나를 적으려면 어느 단계에서 한 행의 폭이 바뀌어야 할까요?",
        "In this lab a block returns four numbers per row and there are eight candidates. Which step changes the row width so each candidate gets a score?",
      ),
      review: { href: "#forward", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "디코더 블록이 토큰 T개에 대해 각각 숫자 d_model개를 내보냅니다. 이 표 [T,d_model]을 후보 V개에 대한 점수 표 [T,V]로 바꾸는 부분은 어디일까요?",
        "A decoder block returns d_model numbers for each of T tokens. Which part turns this table [T,d_model] into scores [T,V] for V vocabulary choices?",
      ),
      options: [
        { value: "block-output-is-probability", label: t("블록이 바로 후보별 확률을 내놓는다", "The block already returns probabilities for the candidates") },
        { value: "final-norm-then-vocabulary-projection", label: t("마지막 정규화 뒤에 출력층이 후보별 점수를 만든다", "The output layer scores candidates after the final normalization") },
        { value: "tokenizer-creates-logits", label: t("단어를 번호로 바꿀 때 후보별 점수도 만든다", "The tokenizer scores candidates while assigning token IDs") },
      ],
      correctAnswer: miniTransformerQuestions["lm-head-boundary"].correctAnswer,
      correctFeedback: t(
        "마지막 출력층을 언어 모델 헤드(LM head)라고 합니다. 각 행의 숫자를 이용해 후보마다 점수 하나를 만듭니다. 행은 T개 그대로이고 열은 후보 수 V개가 됩니다.",
        "The output layer, called the language model head, uses each row to compute one score per candidate. The T rows stay in place and the number of columns becomes V.",
      ),
      incorrectFeedback: t(
        "블록이 준 네 수를 마지막으로 정규화해도 폭은 4입니다. LM 헤드의 어휘 투영이 이 네 수로 후보별 점수 8개를 만듭니다. 이 점수에 소프트맥스를 적용해야 확률이 됩니다.",
        "Final normalization keeps the block’s four entries per row. The LM head’s vocabulary projection turns them into eight candidate scores. Softmax then converts the scores to probabilities.",
      ),
    },
    {
      id: "softmax-loss-axis",
      hints: {
        "token-axis-per-vocabulary-column": t("한 위치에서 고를 수 있는 후보가 어느 축에 있나요?", "Which axis holds the alternatives at one position?"),
        "single-global-softmax": t("한 행을 바꿀 때 다른 위치의 확률도 바뀌어야 할까요?", "Should changing one row alter other positions’ probabilities?"),
      },
      hintExample: t(
        "‘the’ 다음에는 cat, ‘the cat’ 다음에는 sat이 정답이라고 합시다. cat의 확률과 sat의 확률은 같은 후보 목록에서 읽어야 할까요, 서로 다른 두 행에서 읽어야 할까요?",
        "Suppose “the” should predict cat and “the cat” should predict sat. Should you read those two probabilities from a single distribution or from two different rows?",
      ),
      review: { href: "#loss", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "점수 표 [T,V]의 행은 토큰 위치, 열은 다음 토큰 후보입니다. 소프트맥스로 확률을 구하고 교차 엔트로피로 손실을 계산하는 방법은 무엇일까요?",
        "The score table [T,V] has one row per position and one column per candidate token. How do you compute probabilities with softmax and loss with cross-entropy?",
      ),
      options: [
        { value: "vocabulary-axis-per-token-row", label: t("각 행에서 후보끼리 확률을 나누고 정답의 확률로 손실을 구한다", "Normalize candidates within each row and use the target probability for loss") },
        { value: "token-axis-per-vocabulary-column", label: t("각 열에서 위치끼리 확률을 나누고 가장 큰 값으로 손실을 구한다", "Normalize positions within each column and use the largest probability for loss") },
        { value: "single-global-softmax", label: t("표 전체의 확률 합을 1로 맞추고 정답 칸을 읽는다", "Normalize the whole table to a sum of one and read the target cells") },
      ],
      correctAnswer: miniTransformerQuestions["softmax-loss-axis"].correctAnswer,
      correctFeedback: t(
        "정답에 0.9를 준 행은 0.1을 준 행보다 손실이 작습니다. 정답의 확률 p에 −ln(p)를 적용하면 각각 약 0.11과 2.30입니다. 이 실습은 각 행의 손실을 평균 냅니다.",
        "Giving the target probability 0.9 costs less than giving it 0.1. Applying −ln(p) gives about 0.11 and 2.30 respectively. This exercise averages the losses over the rows.",
      ),
      incorrectFeedback: t(
        "각 행에서 후보 단어들의 확률 합이 1이 되게 합니다. 첫 행에서 cat의 확률, 둘째 행에서 sat의 확률을 읽고 각각에 −ln을 적용하면 각 행의 손실이 됩니다.",
        "Make the candidate probabilities sum to 1 within each row. Read the probability of cat in the first row and sat in the second. Taking the negative natural log of each gives that row’s loss.",
      ),
    },
    {
      id: "head-update",
      hints: {
        "add-loss-gradient-to-head": t("기울기가 가리키는 쪽으로 가면 손실은 어떻게 되나요?", "What happens to loss along its gradient?"),
        "replace-hidden-state-with-label": t("예측할 때 정답 번호를 입력으로 쓸 수 있나요?", "Would the target ID be available during generation?"),
      },
      hintExample: t(
        "가중치가 1이고 기울기가 +2입니다. 조금 키우면 손실이 늘어납니다. 학습률 0.1로 0.2만큼 움직일 때 1.2와 0.8 중 어느 쪽을 시험할까요?",
        "A weight of 1 has a slope of +2, so a small increase raises loss. At a learning rate of 0.1, the step size is 0.2. Would you try 1.2 or 0.8?",
      ),
      review: { href: "#loss", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "다음 토큰의 점수를 만드는 출력층(LM head)을 한 번 학습합니다. 이 실습에서 가중치는 손실의 기울기를 기준으로 어느 방향으로 움직일까요?",
        "Train the output layer that scores the next token (the LM head) for one step. Which way do its weights move relative to the loss gradient in this exercise?",
      ),
      options: [
        { value: "add-loss-gradient-to-head", label: t("가중치에 기울기를 그대로 더한다", "Add the gradient to the weight") },
        { value: "subtract-loss-gradient-from-head", label: t("기울기에 학습률을 곱해 가중치에서 뺀다", "Subtract the gradient times the learning rate from the weight") },
        { value: "replace-hidden-state-with-label", label: t("블록이 내놓은 숫자를 정답 번호로 바꾼다", "Replace the block’s output with the correct token ID") },
      ],
      correctAnswer: miniTransformerQuestions["head-update"].correctAnswer,
      correctFeedback: t(
        "기울기가 양수이면 가중치를 줄이고 음수이면 늘립니다. 이 실습은 블록의 출력을 고정한 채 출력층만 한 번 바꾸고 같은 입력에서 손실을 다시 확인합니다.",
        "With a positive gradient the weight decreases. With a negative gradient it increases. This exercise keeps the block output fixed and checks the loss again after one output-layer update.",
      ),
      incorrectFeedback: t(
        "기울기에 학습률을 곱한 값을 현재 가중치에서 뺍니다. 예제에서는 1 − 0.1×2 = 0.8입니다. 이 실습에서는 단어 점수를 만드는 층의 가중치와 편향만 바꿉니다.",
        "Subtract the gradient times the learning rate from the current weight. Here 1 − 0.1×2 = 0.8. This lab updates only the weights and biases of the layer that produces token scores.",
      ),
    },
    {
      id: "autoregressive-loop",
      hints: {
        "predict-all-future-tokens-once": t("방금 고른 토큰은 어느 단계부터 입력이 되나요?", "When does a newly chosen token become input?"),
        "remove-prefix-after-each-token": t("앞부분을 지우면 무엇을 문맥으로 쓸 수 있을까요?", "What context remains after deleting the prefix?"),
      },
      hintExample: t(
        "‘the’ 뒤에 cat을 골랐습니다. 다음 예측이 두 단어를 모두 참고하려면 어떤 문장을 다시 넣어야 할까요? 끝 표시를 골랐다면요?",
        "After “the” you pick cat. What should you feed back so the next prediction can use both words? What if you picked the end marker instead?",
      ),
      review: { href: "#decode", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "매번 가장 높은 점수를 받은 토큰 하나를 고릅니다(greedy 방식). 문장을 이어 쓰려면 어떤 순서로 계산을 반복할까요?",
        "At each step, choose the highest-scoring token (greedy decoding). Which sequence of steps will extend the sentence?",
      ),
      options: [
        { value: "append-recompute-stop-on-eos-or-limit", label: t("마지막 행에서 골라 붙이고 다시 계산한다", "Pick from the last row, append, run again") },
        { value: "predict-all-future-tokens-once", label: t("한 번 계산해 앞으로 나올 모든 토큰을 정한다", "Choose all future tokens in a single pass") },
        { value: "remove-prefix-after-each-token", label: t("토큰을 하나 고를 때마다 이전 문장을 버린다", "Discard the earlier words after each choice") },
      ],
      correctAnswer: miniTransformerQuestions["autoregressive-loop"].correctAnswer,
      correctFeedback: t(
        "새로 붙인 토큰이 다음 계산의 마지막 행이 됩니다. 이 실습에서는 이전 계산 결과를 저장해 재사용하지 않으므로 새 토큰까지 포함한 전체 문장을 다시 계산합니다.",
        "The appended token becomes the last row of the next input. This exercise does not cache earlier results, so each step runs the entire sequence again, including the new token.",
      ),
      incorrectFeedback: t(
        "마지막 행에서 점수가 가장 높은 토큰을 골라 붙입니다. ‘the’ 뒤에 cat을 붙였다면 ‘the cat’으로 다시 계산합니다. 끝 표시(EOS)가 나오거나 정한 개수에 도달하면 멈춥니다.",
        "Append the highest-scoring token in the last row. After adding cat to “the”, run the model on “the cat”. Stop at the end marker (EOS) or the token limit.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "ASSEMBLE THE COMPLETE NEXT-TOKEN PATH",
        title: t("다음 토큰을 예측하고 문장에 이어 붙이는 과정을 따라가세요", "Follow the steps that predict and append a token"),
        description: t("다섯 문제와 핵심 과제 세 개를 모두 마쳐야 마지막 챕터를 완료할 수 있습니다.", "Finish all five questions and the three core challenges to complete the final chapter."),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("Mini Transformer 규칙 확인하기", "Check the Mini Transformer rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        idle: t("다섯 답을 고른 뒤 전체 모델을 확인하세요.", "Choose all five answers, then check the complete model."),
      }}
    />
  );
}
