import { transformerBlockQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";

type QuestionId = keyof typeof transformerBlockQuestions;

export function TransformerBlockConceptCheck({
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
      id: "position-input",
      hints: {
        "mask-alone-encodes-position": t("가려지는 영역과 위치 신호가 더해지는 곳을 구분하세요.", "Separate the mask from the place where positions are added."),
        "add-position-after-logits": t("첫 블록이 계산할 때 이미 순서를 알아야 할까요?", "Does the first block need position information?"),
      },
      review: { href: "#position", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "이 장의 absolute sinusoidal 예시에서 같은 token embedding의 순서를 구분하려면 위치 신호를 어디에 더해야 할까요?",
        "In this chapter's absolute sinusoidal example, where should the positional signal be added so identical token embeddings can be distinguished by order?",
      ),
      options: [
        {
          value: "mask-alone-encodes-position",
          label: t("causal mask가 모든 위치를 표현하므로 더하지 않는다", "do not add one because the causal mask represents every position"),
        },
        {
          value: "add-sinusoidal-once-before-first-block",
          label: t("첫 블록 직전 임베딩에 한 번", "Once, before the first block"),
        },
        {
          value: "add-position-after-logits",
          label: t("vocabulary logits를 만든 뒤 더한다", "add it after vocabulary logits are produced"),
        },
      ],
      correctAnswer: transformerBlockQuestions["position-input"].correctAnswer,
      answerLabel: t("정답: embedding + position → block", "Answer: embedding plus position, then the block"),
      correctFeedback: t(
        "맞았습니다. causal mask는 미래 visibility를 제한하고, 위치 신호는 입력 row가 어느 순서에 놓였는지를 표현합니다.",
        "Right. The causal mask limits future visibility; the positional signal represents where each input row occurs in the sequence.",
      ),
      incorrectFeedback: t(
        "무엇이 보이는지와 위치를 나눠 생각하세요. 이 장의 위치 값은 계산으로 정해지며, 첫 block 입력에서 embedding과 같은 [T,d_model] shape로 더해집니다.",
        "Separate visibility from position. This chapter's fixed sinusoidal position is added at the first block input, with the same [T,d_model] shape as the embeddings.",
      ),
    },
    {
      id: "prenorm-residual",
      hints: {
        "add-before-sublayer": t("정규화를 거치지 않고 이어지는 선을 따라가세요.", "Trace the branch that bypasses normalization."),
        "normalize-token-axis": t("한 행을 고정하고 어느 축에서 평균을 내는지 보세요.", "Keep one row fixed and find the mean axis."),
      },
      review: { href: "#prenorm", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "pre-LayerNorm Self-Attention sublayer의 올바른 계산 순서는?",
        "What is the correct order for a pre-LayerNorm self-attention sublayer?",
      ),
      options: [
        {
          value: "add-before-sublayer",
          label: t("입력을 자기 자신과 먼저 더한 뒤 Attention을 실행한다", "add the input to itself before running attention"),
        },
        {
          value: "normalize-run-add-original",
          label: t("x + Attention(LN(x))", "x + Attention(LN(x))"),
        },
        {
          value: "normalize-token-axis",
          label: t("token축 전체를 정규화하고 residual 없이 교체한다", "normalize across the token axis and replace the input without a residual"),
        },
      ],
      correctAnswer: transformerBlockQuestions["prenorm-residual"].correctAnswer,
      answerLabel: t("정답: x + Attention(LN(x))", "Answer: x plus Attention(LN(x))"),
      correctFeedback: t(
        "맞았습니다. sublayer는 정규화된 branch를 변환하지만 skip path는 원래 [T,d_model] 입력을 그대로 덧셈 지점까지 운반합니다.",
        "Right. The sublayer transforms the normalized branch while the skip path carries the original [T,d_model] input to the addition point.",
      ),
      incorrectFeedback: t(
        "정규화하는 branch와 그대로 지나가는 skip path를 따로 따라가 보세요. pre-norm에서 residual로 더하는 기준은 LN(x)가 아니라 원래 x입니다.",
        "Track the normalized branch separately from the preserved skip path. In pre-norm, the residual base is the original x, not LN(x).",
      ),
    },
    {
      id: "layernorm-axis",
      hints: {
        "tokens-within-feature": t("두 번째 토큰을 바꾸면 첫 행의 평균도 변할까요?", "Should changing the second token affect the first row’s mean?"),
        "all-cells-global": t("문장 전체에 평균이 하나인지 행마다 있는지 세세요.", "Count means per sequence and per row."),
      },
      review: { href: "#layernorm", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "X shape가 [T,d_model]일 때 LayerNorm이 평균과 분산을 계산하는 축은?",
        "For X shaped [T,d_model], along which axis does LayerNorm compute mean and variance?",
      ),
      options: [
        {
          value: "tokens-within-feature",
          label: t("각 feature마다 T개 token을 묶는다", "group all T tokens for each feature"),
        },
        {
          value: "features-within-token",
          label: t("한 토큰의 특성 축", "One token’s features"),
        },
        {
          value: "all-cells-global",
          label: t("[T,d_model]의 모든 셀을 한 번에 묶는다", "group every cell in [T,d_model] globally"),
        },
      ],
      correctAnswer: transformerBlockQuestions["layernorm-axis"].correctAnswer,
      answerLabel: t("정답: token별 feature축", "Answer: the feature axis within each token"),
      correctFeedback: t(
        "맞았습니다. 이 예시의 γ=1, β=0에서는 token row마다 mean≈0, variance≈1이며 다른 token row의 값은 통계에 섞지 않습니다.",
        "Right. With this example's gamma=1 and beta=0, each token row gets mean near zero and variance near one without mixing statistics from other token rows.",
      ),
      incorrectFeedback: t(
        "LayerNorm은 BatchNorm도, token을 모으는 pooling도 아닙니다. token 하나가 가진 feature vector 하나를 정규화합니다.",
        "LayerNorm is neither BatchNorm nor token pooling. It normalizes one token's feature vector at a time.",
      ),
    },
    {
      id: "positionwise-ffn",
      hints: {
        "mix-token-rows": t("토큰끼리 섞는 역할을 맡은 앞 단계를 떠올리세요.", "Which earlier step mixes information across tokens?"),
        "one-linear-no-activation": t("두 선형 변환 사이의 활성화 함수를 찾으세요.", "Look between the two linear transformations."),
      },
      review: { href: "#ffn", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "Transformer block의 position-wise FFN은 token 행을 어떻게 처리할까요?",
        "How does a Transformer block's position-wise FFN process token rows?",
      ),
      options: [
        {
          value: "shared-mlp-each-token-row",
          label: t("행마다 같은 MLP를 독립 적용", "Apply the same MLP to each row"),
        },
        {
          value: "mix-token-rows",
          label: t("FFN이 token축을 곱해 이웃 token 정보를 섞는다", "the FFN multiplies across the token axis to mix neighboring tokens"),
        },
        {
          value: "one-linear-no-activation",
          label: t("activation 없는 하나의 선형층만 사용한다", "use one linear layer with no activation"),
        },
      ],
      correctAnswer: transformerBlockQuestions["positionwise-ffn"].correctAnswer,
      answerLabel: t("정답: 모든 행이 함께 쓰는 MLP를 행마다 적용", "Answer: a shared row-wise MLP"),
      correctFeedback: t(
        "맞았습니다. token 사이에서 정보를 옮기는 일은 Attention이 맡고, FFN은 같은 가중치로 token마다 feature를 비선형으로 바꿉니다.",
        "Right. Attention handles routing between tokens; the FFN uses shared weights to transform each token's features nonlinearly.",
      ),
      incorrectFeedback: t(
        "token을 섞는 단계와 feature를 변환하는 단계를 구분하세요. FFN은 row마다 독립이며 중간 ReLU가 두 선형층 사이에 있습니다.",
        "Separate token mixing from feature transformation. The FFN is row-independent, with a ReLU between its two linear layers.",
      ),
    },
    {
      id: "block-handoff",
      hints: {
        "flatten-token-axis": t("다음 블록도 토큰 하나에 행 하나를 받을 수 있나요?", "Would the next block still receive one row per token?"),
        "block-emits-vocabulary-probabilities": t("어휘 크기로 바꾸는 층이 블록 안에 있나요?", "Where does the vocabulary projection happen?"),
      },
      review: { href: "#boundary", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "한 Transformer block이 mini-transformer의 다음 단계로 넘기는 출력 규칙은?",
        "What output rule does one Transformer block hand to the next stage of the mini-transformer?",
      ),
      options: [
        {
          value: "flatten-token-axis",
          label: t("token축을 평탄화한 [T·d_model] vector", "a [T times d_model] vector with the token axis flattened"),
        },
        {
          value: "hidden-state-same-token-model-shape",
          label: t("token 행 수와 d_model 폭이 그대로인 [T,d_model] state", "a [T,d_model] state that preserves token rows and model width"),
        },
        {
          value: "block-emits-vocabulary-probabilities",
          label: t("블록이 직접 만든 vocabulary 확률", "vocabulary probabilities produced directly by the block"),
        },
      ],
      correctAnswer: transformerBlockQuestions["block-handoff"].correctAnswer,
      answerLabel: t("정답: [T,d_model] hidden state", "Answer: a [T,d_model] hidden state"),
      correctFeedback: t(
        "맞았습니다. residual 덧셈은 shape를 바꾸지 않습니다. 다음 장은 block 하나를 final norm, vocab projection, loss에 잇고, block을 더 쌓는 것은 같은 shape 규칙을 되풀이하는 전이 과제로 다룹니다.",
        "Right. Residual additions preserve shape. The next chapter connects one block to final normalization, vocabulary projection, and loss, then treats a deeper stack as a transfer exercise that repeats the same shape rule.",
      ),
      incorrectFeedback: t(
        "block과 language-model head가 맡는 일을 나누세요. 이 장은 [T,d_model] state를 만들 뿐, tokenizer를 돌리거나 vocab 확률을 계산하지 않습니다.",
        "Separate the block from the language-model head. This chapter produces a [T,d_model] state; it does not run tokenization or vocabulary probabilities.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE THE PRE-NORM BLOCK",
        title: t("위치 더하기부터 residual, FFN, 다음 block으로 넘기기까지 따라가세요", "Trace from position through the residual FFN handoff"),
        description: t(
          "다섯 문제와 핵심 과제 세 개를 모두 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the three core challenges to complete the chapter.",
        ),
        correct: t("Transformer block 규칙을 정확히 따라갔습니다", "Transformer block rules traced correctly"),
        incorrect: t("위치, pre-norm, residual, FFN을 다시 차례로 따라가 보세요", "Trace position, pre-norm, residuals, and the FFN again"),
        checkAnswers: t("Transformer block 규칙 확인하기", "Check the Transformer block rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        retry: t("LayerNorm의 축, residual로 더하는 기준, FFN이 token을 섞는지 가운데 아직 헷갈리는 것이 있습니다.", "The LayerNorm axis, the residual base, or whether the FFN mixes tokens is still mixed up."),
        idle: t("다섯 답을 고른 뒤 Transformer block 규칙을 확인하세요.", "Choose all five answers, then check the Transformer block rule."),
      }}
    />
  );
}
