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
      review: { href: "#roles", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "decoder query 하나가 source 행 세 개를 읽을 때 query, key, value의 역할을 올바르게 나눈 것은?",
        "When one decoder query reads three source rows, which statement correctly separates query, key, and value roles?",
      ),
      options: [
        {
          value: "values-rank-keys",
          label: t("value가 먼저 key의 순위를 정하고 query는 마지막에 더한다", "values rank keys first, then the query is added at the end"),
        },
        {
          value: "query-compares-keys",
          label: t("query와 key로 가중치를 정해 value를 합친다", "Query–key scores weight the values"),
        },
        {
          value: "keys-average-queries",
          label: t("key들이 여러 query를 먼저 평균내고 그 평균이 context가 된다", "keys average all queries first, and that average becomes context"),
        },
      ],
      correctAnswer: attentionQuestions["qk-roles"].correctAnswer,
      answerLabel: t("정답: query가 key와 비교해 어느 value를 얼마나 읽을지 정합니다", "Answer: the query compares keys and routes values"),
      correctFeedback: t(
        "맞았습니다. key는 그 source 행이 지금 query와 얼마나 맞는지 점수를 매기는 데 쓰이고, value는 그 행이 context에 보낼 내용입니다. key와 value는 같은 행끼리 짝이 맞아야 합니다.",
        "Right. A key scores how well its source row matches the current query, while the value is the content that row contributes to context. Key-value row identity must stay aligned.",
      ),
      incorrectFeedback: t(
        "점수를 만드는 q·k와 최종 context를 만드는 α·V를 분리하세요. value는 key 순위를 정하지 않고, query도 마지막에 단순히 더하지 않습니다.",
        "Separate q·k, which creates scores, from alpha·V, which creates context. Values do not rank keys, and the query is not simply added at the end.",
      ),
    },
    {
      id: "score-shape",
      hints: {
        "scores-dk-dv": t("내적을 마치면 특성 축은 어떻게 되나요?", "What happens to the feature dimension after a dot product?"),
        "scores-nk-dv": t("점수 표를 만들 때 값 벡터의 폭이 필요한가요?", "Do scores depend on value width?"),
      },
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "Q의 shape가 [Nq,dₖ], K가 [Nk,dₖ]일 때 QKᵀ의 shape는?",
        "If Q has shape [Nq,d_k] and K has shape [Nk,d_k], what is the shape of QK transpose?",
      ),
      options: [
        { value: "scores-dk-dv", label: "[dₖ,dᵥ]" },
        { value: "scores-nk-dv", label: "[Nk,dᵥ]" },
        { value: "scores-nq-nk", label: "[Nq,Nk]" },
      ],
      correctAnswer: attentionQuestions["score-shape"].correctAnswer,
      answerLabel: t("정답: query 행 × key 열 = [Nq,Nk]", "Answer: query rows by key columns gives [Nq,Nk]"),
      correctFeedback: t(
        "맞았습니다. dₖ 축이 내적으로 사라지고 query 수와 key 수가 남습니다. 이 장의 필수 lab은 Nq=1이므로 한 key-axis score row를 봅니다.",
        "Right. The shared d_k axis is summed away, leaving the number of queries and keys. The required lab uses Nq=1, so it shows a single row of key scores.",
      ),
      incorrectFeedback: t(
        "맞닿는 dₖ를 내적해 없앤 뒤 바깥 축을 읽으세요. value 폭 dᵥ는 아직 score 계산에 등장하지 않습니다.",
        "Sum over the matching d_k dimensions, then read the outer axes. Value width d_v has not entered the score calculation yet.",
      ),
    },
    {
      id: "softmax-axis",
      hints: {
        "queries-within-each-key": t("한 질문이 참고할 후보를 어느 방향으로 읽나요?", "Along which axis are candidates for one query?"),
        "all-cells-globally": t("두 번째 질문을 추가하면 첫 질문의 합도 바뀔까요?", "Should adding a query change the first row’s sum?"),
      },
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "여러 query가 여러 source key를 읽을 때 softmax를 적용할 축과 그 결과는?",
        "When multiple queries read multiple source keys, which axis receives softmax, and what always holds afterwards?",
      ),
      options: [
        {
          value: "keys-within-each-query",
          label: t("각 질문마다 키 축의 합이 1이 되게 한다", "Normalize over keys per query"),
        },
        {
          value: "queries-within-each-key",
          label: t("key마다 query 축으로 적용해 key가 query를 고르게 한다", "apply it across queries within each key so each key selects a query"),
        },
        {
          value: "all-cells-globally",
          label: t("score 표 전체를 한 번에 정규화해 모든 셀 합만 1로 만든다", "normalize the entire score table at once so only the global cell sum is one"),
        },
      ],
      correctAnswer: attentionQuestions["softmax-axis"].correctAnswer,
      answerLabel: t("정답: query마다 key 축으로 softmax", "Answer: key-axis softmax per query"),
      correctFeedback: t(
        "맞았습니다. 각 query는 자신의 source routing 분포를 가집니다. 안정적 softmax는 같은 row의 최댓값을 먼저 빼도 결과 분포를 바꾸지 않습니다.",
        "Right. Every query owns its own source-routing distribution. Stable softmax can subtract that row's maximum without changing the resulting distribution.",
      ),
      incorrectFeedback: t(
        "한 query가 어떤 source row들을 얼마나 읽는지 묻고 있습니다. 따라서 그 query의 key 점수끼리 경쟁해야 하며, 표 전체나 query 축으로 섞으면 안 됩니다.",
        "The question asks how much one query reads each source row. Its key scores must compete with one another; do not mix the entire table or normalize across queries.",
      ),
    },
    {
      id: "value-context",
      hints: {
        "weights-pick-one-value": t("두 가중치가 모두 양수라면 둘째 행의 기여는 얼마인가요?", "If both weights are positive, what does row two contribute?"),
        "keys-become-context": t("키와 값의 폭이 다르면 결과의 폭은 무엇을 따를까요?", "When widths differ, which width does the output inherit?"),
      },
      review: { href: "#routing", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "weights [Nq,Nk]와 values [Nk,dᵥ]에서 context를 만드는 올바른 규칙은?",
        "Which rule correctly creates context from weights [Nq,Nk] and values [Nk,d_v]?",
      ),
      options: [
        {
          value: "weights-pick-one-value",
          label: t("weight로 key를 섞고, value의 폭 dᵥ는 쓰지 않는다", "mix keys with the weights and never use value width d_v"),
        },
        {
          value: "weights-mix-values",
          label: t("각 weight와 같은 source 행의 value를 곱해 더하고 [Nq,dᵥ]를 만든다", "take a weighted sum of values from matching source rows to produce [Nq,d_v]"),
        },
        {
          value: "keys-become-context",
          label: t("weight 벡터 [Nk] 자체가 최종 context이므로 V를 곱하지 않는다", "treat the weight vector [Nk] itself as final context and never multiply by V"),
        },
      ],
      correctAnswer: attentionQuestions["value-context"].correctAnswer,
      answerLabel: t("정답: αV는 value들을 비율대로 섞은 것입니다", "Answer: alpha V is a soft mixture of values"),
      correctFeedback: t(
        "맞았습니다. 양수 weight가 여럿 남으면 value 여러 개가 함께 기여합니다. attention은 기본적으로 가장 큰 하나만 꺼내는(argmax) 방식이 아닙니다.",
        "Right. When several positive weights remain, several values contribute. Attention is not an argmax hard-retrieval operation by default.",
      ),
      incorrectFeedback: t(
        "key는 위치를 찾기 위한 비교 재료이고 context의 내용은 value에서 옵니다. α의 모든 항과 같은 row의 V를 곱해 더하세요.",
        "Keys are comparison material for locating information; context content comes from values. Multiply every alpha entry by the value from the same row and add them.",
      ),
    },
    {
      id: "attention-boundary",
      hints: {
        "all-token-self-attention-now": t("질문과 원본 행을 만든 쪽이 같은지 보세요.", "Do the query and source rows come from the same input?"),
        "multi-head-and-mask-now": t("현재 예제의 질문 수와 헤드 수를 먼저 세어 보세요.", "Count the queries and heads in this example."),
      },
      review: { href: "#transfer", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "이 장과 다음 Self-Attention 장의 범위를 가장 정확히 나눈 설명은?",
        "Which statement most accurately separates this chapter from the next Self-Attention chapter?",
      ),
      options: [
        {
          value: "all-token-self-attention-now",
          label: t("이 장에서 이미 모든 token을 query로 쌓아 같은 sequence끼리 전부 비교한다", "this chapter already stacks every token as a query and compares the sequence with itself"),
        },
        {
          value: "multi-head-and-mask-now",
          label: t("이 장을 마치려면 scaling, causal mask, multi-head 조립까지 해야 한다", "completing this chapter requires scaling, causal masking, and multi-head assembly"),
        },
        {
          value: "single-query-cross-attention-first",
          label: t("한 질문으로 읽기 → 모든 행이 질문하기", "One decoder query now, a query per token next"),
        },
      ],
      correctAnswer: attentionQuestions["attention-boundary"].correctAnswer,
      answerLabel: t("정답: 단일-query cross-attention부터", "Answer: single-query cross-attention first"),
      correctFeedback: t(
        "맞았습니다. 이번 장은 Q/K/V 역할과 soft routing을 분리해 익힙니다. 다음 장에서 같은 sequence의 모든 query와 추가 규칙을 조립합니다.",
        "Right. This chapter isolates Q/K/V roles and soft routing. The next chapter assembles every query from the same sequence plus the additional rules.",
      ),
      incorrectFeedback: t(
        "이 장의 완료 조건에는 decoder query 하나와 source memory만 쓰입니다. scaling, causal mask, 모든 token의 학습되는 projection, multi-head를 실행했다면 다음 장의 내용을 미리 한 것입니다.",
        "The required path here uses only one decoder query and the source memory. Scaling, causal masking, learned all-token projections, and multiple heads belong to the next chapter.",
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
        title: t("query, key, value가 맡는 일을 끝까지 따라가 보세요", "Trace the roles of query, key, and value end to end"),
        description: t(
          "다섯 문제와 필수 Attention 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required Attention lab to complete the chapter.",
        ),
        correct: t("Attention 규칙을 정확히 추적했습니다", "You traced the Attention rules correctly"),
        incorrect: t("score, softmax, value를 다시 차례로 따라가 보세요", "Trace scores, softmax, and values again"),
        checkAnswers: t("Attention 규칙 확인하기", "Check the Attention rule"),
        completed: t("이해 확인 완료 — 필수 Attention 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required Attention lab is done."),
        retry: t("Q/K/V의 역할, shape, 이 장이 다루는 범위 가운데 아직 헷갈리는 것이 있습니다.", "Some Q/K/V roles, shapes, or the chapter's scope are still mixed up."),
        idle: t("다섯 답을 고른 뒤 Attention 규칙을 확인하세요.", "Choose all five answers, then check the Attention rule."),
      }}
    />
  );
}
