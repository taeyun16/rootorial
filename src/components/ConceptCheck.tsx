import { ConceptVisualExplanation } from "./ConceptVisualExplanation";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "./interactive/ConceptCheckRenderer";
import { useLocale } from "../features/localization/localization";
import { MathFormula } from "./MathFormula";
import { useLearningAnalytics } from "./LearningAnalyticsProvider";
import { chapterRegistry } from "../features/chapters/chapter-registry";
import type { ReactNode } from "react";

type ConceptCheckProps = {
  onMasteryChange: (mastered: boolean) => void;
  readinessMessage: string;
};

const questionContracts =
  chapterRegistry["transformer-from-zero/vectors"].questions;
type QuestionId = keyof typeof questionContracts;

function questionOptions<Answer extends string>(
  answers: readonly Answer[],
  labels: Record<Answer, ReactNode>,
) {
  return answers.map((value) => ({ value, label: labels[value] }));
}

export function ConceptCheck({ onMasteryChange, readinessMessage }: ConceptCheckProps) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const { recordAnswers } = useLearningAnalytics();

  const questions: Array<ConceptQuestionSpec<QuestionId>> = [
    {
      id: "orientation",
      hints: {
        "flat": t("두 입력 모두 축이 두 개예요. 더할 때 어느 축이 사라질까요?", "Both inputs have two axes. Which operation would remove an axis?"),
        "error": t("각 축의 길이가 서로 같거나 한쪽이 1인지 확인하세요.", "Check each axis. Are the lengths equal or is one of them 1?"),
      },
      hintExample: t(
        "[10, 20]을 가로로, [1, 2]를 세로로 써 보세요. 첫 줄은 10+1, 20+1입니다. 2를 더한 줄까지 그리면 몇 행 몇 열인가요?",
        "Write [10, 20] across and [1, 2] down. The first row is 10+1, 20+1. Add the row for 2. How many rows and columns do you see?",
      ),
      review: { href: "#orientation", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "01",
      prompt: isKo
        ? <>NumPy의 행벡터 <code>(1, 3)</code>과 열벡터 <code>(3, 1)</code>을 더하면 결과는 몇 행 몇 열일까요?</>
        : <>What shape results from adding a NumPy row vector <code>(1, 3)</code> and column vector <code>(3, 1)</code>?</>,
      options: questionOptions(questionContracts.orientation.answers, {
        "row-column": "(3, 3)",
        flat: "(3,)",
        error: t("항상 오류", "Always an error"),
      }),
      correctAnswer: questionContracts.orientation.correctAnswer,
      correctFeedback: t(
        "가로로 놓인 세 수에 세로의 수를 하나씩 더합니다. 세로의 수마다 한 행씩 생겨서 총 3행 3열입니다.",
        "Each number in the column is added to all three numbers in the row. Three column entries give three rows of three sums.",
      ),
      incorrectFeedback: t(
        "행의 길이 1인 축은 아래로, 열의 길이 1인 축은 옆으로 늘려 계산합니다. 이런 규칙을 브로드캐스팅이라고 합니다.",
        "The single row repeats down the column, and the single column repeats across the row. This rule is called broadcasting.",
      ),
      visual: <ConceptVisualExplanation kind="orientation" />,
    },
    {
      id: "normalization",
      hints: {
        "zero": t("그대로 두면 길이가 1이 될까요?", "Would leaving it unchanged give a length of one?"),
        "one": t("[1, 1]의 길이와 원래 벡터를 나눌 값을 각각 구해 보세요.", "Find the length of [1, 1] and the divisor you would use on the original vector."),
      },
      hintExample: t(
        "[3, 4]는 길이가 5라서 각 성분을 5로 나눕니다. [0, 0]의 길이를 구해 보세요. 그 수로 나눌 수 있나요?",
        "For [3, 4], divide each entry by its length, 5. Find the length of [0, 0]. Can you divide by that number?",
      ),
      review: { href: "#basics", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "02",
      prompt: isKo
        ? <>영벡터 <MathFormula latex={String.raw`[0, 0]`} />을 단위벡터로 정규화하면?</>
        : <>What happens when the zero vector <MathFormula latex={String.raw`[0, 0]`} /> is normalized to a unit vector?</>,
      options: questionOptions(questionContracts.normalization.answers, {
        zero: "[0, 0]",
        undefined: t("정의되지 않는다", "It is undefined"),
        one: "[1, 1]",
      }),
      correctAnswer: questionContracts.normalization.correctAnswer,
      correctFeedback: isKo
        ? <>맞았습니다. <MathFormula latex={String.raw`\lVert [0, 0] \rVert_2 = 0`} />이므로 0으로 나눌 수 없습니다.</>
        : <>Right. <MathFormula latex={String.raw`\lVert [0, 0] \rVert_2 = 0`} />, so normalization would divide by zero.</>,
      incorrectFeedback: isKo
        ? <>단위벡터는 <MathFormula latex={String.raw`\widehat{\mathbf{v}} = \frac{\mathbf{v}}{\lVert \mathbf{v} \rVert_2}`} />인데 영벡터의 길이(노름)는 0이라 정의되지 않습니다.</>
        : <>A unit vector is <MathFormula latex={String.raw`\widehat{\mathbf{v}} = \frac{\mathbf{v}}{\lVert \mathbf{v} \rVert_2}`} />, but the zero vector has length 0, so the result is undefined.</>,
      visual: <ConceptVisualExplanation kind="normalization" />,
    },
    {
      id: "tensor-shape",
      hints: {
        "4-8": t("두 문장을 구별할 축이 어디 있나요?", "Which axis distinguishes the two sentences?"),
        "8-4-2": t("맨 앞 축이 문장 수라면 첫 숫자는 몇이어야 할까요?", "If the first axis counts sentences, which number belongs there?"),
      },
      hintExample: t(
        "문장 하나를 표 한 장에 적습니다. 토큰마다 한 줄, 숫자마다 한 칸을 써 보세요. 표가 몇 장이고 한 장은 몇 행 몇 열인가요?",
        "Use one sheet per sentence, one row per token and one cell per number. How many sheets, rows per sheet and columns per row do you need?",
      ),
      review: { href: "#tensor-shape", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "03",
      prompt: t(
        "문장 두 개가 있고 각 문장은 토큰 네 개로 나뉩니다. 토큰 하나를 숫자 여덟 개로 표현하면 입력 배열의 모양(shape)은 무엇일까요?",
        "Two sentences each have four tokens. Each token is represented by eight numbers. What is the shape of the input array?",
      ),
      options: questionOptions(questionContracts["tensor-shape"].answers, {
        "4-8": "[4, 8]",
        "2-4-8": "[2, 4, 8]",
        "8-4-2": "[8, 4, 2]",
      }),
      correctAnswer: questionContracts["tensor-shape"].correctAnswer,
      correctFeedback: t(
        "문장 하나를 4행 8열로 나타낸 뒤 두 문장을 포개면 됩니다. 그래서 문장 수, 문장마다 토큰 수, 토큰마다 숫자 수가 차례로 2, 4, 8입니다.",
        "Each sentence fills a table with four rows of eight numbers. Stack two tables to get two sentences, four tokens per sentence and eight numbers per token.",
      ),
      incorrectFeedback: t(
        "[4, 8]은 문장 하나의 모양입니다. 문장 두 개를 구별하려면 맨 앞에 문장 수 2도 적어야 합니다.",
        "[4, 8] describes one sentence. Add a leading 2 to keep the two sentences separate.",
      ),
      visual: <ConceptVisualExplanation kind="tensor-shape" />,
    },
    {
      id: "broadcast-shape",
      hints: {
        "shape-expanded": t("뒤에서 두 번째 축끼리 맞춰 보세요. 두 값이 같은가요?", "Align the second axes from the right. Are their lengths equal?"),
        "cannot-add": t("오른쪽 두 축을 맞추고 비어 있는 맨 앞자리에 길이 1을 넣어 보세요.", "Align from the right and supply 1 for the missing leading dimension."),
      },
      hintExample: t(
        "두 장의 표에 같은 보정표를 겹쳐 보세요. 각 칸에 같은 위치의 수를 더할 때 새 행이나 열이 필요한가요?",
        "Lay the same sheet of offsets over each of two tables. When you add matching cells, do you need any new rows or columns?",
      ),
      review: { href: "#tensor-shape", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "04",
      prompt: isKo
        ? <>텐서 <code>[2, 4, 8]</code>에 보정값 <code>[4, 8]</code>을 더한 결과의 모양은 무엇일까요?</>
        : <>What shape results from adding an offset <code>[4, 8]</code> to a tensor <code>[2, 4, 8]</code>?</>,
      options: questionOptions(questionContracts["broadcast-shape"].answers, {
        "shape-kept": "[2, 4, 8]",
        "shape-expanded": "[2, 8, 8]",
        "cannot-add": t("모양이 달라 더할 수 없다", "Cannot add different shapes"),
      }),
      correctAnswer: questionContracts["broadcast-shape"].correctAnswer,
      correctFeedback: t(
        "두 묶음에 같은 4행 8열의 보정값을 더합니다. 각 칸의 값만 바뀌고 행과 열의 수는 그대로입니다.",
        "Both groups use the same four-by-eight table of offsets. Adding the offsets changes entries while preserving the row and column counts.",
      ),
      incorrectFeedback: t(
        "오른쪽부터 맞추면 8과 4가 각각 일치합니다. 보정값에는 첫 번째 축이 없어 두 묶음에 같은 보정값을 씁니다.",
        "Line up the shapes from the right. Both 8 and 4 match. The offsets have no leading group axis, so both groups use the same offsets.",
      ),
      visual: <ConceptVisualExplanation kind="broadcast" />,
    },
    {
      id: "dot-product",
      hints: {
        "one": t("같은 방향과 직각을 비교해 보세요. 두 경우의 각도는 어떻게 다른가요?", "Compare parallel and perpendicular arrows. Which angle does each form?"),
        "negative": t("내적이 음수가 되려면 두 화살표 사이 각도가 직각보다 커야 할까요?", "Would a negative dot product require an angle greater than a right angle?"),
      },
      hintExample: t(
        "오른쪽 [1, 0]과 위쪽 [0, 1]을 써 보세요. 내적은 1×0 + 0×1입니다. 이 값을 두 길이의 곱으로 나누면 어떻게 될까요?",
        "Try [1, 0] pointing right and [0, 1] pointing up. The dot product is 1×0 + 0×1. What happens when you divide it by the product of the lengths?",
      ),
      review: { href: "#dot-product", label: t("관련 그림과 실습으로 복습", "Review the related visual and exercise") },
      index: "05",
      prompt: t("길이가 0이 아닌 두 벡터가 직각을 이루면(직교하면) 내적과 코사인 유사도는?", "When two nonzero vectors are perpendicular, what are their dot product and cosine similarity?"),
      options: questionOptions([...questionContracts["dot-product"].answers].reverse(), {
        zero: t("둘 다 0", "Both are 0"),
        one: t("둘 다 1", "Both are 1"),
        negative: t("둘 다 음수", "Both are negative"),
      }),
      correctAnswer: questionContracts["dot-product"].correctAnswer,
      correctFeedback: isKo
        ? <>맞았습니다. <MathFormula latex={String.raw`\cos 90^\circ = 0`} />이므로 내적도 0입니다.</>
        : <>Right. <MathFormula latex={String.raw`\cos 90^\circ = 0`} />, so the dot product is also 0.</>,
      incorrectFeedback: isKo
        ? <><MathFormula latex={String.raw`\mathbf{a}\cdot\mathbf{b}=\lVert\mathbf{a}\rVert_2\lVert\mathbf{b}\rVert_2\cos 90^\circ`} />이고 <MathFormula latex={String.raw`\cos 90^\circ = 0`} />입니다.</>
        : <><MathFormula latex={String.raw`\mathbf{a}\cdot\mathbf{b}=\lVert\mathbf{a}\rVert_2\lVert\mathbf{b}\rVert_2\cos 90^\circ`} />, and <MathFormula latex={String.raw`\cos 90^\circ = 0`} />.</>,
      visual: <ConceptVisualExplanation kind="dot-product" />,
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "PREDICT BEFORE YOU RUN",
        title: t("계산 결과와 배열의 모양을 먼저 예측해 보세요", "Predict each result and the shape of the array"),
        description: t("다섯 문제와 축 조립·shape 탐정 실습을 모두 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions, Axis Builder, and Shape Detective to complete the chapter."),
        correct: t("정답이에요", "Correct"),
        incorrect: t("다시 살펴봐요", "Take another look"),
        checkAnswers: t("답 확인하기", "Check answers"),
        completed: `${t("이해 확인 완료", "Concept check complete")} · ${readinessMessage}`,
        idle: t("다섯 답을 고른 뒤 확인해 보세요.", "Choose all five answers, then check your work."),
      }}
    />
  );
}
