export type Vector2 = readonly [number, number];
export type VectorOperation = "add" | "subtract" | "scale" | "normalize";

// One small contract shared by the numeric answer and its geometric representation.
export const vectorOperationContract = {
  formulaId: "vector.basic-operation.v1",
  variables: { v: "2D coordinates", w: "2D coordinates", scalar: "dimensionless multiplier" },
  observed: ["result coordinates", "result magnitude", "direction"],
  undefinedWhen: "normalizing the zero vector",
  alternative: "labeled coordinates and numeric prediction; no dragging required",
} as const;

export function vectorOperationTrace(operation: VectorOperation, v: Vector2, w: Vector2, scalar: number) {
  if (![...v, ...w, scalar].every(Number.isFinite)) throw new Error("Vector inputs must be finite");
  const norm = Math.hypot(...v);
  const defined = operation !== "normalize" || norm !== 0;
  const result: Vector2 = operation === "add" ? [v[0] + w[0], v[1] + w[1]]
    : operation === "subtract" ? [v[0] - w[0], v[1] - w[1]]
      : operation === "scale" ? [scalar * v[0], scalar * v[1]]
        : defined ? [v[0] / norm, v[1] / norm] : [0, 0];
  return { operation, v, w, scalar, norm, defined, result, resultNorm: defined ? Math.hypot(...result) : null };
}

export function matchesVectorPrediction(trace: ReturnType<typeof vectorOperationTrace>, prediction: Vector2 | "undefined") {
  return trace.defined ? prediction !== "undefined" && trace.result.every((value, index) => Math.abs(value - prediction[index]) <= 0.005)
    : prediction === "undefined";
}

export type VectorTrace = ReturnType<typeof vectorOperationTrace>;
export type PredictionDiagnosis =
  | "match" | "close" | "undefined-expected" | "defined-expected"
  | "used-difference" | "used-sum" | "reversed" | "unchanged" | "added-scalar" | "right-direction-wrong-length"
  | "x-off" | "y-off" | "both-off";

/** Name the idea behind a wrong endpoint, so feedback can explain more than "incorrect". */
export function diagnoseVectorPrediction(trace: VectorTrace, prediction: Vector2 | "undefined"): PredictionDiagnosis {
  if (matchesVectorPrediction(trace, prediction)) return "match";
  if (!trace.defined) return "undefined-expected";
  if (prediction === "undefined") return "defined-expected";
  const { operation, v, w, scalar, result } = trace;
  const at = (x: number, y: number) => Math.abs(prediction[0] - x) <= 0.005 && Math.abs(prediction[1] - y) <= 0.005;
  if (operation === "normalize") {
    if (Math.hypot(prediction[0] - result[0], prediction[1] - result[1]) <= 0.08) return "close";
    const length = Math.hypot(...prediction);
    const cosine = length ? (prediction[0] * result[0] + prediction[1] * result[1]) / length : 0;
    if (cosine > 0.995) return "right-direction-wrong-length";
  }
  if (operation === "add" && at(v[0] - w[0], v[1] - w[1])) return "used-difference";
  if (operation === "subtract" && at(v[0] + w[0], v[1] + w[1])) return "used-sum";
  if (at(-result[0], -result[1])) return "reversed";
  if (at(v[0], v[1])) return "unchanged";
  if (operation === "scale" && at(v[0] + scalar, v[1] + scalar)) return "added-scalar";
  const xOff = Math.abs(prediction[0] - result[0]) > 0.005;
  const yOff = Math.abs(prediction[1] - result[1]) > 0.005;
  return xOff && yOff ? "both-off" : xOff ? "x-off" : "y-off";
}

const axisLimits = [0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 27];
/** Half-width of the plot. It depends on the inputs and the guess, never on the hidden result. */
export function vectorPlotLimit({ operation, v, w, scalar }: Pick<VectorTrace, "operation" | "v" | "w" | "scalar">, prediction: Vector2 | null, draggable = true) {
  const reach = [0, 1].map(axis => operation === "add" || operation === "subtract" ? Math.abs(v[axis]) + Math.abs(w[axis])
    : operation === "scale" ? Math.abs(v[axis]) * Math.max(1, Math.abs(scalar)) : Math.abs(v[axis]));
  // Leave room to pull a tip outward.
  const room = draggable ? [3, ...v.map(n => Math.abs(n) + 1), ...(operation === "add" || operation === "subtract" ? w.map(n => Math.abs(n) + 1) : [])] : [];
  const needed = Math.max(...room, ...reach, ...(prediction ?? []).map(Math.abs));
  return axisLimits.find(limit => limit >= needed) ?? 27;
}

const between = (from: Vector2, to: Vector2, t: number): Vector2 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
/** The operation as movement. At progress 1 the result starts at the origin and ends at its coordinates. */
export function vectorOperationFrame({ operation, v, w, result }: VectorTrace, progress: number) {
  const origin: Vector2 = [0, 0];
  const first = Math.min(1, progress * 2), second = Math.max(0, progress * 2 - 1);
  if (operation === "add") {
    const start = between(origin, v, first);
    return { carried: { from: start, to: [start[0] + w[0], start[1] + w[1]] as Vector2 }, result: { from: origin, to: between(origin, result, second) } };
  }
  if (operation === "subtract") {
    const from = between(w, origin, second);
    const drawn = between(origin, result, first);
    return { carried: { from: w, to: between(w, v, first) }, result: { from, to: [from[0] + drawn[0], from[1] + drawn[1]] as Vector2 } };
  }
  return { carried: null, result: { from: origin, to: between(v, result, progress) } };
}
