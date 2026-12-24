import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { DescentOutcome, DescentSimulation, LinearWeights } from "../../features/optimization/gradient-descent";
import { guessedLossHeight, lossAxisTop, lossHeight } from "../../features/optimization/loss-guess";
import { usePlayback } from "../../features/learning/usePlayback";
import { revealFigure } from "../../features/learning/revealFigure";
import "./optimization-trace.css";

function number(value: number) {
  if (!Number.isFinite(value)) return "∞";
  if (value !== 0 && (Math.abs(value) >= 10_000 || Math.abs(value) < 0.001)) return value.toExponential(2);
  return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}

const height = 280;
const left = 42;
const right = 18;
const top = 62;
const bottom = 48;
const plotHeight = height - top - bottom;

function RegressionPlot({ width, initialWeights, selectedWeights, step, locale }: {
  width: number;
  initialWeights: LinearWeights;
  /** null before a run: only the data and the starting line are known. */
  selectedWeights: LinearWeights | null;
  step: number;
  locale: "ko" | "en";
}) {
  const id = useId();
  const isKo = locale === "ko";
  const plotWidth = width - left - right;
  const xScale = (x: number) => left + ((x + 1.5) / 3) * plotWidth;
  const yScale = (y: number) => height - bottom - ((y + 5) / 10) * plotHeight;
  const line = (weights: LinearWeights) => ({
    x1: xScale(-1.5), y1: yScale(weights.bias - 1.5 * weights.slope),
    x2: xScale(1.5), y2: yScale(weights.bias + 1.5 * weights.slope),
  });
  const shown = selectedWeights ?? initialWeights;
  const endpoints = [-1.5, 1.5].map((x) => shown.bias + shown.slope * x);
  const lineState = !selectedWeights ? "start" : endpoints.every((value) => value > 5) ? "off-scale-above"
    : endpoints.every((value) => value < -5) ? "off-scale-below" : "visible";
  const offScale = lineState === "visible" || lineState === "start" ? "" : lineState === "off-scale-above"
    ? (isKo ? "선택한 직선: 표시 범위 위 ↑" : "Selected line: above range ↑")
    : (isKo ? "선택한 직선: 표시 범위 아래 ↓" : "Selected line: below range ↓");

  return <svg className="optimization-chart optimization-readable-chart" viewBox={`0 0 ${width} ${height}`} role="img"
    data-final-line-state={lineState} data-selected-step={step} aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{!selectedWeights ? (isKo ? "시작 직선과 세 점" : "Starting line and the three points")
      : isKo ? "업데이트 전후 예측선" : "Prediction line before and after updates"}</title>
    <desc id={`${id}-desc`}>{!selectedWeights ? `y = ${number(shown.bias)} + ${number(shown.slope)} × x`
      : isKo
      ? `선택 단계 ${step}: y = ${number(shown.bias)} + ${number(shown.slope)} × x. 점은 데이터, 점선은 시작, 실선은 선택 단계입니다. ${offScale}`
      : `Selected update ${step}: y = ${number(shown.bias)} + ${number(shown.slope)} × x. Dots are data, dashed is the start, solid is the selected update. ${offScale}`}</desc>
    <defs><clipPath id={`${id}-clip`}><rect x={left} y={top} width={plotWidth} height={plotHeight} /></clipPath></defs>
    {[-5, 0, 5].map((y) => <g key={y}>
      <line className="optimization-axis" x1={left} x2={width - right} y1={yScale(y)} y2={yScale(y)} />
      <text x={left - 9} y={yScale(y) + 4} textAnchor="end">{y}</text>
    </g>)}
    {[-1, 0, 1].map((x) => <g key={x}>
      <line className="optimization-axis" x1={xScale(x)} x2={xScale(x)} y1={top} y2={height - bottom} />
      <text x={xScale(x)} y={height - bottom + 18} textAnchor="middle">{x}</text>
    </g>)}
    <g clipPath={`url(#${id}-clip)`}>
      {[{ x: -1, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 3 }].map(({ x, y }) =>
        <line className="optimization-residual" key={x} x1={xScale(x)} x2={xScale(x)} y1={yScale(y)} y2={yScale(shown.bias + shown.slope * x)} />)}
      <line className="optimization-fit-line is-initial" {...line(initialWeights)} />
      {selectedWeights && <line className="optimization-fit-line is-final" {...line(selectedWeights)} />}
      {[{ x: -1, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 3 }].map(({ x, y }) =>
        <circle className="optimization-data-point" cx={xScale(x)} cy={yScale(y)} r="6" key={x} />)}
    </g>
    <text x="10" y="20">{isKo ? "y · 점은 데이터, 점선은 시작" : "Dots=data, dash=start"}</text>
    <text className={selectedWeights ? "is-final" : undefined} x="10" y="42">{!selectedWeights
      ? (isKo ? "주황 · 점과 직선의 차이" : "orange · error at each point")
      : isKo ? `실선 · 선택 단계 ${step}` : `solid · step ${step}`}</text>
    <text x={width - right} y={height - 8} textAnchor="end">x</text>
    {offScale ? <text className="is-final optimization-offscale-label" x={left + 3}
      y={lineState === "off-scale-above" ? top + 16 : height - bottom - 6}>{isKo
        ? (lineState === "off-scale-above" ? "표시 범위 위 ↑" : "표시 범위 아래 ↓")
        : (lineState === "off-scale-above" ? "Above range ↑" : "Below range ↓")}</text> : null}
  </svg>;
}

