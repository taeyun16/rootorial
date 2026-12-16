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
      hintExample: t(
        "입력 한 칸에 2가 있습니다. 여기에 각각 1, 3, 5를 곱해 세 결과를 만드세요. 무엇이 같고 무엇이 달라졌나요?",
        "Start with a single input of 2. Multiply it separately by 1, 3 and 5. What stayed the same and what changed?",
      ),
      review: { href: "#projections", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "입력 표 X[N,d_model]에는 토큰 N개가 한 행씩 들어 있습니다. 셀프 어텐션은 이 표 하나에서 질문(Q), 단서(K), 가져올 값(V)을 어떻게 만들까요?",
        "The input X[N,d_model] has one row for each of N tokens. How does self-attention use this one table to form queries (Q), keys (K) and values (V)?",
      ),
      options: [
        {
          value: "separate-sequences-supply-qkv",
          label: t("서로 다른 문장 세 개에서 각각 만든다", "Use three separate sentences, one for each role"),
        },
        {
          value: "same-x-separate-projections",
          label: t("같은 입력을 역할마다 다른 가중치로 변환한다", "Transform one input using separate weights for each role"),
        },
        {
          value: "qkv-are-identical",
          label: t("같은 입력을 쓰므로 세 결과가 항상 같다", "The same input always gives three identical results"),
        },
      ],
      correctAnswer: selfAttentionQuestions["qkv-source"].correctAnswer,
      correctFeedback: t(
        "한 단어도 무엇을 찾을지, 다른 질문에 어떻게 보일지, 무엇을 전달할지에 따라 다르게 표현할 수 있습니다. 이 세 표현이 각각 질문, 단서, 값입니다.",
        "A word can describe what it seeks, how it matches another query and what it contributes. These three representations are its query, key and value.",
      ),
      incorrectFeedback: t(
        "같은 수 2에 3과 5를 각각 곱하면 6과 10이 됩니다. 마찬가지로 입력 표 X가 같아도 곱하는 가중치 표가 다르면 결과가 달라질 수 있습니다. 이렇게 다른 표현으로 바꾸는 것을 투영이라고 합니다.",
        "Multiplying 2 by 3 gives 6, while multiplying it by 5 gives 10. Likewise, applying different weight matrices to the same input X can give different results. Each such transformation is a projection.",
      ),
    },
    {
      id: "scaled-score",
      hints: {
        "divide-by-sequence-length": t("문장 길이가 늘면 내적에 쓰는 항의 수도 늘까요?", "Does a longer sequence add terms to one dot product?"),
        "divide-by-model-width": t("모델 전체와 헤드 하나의 폭을 비교하세요.", "Compare model width with one head’s width."),
      },
      hintExample: t(
        "한 헤드가 숫자 네 쌍을 곱해 더합니다. 크기를 조절할 때는 곱한 쌍의 수에 제곱근을 씁니다. 어떤 수를 두 번 곱해야 4가 될까요?",
        "One head adds the products of four pairs of numbers. Scaling uses the square root of the pair count. Which number times itself gives 4?",
      ),
      review: { href: "#scaling", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "헤드 하나에서 질문과 단서가 각각 숫자 d_h개입니다. 점수 QKᵀ를 소프트맥스에 넣기 전에 그 크기를 어떻게 조절할까요?",
        "Within one head, a query and a key each contain d_h numbers. How should you scale their scores QKᵀ before softmax?",
      ),
      options: [
        {
          value: "divide-by-sequence-length",
          label: t("토큰 수 N으로 나눈다", "Divide by the number of tokens N"),
        },
        {
          value: "divide-by-sqrt-head-dimension",
          label: t("헤드 폭의 제곱근 √d_h로 나눈다", "Divide by √d_h for a single head"),
        },
        {
          value: "divide-by-model-width",
          label: t("모델 전체의 폭 d_model로 나눈다", "Divide by the full model width d_model"),
        },
      ],
      correctAnswer: selfAttentionQuestions["scaled-score"].correctAnswer,
      correctFeedback: t(
        "한 헤드에서 곱해 더하는 항이 많아지면 점수 차이도 커지기 쉽습니다. √d_h로 나누면 소프트맥스가 한 단서에 거의 모든 비중을 주는 일을 줄일 수 있습니다.",
        "Adding more products within a head can make score differences larger. Dividing by √d_h helps keep softmax from putting nearly all the weight on one key.",
      ),
      incorrectFeedback: t(
        "한 헤드에서 곱해 더하는 숫자 쌍의 수가 d_h입니다. 점수가 너무 커지지 않도록 √d_h로 나눕니다. 예제처럼 네 쌍이면 2로, 이 장의 실습처럼 두 쌍이면 √2로 나눕니다.",
        "The head sums d_h products. Divide by √d_h to keep scores from growing too large. Four pairs give a divisor of 2 in the example. Two pairs give √2 in the lab.",
      ),
    },
    {
      id: "causal-mask",
      hints: {
        "zero-future-context-after-merge": t("값을 섞은 뒤에 미래 정보만 골라낼 수 있나요?", "Can future contributions be isolated after mixing?"),
        "mask-past-and-self": t("지금까지 읽은 위치 중 어느 곳을 남겨야 할까요?", "Which positions already seen should remain visible?"),
      },
      hintExample: t(
        "‘the cat sat’에서 ‘cat’까지 읽었습니다. 다음 단어를 맞히기 전에 세 단어 중 어느 것까지 점수를 나눠 받아도 될까요?",
        "You have read through “cat” in “the cat sat”. Which of the three words may receive weight when predicting the next word?",
      ),
      review: { href: "#mask", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "토큰을 앞에서부터 하나씩 생성합니다. i번째 질문이 아직 나오지 않은 j번째 토큰(j > i)을 참고하지 못하게 하려면 점수를 어떻게 처리해야 할까요?",
        "You generate one token at a time. How should you handle the scores so a query at position i cannot use a future token at position j > i?",
      ),
      options: [
        {
          value: "block-future-logits-before-softmax",
          label: t("비율을 구하기 전에 미래 점수를 −∞로 둔다", "Set future scores to −∞ before softmax"),
        },
        {
          value: "zero-future-context-after-merge",
          label: t("여러 헤드를 합친 뒤 미래의 결과만 0으로 바꾼다", "Zero out future outputs after joining the heads"),
        },
        {
          value: "mask-past-and-self",
          label: t("과거와 현재를 가리고 미래의 단서만 남긴다", "Hide the past and present and keep only future keys"),
        },
      ],
      correctAnswer: selfAttentionQuestions["causal-mask"].correctAnswer,
      correctFeedback: t(
        "소프트맥스는 점수에 지수 함수를 적용합니다. −∞에 해당하는 값은 0이므로 미래의 단어는 비중을 받지 않고 현재와 과거의 비중만 합해 1이 됩니다.",
        "Softmax exponentiates each score. A score of −∞ contributes zero, so only current and earlier words share the total weight of one.",
      ),
      incorrectFeedback: t(
        "‘cat’ 행에서 ‘the’와 ‘cat’은 읽을 수 있습니다. ‘sat’의 점수를 소프트맥스 전에 가리면 비중이 0이 되어 미래의 값이 섞이지 않습니다.",
        "The cat row can read the and cat. Mask the score for sat before softmax so its weight is zero and its value cannot enter the mix.",
      ),
    },
    {
      id: "multi-head-contract",
      hints: {
        "average-token-axis-before-attention": t("먼저 평균을 내면 토큰별 출력이 남나요?", "Would averaging first preserve separate token outputs?"),
        "share-one-weight-row-all-heads": t("헤드별로 키가 다를 때 점수를 비교하세요.", "Compare scores when each head has different keys."),
      },
      hintExample: t(
        "세 토큰마다 숫자가 네 개 있습니다. 한 행을 두 칸씩 두 헤드에 나눠 주고 계산합니다. 각 토큰의 네 칸을 다시 채우려면 두 결과를 어떻게 놓아야 할까요?",
        "Each of three tokens has four numbers. Give two numbers per row to each of two heads. How should their outputs fit together to fill four slots per token again?",
      ),
      review: { href: "#heads", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "너비 d_model을 헤드 H개에 똑같이 나누면 헤드 하나의 너비는 d_h입니다(d_model = H × d_h). 여러 헤드로 계산한 뒤 다시 합치려면 어떤 순서로 진행할까요?",
        "Split a width of d_model evenly among H heads of width d_h (d_model = H × d_h). In what order do you split, compute and merge the results?",
      ),
      options: [
        {
          value: "split-features-run-heads-concat",
          label: t("한 행을 나누고 각 헤드에서 계산한 뒤 옆으로 잇는다", "Split each row, run the heads separately, then join side by side"),
        },
        {
          value: "average-token-axis-before-attention",
          label: t("모든 토큰의 평균을 구해 헤드 수만큼 복사한다", "Average the tokens and copy the result into every head"),
        },
        {
          value: "share-one-weight-row-all-heads",
          label: t("첫 헤드의 비율을 모두에게 써서 결과를 평균 낸다", "Share the first head’s weights and average all the results"),
        },
      ],
      correctAnswer: selfAttentionQuestions["multi-head-contract"].correctAnswer,
      correctFeedback: t(
        "헤드마다 같은 단어에서 다른 단서를 중요하게 볼 수 있습니다. 한 단어에 대한 각 헤드의 답을 옆으로 붙이면 단어 수는 그대로이고 한 행의 폭이 복원됩니다.",
        "Heads can assign different weights to the same words. Joining their outputs for one word restores the full row width and keeps one row per word.",
      ),
      incorrectFeedback: t(
        "한 토큰의 네 칸을 두 칸씩 나눕니다. 두 헤드가 각자 비중을 계산하고 두 칸씩 돌려주면, 두 결과를 옆으로 이어 네 칸을 만듭니다. 세 토큰은 여전히 세 행입니다.",
        "Split a token’s four entries into pairs. Each head computes its own weights and returns two entries. Put the outputs side by side to recover four entries. Three tokens still occupy three rows.",
      ),
    },
    {
      id: "position-boundary",
      hints: {
        "causal-mask-fully-encodes-position": t("같은 과거 영역 안의 순서는 어떻게 표시될까요?", "How is order represented within the visible past?"),
        "attention-output-needs-no-position": t("같은 토큰이 두 번 나오면 무엇이 둘을 구별하나요?", "What distinguishes repeated tokens?"),
      },
      hintExample: t(
        "‘cat cat sat’에서 마지막 행은 앞의 두 단어를 모두 볼 수 있습니다. 그 행의 ‘허용’ 표시 두 개만으로 어느 cat이 얼마나 앞에 있었는지 알 수 있나요?",
        "In “cat cat sat”, the last row can see both earlier words. Do the two “allowed” flags alone tell you the distance to each cat?",
      ),
      review: { href: "#boundary", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "미래를 가리는 규칙과 다음 장에서 더할 위치 신호는 각각 무엇을 알려 줄까요?",
        "What does the mask for future words control, and what does the position signal in the next chapter tell us?",
      ),
      options: [
        {
          value: "causal-mask-fully-encodes-position",
          label: t("가리는 규칙 하나로 정확한 위치와 거리까지 표시한다", "The mask alone encodes every position and distance"),
        },
        {
          value: "attention-output-needs-no-position",
          label: t("어텐션이 순서를 자동으로 알아 위치 신호가 필요 없다", "Attention knows the order automatically and needs no position signal"),
        },
        {
          value: "mask-limits-visibility-position-next",
          label: t("가림은 읽을 범위를, 위치 신호는 단어의 자리를 나타낸다", "The mask sets the visible range and the signal marks each word’s position"),
        },
      ],
      correctAnswer: selfAttentionQuestions["position-boundary"].correctAnswer,
      correctFeedback: t(
        "세 번째 토큰에서 네 번째를 읽지 못하게 하는 것은 가림 규칙입니다. 같은 단어가 첫째와 셋째 자리에 있을 때 서로 다른 위치 값을 더하는 것은 위치 신호입니다.",
        "The mask stops the third token from reading the fourth. The position signal adds different values to the same word when it occurs first and third.",
      ),
      incorrectFeedback: t(
        "‘cat sat cat’에서 마지막 단어는 앞의 두 단어를 모두 볼 수 있습니다. 가림 규칙은 어디까지 읽어도 되는지 정하고, 위치 신호는 두 cat이 서로 다른 자리에 있음을 표시합니다.",
        "In “cat sat cat” the last word can read both earlier words. The mask sets that limit. Position signals distinguish the two occurrences of cat.",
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
        title: t("한 문장에서 질문과 단서를 만들고 미래의 단어를 가려 보세요", "Build queries and keys from one sentence and hide future words"),
        description: t(
          "다섯 문제와 핵심 과제 세 개를 모두 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the three core challenges to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("Self-Attention 규칙 확인하기", "Check the self-attention rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        idle: t("다섯 답을 고른 뒤 Self-Attention 규칙을 확인하세요.", "Choose all five answers, then check the self-attention rule."),
      }}
    />
  );
}
