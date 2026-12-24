import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale } from "../features/localization/localization";
import { MathFormula } from "./MathFormula";
import { isRoundedDisplay, unitLengthProof } from "../features/learning/rounded-display";
import { VectorStage, type StageHandle } from "./vectors/VectorStage";
import { usePlayback } from "../features/learning/usePlayback";
import "./vectors/vector-workbench.css";
import { diagnoseVectorPrediction, vectorOperationTrace, vectorOperationContract, type PredictionDiagnosis, type Vector2, type VectorTrace } from "../features/learning/vector-operation";
import { useExperimentDraft } from "../features/progress/useExperimentDraft";

function CoordinateField({ name, index, value, onValue, onValidity }: {
  name: "v" | "w"; index: 0 | 1; value: number;
  onValue: (value: number) => void; onValidity: (valid: boolean) => void;
}) {
  // Keep an empty/negative-prefix edit separate from the last usable number.
  const [text, setText] = useState(String(value));
  useEffect(() => { setText(String(value)); onValidity(true); }, [value]);
  const valid = text.trim() !== "" && Number.isFinite(Number(text)) && Math.abs(Number(text)) <= 9;
  return <label className="vector-basics-coordinate">
    <span className="sr-only">{name}{index + 1}</span>
    <input type="number" inputMode="text" min="-9" max="9" step="1" value={text} aria-invalid={!valid}
      onChange={event => {
        const raw = event.target.value;
        setText(raw);
        const valid = raw.trim() !== "" && Number.isFinite(Number(raw)) && Math.abs(Number(raw)) <= 9;
        onValidity(valid);
        if (valid) onValue(Number(raw));
      }} />
  </label>;
}

import { initialInputs, validInputs, type VectorInputDraft, type Operation } from "../features/learning/vector-input-draft";
type Vector = [number, number];

const operations: Array<{ id: Operation; name: [ko: string, en: string]; label: string; latex: string }> = [
  { id: "add", name: ["더하기", "Add"], label: "v plus w", latex: String.raw`\mathbf{v} + \mathbf{w}` },
  { id: "subtract", name: ["빼기", "Subtract"], label: "v minus w", latex: String.raw`\mathbf{v} - \mathbf{w}` },
  { id: "scale", name: ["늘이기", "Scale"], label: "lambda times v", latex: String.raw`\lambda\mathbf{v}` },
  { id: "normalize", name: ["길이 1로", "Length 1"], label: "normalize v to a unit vector", latex: String.raw`\widehat{\mathbf{v}}` },
];

function formatNumber(value: number) {
  return Math.abs(value) < 0.0005 ? "0" : Number(value.toFixed(3)).toString();
}

function formatVectorLatex(vector: Vector2) {
  return String.raw`\left[${vector.map(formatNumber).join(",")}\right]`;
}

const show = (value: number) => formatNumber(value).replace("-", "−");
const wrapped = (value: number) => value < 0 ? `(${show(value)})` : show(value);

/** What one coordinate does, written with the learner's own numbers. */
function coordinateStep({ operation, v, w, scalar, norm }: VectorTrace, axis: 0 | 1) {
  return operation === "add" ? `${show(v[axis])} + ${wrapped(w[axis])}`
    : operation === "subtract" ? `${show(v[axis])} − ${wrapped(w[axis])}`
      : operation === "scale" ? `${show(scalar)} × ${wrapped(v[axis])}`
        : `${show(v[axis])} ÷ ${show(norm)}`;
}

