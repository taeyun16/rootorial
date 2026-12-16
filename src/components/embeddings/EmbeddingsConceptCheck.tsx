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
      hintExample: t(
        "한 목록에는 kitten이 있고 다른 목록에는 kit과 ##ten만 있습니다. 각 목록에 있는 조각만 써서 kitten을 만들어 보세요.",
        "One vocabulary has kitten. Another has only kit and ##ten. Build kitten using only the pieces available in each vocabulary.",
      ),
      review: { href: "#tokenizer", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "같은 단어 kitten을 어떤 모델은 토큰 하나로, 이 실습은 kit와 ##ten 두 조각으로 읽습니다. 왜 다를까요?",
        "One model reads kitten as a single token. This exercise splits it into kit and ##ten. Why can the same word split differently?",
      ),
      options: [
        { value: "one-word-one-token", label: t("띄어쓰기마다 항상 토큰이 하나 생긴다", "Each space always starts exactly one token") },
        { value: "tokens-depend-on-tokenizer", label: t("모델마다 어휘 목록과 분할 규칙이 다르다", "Vocabulary and splitting rules differ") },
        { value: "ids-measure-meaning", label: t("번호가 클수록 더 긴 단어를 가리킨다", "Larger token numbers stand for longer words") },
      ],
      correctAnswer: embeddingQuestions["tokenizer-contract"].correctAnswer,
      correctFeedback: t(
        "토큰 번호는 해당 모델의 어휘 목록에서 한 행을 가리킵니다. 목록에 kitten이 통째로 있는지, 조각으로만 있는지에 따라 읽는 방법이 달라질 수 있습니다.",
        "A token ID points to a row in the model’s vocabulary. One vocabulary may list kitten as a whole word while another only lists smaller pieces.",
      ),
      incorrectFeedback: t(
        "토큰을 나누는 도구는 모델의 어휘 목록과 분할 규칙을 따릅니다. 이 실습에서는 kit 뒤에 이어지는 조각을 ##ten으로 표시해 kitten 한 단어에 번호 두 개를 붙입니다.",
        "A tokenizer follows its model’s vocabulary and splitting rules. Here ##ten marks a continuation after kit, so the one word kitten gets two IDs.",
      ),
    },
    {
      id: "lookup-shape",
      hints: {
        "ids-bt-to-one-vector-d": t("각 위치에서 읽은 행을 어디에 담아야 할까요?", "Where would each position keep its row?"),
        "ids-bt-to-vocabulary-btv": t("어휘 크기와 한 행의 폭을 구분하세요.", "Compare vocabulary size with row width."),
      },
      hintExample: t(
        "문장 두 개에 토큰이 세 개씩 있고 표 한 행에는 숫자 네 개가 있습니다. ID마다 행 하나를 복사하면 문장마다 몇 줄, 한 줄에 몇 칸이 생기나요?",
        "Take two sentences of three tokens each and four numbers per table row. Copy one row per ID. How many rows per sentence and numbers per row do you get?",
      ),
      review: { href: "#lookup", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "문장 B개에 토큰 번호가 T개씩 있어 번호 표는 [B,T]입니다. 임베딩 표 E[V,D]에는 토큰 V개가 각각 숫자 D개로 저장됩니다. 각 번호에 해당하는 행을 꺼내면 결과 배열은 어떤 모양일까요?",
        "B sentences each contain T token IDs, giving an array [B,T]. The embedding table E[V,D] stores D numbers for each of V tokens. What shape do you get after looking up every ID?",
      ),
      options: [
        { value: "ids-bt-to-one-vector-d", label: "[B,T] → [D]" },
        { value: "ids-bt-to-vocabulary-btv", label: "[B,T] → [B,T,V]" },
        { value: "ids-bt-to-vectors-btd", label: "[B,T] → [B,T,D]" },
      ],
      correctAnswer: embeddingQuestions["lookup-shape"].correctAnswer,
      correctFeedback: t(
        "문장 두 개에 토큰 세 개씩 있고 번호마다 숫자 네 개를 꺼내면 모양은 [2,3,4]입니다. 어휘 수 V는 꺼낼 수 있는 행의 수입니다.",
        "Two sentences with three tokens each give [2,3,4] when every lookup returns four numbers. V counts the rows available to choose from.",
      ),
      incorrectFeedback: t(
        "문장 B개와 토큰 위치 T개는 그대로 둡니다. 번호 하나를 숫자 D개로 바꾸므로 마지막에 D가 붙습니다.",
        "Keep the B sentences and T positions. Each ID turns into a row of D numbers, adding the final dimension D.",
      ),
    },
    {
      id: "repeated-gradient",
      hints: {
        "duplicates-are-deduplicated": t("같은 행을 두 번 읽었다면 돌아오는 경로는 몇 개인가요?", "How many paths lead back to a row used twice?"),
        "all-rows-receive-gradient": t("한 번도 꺼내지 않은 행으로 연결된 경로가 있나요?", "Is there a path back to an unused row?"),
      },
      hintExample: t(
        "2번 행의 같은 칸에 첫 등장에서는 +3, 두 번째에는 −1이 돌아옵니다. 두 기여를 모두 반영하면 그 칸에 얼마가 쌓일까요?",
        "For one cell in row 2, the first use sends back +3 and the second sends back −1. What accumulates in that cell when you count both?",
      ),
      review: { href: "#gradient", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "한 묶음에 2번 토큰은 두 번, 5번 토큰은 한 번 나옵니다. 가중치 감쇠(weight decay)를 쓰지 않을 때, 각 위치에서 온 기울기는 임베딩 표에 어떻게 쌓일까요?",
        "Token 2 appears twice and token 5 once in a batch. Without weight decay, how do the gradients from these positions accumulate in the embedding table?",
      ),
      options: [
        { value: "referenced-rows-sum-contributions", label: t("2번에 두 번, 5번에 한 번 누적", "Two additions to row 2, one to row 5") },
        { value: "duplicates-are-deduplicated", label: t("같은 번호가 반복되면 한 번만 더한다", "Add just once for each distinct token") },
        { value: "all-rows-receive-gradient", label: t("표의 모든 행에 같은 기울기를 더한다", "Add the same gradient to every row") },
      ],
      correctAnswer: embeddingQuestions["repeated-gradient"].correctAnswer,
      correctFeedback: t(
        "같은 행을 두 번 읽었으면 두 곳에서 온 기울기를 모두 더합니다. 가령 한 칸에 +3과 −3이 오면 두 번 다 반영해도 합은 0입니다.",
        "Both uses of the same row contribute. If one cell gets +3 and −3, its sum is zero even though both contributions counted.",
      ),
      incorrectFeedback: t(
        "2번 행은 두 번 꺼냈으므로 두 곳에서 온 기울기를 칸마다 더합니다. 5번 행에는 한 번만 더하고, 읽지 않은 행에는 이 조회에서 온 기울기가 없습니다.",
        "Row 2 was read twice, so add both contributions cell by cell. Row 5 receives one. Unused rows receive no gradient from this lookup.",
      ),
    },
    {
      id: "cosine-contract",
      hints: {
        "larger-id-more-similar": t("화살표를 같은 방향으로 늘리면 비교하는 두 화살표 사이의 각도도 바뀔까요?", "If you stretch an arrow in the same direction, does its angle to the other arrow change?"),
        "zero-vector-cosine-zero": t("벡터의 길이가 0이면 분모는 얼마인가요?", "What is the denominator for a zero-length vector?"),
      },
      hintExample: t(
        "[1, 2]와 [7, 14]를 원점에서 출발하는 화살표로 그리세요. 같은 기준 화살표와 이루는 각도가 달라졌나요?",
        "Draw [1, 2] and [7, 14] as arrows from the origin. Does the angle each makes with a fixed reference arrow change?",
      ),
      review: { href: "#geometry", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "길이가 0이 아닌 두 벡터 중 하나를 7배로 늘리면 코사인 유사도는 어떻게 될까요? 한쪽 길이가 0인 경우도 함께 생각해 보세요.",
        "Scale one of two nonzero vectors by seven. What happens to cosine similarity? Also consider the separate case where a vector has length zero.",
      ),
      options: [
        { value: "larger-id-more-similar", label: t("7배로 늘리면 방향은 같아도 유사도는 커진다", "Scaling by seven increases similarity even at the same angle") },
        { value: "zero-vector-cosine-zero", label: t("7배로 늘려도 같고 길이 0이면 유사도는 0이다", "No change when scaled, and zero similarity for zero length") },
        { value: "angle-not-id-or-magnitude", label: t("7배로 늘려도 같고 길이 0이면 정의되지 않는다", "No change when scaled, and undefined for zero length") },
      ],
      correctAnswer: embeddingQuestions["cosine-contract"].correctAnswer,
      correctFeedback: t(
        "화살표를 같은 방향으로 늘리면 두 화살표 사이의 각도는 그대로입니다. 코사인 유사도는 이 각도로 결정됩니다. 길이가 0이면 방향을 정할 수 없습니다.",
        "Stretching an arrow without turning it keeps the angle between the arrows unchanged. Cosine similarity depends on that angle. An arrow of length zero has no direction.",
      ),
      incorrectFeedback: t(
        "벡터를 7배로 늘리면 내적과 길이가 모두 7배가 되어 나눌 때 약분됩니다. 길이가 0인 벡터는 0으로 나눠야 하므로 코사인 유사도를 구할 수 없습니다.",
        "Scaling by 7 multiplies both the dot product and that vector’s length by 7, so the factors cancel. For a zero vector the denominator is zero and cosine similarity is undefined.",
      ),
    },
    {
      id: "pooling-order",
      hints: {
        "pad-must-enter-denominator": t("뒤에 빈 칸만 추가하면 평균이 달라져야 할까요?", "Should adding padding change the mean?"),
        "mean-preserves-order": t("두 항의 덧셈 순서를 바꿔 보세요.", "Swap the order of two summands."),
      },
      hintExample: t(
        "빈칸을 빼고 [2, 6, 빈칸]과 [6, 2, 빈칸, 빈칸]의 평균을 구해 보세요. 평균만 보고 어느 쪽에서 2가 먼저 나왔는지 알 수 있나요?",
        "Ignore blanks and average [2, 6, blank] and [6, 2, blank, blank]. From the means alone, can you tell which list had 2 first?",
      ),
      review: { href: "#pooling", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "길이를 맞추려고 넣은 빈칸(PAD)을 빼고 나머지 토큰 벡터의 평균을 냅니다. 이렇게 문장을 요약하면 어떤 정보가 남고 무엇을 잃을까요?",
        "Ignore the padding (PAD) used to match sentence lengths and average the remaining token vectors. What information does this summary keep or lose?",
      ),
      options: [
        { value: "pad-must-enter-denominator", label: t("빈칸도 개수에 넣어 평균을 낸다", "Include padding in the count when taking the mean") },
        { value: "masked-mean-drops-pad-and-order", label: t("빈칸은 빼고 단어 순서는 잃는다", "Ignore padding and lose the word order") },
        { value: "mean-preserves-order", label: t("평균으로 원래 순서를 복원할 수 있다", "Recover the original order from the average") },
      ],
      correctAnswer: embeddingQuestions["pooling-order"].correctAnswer,
      correctFeedback: t(
        "벡터를 한 행씩 놓으면 어떤 단어가 먼저 나왔는지 알 수 있습니다. 평균만 남기면 어떤 행을 먼저 더했는지 알 수 없습니다.",
        "In a table you can see which row came first. A mean keeps the same value when you swap those rows, so it cannot tell you their order.",
      ),
      incorrectFeedback: t(
        "빈칸(PAD)은 더할 때도 개수를 셀 때도 뺍니다. (2+6)÷2와 (6+2)÷2는 모두 4입니다. 빈칸 수와 단어 순서가 달라도 같은 평균이 나올 수 있습니다.",
        "Skip padding in both the sum and the count. (2+6)÷2 and (6+2)÷2 both give 4. Different amounts of padding and different word orders can produce the same mean.",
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
        title: t("단어를 숫자로 바꾸고 문장의 평균을 구해 보세요", "Turn words into numbers and average a sentence"),
        description: t(
          "다섯 문제와 필수 행 찾기와 기울기 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required lookup-and-gradient lab to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("임베딩 규칙 확인하기", "Check the embedding rule"),
        completed: t("이해 확인 완료 — 필수 행 찾기와 기울기 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required lookup-and-gradient lab is done."),
        idle: t("다섯 답을 고른 뒤 임베딩 규칙을 확인하세요.", "Choose all five answers, then check the embedding rule."),
      }}
    />
  );
}