const outcomes = ["diverging", "stalled", "slow", "converging"] as const satisfies readonly DescentOutcome[];
const guessLabels: Record<DescentOutcome, { ko: string; en: string }> = {
  diverging: { ko: "커짐", en: "grows" },
  stalled: { ko: "그대로", en: "level" },
  slow: { ko: "느리게 줄어듦", en: "slow drop" },
  converging: { ko: "0 근처로", en: "near 0" },
};

function LossTrace({ width, simulation, initialLoss, steps, shownSteps, prediction, onPredict, selectedStep, onSelect, locale }: {
  width: number;
  /** null before a run: the chart shows the four paths the learner can pick. */
  simulation: DescentSimulation | null;
  initialLoss: number;
  steps: number;
  shownSteps: number;
  prediction: DescentOutcome | "";
  onPredict: (outcome: DescentOutcome) => void;
  selectedStep: number;
  onSelect: (step: number) => void;
  locale: "ko" | "en";
}) {
  const id = useId();
  const isKo = locale === "ko";
  const plotWidth = width - left - right;
  const values = simulation?.snapshots.map(({ loss }) => lossHeight(loss)) ?? [];
  const maxValue = Math.max(lossAxisTop(initialLoss), Math.ceil(Math.max(0, ...values)));
  const maxStep = simulation?.snapshots.at(-1)?.step ?? steps;
  const xScale = (step: number) => left + (step / Math.max(1, maxStep)) * plotWidth;
  const yScale = (value: number) => height - bottom - (value / maxValue) * plotHeight;
  const ticks = [...new Set([0, Math.floor(maxStep / 2), maxStep])];
  const guessPoints = (outcome: DescentOutcome) => Array.from({ length: 25 }, (_, index) => {
    const share = index / 24;
    return `${xScale(share * maxStep)},${yScale(guessedLossHeight(outcome, initialLoss, share))}`;
  }).join(" ");
  const guessEnd = (outcome: DescentOutcome) => yScale(guessedLossHeight(outcome, initialLoss, 1));
  const labelY = (outcome: DescentOutcome) => outcome === "diverging" ? guessEnd(outcome) + 22 : guessEnd(outcome) - 8;
  const visible = simulation?.snapshots.slice(0, shownSteps + 1) ?? [];
  return <svg className="optimization-chart optimization-readable-chart optimization-selectable-trace"
    viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-title ${id}-desc`}
    onPointerUp={(event) => {
      const transform = event.currentTarget.getScreenCTM();
      if (!transform || !simulation) return;
      const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
      onSelect(Math.max(0, Math.min(maxStep, Math.round((x - left) / plotWidth * maxStep))));
    }}>
    <title id={`${id}-title`}>{simulation
      ? isKo ? "업데이트별 손실 기록" : "Loss history by update"
      : isKo ? "손실이 갈 수 있는 네 가지 길" : "Four ways the loss could go"}</title>
    <desc id={`${id}-desc`}>{!simulation
      ? isKo ? `시작 손실은 ${number(initialLoss)}입니다. 그래프의 길을 누르거나 아래 보기에서 고르세요.` : `The loss starts at ${number(initialLoss)}. Tap a path or use the choices below.`
      : isKo
      ? `세로축은 log10(1 + loss)입니다. 손실 ${number(simulation.initialLoss)}에서 ${number(simulation.finalLoss)}까지. 그래프를 탭하거나 아래 단계 선택을 사용하세요. 모든 값은 펼침 표에서도 읽을 수 있습니다.`
      : `The vertical axis is log10(1 + loss). Loss changes from ${number(simulation.initialLoss)} to ${number(simulation.finalLoss)}. Tap the chart or use the update controls below. All values are also in the expandable table.`}</desc>
    {[0, maxValue / 2, maxValue].map((value) => <g key={value}>
      <line className="optimization-axis" x1={left} x2={width - right} y1={yScale(value)} y2={yScale(value)} />
      <text x={left - 9} y={yScale(value) + 4} textAnchor="end">{number(value)}</text>
    </g>)}
    {ticks.map((step) => <g key={step}>
      <line className="optimization-axis" x1={xScale(step)} x2={xScale(step)} y1={top} y2={height - bottom} />
      <text x={xScale(step)} y={height - bottom + 18} textAnchor="middle">{step}</text>
    </g>)}
    {outcomes.filter((outcome) => !simulation || outcome === prediction).map((outcome) =>
      <g key={outcome} className="optimization-guess" data-guess={outcome} data-picked={outcome === prediction}>
        <polyline points={guessPoints(outcome)} />
        {!simulation && <text x={width - right - 4} y={labelY(outcome)} textAnchor="end">{guessLabels[outcome][locale]}</text>}
        {!simulation && <polyline className="ff-hit" points={guessPoints(outcome)} onPointerUp={() => onPredict(outcome)} />}
      </g>)}
    {!simulation && <circle className="optimization-loss-start" cx={xScale(0)} cy={yScale(lossHeight(initialLoss))} r="6" />}
    {simulation && <>
      <polyline className={`optimization-loss-line is-${simulation.outcome}`}
        points={visible.map(({ step }, index) => `${xScale(step)},${yScale(values[index])}`).join(" ")} />
      {visible.map(({ step }, index) => <circle key={step}
        className={`optimization-loss-point is-${simulation.outcome}${step === selectedStep ? " is-selected" : ""}`}
        cx={xScale(step)} cy={yScale(values[index])} r={step === selectedStep ? 7 : 4} />)}
    </>}
    <text x="10" y="20">log10(1 + loss)</text>
    <text x="10" y="42" className={simulation && prediction ? "is-guess" : undefined}>{simulation
      ? prediction
        ? isKo ? "점선 내 예측 · 실선 실제" : "dash=guess · solid=run"
        : isKo ? `선택 단계 ${selectedStep}` : `Selected update ${selectedStep}`
      : isKo ? "손실이 갈 길을 누르세요" : "Tap the path you expect"}</text>
    <text x={width - right} y={height - 8} textAnchor="end">{isKo ? "업데이트 횟수" : "update count"}</text>
  </svg>;
}

export function OptimizationTraceCharts({ simulation, initialWeights, initialLoss, steps, prediction, onPredict, playKey, verdict, controls, locale }: {
  simulation: DescentSimulation | null;
  initialWeights: LinearWeights;
  initialLoss: number;
  steps: number;
  prediction: DescentOutcome | "";
  onPredict: (outcome: DescentOutcome) => void;
  /** Changes once per run, so only a run plays and live edits do not. */
  playKey: number;
  verdict: ReactNode;
  /** Prediction and run buttons, kept next to the figure rather than below the numbers. */
  controls: ReactNode;
  locale: "ko" | "en";
}) {
  const { progress, play, settle } = usePlayback(1800);
  useEffect(() => { if (playKey) { play(); revealFigure(grid.current?.closest<HTMLElement>(".ff-stage") ?? null); } }, [playKey, play]);
  const grid = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(420);
  // Match the viewBox to the plot's content box so narrow layouts keep
  // legible labels. Both plots occupy equal columns or a single stack.
  useEffect(() => {
    const container = grid.current;
    const plot = container?.querySelector("svg");
    if (!plot || !container) return;
    const observer = new ResizeObserver(() => {
      if (plot.clientWidth > 0) setWidth(Math.min(480, plot.clientWidth));
    });
    observer.observe(plot);
    return () => observer.disconnect();
  }, []);
  const lastStep = simulation ? simulation.snapshots.length - 1 : 0;
  // A step chosen for one run does not carry over to the next run.
  const [chosen, setChosen] = useState({ simulation, step: lastStep });
  const chosenStep = chosen.simulation === simulation ? chosen.step : lastStep;
  const setChosenStep = (step: number) => setChosen({ simulation, step });
  const setSelectedStep = (step: number) => { settle(); setChosenStep(step); };
  const playedStep = Math.round(progress * lastStep);
  const snapshot = simulation?.snapshots[progress < 1 ? playedStep : Math.min(chosenStep, lastStep)] ?? null;
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  return <div className={simulation ? "optimization-trace-explorer" : "optimization-trace-start"}>
    <figure className="ff-stage">
      <div className="optimization-chart-grid" ref={grid}>
        <LossTrace width={width} simulation={simulation} initialLoss={initialLoss} steps={steps} shownSteps={progress < 1 ? playedStep : lastStep}
          prediction={prediction} onPredict={onPredict} selectedStep={snapshot?.step ?? 0} onSelect={setSelectedStep} locale={locale} />
        <RegressionPlot width={width} initialWeights={initialWeights} selectedWeights={snapshot?.weights ?? null} step={snapshot?.step ?? 0} locale={locale} />
      </div>
      <figcaption>{verdict}</figcaption>
    </figure>
    {controls}
    {simulation && snapshot && <>
    <div className="optimization-step-controls" role="group" aria-label={t("계산된 단계 탐색", "Explore calculated updates")}>
      <button type="button" className="button button-secondary" disabled={snapshot.step === 0}
        onClick={() => setSelectedStep(snapshot.step - 1)}>{t("이전 단계", "Previous update")}</button>
      <label>{t("선택 단계", "Selected update")}
        <input type="number" min="0" max={lastStep} step="1" value={snapshot.step} onChange={(event) => {
          const value = event.currentTarget.valueAsNumber;
          if (Number.isInteger(value) && value >= 0 && value <= lastStep) setSelectedStep(value);
        }} />
        <span>/ {lastStep}</span>
      </label>
      <button type="button" className="button button-secondary" disabled={snapshot.step === lastStep}
        onClick={() => setSelectedStep(snapshot.step + 1)}>{t("다음 단계", "Next update")}</button>
      <button type="button" className="button button-secondary" onClick={() => { setChosenStep(lastStep); play(); }}>{t("움직임 다시 보기", "Replay")}</button>
    </div>
    <div className="optimization-selected-snapshot" role="status" aria-live={progress < 1 ? "off" : "polite"} data-selected-step={snapshot.step}>
      <strong>{t(`단계 ${snapshot.step}의 계산값`, `Calculated values at update ${snapshot.step}`)}</strong>
      <span>W = [{number(snapshot.weights.bias)}, {number(snapshot.weights.slope)}]</span>
      <span>∇L(W) = [{number(snapshot.gradient.bias)}, {number(snapshot.gradient.slope)}]</span>
      <span>loss = {number(snapshot.loss)}</span>
      <small>{t("W와 gradient의 순서: [bias, slope]. loss는 변환 전 MSE입니다.", "W and gradient order: [bias, slope]. Loss is MSE before the log transform.")}</small>
    </div>
    <details className="optimization-numeric-trace">
      <summary>{t("모든 단계의 수치 표", "Numeric table of every update")}</summary>
      <div className="optimization-trace-table-scroll" role="region" aria-label={t("단계별 수치 표", "Values by update")} tabIndex={0}>
        <table>
          <caption>{t("각 단계의 W, 그 위치의 gradient, 변환 전 loss", "W, gradient at W, and untransformed loss at each update")}</caption>
          <thead><tr><th scope="col">{t("단계", "Update")}</th><th scope="col">W [bias, slope]</th><th scope="col">∇L [bias, slope]</th><th scope="col">loss (MSE)</th></tr></thead>
          <tbody>{simulation.snapshots.map((row) => <tr key={row.step} data-selected={row.step === snapshot.step}>
            <th scope="row"><button type="button" aria-pressed={row.step === snapshot.step} onClick={() => setSelectedStep(row.step)}
              aria-label={t(`단계 ${row.step} 선택`, `Select update ${row.step}`)}>{row.step}</button></th>
            <td>[{number(row.weights.bias)}, {number(row.weights.slope)}]</td>
            <td>[{number(row.gradient.bias)}, {number(row.gradient.slope)}]</td><td>{number(row.loss)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
    </>}
  </div>;
}
