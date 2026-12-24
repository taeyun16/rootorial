import { TransferCheck, type TransferChoice } from "./interactive/TransferCheck";
import { useLocale } from "../features/localization/localization";
import { vectorOperationTrace } from "../features/learning/vector-operation";
import { binarySample } from "./formula-explorers/formula-model";
import type { ConceptQuestionSpec } from "./interactive/ConceptCheckRenderer";
import { MatrixGlyph } from "./interactive/MatrixGlyph";
import { VectorStage } from "./vectors/VectorStage";
import { MathFormula } from "./MathFormula";

type FoundationChapter = "vectors" | "optimization" | "neural-networks";

export function FoundationTransferCheck({ chapterSlug }: { chapterSlug: FoundationChapter }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  // These checks use fresh examples and the same numeric model as the visual.
  const scaledGradient = vectorOperationTrace("scale", [-2, 1], [0, 0], -0.1).result;
  const update = vectorOperationTrace("add", [0.4, -0.2], scaledGradient, 1);
  const delta = binarySample(0, 1).gradient;
  const neuronUpdate = vectorOperationTrace("add", [0, 0], [-0.1 * delta * 2, -0.1 * delta], 1);
  const nextLogit = 2 * neuronUpdate.result[0] + neuronUpdate.result[1];
  const nextSample = binarySample(nextLogit, 1);
  const vectorLabel = (values: readonly number[]) => "[" + values.map(value => Number(value.toFixed(3))).join(", ") + "]";
  const reviewLabel = t("관련 그림과 실습으로 복습", "Review the related visual and exercise");
  const questions: Record<FoundationChapter, ConceptQuestionSpec<string> & { followUp: string; followUpChoices: [TransferChoice, TransferChoice, TransferChoice]; example: string }> = {
    vectors: {
      followUp: t("첫 좌표의 기울기만 −2에서 +2로 바꾸면 새 좌표는 0.4보다 커질까요, 작아질까요? 그 이유는요?", "If the first gradient changes from −2 to +2, will the new coordinate be above or below 0.4? Why?"),
      followUpChoices: [
        ["smaller", t("0.2 · 0.4보다 작아짐", "0.2 · below 0.4"), true],
        ["still-larger", t("0.6 · 여전히 커짐", "0.6 · still above 0.4"), t("기울기의 부호가 바뀌었습니다. 양수를 빼면 첫 좌표는 어느 쪽으로 움직일까요?", "The gradient changed sign. Which way does the coordinate move when you subtract a positive number?")],
        ["unchanged", t("0.4 · 그대로", "0.4 · unchanged"), t("학습률 0.1과 기울기 2를 곱한 이동량이 0일까요?", "Is the step 0.1 times 2 equal to zero?")],
      ],
      example: t("양수를 빼므로 0.4 − 0.1 × 2 = 0.2로 작아집니다. 둘째 좌표의 계산은 그대로입니다.", "Subtracting a positive number gives 0.4 − 0.1 × 2 = 0.2. The second coordinate is unaffected."),
      id: "transfer-vector-update", index: "01",
      hints: {
        "add": t("첫 좌표의 기울기는 음수입니다. 이 값을 빼면 첫 좌표가 어느 쪽으로 움직일까요?", "The first gradient is negative. Which way does the first coordinate move when you subtract it?"),
        "scale-only": t("지금 구한 값에 출발점 W가 반영됐나요? 각 좌표에서 이동량과 도착점을 구분하세요.", "Did you include the starting W? Distinguish the step from the new position in each coordinate."),
      },
      prompt: t("W=[0.4, −0.2]에서 시작합니다. 뺄 양은 기울기 벡터 [−2, 1]에 학습률 0.1을 곱한 값입니다. 두 좌표에서 각각 이만큼 빼면 새 W는 얼마일까요?", "Start at W=[0.4, −0.2]. Multiply the gradient vector [−2, 1] by the learning rate 0.1. Subtract the result from W one coordinate at a time. What is the new W?"),
      options: [{ value: "add", label: "[0.2, −0.1]" }, { value: "subtract", label: vectorLabel(update.result) }, { value: "scale-only", label: "[−0.2, 0.1]" }],
      correctAnswer: "subtract", answerLabel: vectorLabel(update.result),
      correctFeedback: t("첫 좌표는 음수를 빼서 0.4에서 0.6으로, 둘째 좌표는 양수를 빼서 −0.2에서 −0.3으로 바뀝니다. 그림에서 v는 출발점, w는 이동량, r은 도착점입니다.", "Subtracting a negative moves the first coordinate from 0.4 to 0.6. Subtracting a positive moves the second from −0.2 to −0.3. The plot shows the start v, step w and result r."),
      incorrectFeedback: t("기울기 벡터의 두 좌표에 각각 −0.1을 곱한 이동량을 출발점 W에 더합니다. 그림에서 v는 출발점, w는 이동량, r은 도착점입니다.", "Multiply the two gradient coordinates by −0.1 and add that step to W. The plot shows the start v, step w and result r."),
      visual: <VectorStage trace={update} isKo={isKo} caption={t("출발점 v에서 이동량 w만큼 가면 새 위치 r에 도착합니다.", "Start at v and move by the step w to arrive at the new position r.")} />,
      review: {
        href: "#basics", label: reviewLabel,
        example: t("한 좌표로 먼저 계산해 보세요. 1에서 −0.3을 빼면 1 + 0.3 = 1.3입니다. 옆 좌표에는 이 값이 섞이지 않습니다.", "Try one coordinate. Subtracting −0.3 from 1 gives 1 + 0.3 = 1.3. The neighboring coordinate is unaffected."),
      },
    },
    optimization: {
      followUp: t("처음으로 돌아가 입력 x만 0으로 바꿉니다. 가중치와 편향 중 어느 값만 바뀔까요? 왜 그럴까요?", "Start over with x = 0. Which changes, the weight or the bias, and why?"),
      followUpChoices: [
        ["bias-only", t("편향만 0.05로 바뀜", "Only the bias changes, to 0.05"), true],
        ["weight-only", t("가중치만 0.1로 바뀜", "Only the weight changes, to 0.1"), t("가중치의 기울기는 차이에 입력 x를 곱한 값입니다. x가 0이면 얼마일까요?", "The weight gradient is the error times the input x. What is it when x is 0?")],
        ["neither", t("둘 다 0 그대로", "Both stay at 0"), t("편향의 기울기에는 x를 곱하지 않습니다. −0.5에 0.1을 곱해 빼면 얼마일까요?", "The bias gradient does not include x. What do you get by subtracting 0.1 times −0.5?")],
      ],
      example: t("처음 확률은 여전히 0.5입니다. 가중치의 기울기는 −0.5 × 0 = 0이고 편향의 기울기는 −0.5라서 편향만 0.05로 커집니다.", "The initial probability is still 0.5. The weight gradient is −0.5 × 0 = 0, while the bias gradient is −0.5. Only the bias changes, to 0.05."),
      id: "transfer-neuron-update", index: "01",
      hints: {
        "uphill": t("두 기울기가 모두 음수입니다. 각각을 현재 값에서 빼면 결과의 부호는 어떻게 될까요?", "Both gradients are negative. What sign will each result have after subtracting them from zero?"),
        "swapped": t("입력 x가 곱해지는 쪽은 w와 b 중 어느 쪽인가요? 답의 순서도 확인하세요.", "Which gradient includes the input x, the one for w or for b? Check the order of your answer."),
      },
      prompt: t("뉴런의 점수는 w × x + b입니다. 이번에는 [가중치 w, 편향 b] 순서로 쓰고 둘 다 0에서 시작합니다. 입력 x=2, 예측 확률 0.5, 정답 1이라 차이는 −0.5입니다. w의 기울기는 −0.5 × 2, b의 기울기는 −0.5입니다. 각각에 0.1을 곱해 기존 값에서 빼면 새 [w, b]는 얼마일까요?", "A neuron scores w × x + b. This time write the weight first and the bias second, [w, b]. Both start at 0. For input x=2, the predicted probability 0.5 minus the target 1 gives −0.5. The gradients are −0.5 × 2 for w and −0.5 for b. Subtract 0.1 times each gradient. What is the new [w, b]?"),
      options: [{ value: "uphill", label: "[−0.1, −0.05]" }, { value: "swapped", label: "[0.05, 0.1]" }, { value: "subtract", label: vectorLabel(neuronUpdate.result) }],
      correctAnswer: "subtract", answerLabel: vectorLabel(neuronUpdate.result),
      correctFeedback: t("입력을 곱한 w의 기울기는 −1이고, b의 기울기는 −0.5입니다. 새 점수 z를 확률 p로 바꾸면 정답 1에 더 가까워져 벌점(BCE)이 줄어듭니다.", "The input makes the weight gradient −1. The bias gradient is −0.5. Converting the new score z to probability p brings it closer to the target 1 and reduces the penalty (BCE)."),
      incorrectFeedback: t("가중치 w를 먼저 적으세요. 두 기울기 모두 음수라서 빼면 두 값 모두 커집니다. w의 기울기에만 입력 2를 곱합니다.", "Write the weight w first. Subtracting the negative gradients increases both numbers. Only the weight gradient includes the factor 2 from the input."),
      visual: <div className="foundation-transfer-result">
        <MathFormula latex={String.raw`z_{next}=2\cdot 0.1+0.05=0.25`} display />
        <table><caption>{t("같은 표본을 업데이트 전후에 비교", "Compare the same sample before and after the update")}</caption>
          <thead><tr><th>{t("측정", "Measure")}</th><th>{t("전", "Before")}</th><th>{t("후", "After")}</th></tr></thead>
          <tbody><tr><th scope="row">z</th><td>0</td><td>{nextLogit.toFixed(2)}</td></tr><tr><th scope="row">p=σ(z)</th><td>0.500</td><td>{nextSample.probability.toFixed(3)}</td></tr><tr><th scope="row">BCE (y=1)</th><td>{binarySample(0, 1).loss.toFixed(3)}</td><td>{nextSample.loss.toFixed(3)}</td></tr></tbody>
        </table>
      </div>,
      review: {
        href: "#gradient", label: reviewLabel,
        example: t("예측과 정답의 차이가 −0.2이고 입력이 3이면 가중치의 기울기는 −0.2 × 3입니다. 편향에는 입력을 곱하지 않아 기울기가 −0.2입니다.", "With a prediction error of −0.2 and input 3, the weight gradient is −0.2 × 3. The bias gradient stays −0.2 because the bias is independent of the input."),
      },
    },
    "neural-networks": {
      followUp: t("표본 다섯 개는 두고 후보만 세 개에서 두 개로 줄이면 어떤 표의 모양이 바뀔까요?", "Keep five samples but reduce the number of classes from three to two. Which shapes change?"),
      followUpChoices: [
        ["narrow-hidden", "[5,2] · [2,2] · [5,2]", t("은닉층의 너비는 그대로 넷입니다. 후보 수가 정하는 것은 어느 표의 열일까요?", "The hidden layer is still four wide. Which tables get their columns from the number of classes?")],
        ["keep-weights", "[5,4] · [4,3] · [5,2]", t("W²의 열 하나가 후보 하나의 점수를 만듭니다. 점수 열이 두 개라면 W²의 열은 몇 개일까요?", "Each column of W² produces one class score. With two score columns, how many columns does W² have?")],
        ["two-columns", "[5,4] · [4,2] · [5,2]", true],
      ],
      example: t("은닉층 H는 [5,4] 그대로입니다. 후보마다 한 열이 필요해서 W²는 [4,2], 점수 표는 [5,2]가 됩니다.", "H stays [5,4]. Each class needs a column, so W² becomes [4,2] and the scores become [5,2]."),
      id: "transfer-class-shape", index: "01",
      hints: {
        "swap-axes": t("행 하나가 표본 하나입니다. 은닉층을 지난 뒤에도 표본 수가 놓이는 축을 찾아보세요.", "Each row represents one sample. Which axis still counts samples after the hidden layer?"),
        "keep-binary": t("한 표본에 대해 세 클래스를 비교하려면 출력 점수가 몇 개 필요할까요?", "How many output scores does one sample need to compare three classes?"),
      },
      prompt: t("이번에는 표본 5개를 씁니다. 각 표본의 숫자 두 개가 은닉층에서 네 개로 바뀌어 표 H가 됩니다. H에 가중치 표 W²를 곱하면 표본마다 후보 세 개의 점수(logits)가 나옵니다. H, W², 점수 표의 모양을 [행 수, 열 수]로 차례로 고르세요.", "Try five examples. The hidden layer turns two inputs per example into four numbers, forming table H. Multiplying H by the weight table W² gives three candidate scores (logits) per example. Choose the shapes of H, W² and the score table in order, using [rows, columns]."),
      options: [{ value: "preserve-rows", label: "[5,4] · [4,3] · [5,3]" }, { value: "swap-axes", label: "[4,5] · [5,3] · [4,3]" }, { value: "keep-binary", label: "[5,4] · [4,1] · [5,1]" }],
      correctAnswer: "preserve-rows", answerLabel: "H[5,4] · W²[4,3] · logits[5,3]",
      correctFeedback: t("표본 다섯 개가 다섯 행입니다. 각 행의 숫자 네 개에 맞춰 W²의 행은 네 개이고, 후보마다 한 열씩 필요하므로 열은 세 개입니다. 다음 장에서는 세 점수를 확률로 바꿉니다.", "Five examples give five rows. Each row has four numbers, so W² has four rows. Each candidate needs one column, giving three columns. Next you will turn the three scores into probabilities."),
      incorrectFeedback: t("표본 수 5는 행 수로 유지합니다. H의 열 수와 W²의 행 수를 맞추고, 후보 수로 W²의 열 수를 정하세요.", "Keep five rows for the five examples. Match the column count of H to the row count of W². Use the number of candidates for the columns of W²."),
      visual: <div className="foundation-transfer-shapes" aria-label={t("같은 표본 행을 유지하는 shape 경로", "Shape path preserving sample rows")}>
        <MatrixGlyph rows={5} columns={2} label="X[5,2]" /> → <MatrixGlyph rows={5} columns={4} label="H[5,4]" tone="indigo" /> → <MatrixGlyph rows={5} columns={3} label="logits[5,3]" tone="terra" />
      </div>,
      review: {
        href: "#hidden", label: reviewLabel,
        example: t("표본 2개를 숫자 3개씩으로 표현해 후보 4개의 점수를 구해 보세요. [2,3]과 [3,4]를 곱하면 표본마다 점수 4개가 있어 결과가 [2,4]입니다.", "Take two samples with three features each and score four classes. Multiplying [2,3] by [3,4] gives [2,4], one row of four scores per sample."),
      },
    },
  };
  const question = questions[chapterSlug];
  return <TransferCheck question={question} followUp={{ prompt: question.followUp, choices: question.followUpChoices, example: question.example }} />;
}
