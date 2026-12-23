import { attentionQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";

type QuestionId = keyof typeof attentionQuestions;

export function AttentionConceptCheck({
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
      id: "qk-roles",
      hints: {
        "values-rank-keys": t("값만 바꾸고 점수 표를 비교하세요.", "Change only the values and compare the scores."),
        "keys-average-queries": t("질문이 한 개일 때도 비교 대상은 몇 개인가요?", "How many matches are possible for a single query?"),
      },
      hintExample: t(
        "도서관에서 검색어를 책 제목과 비교한 뒤 본문을 읽습니다. 검색어, 제목, 본문 중 어느 둘이 일치 점수를 만들고 어디에서 내용을 가져오나요?",
        "In a library, compare a search term with book titles, then read the pages. Which two items give the match score? Which supplies the content?",
      ),
      review: { href: "#roles", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "번역할 다음 단어를 고르려고 원문 세 줄을 살펴봅니다. 이때 질문(query), 단서(key), 가져올 값(value)은 각각 어떤 일을 할까요?",
        "A decoder reads three source rows to choose the next word of a translation. What roles do the query, keys and values play?",
      ),
      options: [
        {
          value: "values-rank-keys",
          label: t("값으로 단서의 순위를 매기고 끝에 질문을 더한다", "Use values to rank keys and add the query at the end"),
        },
        {
          value: "keys-average-queries",
          label: t("단서별로 질문을 평균 내고 그 평균을 답으로 쓴다", "Average the queries for each key and return that average"),
        },
        {
          value: "query-compares-keys",
          label: t("질문과 단서로 비율을 정하고 그 비율로 값을 섞는다", "Compare the query with keys to decide how much of each value to use"),
        },
      ],
      correctAnswer: attentionQuestions["qk-roles"].correctAnswer,
      correctFeedback: t(
        "질문과 단서가 얼마나 맞는지 점수를 내면 각 행을 얼마나 읽을지 정할 수 있습니다. 예를 들어 둘째 행에 70%를 배정하면 그 행의 값에 0.7을 곱합니다.",
        "The match between a query and each key determines the share for that row. If the second row gets 70%, multiply its value by 0.7.",
      ),
      incorrectFeedback: t(
        "먼저 질문과 각 단서를 비교합니다. 그 결과로 정한 비율을 같은 행의 값에 곱해 더합니다. 단서는 비율을 정할 때, 값은 답을 만들 때 쓰입니다.",
        "Compare the query with each key first. Multiply each resulting weight by the value in the same row and add. Keys determine the shares. Values supply the content.",
      ),
    },
    {
      id: "score-shape",
      hints: {
        "scores-dk-dv": t("내적을 마치면 특성 축은 어떻게 되나요?", "What happens to the feature dimension after a dot product?"),
        "scores-nk-dv": t("점수 표를 만들 때 값 벡터의 폭이 필요한가요?", "Do scores depend on value width?"),
      },
      hintExample: t(
        "질문 두 개가 각각 키 세 개와 한 번씩 점수를 매깁니다. 질문마다 한 줄을 그리면 표는 몇 행 몇 열인가요?",
        "Two queries each score three keys once. Draw one row per query. How many rows and columns are there?",
      ),
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "질문 Nq개와 단서 Nk개는 각각 숫자 dₖ개로 표현됩니다. 질문 표 Q[Nq,dₖ]와 단서 표 K[Nk,dₖ]로 만든 점수 표 QKᵀ의 모양은 무엇일까요?",
        "There are Nq queries and Nk keys, each with d_k numbers. Given Q[Nq,d_k] and K[Nk,d_k], what shape is the score table QKᵀ?",
      ),
      options: [
        { value: "scores-dk-dv", label: "[dₖ,dᵥ]" },
        { value: "scores-nk-dv", label: "[Nk,dᵥ]" },
        { value: "scores-nq-nk", label: "[Nq,Nk]" },
      ],
      correctAnswer: attentionQuestions["score-shape"].correctAnswer,
      correctFeedback: t(
        "질문 하나와 단서 하나를 비교하면 점수 하나가 나옵니다. 질문 두 개와 단서 세 개라면 점수 여섯 개가 2행 3열에 들어갑니다.",
        "Each query–key pair gives one score. Two queries and three keys give six scores arranged in two rows and three columns.",
      ),
      incorrectFeedback: t(
        "질문과 단서에 들어 있는 숫자 dₖ쌍을 곱해 더하면 점수 하나만 남습니다. 따라서 표에는 질문 수 Nq와 단서 수 Nk가 남습니다. 가져올 값의 폭 dᵥ는 뒤에서 씁니다.",
        "Multiply the d_k pairs of numbers and add them to get one score. The table has Nq query rows and Nk key columns. The width of the values, d_v, matters later.",
      ),
    },
    {
      id: "softmax-axis",
      hints: {
        "queries-within-each-key": t("한 질문이 참고할 후보를 어느 방향으로 읽나요?", "Along which axis are candidates for one query?"),
        "all-cells-globally": t("두 번째 질문을 추가하면 첫 질문의 합도 바뀔까요?", "Should adding a query change the first row’s sum?"),
      },
      hintExample: t(
        "질문 두 개에 각각 100점씩 나눠 쓸 수 있습니다. 첫 질문이 세 후보에 60, 30, 10점을 쓰면 둘째 질문은 몇 점을 쓸 수 있나요?",
        "Each of two queries has 100 points to distribute. If the first spends 60, 30 and 10 on three keys, how many points can the second spend?",
      ),
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "점수 표의 행은 질문이고 열은 원문의 단서입니다. 점수를 비율로 바꾸는 소프트맥스를 적용한 뒤 어디를 더하면 1이 되어야 할까요?",
        "Rows represent queries and columns represent keys. After softmax turns scores into shares, which shares should add up to one?",
      ),
      options: [
        {
          value: "keys-within-each-query",
          label: t("한 행씩 가로로 더하면 1이다", "Each row sums to one"),
        },
        {
          value: "queries-within-each-key",
          label: t("한 열씩 세로로 더하면 1이다", "Each column sums to one"),
        },
        {
          value: "all-cells-globally",
          label: t("표 전체를 모두 더해야 1이다", "The entire table sums to one"),
        },
      ],
      correctAnswer: attentionQuestions["softmax-axis"].correctAnswer,
      correctFeedback: t(
        "첫 질문이 세 단서에 60%, 30%, 10%를 나눠 줘도 둘째 질문은 다시 100%를 나눠 쓸 수 있습니다. 행마다 기준이 따로 있기 때문입니다.",
        "Even if the first query assigns shares of 60%, 30% and 10%, the second still has its own 100% to distribute. Each row is normalized separately.",
      ),
      incorrectFeedback: t(
        "한 질문이 참고할 단서들은 가로 한 줄에 있습니다. 세로로 더하면 서로 다른 질문을 섞게 됩니다. 질문 두 개라면 각 행의 합은 1이고 표 전체의 합은 2입니다.",
        "The keys for one query run across its row. Adding down a column mixes different queries. With two queries, each row sums to one and the table sums to two.",
      ),
    },
    {
      id: "value-context",
      hints: {
        "weights-pick-one-value": t("작은 쪽도 비율이 0보다 큽니다. 그 행의 값만 두 배로 키우면 합은 그대로일까요?", "Even the smaller weight is positive. If you double just that value, will the sum stay the same?"),
        "keys-become-context": t("단서를 그대로 두고 가져올 값만 바꾸면 답도 달라져야 할까요?", "If the keys stay the same but their values change, should the answer change too?"),
      },
      hintExample: t(
        "두 행의 비중은 ¼과 ¾입니다. 첫 행의 내용은 4, 둘째는 8일 때 4×¼ + 8×¾을 계산해 보세요. 비중만 알 때도 이 수를 구할 수 있나요?",
        "Two rows have weights ¼ and ¾ and carry values 4 and 8. Work out 4×¼ + 8×¾. Could you get that number from the weights alone?",
      ),
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "질문마다 단서 Nk개에 줄 비율을 정했습니다. 각 단서에 딸린 값은 숫자 dᵥ개입니다. 질문 Nq개에 대한 결과 표를 어떻게 만들까요?",
        "Each of Nq queries assigns weights to Nk keys. Every key has a value with d_v numbers. How do you build the output table for these queries?",
      ),
      options: [
        {
          value: "weights-pick-one-value",
          label: t("가장 큰 비율을 받은 행의 값만 가져온다", "Take only the value with the largest weight"),
        },
        {
          value: "weights-mix-values",
          label: t("비율을 같은 행의 값에 곱해 모두 더한다", "Multiply each value by its row’s weight and add the results"),
        },
        {
          value: "keys-become-context",
          label: t("같은 행의 단서에 비율을 곱해 모두 더한다", "Multiply each key by its row’s weight and add the results"),
        },
      ],
      correctAnswer: attentionQuestions["value-context"].correctAnswer,
      correctFeedback: t(
        "두 값 4와 8의 비율이 ¼과 ¾이라면 각각 1과 6을 보탭니다. 결과는 둘을 더한 7입니다. 값이 여러 칸이면 같은 위치끼리 이렇게 계산합니다.",
        "With weights of ¼ and ¾, values 4 and 8 contribute 1 and 6. The result is 7. For longer values, repeat this calculation for each coordinate.",
      ),
      incorrectFeedback: t(
        "키로 정한 비중을 각 행의 값에 곱하고 더합니다. 예제에서는 4×¼ + 8×¾ = 7입니다. 질문마다 값과 폭이 같은 한 행이 생겨 전체 모양은 [Nq,dᵥ]입니다.",
        "Multiply each value by its row’s weight and add. In the example, 4×¼ + 8×¾ = 7. Each query gets a row as wide as a value, giving [Nq,dᵥ].",
      ),
    },
    {
      id: "attention-boundary",
      hints: {
        "all-token-self-attention-now": t("질문과 원본 행을 만든 쪽이 같은지 보세요.", "Do the query and source rows come from the same input?"),
        "multi-head-and-mask-now": t("현재 예제의 질문 수와 헤드 수를 먼저 세어 보세요.", "Count the queries and heads in this example."),
      },
      hintExample: t(
        "원문 세 줄에 바깥 질문 하나를 대면 점수표가 한 줄입니다. 원문의 각 줄이 스스로 질문하면 점수표가 몇 줄이 될까요?",
        "An outside query over three source rows makes a single row of scores. How many score rows would you get if each source row asked its own question?",
      ),
      review: { href: "#transfer", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "이 장의 실습과 다음 장의 셀프 어텐션은 원문 세 단어를 읽습니다. 질문은 각각 어디에서 오나요?",
        "This exercise and the next chapter’s self-attention both read three words. Where do the queries come from in each case?",
      ),
      options: [
        {
          value: "all-token-self-attention-now",
          label: t("두 실습 모두 원문의 모든 단어가 질문한다", "Every source word asks a question in both exercises"),
        },
        {
          value: "single-query-cross-attention-first",
          label: t("이번엔 외부 질문 하나, 다음엔 단어마다 하나다", "One outside query, then one per word"),
        },
        {
          value: "multi-head-and-mask-now",
          label: t("이번 장부터 헤드 여러 개가 각자 질문한다", "Several heads already ask separate questions in this exercise"),
        },
      ],
      correctAnswer: attentionQuestions["attention-boundary"].correctAnswer,
      correctFeedback: t(
        "이 실습은 주어진 질문 하나로 세 단어를 읽습니다. 셀프 어텐션에서는 같은 세 단어가 단서를 제공하고 각자 질문도 만듭니다. 그래서 질문이 세 개가 됩니다.",
        "Here one supplied query reads three words. In self-attention those same three words each supply a key and ask a question, giving three queries.",
      ),
      incorrectFeedback: t(
        "이번 장에서는 바깥에서 온 질문 하나로 원문 세 행을 읽어 점수표가 1행 3열입니다. 다음 장에서는 세 단어가 각자 질문하므로 빈칸을 빼고 보면 점수표가 3행 3열이 됩니다.",
        "Here one outside query reads three source rows, giving a 1-by-3 score table. In the next chapter each word asks its own question. Ignoring padding, three words give a 3-by-3 table.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE THE ATTENTION RULE",
        title: t("질문과 단서를 비교하고 읽어 올 값을 섞어 보세요", "Compare a query with keys and mix the values"),
        description: t(
          "다섯 문제와 필수 Attention 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required Attention lab to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("Attention 규칙 확인하기", "Check the Attention rule"),
        completed: t("이해 확인 완료 — 필수 Attention 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required Attention lab is done."),
        idle: t("다섯 답을 고른 뒤 Attention 규칙을 확인하세요.", "Choose all five answers, then check the Attention rule."),
      }}
    />
  );
}
