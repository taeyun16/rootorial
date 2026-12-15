import { selfAttentionQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";

type QuestionId = keyof typeof selfAttentionQuestions;

export function SelfAttentionConceptCheck({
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
      id: "qkv-source",
      hints: {
        "separate-sequences-supply-qkv": t("세 행렬 곱에서 왼쪽 입력을 비교하세요.", "Compare the left input in all three products."),
        "qkv-are-identical": t("입력이 같아도 투영 행렬이 다르면 어떻게 되나요?", "What if the projection matrices differ?"),
      },
      review: { href: "#projections", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "Self-Attention에서 X[N,d_model] 하나로 Q, K, V를 만들 때 가장 정확한 설명은?",
        "Which statement best describes how self-attention creates Q, K, and V from one X[N,d_model]?",
      ),
      options: [
        {
          value: "separate-sequences-supply-qkv",
          label: t("서로 다른 세 sequence가 각각 Q, K, V를 공급한다", "three separate sequences supply Q, K, and V"),
        },
        {
          value: "same-x-separate-projections",
          label: t("같은 X에 세 투영 행렬을 적용한다", "Three projections of the same X"),
        },
        {
          value: "qkv-are-identical",
          label: t("같은 X에서 시작하므로 Q, K, V의 값도 항상 같다", "because they start from the same X, Q, K, and V are always numerically identical"),
        },
      ],
      correctAnswer: selfAttentionQuestions["qkv-source"].correctAnswer,
      answerLabel: t("정답: 같은 X, 서로 다른 projection", "Answer: the same X, separate projections"),
      correctFeedback: t(
        "맞았습니다. Self-Attention의 self는 Q·K·V의 token 행이 같은 sequence에서 온다는 뜻입니다. projection이 서로 달라서, 무엇을 찾을지와 무엇을 전할지가 나뉩니다.",
        "Right. Self means the Q, K, and V token rows come from the same sequence. Separate projections distinguish how information is matched from what is carried.",
      ),
      incorrectFeedback: t(
        "정보원과 projection을 분리하세요. X는 하나지만 W_Q, W_K, W_V가 서로 다르므로 Q, K, V가 같은 값일 필요는 없습니다.",
        "Separate the source from the projections. There is one X, but distinct W_Q, W_K, and W_V mean Q, K, and V need not have identical values.",
      ),
    },
    {
      id: "scaled-score",
      hints: {
        "divide-by-sequence-length": t("문장 길이가 늘면 내적에 쓰는 항의 수도 늘까요?", "Does a longer sequence add terms to one dot product?"),
        "divide-by-model-width": t("모델 전체와 헤드 하나의 폭을 비교하세요.", "Compare model width with one head’s width."),
      },
      review: { href: "#scaling", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "head 하나의 score가 QKᵀ이고 key와 query의 폭이 d_h일 때, Softmax 전에 적용할 scaling은?",
        "For one head with scores QK transpose and key/query width d_h, which scaling belongs before softmax?",
      ),
      options: [
        {
          value: "divide-by-sequence-length",
          label: t("token 수 N으로 나눈다", "divide by token count N"),
        },
        {
          value: "divide-by-model-width",
          label: t("head 분할과 무관하게 d_model로 나눈다", "divide by d_model regardless of the head split"),
        },
        {
          value: "divide-by-sqrt-head-dimension",
          label: t("각 score를 √d_h로 나눈다", "divide each score by the square root of d_h"),
        },
      ],
      correctAnswer: selfAttentionQuestions["scaled-score"].correctAnswer,
      answerLabel: t("정답: QKᵀ / √d_h", "Answer: QK transpose divided by the square root of d_h"),
      correctFeedback: t(
        "맞았습니다. 내적 항이 늘어날 때 logit 크기가 커져 Softmax가 지나치게 포화되는 현상을 head의 key/query 차원으로 보정합니다.",
        "Right. The head's key/query dimension compensates for dot-product magnitude growth that would otherwise make softmax overly saturated.",
      ),
      incorrectFeedback: t(
        "scaling은 token 수나 전체 model 폭을 정규화하는 단계가 아닙니다. 실제로 내적되는 한 head의 feature 수 d_h를 추적하세요.",
        "Scaling does not normalize token count or the full model width. Track d_h, the number of features actually contracted inside one head.",
      ),
    },
    {
      id: "causal-mask",
      hints: {
        "zero-future-context-after-merge": t("값을 섞은 뒤에 미래 정보만 골라낼 수 있나요?", "Can future contributions be isolated after mixing?"),
        "mask-past-and-self": t("지금까지 읽은 위치 중 어느 곳을 남겨야 할까요?", "Which positions already seen should remain visible?"),
      },
      review: { href: "#mask", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "앞에서부터 하나씩 생성하는(autoregressive) Self-Attention에서 query i가 미래 key j>i를 읽지 못하게 하는 올바른 규칙은?",
        "Which rule prevents autoregressive self-attention query i from reading future key j greater than i?",
      ),
      options: [
        {
          value: "block-future-logits-before-softmax",
          label: t("Softmax 전에 미래 점수를 −∞로 둔다", "Mask future scores before softmax"),
        },
        {
          value: "zero-future-context-after-merge",
          label: t("모든 head를 합친 뒤 미래 context만 0으로 덮는다", "merge all heads first, then overwrite future context with zero"),
        },
        {
          value: "mask-past-and-self",
          label: t("과거와 현재를 가리고 미래 key만 남긴다", "mask the past and current token, leaving only future keys"),
        },
      ],
      correctAnswer: selfAttentionQuestions["causal-mask"].correctAnswer,
      answerLabel: t("정답: 미래 logit을 막은 뒤 key 축으로 Softmax", "Answer: block future logits, then apply key-axis softmax"),
      correctFeedback: t(
        "맞았습니다. 각 query row는 현재와 과거 key만으로 합 1이 되고, 모든 미래 weight는 정확히 0이어야 합니다.",
        "Right. Each query row sums to one over its current and past keys, while every future weight is exactly zero.",
      ),
      incorrectFeedback: t(
        "미래 value가 context에 들어온 뒤 지우면 누출을 막은 routing 규칙이 아닙니다. score 단계에서 j>i를 차단하고 현재 token은 허용하세요.",
        "Erasing future values after they entered context does not repair the routing rule. Block j greater than i at the score stage while keeping the current token visible.",
      ),
    },
    {
      id: "multi-head-contract",
      hints: {
        "average-token-axis-before-attention": t("먼저 평균을 내면 토큰별 출력이 남나요?", "Would averaging first preserve separate token outputs?"),
        "share-one-weight-row-all-heads": t("헤드별로 키가 다를 때 점수를 비교하세요.", "Compare scores when each head has different keys."),
      },
      review: { href: "#heads", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "d_model=H·d_h인 multi-head Self-Attention에서 나누고 합치는 순서는?",
        "When d_model equals H times d_h, what is the multi-head self-attention split-and-merge order?",
      ),
      options: [
        {
          value: "average-token-axis-before-attention",
          label: t("먼저 token 축을 평균내고 그 vector를 H번 복사한다", "average the token axis first, then copy that vector H times"),
        },
        {
          value: "split-features-run-heads-concat",
          label: t("특성 분할 → 헤드별 계산 → 연결", "Split features, run heads, concatenate"),
        },
        {
          value: "share-one-weight-row-all-heads",
          label: t("첫 head의 weight 행을 모든 head에 다시 쓰고 평균 낸다", "reuse the first head's weight row for every head, then average them"),
        },
      ],
      correctAnswer: selfAttentionQuestions["multi-head-contract"].correctAnswer,
      answerLabel: t("정답: 나누기 → head마다 Attention → concat", "Answer: split, attend per head, then concatenate"),
      correctFeedback: t(
        "맞았습니다. head마다 [N,N] routing 분포와 [N,d_h] context를 만들고, token 순서를 유지한 채 [N,H·d_h]로 이어 붙입니다.",
        "Right. Each head creates [N,N] routing distributions and [N,d_h] context, then concatenates features into [N,H·d_h] without changing token order.",
      ),
      incorrectFeedback: t(
        "multi-head는 token을 평균 내거나 한 head의 분포를 복사하는 연산이 아닙니다. feature·head 축과 token 축을 따로 따라가 보세요.",
        "Multi-head attention neither averages tokens nor copies one head's distribution. Track the feature/head axis separately from the token axis.",
      ),
    },
    {
      id: "position-boundary",
      hints: {
        "causal-mask-fully-encodes-position": t("같은 과거 영역 안의 순서는 어떻게 표시될까요?", "How is order represented within the visible past?"),
        "attention-output-needs-no-position": t("같은 토큰이 두 번 나오면 무엇이 둘을 구별하나요?", "What distinguishes repeated tokens?"),
      },
      review: { href: "#boundary", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "causal mask와 다음 Transformer block의 위치 정보 경계를 가장 정확히 설명한 것은?",
        "Which statement best separates a causal mask from positional information in the next Transformer block?",
      ),
      options: [
        {
          value: "causal-mask-fully-encodes-position",
          label: t("causal mask만 있으면 모든 절대·상대 위치가 표현된다", "a causal mask alone represents every absolute and relative position"),
        },
        {
          value: "attention-output-needs-no-position",
          label: t("Self-Attention은 순서를 자동으로 알기 때문에 별도 위치 신호가 불필요하다", "self-attention automatically knows order, so no positional signal is needed"),
        },
        {
          value: "mask-limits-visibility-position-next",
          label: t("mask는 미래가 보이지 않게 하고, token의 위치는 다음 장 block에서 더하는 위치 신호가 나타낸다", "the mask limits future visibility, while a positional signal in the next block represents token position"),
        },
      ],
      correctAnswer: selfAttentionQuestions["position-boundary"].correctAnswer,
      answerLabel: t("정답: 보이는 범위와 위치는 서로 다른 규칙", "Answer: visibility and position are separate rules"),
      correctFeedback: t(
        "맞았습니다. 이 장은 causal routing과 [N,d_model] 출력까지 완성합니다. 위치 신호, residual, normalization, FFN 조립은 다음 장의 범위입니다.",
        "Right. This chapter completes causal routing through an [N,d_model] output. Positional signals, residuals, normalization, and FFN assembly belong to the next chapter.",
      ),
      incorrectFeedback: t(
        "어떤 key를 볼 수 있는지와 token이 어느 위치인지 표현하는 일을 구분하세요. causal mask는 visibility 제약이지 완전한 위치 표현이 아닙니다.",
        "Separate which keys are visible from how token position is represented. A causal mask is a visibility constraint, not a complete positional representation.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE THE SELF-ATTENTION RULE",
        title: t("token 행에서 causal multi-head 출력까지 따라가 보세요", "Follow token rows to the causal multi-head output"),
        description: t(
          "다섯 문제와 핵심 과제 세 개를 모두 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the three core challenges to complete the chapter.",
        ),
        correct: t("Self-Attention 규칙을 정확히 추적했습니다", "You traced the self-attention rules correctly"),
        incorrect: t("projection, scaling, mask, head를 다시 차례로 따라가 보세요", "Trace projection, scaling, masking, and heads again"),
        checkAnswers: t("Self-Attention 규칙 확인하기", "Check the self-attention rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        retry: t("Q/K/V가 어디서 오는지, causal mask로 무엇이 보이는지, head의 shape 가운데 아직 헷갈리는 것이 있습니다.", "Q/K/V sources, causal visibility, or head shapes are still mixed up."),
        idle: t("다섯 답을 고른 뒤 Self-Attention 규칙을 확인하세요.", "Choose all five answers, then check the self-attention rule."),
      }}
    />
  );
}
