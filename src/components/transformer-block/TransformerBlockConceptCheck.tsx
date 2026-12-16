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
      hintExample: t(
        "같은 단어가 두 번 나와 처음 두 행이 같습니다. 첫 블록이 두 행을 읽는 순간부터 구별하려면 언제 각 행에 다른 수를 더해야 할까요?",
        "A repeated word starts with two identical rows. When must you add different numbers to those rows so the first block can tell them apart as it reads them?",
      ),
      review: { href: "#position", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "같은 토큰이 문장에 두 번 나타나 두 행의 임베딩이 같습니다. 이 장의 사인·코사인 예시에서는 두 위치를 구분하는 신호를 어디에 더할까요?",
        "The same token appears twice, so both rows have identical embeddings. In this chapter’s sine and cosine example, where do you add the signal that distinguishes their positions?",
      ),
      options: [
        {
          value: "mask-alone-encodes-position",
          label: t("미래만 가리면 되므로 위치 신호를 더하지 않는다", "Use only the mask and skip the position signal"),
        },
        {
          value: "add-position-after-logits",
          label: t("다음 단어 후보의 점수를 계산한 뒤 더한다", "Add it after computing the next-word scores"),
        },
        {
          value: "add-sinusoidal-once-before-first-block",
          label: t("첫 블록에 들어가기 직전에 한 번 더한다", "Add it once just before the first block"),
        },
      ],
      correctAnswer: transformerBlockQuestions["position-input"].correctAnswer,
      correctFeedback: t(
        "두 번째와 다섯 번째 토큰이 같은 단어여도 서로 다른 위치 값을 더하면 첫 블록이 받는 두 행이 달라집니다. 이 예에서는 다음 블록마다 다시 더할 필요가 없습니다.",
        "Even if the second and fifth words are identical, adding different position signals makes their rows distinct for the first block. This example adds the signals only once.",
      ),
      incorrectFeedback: t(
        "첫 블록에서 이미 단어 순서를 구분해야 합니다. 각 단어를 나타내는 숫자와 그 위치를 나타내는 숫자를 같은 칸끼리 더해 첫 블록에 넣습니다.",
        "The first block needs the word order. Add each word’s position signal to its embedding one coordinate at a time before the first block.",
      ),
    },
    {
      id: "prenorm-residual",
      hints: {
        "add-before-sublayer": t("입력을 두 갈래로 보낸 뒤 한쪽만 정규화합니다. 두 갈래가 만나는 곳은 Attention 앞인가요, 뒤인가요?", "Only one of the two paths normalizes its input. Do the paths meet before or after attention?"),
        "normalize-token-axis": t("한 행을 고정하고 어느 축에서 평균을 내는지 보세요.", "Keep one row fixed and find the mean axis."),
      },
      hintExample: t(
        "입력 5를 두 갈래로 보냅니다. 한쪽은 그대로 두고, 다른 쪽은 정규화와 Attention을 거쳐 2가 됐습니다. 두 길이 다시 만날 때 더할 수는 무엇인가요?",
        "Send an input of 5 down two paths. One keeps it intact. The other returns 2 after normalization and attention. Which numbers meet at the addition?",
      ),
      review: { href: "#prenorm", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "이 장의 블록은 입력 x를 두 갈래로 보냅니다. 한쪽은 먼저 층 정규화(LN)를 합니다. 셀프 어텐션을 거쳐 두 갈래를 어떻게 합칠까요?",
        "This block sends input x along two paths. One path starts with layer normalization (LN). How do the paths combine around self-attention?",
      ),
      options: [
        {
          value: "add-before-sublayer",
          label: t("x와 x를 먼저 더하고 어텐션을 적용한다", "Add x to itself before applying attention"),
        },
        {
          value: "normalize-token-axis",
          label: t("여러 토큰을 함께 정규화하고 원래 x를 버린다", "Normalize across tokens and discard the original x"),
        },
        {
          value: "normalize-run-add-original",
          label: t("정규화 후 어텐션을 적용하고 x를 더한다", "Apply attention after LN, then add x"),
        },
      ],
      correctAnswer: transformerBlockQuestions["prenorm-residual"].correctAnswer,
      correctFeedback: t(
        "한쪽에서 새로 얻은 결과에 다른 쪽으로 보낸 원래 입력을 더합니다. 이렇게 원래 값을 그대로 전달하는 길을 잔차 연결이라고 합니다. 식으로는 x + Attention(LN(x))입니다.",
        "One path supplies the new result. The other carries the original input straight to the addition. This residual connection gives x + Attention(LN(x)).",
      ),
      incorrectFeedback: t(
        "한 길은 입력 x를 그대로 전달하고 다른 길은 x를 정규화한 뒤 Attention을 적용합니다. 마지막에 두 결과를 더하므로 x + Attention(LN(x))입니다. 예제에서는 5+2=7입니다.",
        "One path carries x unchanged. The other normalizes x and applies attention. Add the two results to get x + Attention(LN(x)). In the example that is 5+2=7.",
      ),
    },
    {
      id: "layernorm-axis",
      hints: {
        "tokens-within-feature": t("두 번째 토큰을 바꾸면 첫 행의 평균도 변할까요?", "Should changing the second token affect the first row’s mean?"),
        "all-cells-global": t("문장 전체에 평균이 하나인지 행마다 있는지 세세요.", "Count means per sequence and per row."),
      },
      hintExample: t(
        "첫 토큰은 [2, 4], 둘째는 [10, 20]입니다. 첫 토큰만 정리할 때 중심으로 쓸 평균을 구하세요. 어떤 수를 더했나요?",
        "The first token has [2, 4] and the second has [10, 20]. Find the mean used to center the first token alone. Which numbers did you add?",
      ),
      review: { href: "#layernorm", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "입력 X[T,d_model]에는 토큰 T개가 한 행씩 있고 각 행에는 숫자 d_model개가 있습니다. 층 정규화(LayerNorm)는 어느 축을 따라 평균과 분산을 구할까요?",
        "X[T,d_model] has T token rows with d_model numbers each. Along which axis does layer normalization (LayerNorm) compute the mean and variance?",
      ),
      options: [
        {
          value: "tokens-within-feature",
          label: t("같은 열에 있는 토큰 T개의 값", "The T entries down one column"),
        },
        {
          value: "features-within-token",
          label: t("한 행에 있는 숫자 d_model개", "The d_model entries across one row"),
        },
        {
          value: "all-cells-global",
          label: t("입력 표 전체의 숫자 T × d_model개", "All T × d_model entries in the table"),
        },
      ],
      correctAnswer: transformerBlockQuestions["layernorm-axis"].correctAnswer,
      correctFeedback: t(
        "첫 행이 [2, 4]이면 그 행의 평균은 3입니다. 두 수가 평균에서 각각 1만큼 떨어져 있으므로 분산은 (1² + 1²) ÷ 2 = 1입니다. 이 계산에 다른 행은 쓰지 않습니다.",
        "For the row [2, 4], the mean is 3. Both entries are one unit from the mean, so the variance is (1² + 1²) ÷ 2 = 1. No other row enters this calculation.",
      ),
      incorrectFeedback: t(
        "각 토큰의 행 안에서 평균과 분산을 따로 구합니다. 예제에서는 첫 행의 평균이 (2+4)÷2=3이고 둘째 행은 (10+20)÷2=15입니다. 둘째 행이 바뀌어도 첫 행의 평균은 3입니다.",
        "Each row gets its own mean and variance. The first mean is (2+4)÷2=3 and the second is (10+20)÷2=15. Changing the second row leaves the first mean at 3.",
      ),
    },
    {
      id: "positionwise-ffn",
      hints: {
        "mix-token-rows": t("토큰끼리 섞는 역할을 맡은 앞 단계를 떠올리세요.", "Which earlier step mixes information across tokens?"),
        "one-linear-no-activation": t("두 선형 변환 사이의 활성화 함수를 찾으세요.", "Look between the two linear transformations."),
      },
      hintExample: t(
        "두 행에 똑같은 계산 규칙을 따로 적용합니다. 첫 행을 그대로 두고 둘째 행만 바꾸면 첫 행의 계산에 들어가는 수가 달라질까요?",
        "Apply the same calculation separately to two rows. If you change only the second row, do any inputs to the first row’s calculation change?",
      ),
      review: { href: "#ffn", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "트랜스포머 블록의 피드포워드 신경망(FFN)은 여러 토큰의 행을 어떻게 처리할까요?",
        "How does the feed-forward network (FFN) inside a Transformer block process the token rows?",
      ),
      options: [
        {
          value: "shared-mlp-each-token-row",
          label: t("같은 신경망을 각 행에 따로 적용한다", "Apply the same network to each row independently"),
        },
        {
          value: "mix-token-rows",
          label: t("이웃한 행끼리 정보를 섞어 한 행을 만든다", "Mix neighboring rows to build each new row"),
        },
        {
          value: "one-linear-no-activation",
          label: t("활성화 함수 없이 선형층 하나만 쓴다", "Use a single linear layer without activation"),
        },
      ],
      correctAnswer: transformerBlockQuestions["positionwise-ffn"].correctAnswer,
      correctFeedback: t(
        "첫 행과 둘째 행은 같은 가중치를 쓰지만 각자 자기 행의 숫자만 바꿉니다. 다른 토큰에서 정보를 가져오는 일은 앞의 어텐션 단계가 맡습니다.",
        "The first and second rows use the same weights, but each transforms only its own numbers. The earlier attention step brings in information from other tokens.",
      ),
      incorrectFeedback: t(
        "이 예에서는 한 행을 첫 선형층에 넣고 음수는 0으로 바꾸는 함수(ReLU)를 거친 뒤 둘째 선형층에 넣습니다. 다음 행에도 같은 계산을 따로 합니다.",
        "In this example each row passes through a linear layer, then ReLU, which sets negative values to zero, then a second linear layer. Repeat the same steps separately for each row.",
      ),
    },
    {
      id: "block-handoff",
      hints: {
        "flatten-token-axis": t("다음 블록도 토큰 하나에 행 하나를 받을 수 있나요?", "Would the next block still receive one row per token?"),
        "block-emits-vocabulary-probabilities": t("어휘 크기로 바꾸는 층이 블록 안에 있나요?", "Where does the vocabulary projection happen?"),
      },
      hintExample: t(
        "숫자 네 개씩 담긴 세 행을 읽는 블록을 두 개 쌓습니다. 둘째 블록도 같은 모양을 받으려면 첫 블록이 몇 행 몇 열을 건네야 할까요?",
        "Stack two blocks that each read three rows of four numbers. What shape must the first hand to the second so both can take the same input shape?",
      ),
      review: { href: "#boundary", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "토큰 T개를 한 행씩, 한 행에 숫자 d_model개씩 블록에 넣었습니다. 이 블록은 다음 단계에 어떤 결과를 넘길까요?",
        "The block takes T token rows with d_model numbers each. What does it send to the next stage?",
      ),
      options: [
        {
          value: "flatten-token-axis",
          label: t("모든 행을 한 줄로 편 [T × d_model] 배열", "A single list of T × d_model numbers"),
        },
        {
          value: "hidden-state-same-token-model-shape",
          label: t("입력과 크기가 같은 [T,d_model] 표", "A [T,d_model] table with the original row and column counts"),
        },
        {
          value: "block-emits-vocabulary-probabilities",
          label: t("다음 단어 후보마다 계산을 마친 확률", "Final probabilities for the next word"),
        },
      ],
      correctAnswer: transformerBlockQuestions["block-handoff"].correctAnswer,
      correctFeedback: t(
        "3행 4열로 시작하면 블록 안에서 값은 달라져도 결과는 다시 3행 4열입니다. 같은 크기의 표를 받는 블록을 뒤에 하나 더 붙일 수 있습니다.",
        "Start with three rows and four columns. The entries change, but the output still has three rows and four columns. Another block can accept that same shape.",
      ),
      incorrectFeedback: t(
        "원래 입력과 새 결과를 같은 칸끼리 더하려면 두 표의 크기가 맞아야 합니다. 후보마다 점수를 만드는 일은 뒤에 붙는 출력층이 맡습니다.",
        "Adding each entry back to its matching input requires the tables to have the same shape. A later output layer produces the scores for word choices.",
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
        title: t("위치를 표시한 입력이 블록을 통과하는 과정을 따라가세요", "Follow the input through a block after adding position signals"),
        description: t(
          "다섯 문제와 핵심 과제 세 개를 모두 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the three core challenges to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("Transformer block 규칙 확인하기", "Check the Transformer block rule"),
        completed: t("이해 확인 완료 — 핵심 과제 세 개도 끝났는지 확인하세요.", "Concept check complete — now make sure all three core challenges are done."),
        idle: t("다섯 답을 고른 뒤 Transformer block 규칙을 확인하세요.", "Choose all five answers, then check the Transformer block rule."),
      }}
    />
  );
}