function explain(diagnosis: PredictionDiagnosis, trace: VectorTrace, isKo: boolean) {
  const step = (axis: 0 | 1) => `${coordinateStep(trace, axis)} ${isRoundedDisplay(trace.result[axis]) ? "≈" : "="} ${show(trace.result[axis])}`;
  const t = (ko: string, en: string) => isKo ? ko : en;
  switch (diagnosis) {
    case "match": return t("예측과 일치합니다.", "Your prediction matches.");
    case "close": return t("거의 맞았어요. 방향과 길이를 눈으로 잘 잡았고, 정확한 좌표만 조금 달라요.", "Very close. You judged the direction and length well; only the exact coordinates differ slightly.");
    case "undefined-expected": return t("영벡터는 가리키는 방향이 없고 길이가 0이라 나눌 수 없어요. 그래서 답은 ‘정의되지 않음’입니다.", "The zero vector points nowhere and has length 0, so there is nothing to divide by. The answer is “undefined”.");
    case "defined-expected": return t("이 벡터는 길이가 0이 아니라서 나눌 수 있어요. 방향은 그대로 두고 길이만 1로 맞춥니다.", "This vector's length is not 0, so it can be divided. Keep the direction and make the length 1.");
    case "used-difference": return t("w를 빼면 나오는 자리예요. 더할 때는 v의 끝에서 w만큼 더 나아갑니다.", "That is where v − w lands. To add, continue from the tip of v along w.");
    case "used-sum": return t("w를 더하면 나오는 자리예요. 뺄 때는 w의 끝에서 v의 끝으로 향하는 화살표를 찾습니다.", "That is where v + w lands. To subtract, find the arrow from the tip of w to the tip of v.");
    case "reversed": return trace.operation === "subtract"
      ? t("길이는 맞지만 방향이 반대예요. w − v가 아니라 v − w라서 w의 끝에서 출발합니다.", "The length is right but the direction is reversed. This is v − w, not w − v, so start at the tip of w.")
      : t("길이는 맞지만 방향이 반대예요. 부호를 다시 확인해 보세요.", "The length is right but the direction is reversed. Check the sign.");
    case "unchanged": return t("v를 그대로 둔 자리예요. 여기서 연산이 화살표를 어떻게 움직이는지 그림에서 보세요.", "That leaves v as it was. Watch how the operation moves the arrow.");
    case "added-scalar": return t("λ를 각 좌표에 더한 자리예요. 스칼라는 더하지 않고 곱합니다.", "That adds λ to each coordinate. A scalar multiplies instead.");
    case "right-direction-wrong-length": return t("방향은 맞아요. 길이가 1이 되도록 점선 원 위까지 맞추면 됩니다.", "The direction is right. The arrow must end on the dashed circle, where the length is 1.");
    case "x-off": return t(`y는 맞았어요. x는 ${step(0)}입니다.`, `y is right. For x, ${step(0)}.`);
    case "y-off": return t(`x는 맞았어요. y는 ${step(1)}입니다.`, `x is right. For y, ${step(1)}.`);
    case "both-off": return t(`좌표마다 따로 계산해요. x는 ${step(0)}, y는 ${step(1)}입니다.`, `Work out each coordinate separately: x is ${step(0)} and y is ${step(1)}.`);
  }
}

function meaning({ operation, scalar, norm }: VectorTrace, isKo: boolean) {
  const t = (ko: string, en: string) => isKo ? ko : en;
  if (operation === "add") return t("v만큼 간 다음, 그 끝에서 w만큼 더 갑니다. 도착한 곳이 v + w입니다.", "Travel along v, then continue along w from its tip. Where you arrive is v + w.");
  if (operation === "subtract") return t("w의 끝에서 v의 끝으로 가는 화살표가 v − w입니다. 원점으로 옮겨도 같은 벡터예요.", "The arrow from the tip of w to the tip of v is v − w. Moved to the origin, it is still the same vector.");
  if (operation === "scale") return scalar < 0
    ? t("음수를 곱하면 원점을 지나 반대쪽을 가리킵니다.", "A negative factor sends the arrow through the origin to point the other way.")
    : scalar === 0 ? t("0을 곱하면 방향을 잃고 영벡터가 됩니다.", "Multiplying by zero loses the direction and leaves the zero vector.")
      : t("양수를 곱하면 방향은 그대로이고 길이만 달라집니다.", "A positive factor keeps the direction and changes only the length.");
  return norm === 0 ? t("영벡터는 길이가 0이라 나눌 수 없고, 단위벡터를 만들 수 없습니다.", "The zero vector has length zero, so it cannot be divided to make a unit vector.")
    : t("방향은 그대로 두고, 길이가 1인 점선 원 위로 옮깁니다.", "Keep the direction and move the tip onto the dashed circle of length 1.");
}

/** predict: the result is hidden. checked: a guess was compared. explore: the result follows the inputs. */
type Phase = "predict" | "checked" | "explore";

