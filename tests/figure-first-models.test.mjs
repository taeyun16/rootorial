import assert from "node:assert/strict";
import test from "node:test";
import { guessedLossHeight, lossAxisTop, lossHeight } from "../src/features/optimization/loss-guess.ts";
import { boundaryInRange, hiddenPosition, linePredicts, lineGrips, lineScore, lineThrough, startingLine } from "../src/features/neural-networks/xor-plane.ts";

test("the sketched loss guesses start at the measured loss and keep their meaning", () => {
  assert.equal(lossHeight(0), 0);
  assert.equal(lossHeight(99), 2);
  assert.equal(lossHeight(-1), 0);
  for (const initial of [0.5, 9, 400]) {
    const start = lossHeight(initial), top = lossAxisTop(initial);
    for (const outcome of ["stalled", "slow", "converging", "diverging"]) {
      assert.equal(guessedLossHeight(outcome, initial, 0), start, `${outcome} leaves from the start point`);
    }
    const end = (outcome) => guessedLossHeight(outcome, initial, 1);
    assert.equal(end("stalled"), start);
    assert.ok(end("converging") < end("slow") && end("slow") < start && start < end("diverging"));
    assert.ok(end("diverging") < top, "the diverging sketch stays inside the axis");
  }
});

test("no line separates XOR: every angle and offset stops at three points", () => {
  assert.equal(lineScore(startingLine), 2);
  let best = 0;
  for (let angle = 0; angle < 360; angle += 5) for (let offset = -100; offset <= 100; offset += 5) best = Math.max(best, lineScore({ angle, offset: offset / 100 }));
  assert.equal(best, 3);
  // Above x1 + x2 = 0.5, away from the corner cases: OR gets (1,1) wrong and the other three right.
  const or = { angle: 45, offset: -0.35 };
  assert.deepEqual([[0, 0], [0, 1], [1, 0], [1, 1]].map((point) => linePredicts(or, point)), [0, 1, 1, 1]);
});

test("dragging one grip of the line keeps the other grip and the predicted side", () => {
  for (const line of [{ angle: 90, offset: 0 }, { angle: 45, offset: -0.35 }, { angle: 200, offset: 0.2 }]) {
    assert.deepEqual(lineThrough(...lineGrips(line)), line);
  }
  assert.equal(lineThrough([0.5, 0.5], [0.5, 0.51]), null, "two grips on one spot do not name a line");
});

test("the hidden layer folds (0,1) and (1,0) onto one point, and the boundary is clipped to the plot", () => {
  const config = { activation: "sigmoid", hiddenFeatures: ["or", "nand"], outputHead: "xor" };
  assert.deepEqual(hiddenPosition(config, [0, 1]), hiddenPosition(config, [1, 0]));
  assert.deepEqual(boundaryInRange([1, 1], -1, [0, 1])?.map((point) => point.map((value) => value + 0)), [[0, 1], [1, 0]]);
  assert.equal(boundaryInRange([1, 1], -5, [0, 1]), null);
});

test("the side picked on a loss curve maps to the update rule that really moves there", async () => {
  const { actionForDirection, directionForAction } = await import("../src/features/optimization/loss-step.ts");
  const { evaluateOptimizerAction, optimizerDebuggerScenarios } = await import("../src/features/optimization/gradient-descent.ts");
  for (const [id, scenario] of Object.entries(optimizerDebuggerScenarios)) {
    const gradient = 2 * scenario.lossScale * (scenario.weight - scenario.target);
    for (const side of ["left", "right"]) {
      const action = actionForDirection(gradient, side);
      assert.equal(directionForAction(gradient, action), side);
      const { delta } = evaluateOptimizerAction(id, action, scenario.learningRates[0]);
      assert.equal(delta < 0 ? "left" : "right", side, `${id} ${side}`);
    }
  }
  assert.equal(directionForAction(4, "stop"), null);
});
