import type { DescentOutcome } from "./gradient-descent.ts";

/** Axis height used by the loss chart: log10 keeps 0 at 0 and still fits a diverging run. */
export function lossHeight(loss: number) {
  return Math.log10(1 + Math.max(0, loss));
}

/** Axis top chosen from the start alone, so it gives nothing away before the run. */
export function lossAxisTop(initialLoss: number) {
  return Math.max(2, Math.ceil(lossHeight(initialLoss)) + 1);
}

/**
 * The shape a learner means by "slow" or "diverging", on the chart's own axis.
 * It is a sketch to compare with, not a calculated run.
 */
export function guessedLossHeight(outcome: DescentOutcome, initialLoss: number, share: number) {
  const start = lossHeight(initialLoss);
  if (outcome === "stalled") return start;
  if (outcome === "slow") return start * (1 - 0.42 * share);
  if (outcome === "converging") return start * Math.exp(-6 * share);
  return start + (lossAxisTop(initialLoss) * 0.94 - start) * share ** 1.6;
}
