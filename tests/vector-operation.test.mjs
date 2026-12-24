import test from "node:test";
import assert from "node:assert/strict";
import { diagnoseVectorPrediction, vectorOperationFrame, vectorOperationTrace, vectorPlotLimit, matchesVectorPrediction } from "../src/features/learning/vector-operation.ts";
test("vector trace preserves geometry and distinguishes undefined normalization", () => {
  const added = vectorOperationTrace("add", [2,2], [5,-4], 2);
  assert.deepEqual(added.result, [7,-2]);
  assert.ok(Math.abs(added.resultNorm - Math.sqrt(53)) < 1e-12);
  assert.equal(matchesVectorPrediction(added, [7,-2]), true);
  assert.equal(matchesVectorPrediction(added, [7,2]), false);
  assert.deepEqual(vectorOperationTrace("subtract", [2,2], [5,-4], 2).result, [-3,6]);
  assert.deepEqual(vectorOperationTrace("add", [2,2], [-2,-2], 1).result, [0,0]);
  assert.deepEqual(vectorOperationTrace("scale", [3,2], [0,0], -1).result, [-3,-2]);
  assert.equal(vectorOperationTrace("scale", [3,2], [0,0], 0).resultNorm, 0);
  assert.equal(vectorOperationTrace("normalize", [3,4], [0,0], 1).resultNorm, 1);
  const zero = vectorOperationTrace("normalize", [0,0], [0,0], 1);
  assert.equal(zero.defined, false);
  assert.equal(zero.resultNorm, null);
  assert.equal(matchesVectorPrediction(zero, "undefined"), true);
  assert.equal(matchesVectorPrediction(zero, [0,0]), false);
  assert.throws(() => vectorOperationTrace("add", [Infinity,0], [0,0], 1));
});

test("a wrong endpoint is explained by the idea that produced it", () => {
  const add = vectorOperationTrace("add", [1, 2], [5, -4], 2);
  const cases = [
    [add, [6, -2], "match"], [add, [-4, 6], "used-difference"], [add, [1, 2], "unchanged"], [add, [4, -2], "x-off"], [add, [6, 2], "y-off"], [add, [4, 2], "both-off"],
    [vectorOperationTrace("subtract", [1, 2], [5, -4], 2), [6, -2], "used-sum"],
    [vectorOperationTrace("subtract", [1, 2], [5, -4], 2), [4, -6], "reversed"],
    [vectorOperationTrace("scale", [3, 2], [0, 0], -1), [3, 2], "reversed"],
    [vectorOperationTrace("scale", [3, 2], [0, 0], 2), [5, 4], "added-scalar"],
    [vectorOperationTrace("normalize", [3, 4], [0, 0], 1), [3, 4], "right-direction-wrong-length"],
    [vectorOperationTrace("normalize", [1, 1], [0, 0], 1), [0.7, 0.7], "close"],
    [vectorOperationTrace("normalize", [0, 0], [0, 0], 1), [0, 0], "undefined-expected"],
    [vectorOperationTrace("normalize", [3, 4], [0, 0], 1), "undefined", "defined-expected"],
  ];
  for (const [trace, guess, expected] of cases) assert.equal(diagnoseVectorPrediction(trace, guess), expected, trace.operation + " " + guess);
});

test("the plot range does not give the hidden result away and every movement ends on the result", () => {
  // Same magnitudes, very different results: 12 and 0.
  assert.equal(vectorPlotLimit(vectorOperationTrace("add", [6, 0], [6, 0], 1), null), vectorPlotLimit(vectorOperationTrace("add", [6, 0], [-6, 0], 1), null));
  for (const operation of ["add", "subtract", "scale", "normalize"]) {
    const trace = vectorOperationTrace(operation, [3, 4], [5, -4], -2);
    const { result } = vectorOperationFrame(trace, 1);
    assert.deepEqual(result.from.map(n => n + 0), [0, 0], operation);
    assert.ok(result.to.every((n, axis) => Math.abs(n - trace.result[axis]) < 1e-12), operation);
    assert.ok(trace.result.every(n => Math.abs(n) <= vectorPlotLimit(trace, null)), operation);
  }
  assert.deepEqual(vectorOperationFrame(vectorOperationTrace("add", [1, 2], [5, -4], 1), 0.5).carried, { from: [1, 2], to: [6, -2] });
});
