import { applyActivation, networkMatrices, xorDataset, type ActivationId, type XorNetworkConfig } from "./forward-pass.ts";

export type PlanePoint = readonly [number, number];
/** A line through the unit square: points whose projection on the angle exceeds the offset are predicted 1. */
export type PlaneLine = { angle: number; offset: number };

const centre: PlanePoint = [0.5, 0.5];
export const startingLine: PlaneLine = { angle: 90, offset: 0 };

export function linePredicts({ angle, offset }: PlaneLine, [x, y]: PlanePoint): 0 | 1 {
  const radians = angle * Math.PI / 180;
  return (x - centre[0]) * Math.cos(radians) + (y - centre[1]) * Math.sin(radians) > offset + 1e-9 ? 1 : 0;
}

export function lineScore(line: PlaneLine) {
  return xorDataset.filter(({ input, label }) => linePredicts(line, input) === label).length;
}

/** The two grips drawn on a line, `reach` away from the point closest to the centre. */
export function lineGrips({ angle, offset }: PlaneLine, reach = 0.62): [PlanePoint, PlanePoint] {
  const radians = angle * Math.PI / 180;
  const [nx, ny] = [Math.cos(radians), Math.sin(radians)];
  const foot = [centre[0] + nx * offset, centre[1] + ny * offset];
  return [[foot[0] - ny * reach, foot[1] + nx * reach], [foot[0] + ny * reach, foot[1] - nx * reach]];
}

/** Inverse of lineGrips: dragging one grip keeps the other in place and keeps the same side as 1. */
export function lineThrough(first: PlanePoint, second: PlanePoint): PlaneLine | null {
  const [dx, dy] = [second[0] - first[0], second[1] - first[1]];
  const length = Math.hypot(dx, dy);
  if (length < 0.05) return null;
  const [nx, ny] = [-dy / length, dx / length];
  const angle = (Math.atan2(ny, nx) * 180 / Math.PI + 360) % 360;
  return {
    angle: Math.round(angle) % 360,
    offset: Math.max(-1, Math.min(1, Number(((first[0] - centre[0]) * nx + (first[1] - centre[1]) * ny).toFixed(2)))) + 0, // + 0 turns -0 into 0
  };
}

/** Where the hidden layer puts one input, before any output unit reads it. */
export function hiddenPosition(config: XorNetworkConfig, input: PlanePoint): PlanePoint {
  const { firstWeights, firstBias } = networkMatrices(config);
  const unit = (index: 0 | 1) => applyActivation(
    input[0] * firstWeights[0][index] + input[1] * firstWeights[1][index] + firstBias[0][index],
    config.activation,
  );
  return [unit(0), unit(1)];
}

/** Axis range follows the activation only, so it says nothing about where the points will land. */
export function hiddenRange(activation: ActivationId): PlanePoint {
  return activation === "sigmoid" ? [-0.25, 1.25] : activation === "relu" ? [-3, 15] : [-15, 15];
}

/** Ends of w·p + b = 0 inside a square range, or null when the line misses it. */
export function boundaryInRange([a, b]: PlanePoint, bias: number, [low, high]: PlanePoint): [PlanePoint, PlanePoint] | null {
  const ends: PlanePoint[] = [];
  const add = (x: number, y: number) => {
    if (x < low - 1e-9 || x > high + 1e-9 || y < low - 1e-9 || y > high + 1e-9) return;
    if (!ends.some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 1e-6)) ends.push([x, y]);
  };
  if (b) { add(low, -(a * low + bias) / b); add(high, -(a * high + bias) / b); }
  if (a) { add(-(b * low + bias) / a, low); add(-(b * high + bias) / a, high); }
  return ends.length >= 2 ? [ends[0], ends[1]] : null;
}
