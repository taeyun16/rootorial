import { embeddingQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof embeddingQuestions;

export function EmbeddingsConceptCheck({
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
      id: "tokenizer-contract",
      hints: {
        "one-word-one-token": t("kitten을 두 조각으로 읽는 예를 확인하세요.", "Inspect how kitten splits into two pieces."),
        "ids-measure-meaning": t("어휘 표에서 행 번호가 바뀌면 의미도 바뀔까요?", "Does renumbering vocabulary rows change meaning?"),
      },
      review: { href: "#tokenizer", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "문자열 kitten이 어떤 모델에서는 token 하나이고, 이 장의 subword tokenizer에서는 kit + ##ten인 이유는?",
        "Why can kitten be one token for one model but kit + ##ten for this chapter's subword tokenizer?",
      ),
      options: [
        { value: "one-word-one-token", label: t("모든 단어는 항상 token 하나다", "Every word is always exactly one token") },
        { value: "tokens-depend-on-tokenizer", label: t("분할 규칙과 어휘가 다르다", "Their tokenizers use different rules") },
        { value: "ids-measure-meaning", label: t("더 큰 ID가 더 긴 의미를 뜻한다", "A larger ID means a longer meaning") },
      ],
      correctAnswer: embeddingQuestions["tokenizer-contract"].correctAnswer,
      answerLabel: t("정답: tokenization은 모델 규칙", "Answer: tokenization is a model rule"),
      correctFeedback: t(
        "맞았습니다. ID는 vocab row 주소이며 자연어의 보편적인 단어 번호가 아닙니다.",
        "Right. An ID is a vocabulary-row address, not a universal word number.",
      ),
      incorrectFeedback: t(
        "공백과 단어만 보지 말고 tokenizer가 가진 vocab과 분할 규칙을 확인하세요.",
        "Look beyond spaces and words: inspect the tokenizer's vocabulary and split rules.",
      ),
    },
    {
      id: "lookup-shape",
      hints: {
        "ids-bt-to-one-vector-d": t("각 위치에서 읽은 행을 어디에 담아야 할까요?", "Where would each position keep its row?"),
        "ids-bt-to-vocabulary-btv": t("어휘 크기와 한 행의 폭을 구분하세요.", "Compare vocabulary size with row width."),
      },
      review: { href: "#lookup", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "shape가 [B,T]인 token ID로 embedding table E[V,D]를 lookup하면 출력의 shape는?",
        "What output shape results from looking up token IDs [B,T] in embedding table E[V,D]?",
      ),
      options: [
        { value: "ids-bt-to-one-vector-d", label: "[B,T] → [D]" },
        { value: "ids-bt-to-vocabulary-btv", label: "[B,T] → [B,T,V]" },
        { value: "ids-bt-to-vectors-btd", label: "[B,T] → [B,T,D]" },
      ],
      correctAnswer: embeddingQuestions["lookup-shape"].correctAnswer,
      answerLabel: t("정답: 각 위치에 D-vector 하나", "Answer: one D-vector at each position"),
      correctFeedback: t(
        "맞았습니다. one-hot [V]는 계산을 설명하는 방법이고, 실제 lookup은 각 ID가 고른 E의 행만 돌려줍니다.",
        "Right. One-hot [V] explains the computation; direct lookup returns only the E row chosen by each ID.",
      ),
      incorrectFeedback: t(
        "batch 축과 token 위치 축은 그대로이고, ID 하나하나가 길이 D인 행으로 바뀝니다.",
        "Batch and token-position axes stay; every scalar ID becomes a length-D row.",
      ),
    },
    {
      id: "repeated-gradient",
      hints: {
        "duplicates-are-deduplicated": t("같은 행을 두 번 읽었다면 돌아오는 경로는 몇 개인가요?", "How many paths lead back to a row used twice?"),
        "all-rows-receive-gradient": t("한 번도 꺼내지 않은 행으로 연결된 경로가 있나요?", "Is there a path back to an unused row?"),
      },
      review: { href: "#gradient", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "weight decay가 없을 때 한 batch에 token 2가 두 번, token 5가 한 번 나왔다면, 데이터에서 오는 embedding gradient는?",
        "With no weight decay, token 2 appears twice and token 5 once in a batch. What happens to embedding data gradients?",
      ),
      options: [
        { value: "referenced-rows-sum-contributions", label: t("2번에 두 번, 5번에 한 번 누적", "Two additions to row 2, one to row 5") },
        { value: "duplicates-are-deduplicated", label: t("반복 token은 자동으로 한 번만 센다", "Repeated tokens are automatically deduplicated") },
        { value: "all-rows-receive-gradient", label: t("vocab의 모든 행이 같은 gradient를 받는다", "Every vocabulary row receives the same gradient") },
      ],
      correctAnswer: embeddingQuestions["repeated-gradient"].correctAnswer,
      answerLabel: t("정답: 참조한 row에 occurrence별 기여 합산", "Answer: sum occurrence contributions into referenced rows"),
      correctFeedback: t(
        "맞았습니다. 서로 반대인 기여는 상쇄될 수 있지만 반복 자체가 사라지지는 않습니다.",
        "Right. Opposing contributions may cancel, but repetition itself is not discarded.",
      ),
      incorrectFeedback: t(
        "forward가 실제로 읽은 table의 행과, token이 나올 때마다 생기는 gradient 경로를 따로 따라가 보세요.",
        "Trace the table rows the forward pass actually read, and the gradient path from each occurrence.",
      ),
    },
    {
      id: "cosine-contract",
      hints: {
        "larger-id-more-similar": t("ID를 식별자로 쓸 때 각도는 어느 값으로 구하나요?", "Which values determine the angle when IDs are merely keys?"),
        "zero-vector-cosine-zero": t("벡터의 길이가 0이면 분모는 얼마인가요?", "What is the denominator for a zero-length vector?"),
      },
      review: { href: "#geometry", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "후보 vector를 양의 상수 7배로 키웠을 때 cosine similarity에 대한 올바른 설명은?",
        "What correctly describes cosine similarity after multiplying a candidate vector by positive scalar seven?",
      ),
      options: [
        { value: "larger-id-more-similar", label: t("ID와 vector 크기가 커져 더 비슷해진다", "The larger ID and magnitude make it more similar") },
        { value: "zero-vector-cosine-zero", label: t("zero vector와의 cosine은 항상 0이다", "Cosine with a zero vector is always zero") },
        { value: "angle-not-id-or-magnitude", label: t("방향이 그대로라 cosine도 그대로이고, zero vector에서는 정의되지 않는다", "Direction is unchanged, so cosine stays; it is undefined for a zero vector") },
      ],
      correctAnswer: embeddingQuestions["cosine-contract"].correctAnswer,
      answerLabel: t("정답: cosine은 정규화된 방향 비교", "Answer: cosine compares normalized directions"),
      correctFeedback: t(
        "맞았습니다. 높은 cosine은 이 table과 학습 목적 안의 관계이며 동의어·인과를 보장하지 않습니다.",
        "Right. High cosine is a relation inside this table and objective; it guarantees neither synonymy nor causality.",
      ),
      incorrectFeedback: t(
        "dot/(norm·norm)에서 양수 배율이 분자와 norm에 함께 들어가 약분되는 것을 계산해 보세요.",
        "Compute dot/(norm·norm): a positive scale enters both numerator and norm, then cancels.",
      ),
    },
    {
      id: "pooling-order",
      hints: {
        "pad-must-enter-denominator": t("뒤에 빈 칸만 추가하면 평균이 달라져야 할까요?", "Should adding padding change the mean?"),
        "mean-preserves-order": t("두 항의 덧셈 순서를 바꿔 보세요.", "Swap the order of two summands."),
      },
      review: { href: "#pooling", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "PAD를 mask하고 단순 평균을 내는 pooling이 할 수 있는 것과 없는 것은?",
        "What can masked plain-mean pooling do, and what is its limitation?",
      ),
      options: [
        { value: "pad-must-enter-denominator", label: t("PAD도 평균 분모에 반드시 포함해야 한다", "PAD must always enter the mean denominator") },
        { value: "masked-mean-drops-pad-and-order", label: t("PAD는 제외, 순서는 소실", "Ignores PAD and loses order") },
        { value: "mean-preserves-order", label: t("평균만으로 모든 token 순서를 보존한다", "A mean alone preserves every token order") },
      ],
      correctAnswer: embeddingQuestions["pooling-order"].correctAnswer,
      answerLabel: t("정답: padding에 영향받지 않고, 순서는 구분하지 못함", "Answer: unaffected by padding, blind to order"),
      correctFeedback: t(
        "맞았습니다. lookup row 배열에는 순서가 남지만 교환법칙이 있는 평균에서 사라져 다음 장의 order-aware state가 필요합니다.",
        "Right. Lookup rows retain order, but a commutative mean erases it, motivating order-aware state in the next chapter.",
      ),
      incorrectFeedback: t(
        "[cat,runs,dog]과 [dog,runs,cat]에서 꺼낸 행의 순서와 합을 각각 견줘 보세요.",
        "Compare the row arrays and then the sums for [cat,runs,dog] and [dog,runs,cat].",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "READ THE EMBEDDING RULE",
        title: t("token ID에서 순서를 잃는 pooling까지 이어 보세요", "Follow token IDs all the way to order-losing pooling"),
        description: t(
          "다섯 문제와 필수 lookup·gradient 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required lookup-and-gradient lab to complete the chapter.",
        ),
        correct: t("임베딩 규칙을 정확히 읽었습니다", "You read the embedding rules correctly"),
        incorrect: t("token, 행, 유사도, pooling을 다시 차례로 따라가 보세요", "Trace tokens, rows, similarity, and pooling again"),
        checkAnswers: t("임베딩 규칙 확인하기", "Check the embedding rule"),
        completed: t("이해 확인 완료 — 필수 lookup·gradient 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required lookup-and-gradient lab is done."),
        retry: t("tokenizer, lookup, gradient, cosine, pooling 가운데 아직 헷갈리는 것이 있습니다.", "Some of tokenizer, lookup, gradient, cosine, and pooling are still mixed up."),
        idle: t("다섯 답을 고른 뒤 임베딩 규칙을 확인하세요.", "Choose all five answers, then check the embedding rule."),
      }}
    />
  );
}
