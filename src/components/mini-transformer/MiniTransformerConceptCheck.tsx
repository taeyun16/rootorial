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
      review: { href: "#shift", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "teacher forcing에서 prefix의 각 token 행이 예측해야 하는 target은 무엇일까요?",
        "Under teacher forcing, which target should a prefix token row predict?",
      ),
      options: [
        { value: "row-copies-current-token", label: t("현재 입력 token을 그대로 복사한다", "copy the current input token") },
        { value: "final-row-predicts-first-token", label: t("마지막 행이 첫 token을 예측한다", "make the final row predict the first token") },
        { value: "prefix-row-predicts-following-token", label: t("바로 다음 토큰", "The next token") },
      ],
      correctAnswer: miniTransformerQuestions["shifted-target"].correctAnswer,
      answerLabel: t("정답: 입력과 target을 한 칸 shift", "Answer: shift inputs and targets by one"),
      correctFeedback: t(
        "맞았습니다. 실행 예시에서 [BOS, the, cat, sat, .]의 각 행은 [the, cat, sat, ., EOS]를 예측하고, 미래 target은 입력으로 새어 들어가지 않습니다.",
        "Right. Each row of the executable example [BOS, the, cat, sat, .] predicts [the, cat, sat, ., EOS] without leaking the future target into its input.",
      ),
      incorrectFeedback: t(
        "지금 token을 그대로 맞히는 분류가 아닙니다. 행 t는 앞부분 x≤t만 읽고 token t+1에 대한 loss를 만듭니다.",
        "This is not current-token copying. Row t reads only the causal prefix x at or before t and produces loss for token t+1.",
      ),
    },
    {
      id: "lm-head-boundary",
      hints: {
        "block-output-is-probability": t("각 행의 합이 1인지 확인하세요.", "Do the row values already sum to one?"),
        "tokenizer-creates-logits": t("번호로 바꾸는 시점과 점수를 만드는 시점을 비교하세요.", "Separate token lookup from scoring."),
      },
      review: { href: "#forward", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "decoder block 하나의 [T,d_model] state를 [T,V] vocab logits로 바꾸는 곳은?",
        "What turns one decoder block's [T,d_model] state into [T,V] vocabulary logits?",
      ),
      options: [
        { value: "block-output-is-probability", label: t("block 출력이 이미 vocab 확률이다", "the block output is already a vocabulary probability") },
        { value: "final-norm-then-vocabulary-projection", label: t("최종 정규화 후 어휘 투영", "Final normalization, then vocabulary projection") },
        { value: "tokenizer-creates-logits", label: t("tokenizer가 token ID와 함께 logits를 만든다", "the tokenizer creates logits together with token IDs") },
      ],
      correctAnswer: miniTransformerQuestions["lm-head-boundary"].correctAnswer,
      answerLabel: t("정답: final LN → vocab projection", "Answer: final LN, then vocabulary projection"),
      correctFeedback: t(
        "맞았습니다. block은 hidden state의 shape를 유지하고, LM head가 행마다 vocab 크기의 logit vector로 projection합니다.",
        "Right. The block preserves hidden state; the LM head projects each row to a vocabulary-sized logit vector.",
      ),
      incorrectFeedback: t(
        "token ID, hidden feature, logit, 확률을 서로 다른 표현으로 나눠 따라가 보세요. vocab 크기만 한 폭은 LM head에서 처음 나타납니다.",
        "Track token IDs, hidden features, logits, and probabilities as distinct representations. Vocabulary width first appears at the LM head.",
      ),
    },
    {
      id: "softmax-loss-axis",
      hints: {
        "token-axis-per-vocabulary-column": t("한 위치에서 고를 수 있는 후보가 어느 축에 있나요?", "Which axis holds the alternatives at one position?"),
        "single-global-softmax": t("한 행을 바꿀 때 다른 위치의 확률도 바뀌어야 할까요?", "Should changing one row alter other positions’ probabilities?"),
      },
      review: { href: "#loss", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "logits shape가 [T,V]일 때 다음 token의 Softmax와 cross entropy는 어떻게 계산할까요?",
        "For logits shaped [T,V], how should next-token softmax and cross entropy be computed?",
      ),
      options: [
        { value: "vocabulary-axis-per-token-row", label: t("각 행의 어휘 축", "The vocabulary axis of each row") },
        { value: "token-axis-per-vocabulary-column", label: t("vocab 열마다 token T개를 경쟁시킨다", "make T tokens compete within each vocabulary column") },
        { value: "single-global-softmax", label: t("[T,V] 전체를 하나의 Softmax로 묶는다", "apply one softmax over all of [T,V]") },
      ],
      correctAnswer: miniTransformerQuestions["softmax-loss-axis"].correctAnswer,
      answerLabel: t("정답: 행마다 vocab 축으로 Softmax", "Answer: vocabulary softmax per row"),
      correctFeedback: t(
        "맞았습니다. prefix마다 다음 token 후보 V개의 확률 합이 1이고, 한 칸 민 target의 -log p를 행에 걸쳐 평균합니다.",
        "Right. Each prefix has V next-token probabilities summing to one, and loss averages negative log probability for shifted targets across rows.",
      ),
      incorrectFeedback: t(
        "시점 행끼리 경쟁시키면 서로 다른 prefix의 예측이 섞입니다. 행마다 그 안에서 최댓값을 빼고 vocab 축으로 Softmax를 계산하세요.",
        "Competing across time mixes predictions from different prefixes. Subtract the row maximum and compute softmax over the vocabulary axis within each row.",
      ),
    },
    {
      id: "head-update",
      hints: {
        "add-loss-gradient-to-head": t("기울기가 가리키는 쪽으로 가면 손실은 어떻게 되나요?", "What happens to loss along its gradient?"),
        "replace-hidden-state-with-label": t("예측할 때 정답 번호를 입력으로 쓸 수 있나요?", "Would the target ID be available during generation?"),
      },
      review: { href: "#loss", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "이 장에서 LM head를 gradient로 한 번 update하면 parameter는 어느 쪽으로 움직일까요?",
        "In which direction does this chapter's single LM-head gradient update move parameters?",
      ),
      options: [
        { value: "add-loss-gradient-to-head", label: t("loss gradient를 parameter에 더한다", "add the loss gradient to parameters") },
        { value: "subtract-loss-gradient-from-head", label: t("learning rate를 곱한 loss gradient를 parameter에서 뺀다", "subtract the learning-rate-scaled loss gradient from parameters") },
        { value: "replace-hidden-state-with-label", label: t("hidden state를 정답 ID로 바꿔 넣는다", "replace hidden state with the target ID") },
      ],
      correctAnswer: miniTransformerQuestions["head-update"].correctAnswer,
      answerLabel: t("정답: θ ← θ - η∇L", "Answer: theta becomes theta minus eta times gradient L"),
      correctFeedback: t(
        "맞았습니다. 예시는 hidden state를 고정하고 LM head만 한 번 update해, 같은 batch의 loss가 내려가는지 확인합니다.",
        "Right. The example freezes hidden states and updates only the LM head once, verifying that loss falls on the same batch.",
      ),
      incorrectFeedback: t(
        "gradient는 loss가 증가하는 방향입니다. 이 활동은 그 반대 방향으로 LM-head projection과 bias만 한 번 이동합니다.",
        "The gradient points toward increasing loss. This activity moves only the LM-head projection and bias once in the opposite direction.",
      ),
    },
    {
      id: "autoregressive-loop",
      hints: {
        "predict-all-future-tokens-once": t("방금 고른 토큰은 어느 단계부터 입력이 되나요?", "When does a newly chosen token become input?"),
        "remove-prefix-after-each-token": t("앞부분을 지우면 무엇을 문맥으로 쓸 수 있을까요?", "What context remains after deleting the prefix?"),
      },
      review: { href: "#decode", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "greedy 방식으로 한 token씩 생성할 때 올바른 반복 순서는?",
        "What is the correct loop for greedy autoregressive decoding?",
      ),
      options: [
        { value: "append-recompute-stop-on-eos-or-limit", label: t("마지막 행에서 선택 → 추가 → 다시 계산", "Pick from last row, append, rerun") },
        { value: "predict-all-future-tokens-once", label: t("한 번의 forward로 모든 미래 token을 확정한다", "decide every future token in one forward pass") },
        { value: "remove-prefix-after-each-token", label: t("새 token을 만들 때마다 이전 prefix를 버린다", "discard the previous prefix after every new token") },
      ],
      correctAnswer: miniTransformerQuestions["autoregressive-loop"].correctAnswer,
      answerLabel: t("정답: 덧붙이기 → 다시 계산 → EOS나 한도에서 멈춤", "Answer: append, recompute, then EOS or limit"),
      correctFeedback: t(
        "맞았습니다. 이 작은 예시는 cache 없이 전체 prefix를 다시 계산하므로 실행한 구현과 설명이 일치합니다.",
        "Right. This tiny example has no cache and recomputes the full prefix, keeping the explanation aligned with the executed implementation.",
      ),
      incorrectFeedback: t(
        "causal LM은 다음 token 하나를 만든 뒤 그 token을 다음 입력에 포함합니다. EOS와 maxNewTokens가 두 독립적인 종료 안전장치입니다.",
        "A causal LM emits one next token, then includes it in the next input. EOS and maxNewTokens are two independent stopping safeguards.",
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
        title: t("token ID에서 loss와 생성 loop까지 연결하세요", "Connect token IDs through loss and the generation loop"),
        description: t("다섯 문제와 핵심 과제 세 개를 모두 마쳐야 마지막 챕터를 완료할 수 있습니다.", "Finish all five questions and the three core challenges to complete the final chapter."),
        correct: t("Mini Transformer의 단계를 정확히 이었습니다", "Mini Transformer stages connected correctly"),
        incorrect: t("한 칸 밀기, LM head, loss, 생성을 다시 차례로 따라가 보세요", "Trace the shift, LM head, loss, and decoding again"),
        checkAnswers: t("Mini Transformer 규칙 확인하기", "Check the Mini Transformer rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        retry: t("입력과 target 밀기, vocab 축, 생성 loop 가운데 아직 헷갈리는 것이 있습니다.", "The input/target shift, the vocabulary axis, or the generation loop is still mixed up."),
        idle: t("다섯 답을 고른 뒤 전체 모델을 확인하세요.", "Choose all five answers, then check the complete model."),
      }}
    />
  );
}
