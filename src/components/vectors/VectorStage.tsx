import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";
import "./vector-stage.css";
import { vectorOperationFrame, vectorPlotLimit, type Vector2, type VectorTrace } from "../../features/learning/vector-operation";

export type StageHandle = "v" | "w" | "prediction";
type Props = {
  trace: VectorTrace;
  prediction?: Vector2 | null;
  /** The learner can place a guess; the result is not drawn yet. */
  predicting?: boolean;
  progress?: number;
  matched?: boolean;
  isKo: boolean;
  caption: ReactNode;
  /** Leave out for a worked figure that cannot be edited. */
  onMove?: (handle: StageHandle, value: Vector2) => void;
};

const center = 180, reach = 148;
const text = (n: number) => Number(n.toFixed(3)).toString().replace("-", "−");
const signed = (n: number) => (n > 0 ? "+" : "") + text(n);

function tickStep(limit: number) {
  return limit < 1 ? 0.25 : limit <= 2 ? 0.5 : limit <= 6 ? 1 : limit <= 12 ? 2 : limit <= 18 ? 3 : 9;
}

/** One figure for the inputs, the learner's guess and the result, so all three can be compared in place. */
export function VectorStage({ trace, prediction = null, predicting = false, progress = 1, matched = false, isKo, caption, onMove }: Props) {
  const id = useId().replaceAll(":", "");
  const svg = useRef<SVGSVGElement>(null);
  const [heldLimit, setHeldLimit] = useState<number | null>(null);
  const tap = useRef<[number, number] | null>(null);
  const limit = heldLimit ?? vectorPlotLimit(trace, prediction, Boolean(onMove));
  const scale = reach / limit;
  const px = (value: Vector2): [number, number] => [center + value[0] * scale, center - value[1] * scale];
  const inside = (value: Vector2) => value.map(n => Math.max(-limit, Math.min(limit, n))) as unknown as Vector2;
  const binary = trace.operation === "add" || trace.operation === "subtract";
  const guess = prediction && inside(prediction);
  const frame = trace.defined && !predicting ? vectorOperationFrame(trace, progress) : null;
  const settled = progress === 1;

  useEffect(() => {
    // Keep the page still while a finger drags a handle; the rest of the plot still scrolls.
    const node = svg.current;
    const hold = (event: TouchEvent) => { if ((event.target as Element).closest("[data-handle]")) event.preventDefault(); };
    node?.addEventListener("touchstart", hold, { passive: false });
    return () => node?.removeEventListener("touchstart", hold);
  }, []);

  function locate(event: { clientX: number; clientY: number }, handle: StageHandle): Vector2 | null {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const step = handle !== "prediction" ? 1 : trace.operation === "normalize" ? 0.1 : trace.operation === "scale" ? 0.5 : 1;
    const bound = handle === "prediction" ? limit : Math.min(9, limit);
    const snap = (n: number) => Number((Math.round(Math.max(-bound, Math.min(bound, n)) / step) * step).toFixed(1)) + 0;
    return [snap((point.x - center) / scale), snap((center - point.y) / scale)];
  }
  function handleProps(handle: StageHandle) {
    return {
      "data-handle": handle,
      onPointerDown: (event: PointerEvent<SVGGElement>) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        setHeldLimit(limit);
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event: PointerEvent<SVGGElement>) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const next = locate(event, handle);
        const current = handle === "prediction" ? prediction : trace[handle];
        if (next && (!current || next[0] !== current[0] || next[1] !== current[1])) onMove?.(handle, next);
      },
      onPointerUp: () => setHeldLimit(null),
      onPointerCancel: () => setHeldLimit(null),
    };
  }
  function arrow(name: "v" | "w" | "r" | "prediction" | "carried" | "difference", from: Vector2, to: Vector2) {
    const [x1, y1] = px(from), [x2, y2] = px(to);
    if (Math.hypot(x2 - x1, y2 - y1) < 2) return null;
    return <line className={`stage-${name}`} x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={`url(#${id}-${name === "carried" ? "w" : name === "difference" ? "r" : name})`} />;
  }
  function label(name: string, className: string, value: Vector2) {
    const [x, y] = px(value);
    const length = Math.hypot(...value) || 1;
    // When every arrow lies on one line, a name past the tip would land on the next arrow.
    const collinear = binary && name !== "r" && Math.abs(trace.v[0] * trace.w[1] - trace.v[1] * trace.w[0]) < 1e-9;
    const [ux, uy] = collinear ? [-value[1] / length, value[0] / length] : [value[0] / length, value[1] / length];
    const lx = Math.max(12, Math.min(348, x + ux * 16));
    const ly = Math.max(14, Math.min(350, y - uy * 16 + 5));
    return <text className={className} x={lx} y={ly} textAnchor={lx > 320 ? "end" : lx < 40 ? "start" : "middle"}>{name}</text>;
  }
  function knob(handle: StageHandle, value: Vector2) {
    const [x, y] = px(value);
    return <g className={`stage-knob stage-knob-${handle}`} {...handleProps(handle)}>
      <circle cx={x} cy={y} r="22" className="stage-knob-target" /><circle cx={x} cy={y} r="7" />
    </g>;
  }

  const step = tickStep(limit);
  const ticks = Array.from({ length: Math.floor(limit / step) }, (_, i) => (i + 1) * step).flatMap(n => [-n, n]);
  const guessPoint = guess && px(guess), resultPoint = px(trace.result);
  // For a unit vector the lesson is direction and length, so coordinate gaps would only crowd the circle.
  const gap = trace.operation !== "normalize" && settled && frame && prediction && guess && guessPoint && !matched;
  const inputs = `v [${trace.v.map(text).join(", ")}]${binary ? `, w [${trace.w.map(text).join(", ")}]` : ""}`;
  const description = [inputs,
    prediction && `${isKo ? "내 예측" : "your prediction"} [${prediction.map(text).join(", ")}]`,
    frame && `${isKo ? "실제 결과" : "actual result"} r [${trace.result.map(text).join(", ")}]`].filter(Boolean).join("; ");

  return <figure className="vector-stage" data-stage={predicting ? "predict" : "result"} data-settled={settled}>
    <svg ref={svg} viewBox="0 0 360 360" role="img" aria-label={description}
      // A tap places the guess. Scrolling cancels the pointer, so a swipe never does.
      onPointerDown={event => { tap.current = event.button === 0 ? [event.clientX, event.clientY] : null; }}
      onPointerCancel={() => { tap.current = null; }}
      onPointerUp={event => {
        const start = tap.current;
        tap.current = null;
        if (!predicting || !start || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 8) return;
        const next = locate(event, "prediction");
        if (next) onMove?.("prediction", next);
      }}>
      <defs>{["v", "w", "r", "prediction"].map(name => <marker key={name} id={`${id}-${name}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path className={`stage-head-${name}`} d="M0 0 L10 5 L0 10Z" /></marker>)}</defs>
      <g className="stage-grid" aria-hidden="true">
        {ticks.map(tick => <path key={tick} d={`M${center + tick * scale} ${center - reach}V${center + reach}M${center - reach} ${center - tick * scale}H${center + reach}`} />)}
        <path className="stage-axis" d={`M${center} ${center - reach - 8}V${center + reach + 8}M${center - reach - 8} ${center}H${center + reach + 8}`} />
        {[-limit, limit].map(tick => <g key={tick}><text x={center + tick * scale} y={center + 15} textAnchor="middle">{text(tick)}</text><text x={center - 6} y={center - tick * scale + 4} textAnchor="end">{text(tick)}</text></g>)}
        <text x="352" y={center - 6} textAnchor="end">x</text><text x={center + 8} y="16">y</text>
      </g>
      {trace.operation === "normalize" && <circle className="stage-unit" cx={center} cy={center} r={scale} />}
      <g aria-hidden="true">
        {arrow("v", [0, 0], trace.v)}
        {binary && arrow("w", [0, 0], trace.w)}
        {frame?.carried && arrow(trace.operation === "subtract" ? "difference" : "carried", frame.carried.from, frame.carried.to)}
        {guess && arrow("prediction", [0, 0], guess)}
        {frame && arrow("r", frame.result.from, frame.result.to)}
        {frame && settled && !trace.resultNorm && <circle className="stage-zero" cx={center} cy={center} r="5" />}
        {gap && <g className="stage-gap">
          {resultPoint[0] !== guessPoint[0] && <path d={`M${guessPoint[0]} ${guessPoint[1]}H${resultPoint[0]}`} />}
          {resultPoint[1] !== guessPoint[1] && <path d={`M${resultPoint[0]} ${guessPoint[1]}V${resultPoint[1]}`} />}
          {Math.abs(resultPoint[0] - guessPoint[0]) > 14 && <text x={(guessPoint[0] + resultPoint[0]) / 2} y={guessPoint[1] + (prediction[1] >= 0 ? 15 : -7)} textAnchor="middle">x {signed(trace.result[0] - prediction[0])}</text>}
          {Math.abs(resultPoint[1] - guessPoint[1]) > 14 && <text x={resultPoint[0] + (resultPoint[0] > 300 ? -7 : 7)} y={(guessPoint[1] + resultPoint[1]) / 2 + 4} textAnchor={resultPoint[0] > 300 ? "end" : "start"}>y {signed(trace.result[1] - prediction[1])}</text>}
        </g>}
        {label("v", "stage-label-v", trace.v)}
        {binary && label("w", "stage-label-w", trace.w)}
        {guess && !(settled && matched) && label(isKo ? "내 예측" : "your guess", "stage-label-prediction", guess)}
        {frame && settled && label("r", "stage-label-r", trace.result)}
      </g>
      {onMove && binary && knob("w", trace.w)}
      {onMove && knob("v", trace.v)}
      {predicting && guess && knob("prediction", guess)}
    </svg>
    <figcaption aria-live="polite">{caption}</figcaption>
  </figure>;
}
