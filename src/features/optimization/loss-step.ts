import type { OptimizerActionId } from "./gradient-descent";

export type StepDirection = "left" | "right";

/** Which update rule moves w to that side. The sign of the gradient decides it. */
export function actionForDirection(gradient: number, direction: StepDirection): OptimizerActionId {
  return (gradient > 0) === (direction === "left") ? "subtract-gradient" : "add-gradient";
}

export function directionForAction(gradient: number, action: OptimizerActionId): StepDirection | null {
  if (action === "stop") return null;
  return (gradient > 0) === (action === "subtract-gradient") ? "left" : "right";
}

/** The visible half-width comes from the starting point only, so the axis does not hint at any answer. */
export function stepPlotSpan(weight: number, target: number) {
  return Math.abs(weight - target) * 1.6;
}
