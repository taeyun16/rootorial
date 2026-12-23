import { useEffect, useId, useMemo, useState } from "react";
import {
  concatenateVectors,
  shapeOfNumericArray,
  stackVectors,
  sumMatrixAxis,
  type MatrixAxis,
  type NumericArray,
} from "../features/interactive/math";
import { useLocale } from "../features/localization/localization";
import { formatShape } from "./interactive/ArrayDiagram";
import { InteractiveLab } from "./interactive/InteractiveLab";
import { StepExplorer, type ExplorerStage } from "./interactive/StepExplorer";
import { TensorDiagram } from "./interactive/TensorDiagram";

type Operation = "stack" | "concatenate" | "sum";

const vectorA = [1, 2, 3];
const vectorB = [-1, -2, -3];
const matrix = [vectorA, vectorB];

const stagesKo: Array<ExplorerStage<Operation>> = [
  { id: "stack", index: "01", label: "새 축 만들기" },
  { id: "concatenate", index: "02", label: "기존 축 늘리기" },
  { id: "sum", index: "03", label: "축 없애기" },
];

const stagesEn: Array<ExplorerStage<Operation>> = [
  { id: "stack", index: "01", label: "Create an axis" },
  { id: "concatenate", index: "02", label: "Extend an axis" },
  { id: "sum", index: "03", label: "Remove an axis" },
];

const optionSets: Record<`${Operation}-${MatrixAxis}`, string[]> = {
  "stack-0": ["(3, 2)", "(2, 3)", "(6,)"],
  "stack-1": ["(2, 3)", "(6,)", "(3, 2)"],
  "concatenate-0": ["(6,)", "(2, 3)", "error"],
  "concatenate-1": ["(6,)", "error", "(3, 2)"],
  "sum-0": ["(2,)", "(2, 3)", "(3,)"],
  "sum-1": ["(2,)", "(3,)", "(2, 3)"],
};

type AxisBuilderLabProps = {
  onCompletionChange?: (completed: boolean) => void;
};

