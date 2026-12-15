import { sequenceQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof sequenceQuestions;

export function SequencesConceptCheck({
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
      id: "hidden-shape",
      hints: {
        "hidden-keeps-entire-sequence": t("한 시점의 상태와 전체 기록의 축을 비교하세요.", "Compare the axes of one state and the full trace."),
        "hidden-is-vocabulary": t("어휘를 늘리면 기억의 폭도 반드시 커질까요?", "Must memory width grow with the vocabulary?"),
      },
      review: { href: "#recurrence", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "embedding 입력 [B,T,D]를 RNN에 통과시켰을 때, 모든 시점의 hidden을 모은 것과 마지막 hidden state의 shape는?",
        "After an RNN consumes embedding input [B,T,D], what are the shapes of the full hidden trace and final hidden state?",
      ),
      options: [
        { value: "hidden-keeps-entire-sequence", label: t("마지막 state가 원본 [B,T,D] 전체를 무손실로 저장", "the final state losslessly stores all of [B,T,D]") },
        { value: "hidden-is-bh-trace-is-bth", label: t("trace [B,T,H], 마지막 state [B,H]", "trace [B,T,H], final state [B,H]") },
        { value: "hidden-is-vocabulary", label: t("둘 다 vocabulary 축 [V]", "both use the vocabulary axis [V]") },
      ],
      correctAnswer: sequenceQuestions["hidden-shape"].correctAnswer,
      answerLabel: t("정답: 시간축 trace와 압축된 마지막 state", "Answer: a time-axis trace and compressed final state"),
      correctFeedback: t(
        "맞았습니다. cell은 위치마다 H차원 state를 만들고, 마지막 state는 전체 입력을 그대로 보관하는 배열이 아니라 학습된 압축입니다.",
        "Right. The cell produces an H-dimensional state per position; the final state is a learned compression, not a lossless copy of the input.",
      ),
      incorrectFeedback: t(
        "batch B와 hidden 폭 H는 그대로입니다. token 위치 T는 모든 시점을 모은 쪽에만 남는지 확인하세요.",
        "Check where token axis T remains: batch B and hidden width H survive in both, but only the full trace retains T.",
      ),
    },
    {
      id: "shared-recurrence",
      hints: {
        "mean-first-then-cell": t("먼저 평균을 내면 순서를 어디에 보관하나요?", "Where would averaging first retain order?"),
        "sort-before-recurrence": t("정렬하면 원래 문장의 순서를 되찾을 수 있나요?", "Could sorting retain the original word order?"),
      },
      review: { href: "#recurrence", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "같은 token들의 순서만 뒤집어도 스칼라 RNN의 마지막 state가 달라질 수 있는 이유는?",
        "Why can reversing the same token multiset change a scalar RNN's final state?",
      ),
      options: [
        { value: "mean-first-then-cell", label: t("항상 먼저 평균을 내기 때문", "it always averages before applying the cell") },
        { value: "sort-before-recurrence", label: t("RNN이 token을 자동 정렬하기 때문", "the RNN automatically sorts tokens") },
        { value: "same-cell-updates-ordered-state", label: t("같은 셀이 직전 상태와 입력을 함께 쓴다", "Each step uses the prior state and current input") },
      ],
      correctAnswer: sequenceQuestions["shared-recurrence"].correctAnswer,
      answerLabel: t("정답: 같은 cell로 state를 순서대로 update한다", "Answer: a shared cell with ordered state updates"),
      correctFeedback: t(
        "맞았습니다. 같은 weight를 재사용해도 각 시점은 서로 다른 prefix state를 입력받습니다.",
        "Right. Reusing the same weights does not make timesteps identical: each receives a different prefix state.",
      ),
      incorrectFeedback: t(
        "h₁을 계산한 결과가 h₂의 입력으로 들어가는 recurrence를 한 단계씩 펼쳐 보세요.",
        "Unroll the recurrence one step at a time and follow h1 into the computation of h2.",
      ),
    },
    {
      id: "temporal-gradient",
      hints: {
        "one-direct-gradient": t("처음과 끝 사이에 거치는 갱신 횟수를 세세요.", "Count the updates between the first and last steps."),
        "forward-zero-means-gradient-zero": t("함숫값이 0인 점에서도 기울기가 있을까요?", "Can a function equal zero and still have a slope?"),
      },
      review: { href: "#gradient", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "마지막 state의 첫 token 민감도 ∂h_T/∂x₀가 긴 sequence에서 작아질 수 있는 직접적인 이유는?",
        "What directly makes final-state sensitivity ∂h_T/∂x_0 to the first token shrink across a long sequence?",
      ),
      options: [
        { value: "product-of-local-jacobians", label: t("시간축 local Jacobian들을 연속으로 곱하기 때문", "it multiplies local Jacobians along the time axis") },
        { value: "one-direct-gradient", label: t("모든 token에 하나의 동일한 직접 gradient가 가기 때문", "one identical direct gradient reaches every token") },
        { value: "forward-zero-means-gradient-zero", label: t("forward state가 작으면 정의상 gradient가 항상 0이기 때문", "a small forward state makes the gradient exactly zero by definition") },
      ],
      correctAnswer: sequenceQuestions["temporal-gradient"].correctAnswer,
      answerLabel: t("정답: 시간축을 따라 이어지는 chain rule의 곱", "Answer: a temporal chain-rule product"),
      correctFeedback: t(
        "맞았습니다. 각 factor의 크기가 1보다 작으면 긴 곱은 소실될 수 있습니다. forward 기억과 gradient 보존은 같은 주장이 아닙니다.",
        "Right. If factor magnitudes stay below one, the long product can vanish. Forward memory and gradient preservation are different claims.",
      ),
      incorrectFeedback: t(
        "첫 입력이 마지막 state에 닿기까지 거치는 recurrent edge마다 미분 factor가 하나씩 붙습니다.",
        "Each recurrent edge between the first input and final state contributes another derivative factor.",
      ),
    },
    {
      id: "lstm-cell-update",
      hints: {
        "output-overwrites-cell": t("셀 안에 남길 값과 밖으로 꺼낼 값을 나누세요.", "Separate stored memory from exposed output."),
        "input-gate-copies-raw-input": t("입력 게이트에 곱해지는 후보값이 어떻게 만들어지나요?", "How is the candidate multiplied by the input gate computed?"),
      },
      review: { href: "#gates", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "이 장의 연습용 LSTM에서 cell state를 갱신하는 올바른 식은?",
        "Which formula correctly updates the cell state in this chapter's teaching LSTM?",
      ),
      options: [
        { value: "forget-carry-plus-input-candidate", label: "cₜ = fₜ·cₜ₋₁ + iₜ·gₜ" },
        { value: "output-overwrites-cell", label: "cₜ = oₜ·hₜ₋₁" },
        { value: "input-gate-copies-raw-input", label: "cₜ = iₜ·xₜ" },
      ],
      correctAnswer: sequenceQuestions["lstm-cell-update"].correctAnswer,
      answerLabel: t("정답: 넘겨받은 기억과 새로 쓸 후보를 더한다", "Answer: add the carry and candidate-write branches"),
      correctFeedback: t(
        "맞았습니다. forget gate는 이전 cell에서 넘길 양을, input gate는 새 후보를 쓸 양을 조절하고, output gate는 바깥으로 드러낼 hidden만 조절합니다.",
        "Right. The forget gate controls prior-cell carry, the input gate controls candidate write, and the output gate only controls exposed hidden state.",
      ),
      incorrectFeedback: t(
        "f·c_prev는 기억을 넘기고(carry), i·g는 새로 쓰고(write), o·tanh(c)는 드러냅니다(reveal). 세 역할을 나눠 보세요.",
        "Separate f·c_prev, i·g, and o·tanh(c) into carry, write, and reveal roles.",
      ),
    },
    {
      id: "causal-prefix",
      hints: {
        "state-reads-future-token": t("예측 시점에 다음 단어를 이미 알고 있나요?", "Is the next word known at prediction time?"),
        "attention-needs-no-position-or-mask": t("미래를 가리는 일과 순서를 알려 주는 일을 구분하세요.", "Distinguish hiding the future from encoding order."),
      },
      review: { href: "#order", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "causal next-token 모델에서 시점 t의 state와 다음 장 Attention으로의 전이를 올바르게 설명한 것은?",
        "Which statement correctly describes state at time t in a causal next-token model and the transition to Attention?",
      ),
      options: [
        { value: "state-reads-future-token", label: t("hₜ는 정답을 위해 미래 token을 미리 읽어야 한다", "h_t must read future tokens to obtain the answer") },
        { value: "attention-needs-no-position-or-mask", label: t("Attention은 위치 정보와 mask 없이도 순서와 인과를 저절로 안다", "Attention automatically knows order and causality without position or masking") },
        { value: "state-uses-current-and-past-only", label: t("현재까지 읽고 먼 위치와 직접 연결", "Read through t and attend directly to earlier positions") },
      ],
      correctAnswer: sequenceQuestions["causal-prefix"].correctAnswer,
      answerLabel: t("정답: prefix-only state, 더 짧은 정보 경로", "Answer: prefix-only state and a shorter information path"),
      correctFeedback: t(
        "맞았습니다. Attention의 Q/K/V 계산은 다음 장에서 다루며, position과 causal mask도 별도 규칙으로 남습니다.",
        "Right. The next chapter handles Q/K/V computation; position and causal masking remain separate rules.",
      ),
      incorrectFeedback: t(
        "생성 시점에 아직 존재하지 않는 미래 입력을 읽으면 leakage입니다. Attention도 순서·인과 규칙을 따로 받아야 합니다.",
        "Reading a future input that does not yet exist during generation is leakage. Attention also needs explicit order and causality rules.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE THE SEQUENCE RULE",
        title: t("순서, gradient, gate, 미래를 보지 않는 앞부분을 연결하세요", "Connect order, gradients, gates, and causal prefixes"),
        description: t(
          "다섯 문제와 필수 기억 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required sequence-memory lab to complete the chapter.",
        ),
        correct: t("시퀀스 규칙을 정확히 추적했습니다", "You traced the sequence rules correctly"),
        incorrect: t("hidden, gradient, cell, causal 조건을 다시 따라가 보세요", "Trace the hidden state, gradients, cell, and causality again"),
        checkAnswers: t("시퀀스 규칙 확인하기", "Check the sequence rule"),
        completed: t("이해 확인 완료 — 필수 기억 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required sequence-memory lab is done."),
        retry: t("순서, gradient, gate, causal 조건 가운데 아직 헷갈리는 것이 있습니다.", "Some of order, gradients, gates, and causality are still mixed up."),
        idle: t("다섯 답을 고른 뒤 시퀀스 규칙을 확인하세요.", "Choose all five answers, then check the sequence rule."),
      }}
    />
  );
}
