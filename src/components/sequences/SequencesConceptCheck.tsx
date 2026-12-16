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
      hintExample: t(
        "문장 하나에서 세 번 읽고 매번 상태를 숫자 두 개로 적습니다. 세 줄을 모두 둔 기록과 마지막 한 줄만 꺼낸 결과에서 어떤 축이 달라지나요?",
        "Read three tokens in one sentence and write two numbers after each token. Which axis disappears when you take only the last state from the three rows?",
      ),
      review: { href: "#recurrence", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "문장 B개를 T개 토큰씩 읽는 RNN의 입력은 [B,T,D]입니다. 토큰마다 입력은 숫자 D개, 기억(은닉 상태)은 숫자 H개입니다. 모든 시점의 기억과 마지막 시점의 기억은 각각 어떤 모양일까요?",
        "An RNN reads B sentences of T tokens each. Each token has D input numbers, giving [B,T,D], and each hidden state stores H numbers. What shapes hold all states and just the final states?",
      ),
      options: [
        { value: "hidden-keeps-entire-sequence", label: t("마지막 기억에 입력 [B,T,D] 전체가 남는다", "The final memory holds all input rows [B,T,D]") },
        { value: "hidden-is-bh-trace-is-bth", label: t("전체 기록 [B,T,H], 마지막 기억 [B,H]", "Full history [B,T,H], final memory [B,H]") },
        { value: "hidden-is-vocabulary", label: t("둘 다 어휘 수 V만 남아 [V]가 된다", "Both keep only the vocabulary size [V]") },
      ],
      correctAnswer: sequenceQuestions["hidden-shape"].correctAnswer,
      correctFeedback: t(
        "예를 들어 두 문장의 토큰을 세 개씩 읽고 매번 숫자 네 개를 남기면 전체 기록은 [2,3,4]입니다. 문장마다 마지막 한 줄만 꺼내면 [2,4]입니다.",
        "For two sentences, three steps and four numbers per step, the full record is [2,3,4]. Keeping only the last row per sentence gives [2,4].",
      ),
      incorrectFeedback: t(
        "문장 B개에서 T번씩 읽고 매번 숫자 H개를 기록하면 전체는 [B,T,H]입니다. 각 문장에서 마지막 기록 하나만 꺼내면 [B,H]가 됩니다.",
        "For B sentences of T steps, saving H numbers per step gives [B,T,H]. Taking just the last record from each sentence leaves [B,H].",
      ),
    },
    {
      id: "shared-recurrence",
      hints: {
        "mean-first-then-cell": t("먼저 평균을 내면 순서를 어디에 보관하나요?", "Where would averaging first retain order?"),
        "sort-before-recurrence": t("정렬하면 원래 문장의 순서를 되찾을 수 있나요?", "Could sorting retain the original word order?"),
      },
      hintExample: t(
        "간단한 규칙으로 시험해 보세요. 0에서 시작해 매번 이전 값의 절반에 새 수를 더합니다. 2, 4 순서와 4, 2 순서로 하면 끝값이 같나요?",
        "Try a simple rule. Start at 0 and add each new number to half the previous state. Do 2 then 4 and 4 then 2 give the same final value?",
      ),
      review: { href: "#recurrence", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "숫자 하나로 기억을 이어 가는 RNN에 같은 토큰을 거꾸로 넣었습니다. 마지막 기억이 달라질 수 있는 이유는 무엇일까요?",
        "An RNN carries one number as its memory. Why can reading the same tokens in reverse order change the final memory?",
      ),
      options: [
        { value: "mean-first-then-cell", label: t("토큰을 읽기 전에 먼저 평균을 낸다", "Average all tokens before reading them") },
        { value: "sort-before-recurrence", label: t("읽기 전에 토큰을 자동으로 정렬한다", "Sort the tokens automatically before reading") },
        { value: "same-cell-updates-ordered-state", label: t("직전 기억과 새 입력을 함께 쓴다", "Update memory using the last state and the new input") },
      ],
      correctAnswer: sequenceQuestions["shared-recurrence"].correctAnswer,
      correctFeedback: t(
        "첫 토큰이 바뀌면 두 번째 계산에 넘겨주는 기억도 달라질 수 있습니다. 매번 같은 계산법을 써도 들어오는 값이 달라집니다.",
        "Changing the first token can change the memory passed to the second step. The rule stays the same, but the numbers it receives can change.",
      ),
      incorrectFeedback: t(
        "이전 결과가 다음 계산에 들어갑니다. 이전 값의 절반에 새 수를 더하는 예에서는 2 다음 4면 1+4=5, 4 다음 2면 2+2=4입니다. 같은 규칙도 순서에 따라 결과가 달라집니다.",
        "Each result feeds the next step. With the half-plus-input rule starting at 0, 2 then 4 gives 1+4=5, while 4 then 2 gives 2+2=4. The same rule can give different results in a different order.",
      ),
    },
    {
      id: "temporal-gradient",
      hints: {
        "one-direct-gradient": t("처음과 끝 사이에 거치는 갱신 횟수를 세세요.", "Count the updates between the first and last steps."),
        "forward-zero-means-gradient-zero": t("함숫값이 0인 점에서도 기울기가 있을까요?", "Can a function equal zero and still have a slope?"),
      },
      hintExample: t(
        "처음의 작은 변화가 다음 단계에 절반씩 전달된다고 해 보세요. 세 단계를 지나면 처음 변화의 얼마가 남을까요?",
        "Imagine each step passes on half of a small change. What fraction of the original change remains after three steps?",
      ),
      review: { href: "#gradient", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "첫 토큰을 조금 바꿨을 때 마지막 기억이 얼마나 달라지는지를 민감도(∂h_T/∂x₀)라고 합니다. 문장이 길어질수록 이 값이 작아질 수 있는 이유는 무엇일까요?",
        "Sensitivity (∂h_T/∂x_0) measures how much the final state changes when the first input changes slightly. Why might it shrink over a long sentence?",
      ),
      options: [
        { value: "product-of-local-jacobians", label: t("단계마다 변화가 전달되는 비율을 곱한다", "Multiply the slopes along the sequence") },
        { value: "one-direct-gradient", label: t("모든 토큰에 같은 기울기가 직접 전달된다", "The same gradient reaches each token directly") },
        { value: "forward-zero-means-gradient-zero", label: t("기억의 값이 작으면 기울기가 반드시 0이다", "A small memory value always gives a zero gradient") },
      ],
      correctAnswer: sequenceQuestions["temporal-gradient"].correctAnswer,
      correctFeedback: t(
        "한 단계에서 작은 변화의 절반만 다음으로 넘어간다면 세 단계를 거쳐 남는 비율은 ½ × ½ × ½ = ⅛입니다. 이런 식으로 단계별 기울기를 곱하는 규칙을 연쇄 법칙이라고 합니다.",
        "If each step passes on half of a small change, three steps pass on ½ × ½ × ½ = ⅛. Multiplying the derivatives along this path is the chain rule.",
      ),
      incorrectFeedback: t(
        "기억에 적힌 숫자와 그 숫자가 입력에 얼마나 민감한지는 다릅니다. 예를 들어 y = 0.5x에서 x가 0이면 y도 0이지만, 기울기는 여전히 0.5입니다. 이런 비율을 여러 번 곱하면 처음 변화의 영향이 작아집니다.",
        "A state can be zero and still respond to changes. For y = 0.5x at x = 0, the output is zero but the slope is 0.5. Multiplying several such slopes shrinks the effect of the first change.",
      ),
    },
    {
      id: "lstm-cell-update",
      hints: {
        "output-overwrites-cell": t("셀 안에 남길 값과 밖으로 꺼낼 값을 나누세요.", "Separate stored memory from exposed output."),
        "input-gate-copies-raw-input": t("입력 게이트에 곱해지는 후보값이 어떻게 만들어지나요?", "How is the candidate multiplied by the input gate computed?"),
      },
      hintExample: t(
        "이전 기억이 4이고 그 절반을 남깁니다. 새 후보 0.8의 절반도 기록합니다. 두 몫을 모두 담는 식을 찾으세요.",
        "Keep half of the old memory, 4. Write half of a new candidate, 0.8. Which expression accounts for both contributions?",
      ),
      review: { href: "#gates", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "이 장의 LSTM에서 c는 기억, g는 새로 쓸 후보입니다. f, i, o가 각각 남길 양, 쓸 양, 보여 줄 양을 조절할 때 새 기억 cₜ를 어떻게 구할까요?",
        "In this LSTM, c is the memory and g is a candidate to write. The gates f, i and o control how much to retain, write and show. Which formula gives the new memory cₜ?",
      ),
      options: [
        { value: "forget-carry-plus-input-candidate", label: "cₜ = fₜ·cₜ₋₁ + iₜ·gₜ" },
        { value: "output-overwrites-cell", label: "cₜ = oₜ·hₜ₋₁" },
        { value: "input-gate-copies-raw-input", label: "cₜ = iₜ·xₜ" },
      ],
      correctAnswer: sequenceQuestions["lstm-cell-update"].correctAnswer,
      correctFeedback: t(
        "이전 기억에서 남겨 둔 부분과 새 후보에서 골라 쓴 부분을 더합니다. 출력 게이트 o는 완성된 기억에서 밖으로 얼마나 보여 줄지를 조절합니다.",
        "Add the portion kept from the previous memory to the portion written from the candidate. The output gate o controls how much of the updated memory to show.",
      ),
      incorrectFeedback: t(
        "이전 기억에 남길 비율 f를 곱하고 새 후보에 쓸 비율 i를 곱해 더합니다. 예제의 새 기억은 4×0.5 + 0.8×0.5 = 2.4입니다. 출력 게이트 o는 그 뒤에 밖으로 보여 줄 양을 조절합니다.",
        "Multiply old memory by the keep fraction f and the candidate by the write fraction i, then add. The example gives 4×0.5 + 0.8×0.5 = 2.4. The output gate o then controls what gets shown.",
      ),
    },
    {
      id: "causal-prefix",
      hints: {
        "state-reads-future-token": t("예측 시점에 다음 단어를 이미 알고 있나요?", "Is the next word known at prediction time?"),
        "attention-needs-no-position-or-mask": t("미래를 가리는 일과 순서를 알려 주는 일을 구분하세요.", "Distinguish hiding the future from encoding order."),
      },
      hintExample: t(
        "‘the cat’ 다음을 맞히며 ‘the’를 다시 참고하려고 합니다. 이전 상태를 거슬러 가는 길과 그 단어를 바로 보는 길을 그리세요. 아직 나오지 않은 ‘sat’은 어디에 있나요?",
        "When predicting what follows “the cat”, trace two routes back to “the”, through earlier states or directly. Is the next word “sat” available on either route?",
      ),
      review: { href: "#order", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "다음 토큰을 예측할 때 어디까지 읽어도 될까요? 다음 장의 어텐션으로 멀리 떨어진 단어를 참고하는 방법도 생각해 보세요.",
        "When predicting the next token, what can you read so far? How can attention reach a distant word?",
      ),
      options: [
        { value: "state-reads-future-token", label: t("다음 토큰을 미리 읽어 기억을 만든다", "Read the next token before forming the current memory") },
        { value: "attention-needs-no-position-or-mask", label: t("어텐션이 미래와 과거를 스스로 구분한다", "Attention automatically separates future from past") },
        { value: "state-uses-current-and-past-only", label: t("이미 읽은 먼 단어도 바로 참고한다", "Look directly at earlier words, even distant ones") },
      ],
      correctAnswer: sequenceQuestions["causal-prefix"].correctAnswer,
      correctFeedback: t(
        "첫 단어의 정보가 중간 단어를 전부 거치지 않아도 어텐션은 첫 단어를 바로 참고할 수 있습니다. 다음 토큰을 예측할 때는 아직 나오지 않은 단어를 가려야 합니다.",
        "Attention can look directly at the first word without passing its information through every intervening word. For next-token prediction, future words must stay hidden.",
      ),
      incorrectFeedback: t(
        "‘the cat’ 다음을 맞힐 때 ‘sat’을 미리 보면 정답을 보고 푸는 셈입니다. 어텐션은 ‘the’를 직접 참고할 수 있지만, 미래를 가리는 규칙과 순서를 알려 주는 정보도 필요합니다.",
        "Seeing “sat” while predicting what follows “the cat” would give away the answer. Attention can read “the” directly. It still needs a rule to hide future tokens and a signal for order.",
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
        title: t("앞서 읽은 내용이 다음 단어에 어떻게 전달되는지 살펴보세요", "Follow earlier information from one word to the next"),
        description: t(
          "다섯 문제와 필수 기억 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and the required sequence-memory lab to complete the chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("힌트를 보고 다시 풀어 보세요", "Use the hint and try again"),
        checkAnswers: t("시퀀스 규칙 확인하기", "Check the sequence rule"),
        completed: t("이해 확인 완료 — 필수 기억 실습도 끝났는지 확인하세요.", "Concept check complete — now make sure the required sequence-memory lab is done."),
        idle: t("다섯 답을 고른 뒤 시퀀스 규칙을 확인하세요.", "Choose all five answers, then check the sequence rule."),
      }}
    />
  );
}