export function VectorBasicsLab() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const draft = useExperimentDraft("vector-basic-inputs:v1", initialInputs, validInputs);
  const { operation, v, w, scalar } = draft.value;
  const [phase, setPhase] = useState<Phase>("predict");
  const [prediction, setPrediction] = useState<[string, string]>(["", ""]);
  const [predictUndefined, setPredictUndefined] = useState(false);
  const [coordinateValidity, setCoordinateValidity] = useState<Record<string, boolean>>({});
  const [coordinateReset, setCoordinateReset] = useState(0);
  const predictionInput = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { progress, play: startPlayback, settle } = usePlayback();
  function showStage() { requestAnimationFrame(() => stage.current?.scrollIntoView({ block: "nearest" })); }
  function play() { showStage(); startPlayback(); }

  const binary = operation === "add" || operation === "subtract";
  const coordinatesValid = ["v0", "v1", ...(binary ? ["w0", "w1"] : [])].every(key => coordinateValidity[key] !== false);
  const guess: Vector2 | null = prediction.every(value => value.trim() !== "" && Number.isFinite(Number(value))) ? [Number(prediction[0]), Number(prediction[1])] : null;
  const predictionReady = coordinatesValid && (predictUndefined || guess !== null);
  const trace = useMemo(() => vectorOperationTrace(operation, v, w, scalar), [operation, scalar, v, w]);
  const diagnosis = phase === "checked" ? diagnoseVectorPrediction(trace, predictUndefined ? "undefined" : guess!) : null;
  const revealed = phase !== "predict";
  const rounded = trace.result.some(value => isRoundedDisplay(value));

  function predictAgain() {
    settle();
    setPhase("predict");
    setPrediction(["", ""]);
    setPredictUndefined(false);
  }
  function load(next: Partial<VectorInputDraft>) {
    draft.setValue(previous => ({ ...previous, ...next }));
    predictAgain();
    showStage();
  }
  /** Once the result is out, changing an input keeps it live instead of hiding it again. */
  function changeInputs(next: Partial<VectorInputDraft>) {
    draft.setValue(previous => ({ ...previous, ...next }));
    if (phase === "checked") { setPhase("explore"); setPrediction(["", ""]); setPredictUndefined(false); }
    settle();
  }
  function check(event: FormEvent) {
    event.preventDefault();
    if (!predictionReady) return;
    setPhase("checked");
    play();
  }
  function move(handle: StageHandle, value: Vector2) {
    if (handle === "prediction") { setPredictUndefined(false); setPrediction([String(value[0]), String(value[1])]); }
    else changeInputs({ [handle]: [...value] });
  }
  function column(name: "v" | "w", vector: Vector) {
    return <div className={`vector-column vector-column-${name}`} role="group" aria-label={`${t("벡터", "Vector")} ${name}`}>
      <b>{name}</b>
      {([0, 1] as const).map(index => <CoordinateField key={index + ":" + coordinateReset} name={name} index={index} value={vector[index]}
        onValidity={valid => setCoordinateValidity(previous => previous[name + index] === valid ? previous : { ...previous, [name + index]: valid })}
        onValue={next => changeInputs({ [name]: index === 0 ? [next, vector[1]] : [vector[0], next] })} />)}
    </div>;
  }

  // The verdict sits under the figure it describes, so it stays in view on a phone.
  const caption = diagnosis ? <p className="vector-prediction-feedback" data-correct={diagnosis === "match"}>
      {explain(diagnosis, trace, isKo)}{["match", "unchanged", "x-off", "y-off", "both-off"].includes(diagnosis) && trace.defined ? " " + meaning(trace, isKo) : ""}
    </p>
    : revealed ? meaning(trace, isKo)
    : t("결과 화살표의 끝이 어디일지 그림을 눌러 놓아 보세요. 화살표 끝은 끌어서 옮길 수 있어요.", "Tap the plot where the result will end. You can drag the arrow tips.");

  return (
    <section className="vector-basics-lab" aria-labelledby="vector-basics-title" data-formula-id={vectorOperationContract.formulaId}
      data-evidence={phase === "checked" ? "current" : phase === "explore" ? "explore" : "unexecuted"}>
      <div className="vector-basics-header">
        <h3 id="vector-basics-title">{t("결과 화살표가 어디서 끝날까요?", "Where will the result arrow end?")}</h3>
        <div className="vector-basics-tabs" role="group" aria-label={t("벡터 연산 선택", "Choose a vector operation")}>
          {operations.map(candidate => <button type="button" key={candidate.id} aria-pressed={operation === candidate.id}
            aria-label={isKo ? ({ add: "벡터 v와 w 더하기", subtract: "벡터 v에서 w 빼기", scale: "벡터 v에 스칼라 곱하기", normalize: "벡터 v를 단위벡터로 정규화" }[candidate.id]) : candidate.label}
            onClick={() => load({ operation: candidate.id })}><MathFormula latex={candidate.latex} /><small>{t(...candidate.name)}</small></button>)}
        </div>
      </div>

      <div className="vector-basics-body">
        <div className="vector-stage-frame" ref={stage}><VectorStage trace={trace} prediction={phase === "explore" ? null : guess} predicting={!revealed} progress={progress}
          matched={diagnosis === "match"} isKo={isKo} caption={caption} onMove={move} /></div>

        <form className="vector-basics-panel" onSubmit={check} noValidate>
          <div className="vector-equation">
            <div className="vector-axis-names" aria-hidden="true"><span>x</span><span>y</span></div>
            <div className="vector-basics-inputs">
              {operation === "scale" && <><output className="vector-scalar-value">{show(scalar)}</output><span>×</span></>}
              {column("v", v)}
              {binary && <><span>{operation === "add" ? "+" : "−"}</span>{column("w", w)}</>}
              {operation === "normalize" && <><span>÷</span><output className="vector-scalar-value">{isRoundedDisplay(trace.norm) ? "≈" : ""}{show(trace.norm)}</output></>}
            </div>
            <span>=</span>
            {phase === "predict" ? <div className="vector-column vector-column-prediction vector-prediction-fields" role="group" aria-label={t("내 예측", "Your prediction")}>
              <b>{t("내 예측", "guess")}</b>
              {([0, 1] as const).map(index => <label key={index}>
                <input ref={index === 0 ? predictionInput : undefined} type="number" step="any" placeholder="?" disabled={predictUndefined}
                  aria-label={`${t("예측", "Predicted")} ${index === 0 ? "x" : "y"}`} value={prediction[index]}
                  onChange={event => setPrediction(index === 0 ? [event.target.value, prediction[1]] : [prediction[0], event.target.value])} />
              </label>)}
            </div> : <div className="vector-column vector-column-result" role="group" aria-label={t("결과 r", "Result r")}>
              <b>r</b>
              {trace.result.map((value, index) => <output key={index} data-off={diagnosis !== null && guess !== null && Math.abs(guess[index] - value) > 0.005}>{trace.defined ? show(value) : "—"}</output>)}
            </div>}
          </div>

          {operation === "scale" && <label className="vector-basics-scalar">
            <span>λ</span>
            <input type="range" min="-3" max="3" step="0.5" value={scalar} aria-label={t("스칼라 λ", "Scalar λ")} onChange={event => changeInputs({ scalar: Number(event.target.value) })} />
          </label>}
          {operation === "normalize" && !revealed && <label className="vector-undefined-choice"><input type="checkbox" checked={predictUndefined}
            onChange={event => { setPredictUndefined(event.target.checked); if (event.target.checked) setPrediction(["", ""]); }} />{t("정의되지 않음으로 예측", "Predict undefined")}</label>}
          {!coordinatesValid && <p role="alert">{t("−9부터 9까지의 숫자를 넣어 주세요. 그림은 마지막으로 넣은 올바른 값을 보여 줍니다.", "Enter numbers from −9 to 9. The plot shows the last valid values.")}</p>}

          {revealed && trace.defined && <div className="vector-steps">
            {([0, 1] as const).map(axis => <p key={axis}><b>{axis === 0 ? "x" : "y"}</b> {coordinateStep(trace, axis)} {isRoundedDisplay(trace.result[axis]) || (operation === "normalize" && isRoundedDisplay(trace.norm)) ? "≈" : "="} <strong>{show(trace.result[axis])}</strong>
              {diagnosis && guess && Math.abs(guess[axis] - trace.result[axis]) > 0.005 && <span className="vector-step-guess">{t("내 예측", "your guess")} {show(guess[axis])}</span>}</p>)}
            <p className="vector-length"><b>r</b> <MathFormula className="vector-basics-answer" latex={`${operation === "normalize" && rounded ? String.raw`\approx` : "="} ${formatVectorLatex(trace.result)}`} />
              <span>{t("길이", "length")} {trace.resultNorm !== null && isRoundedDisplay(trace.resultNorm) ? "≈ " : ""}{formatNumber(trace.resultNorm ?? 0)}</span></p>
            {operation === "normalize" && <div className="unit-vector-plot-proof">
              <MathFormula latex={unitLengthProof(trace.result).latex} />
            </div>}
            {operation === "normalize" && rounded && <p className="unit-vector-rounding-note">{t("좌표는 소수 셋째 자리까지 반올림했어요. 반올림 전 길이는 정확히 1입니다.", "Coordinates are rounded to three decimals. Before rounding, the length is exactly 1.")}</p>}
          </div>}
          {revealed && !trace.defined && <strong className="vector-undefined">{t("정의되지 않음", "Undefined")}</strong>}

          <div className="vector-basics-actions">
            {phase === "predict" ? <>
              <span className="vector-basics-reveal"><button type="submit" className="button button-primary" disabled={!predictionReady}>{t("예측 확인", "Check my prediction")}</button></span>
              <button type="button" className="button button-secondary" disabled={!coordinatesValid} onClick={() => { setPhase("explore"); setPrediction(["", ""]); setPredictUndefined(false); play(); }}>{t("바로 보기", "Just show me")}</button>
            </> : <>
              {trace.defined && <button type="button" className="button button-secondary" onClick={play}>{t("움직임 다시 보기", "Replay the movement")}</button>}
              <button type="button" className="button button-secondary" onClick={() => {
                predictAgain();
                requestAnimationFrame(() => predictionInput.current?.focus({ preventScroll: true }));
              }}>{t("다시 예측하기", "Predict again")}</button>
            </>}
          </div>
          {revealed && <p className="vector-explore-hint">{t("이제 화살표 끝을 끌거나 숫자를 바꾸면 결과가 바로 따라옵니다.", "Now drag an arrow tip or change a number, and the result follows.")}</p>}
          <div className="vector-missions">
            <strong>{t("이것도 해 보세요", "Try these")}</strong>
            <ul>
              <li><button type="button" onClick={() => load({ operation: "add", v: [1, 2], w: [5, -4] })}>{t("두 이동 더하기", "Add two movements")}</button></li>
              <li><button type="button" onClick={() => load({ operation: "scale", v: [3, 2], scalar: -1 })}>{t("λ = −1로 뒤집기", "Reverse with λ = −1")}</button></li>
              <li><button type="button" onClick={() => load({ operation: "normalize", v: [3, 4] })}>{t("[3, 4]를 길이 1로", "Make [3, 4] length 1")}</button></li>
              <li><button type="button" onClick={() => load({ operation: "normalize", v: [0, 0] })}>{t("영벡터를 정규화하면?", "Normalize the zero vector?")}</button></li>
            </ul>
          </div>
        </form>
      </div>

      <div className="vector-draft-status">
        <span role="status">{!draft.storageAvailable
          ? t("브라우저에 입력을 저장할 수 없습니다. 현재 페이지에서만 유지됩니다.", "Inputs cannot be saved in this browser. They last only on this page.")
          : draft.restored
            ? t("지난 실험 입력을 복원했습니다. 예측은 새로 해 보세요.", "Previous experiment inputs restored. Make a fresh prediction.")
            : t("입력한 숫자는 이 브라우저에만 저장됩니다.", "Your numbers are saved only in this browser.")}</span>
        <button type="button" onClick={() => { draft.clear(); predictAgain(); setCoordinateValidity({}); setCoordinateReset(value => value + 1); }}>{t("실험 입력 초기화", "Reset experiment inputs")}</button>
      </div>
    </section>
  );
}