export function AxisBuilderLab({ onCompletionChange }: AxisBuilderLabProps = {}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const [operation, setOperation] = useState<Operation>("stack");
  const [axis, setAxis] = useState<MatrixAxis>(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [completedOperations, setCompletedOperations] = useState<ReadonlySet<Operation>>(
    () => new Set(),
  );
  const panelId = useId();
  const predictionName = useId();

  const result = useMemo(() => {
    try {
      const values: NumericArray = operation === "stack"
        ? stackVectors([vectorA, vectorB], axis)
        : operation === "concatenate"
          ? concatenateVectors([vectorA, vectorB], axis)
          : sumMatrixAxis(matrix, axis);
      const shape = shapeOfNumericArray(values);
      return { values, shape, answer: formatShape(shape), error: null };
    } catch (error) {
      return { values: null, shape: null, answer: "error", error: error instanceof Error ? error.message : "Axis error" };
    }
  }, [axis, operation]);
  const correct = checked && answer === result.answer;
  const stages = isKo ? stagesKo : stagesEn;
  const operationCopy = operation === "stack"
    ? (isKo ? "stack은 같은 shape의 배열을 놓을 새 축을 하나 만듭니다." : "Stack creates one new axis for arrays with the same shape.")
    : operation === "concatenate"
      ? (isKo ? "concatenate는 새 축을 만들지 않고 이미 존재하는 축을 길게 잇습니다." : "Concatenate extends an existing axis without creating a new one.")
      : (isKo ? "sum은 선택한 축을 따라 값을 모으고 그 축을 결과에서 없앱니다." : "Sum combines values along the selected axis and removes that axis from the result.");
  const retryHint = {
    stack: axis === 0
      ? (isKo ? "새 축이 맨 앞에 옵니다. 두 줄을 위아래로 놓고 행 수와 한 행의 숫자 수를 차례로 세세요." : "The new axis comes first. Stack the two rows and count rows, then numbers per row.")
      : (isKo ? "새 축이 뒤에 옵니다. 같은 자리의 두 숫자를 한 쌍으로 놓고 쌍의 수부터 세세요." : "The new axis comes last. Pair numbers at matching positions and count the pairs first."),
    concatenate: axis === 0
      ? (isKo ? "한 줄 끝에 다음 줄을 이어 붙입니다. 세 개와 세 개를 이어 붙인 한 줄의 길이를 세세요." : "Join the second list to the end of the first. Count the length of a single list of three plus three.")
      : (isKo ? "각 입력은 한 줄이라 길이를 나타내는 축은 0뿐입니다. 이어 붙일 두 번째 축이 없을 때의 보기를 고르세요." : "Each list has only axis 0. Which option describes trying to join them on an axis that does not exist?"),
    sum: axis === 0
      ? (isKo ? "위아래 두 수를 더하면 열마다 값 하나가 남습니다. 열이 몇 개인지 세세요." : "Add down each column. One number remains per column. Count the columns.")
      : (isKo ? "가로로 세 수를 더하면 행마다 값 하나가 남습니다. 행이 몇 개인지 세세요." : "Add across each row. One number remains per row. Count the rows."),
  }[operation];
  const code = operation === "sum"
    ? `matrix.sum(axis=${axis})`
    : `np.${operation}([a, b], axis=${axis})`;

  useEffect(() => {
    onCompletionChange?.(completedOperations.size === stages.length);
  }, [completedOperations, onCompletionChange, stages.length]);

  function resetPrediction() {
    setAnswer(null);
    setChecked(false);
  }

  function changeOperation(next: Operation) {
    setOperation(next);
    resetPrediction();
  }

  function changeAxis(next: MatrixAxis) {
    setAxis(next);
    resetPrediction();
  }

  function checkPrediction() {
    setChecked(true);
    if (answer !== result.answer) return;
    setCompletedOperations((current) => {
      if (current.has(operation)) return current;
      return new Set([...current, operation]);
    });
  }

  return (
    <InteractiveLab
      kicker={isKo ? "필수 실습 · AXIS BUILDER" : "REQUIRED LAB · AXIS BUILDER"}
      title={isKo ? "축을 만들고, 늘리고, 없애 보세요" : "Create, extend, and remove axes"}
      description={isKo
        ? "먼저 두 줄을 위아래로 놓아 보세요. 표의 크기(shape)는 (행 수, 열 수)로 읽고, 한 줄은 (길이,)로 읽습니다. 세 연산에서 각각 한 번씩 맞히세요."
        : "Start by stacking the two lists as rows. Read a table’s shape as (rows, columns) and a list’s shape as (length,). Get one prediction right for each operation."}
      actions={(
        <div className="axis-selector" role="group" aria-label={isKo ? "axis 선택" : "Choose an axis"}>
          {[0, 1].map((candidate) => (
            <button type="button" aria-pressed={axis === candidate} onClick={() => changeAxis(candidate as MatrixAxis)} key={candidate}>
              axis={candidate}
            </button>
          ))}
        </div>
      )}
      className="axis-builder-lab"
    >
      <StepExplorer
        stages={stages}
        activeStage={operation}
        onStageChange={changeOperation}
        ariaLabel={isKo ? "NumPy 축 연산" : "NumPy axis operations"}
        panelId={panelId}
      />

      <div className="axis-builder-workspace" id={panelId}>
        <div className="axis-builder-input">
          {operation === "sum" ? (
            <TensorDiagram
              values={matrix}
              shape={[2, 3]}
              label="matrix"
              axisLabels={isKo ? ["벡터", "원소"] : ["vectors", "values"]}
              rowLabels={["a", "b"]}
              columnLabels={["d0", "d1", "d2"]}
              activeAxis={axis}
            />
          ) : (
            <div className="axis-builder-vectors">
              <TensorDiagram values={vectorA} shape={[3]} label="a" axisLabels={[isKo ? "원소" : "values"]} columnLabels={["d0", "d1", "d2"]} compact />
              <TensorDiagram values={vectorB} shape={[3]} label="b" axisLabels={[isKo ? "원소" : "values"]} columnLabels={["d0", "d1", "d2"]} tone="terra" compact />
            </div>
          )}
          <div className="axis-builder-code">
            <span>{isKo ? "선택한 연산" : "SELECTED OPERATION"}</span>
            <code>{code}</code>
            <p>{operationCopy}</p>
          </div>
        </div>

        <div className="axis-builder-result" aria-live="polite">
          <span>{isKo ? "결과" : "RESULT"}</span>
          {checked && result.values && result.shape ? (
            <TensorDiagram
              values={result.values}
              shape={result.shape}
              label={isKo ? "연산 결과" : "Operation result"}
              axisLabels={result.shape.length === 2 ? (isKo ? ["행", "열"] : ["rows", "columns"]) : [isKo ? "남은 축" : "remaining axis"]}
              tone="indigo"
              compact
            />
          ) : checked && result.error ? (
            <div className="axis-builder-error">
              <strong>AxisError</strong>
              <p>{isKo ? "rank-1 배열에는 axis 1이 없습니다." : "A rank-1 array does not have axis 1."}</p>
            </div>
          ) : (
            <div className="axis-builder-hidden-result">
              <strong>?</strong>
              <p>{isKo ? "shape를 먼저 선택하세요." : "Choose the shape first."}</p>
            </div>
          )}
        </div>
      </div>

      <fieldset className="axis-builder-prediction">
        <legend>{isKo ? `${code}의 결과 shape는?` : `What is the result shape of ${code}?`}</legend>
        <div>
          {optionSets[`${operation}-${axis}`].map((option) => (
            <label key={option}>
              <input type="radio" name={predictionName} checked={answer === option} onChange={() => { setAnswer(option); setChecked(false); }} />
              <code>{option === "error" ? (isKo ? "오류" : "Error") : option}</code>
            </label>
          ))}
        </div>
        <button type="button" disabled={!answer} onClick={checkPrediction}>{isKo ? "예측 확인" : "Check prediction"}</button>
        <p className={checked ? correct ? "is-correct" : "is-incorrect" : undefined} role="status">
          {checked
            ? correct
              ? (isKo ? `정확해요. 결과는 ${result.answer === "error" ? "오류" : result.answer}입니다.` : `Correct. The result is ${result.answer}.`)
              : `axis=${axis} · ${retryHint}`
            : (isKo ? "숫자를 계산하기 전에 shape의 어느 위치가 바뀌는지 확인하세요." : "Before calculating values, identify which position in the shape changes.")}
        </p>
        <p className="axis-builder-mastery" role="status" aria-live="polite">
          {completedOperations.size === stages.length
            ? (isKo ? "세 가지 축 연산을 모두 예측했습니다." : "You predicted all three axis operations.")
            : (isKo
                ? `완료한 축 연산 ${completedOperations.size} / ${stages.length}`
                : `${completedOperations.size} / ${stages.length} axis operations completed`)}
        </p>
      </fieldset>
    </InteractiveLab>
  );
}
