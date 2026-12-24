import assert from "node:assert/strict";
import test from "node:test";
import { isRoundedDisplay, unitLengthProof } from "../src/features/learning/rounded-display.ts";

test("rounding identifies diagonal coordinates while preserving exact unit-vector examples", () => {
  for (const value of [1 / Math.sqrt(2), -1 / Math.sqrt(5), 0.0004]) assert.equal(isRoundedDisplay(value), true);
  for (const value of [0, 1, -1, 0.6, -0.8, 1 - Number.EPSILON]) assert.equal(isRoundedDisplay(value), false);
});

test("normalization proof uses approximation only when displayed operands are rounded", () => {
  const diagonal = unitLengthProof([1 / Math.sqrt(2), 1 / Math.sqrt(2)]);
  assert.equal(diagonal.latex, String.raw`\sqrt{0.707^2 + 0.707^2} \approx 1`);
  assert.equal(diagonal.rounded, true);
  for (const [vector, latex] of [
    [[0.6, 0.8], String.raw`\sqrt{0.6^2 + 0.8^2} = 1`],
    [[0, 1], String.raw`\sqrt{0^2 + 1^2} = 1`],
    [[-1, 0], String.raw`\sqrt{(-1)^2 + 0^2} = 1`],
  ]) assert.deepEqual(unitLengthProof(vector), { rounded: false, latex });
});
