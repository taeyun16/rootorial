import assert from "node:assert/strict";
import test from "node:test";
import { barBroken, describeRepair } from "../src/features/learning/repair-view.ts";
import { evaluateNetworkRepair } from "../src/features/neural-networks/forward-pass.ts";
import { networkRepairView } from "../src/features/neural-networks/network-repair-view.ts";
import { evaluateTrainingRepair } from "../src/features/training/training-simulator.ts";
import { trainingRepairView } from "../src/features/training/training-repair-view.ts";
import { evaluateEmbeddingRepair } from "../src/features/embeddings/embedding-model.ts";
import { embeddingRepairView } from "../src/features/embeddings/embedding-repair-view.ts";
import { evaluateSequenceRepair, sequenceRepairOptions } from "../src/features/sequences/sequence-model.ts";
import { sequenceRepairView } from "../src/features/sequences/sequence-repair-view.ts";
import { attentionDebuggerScenarios, evaluateAttentionRepair } from "../src/features/attention/attention-model.ts";
import { attentionRepairView } from "../src/features/attention/attention-repair-view.ts";
import { evaluateSelfAttentionRepair, selfAttentionDebuggerScenarios } from "../src/features/self-attention/self-attention-model.ts";
import { selfAttentionRepairView } from "../src/features/self-attention/self-attention-repair-view.ts";
import { evaluateTransformerBlockRepair, transformerBlockDebuggerScenarios } from "../src/features/transformer-block/transformer-block-model.ts";
import { transformerBlockRepairView } from "../src/features/transformer-block/transformer-block-repair-view.ts";
import { evaluateMiniTransformerRepair, miniTransformerDebuggerScenarios } from "../src/features/mini-transformer/mini-transformer-model.ts";
import { miniTransformerRepairView } from "../src/features/mini-transformer/mini-transformer-repair-view.ts";

const ko = (text) => text;
const optionIds = (scenarios) => Object.fromEntries(Object.entries(scenarios).map(([id, { options }]) => [id, options.map((option) => option.id)]));
const labs = {
  "neural-networks": [evaluateNetworkRepair, networkRepairView, {
    "shape-contract": ["3x2", "2x3", "2x2"],
    "missing-activation": ["identity", "relu", "sigmoid"],
    "output-combination": ["or", "same-sign", "inverted", "xor"],
    "probability-head": ["identity", "tanh", "sigmoid"],
  }],
  training: [evaluateTrainingRepair, trainingRepairView, {
    "softmax-contract": ["row-stable", "column-softmax", "global-softmax"],
    "loss-contract": ["true-class-mean-logits", "argmax-mean", "true-class-sum", "double-softmax"],
    "state-lifetime": ["clear-gradient-keep-moments", "accumulate-gradient", "reset-all-state"],
    "dropout-mode": ["inverted-train-eval-off", "no-inverted-scale", "dropout-during-eval"],
  }],
  embeddings: [evaluateEmbeddingRepair, (scenario, _, result, t) => embeddingRepairView(scenario, result, t), {
    "lookup-contract": ["direct-lookup", "softmax-row", "average-table"],
    "gradient-aggregation": ["sum-occurrences", "dedupe-occurrences", "update-all-rows"],
    "cosine-scale": ["cosine-normalized", "raw-dot", "query-only-normalized"],
    "masked-pooling": ["mask-pad", "include-pad", "sum-only"],
  }],
  sequences: [evaluateSequenceRepair, (scenario, _, result, t) => sequenceRepairView(scenario, result, t), sequenceRepairOptions],
  attention: [evaluateAttentionRepair, attentionRepairView, optionIds(attentionDebuggerScenarios)],
  "self-attention": [evaluateSelfAttentionRepair, (scenario, _, result, t) => selfAttentionRepairView(scenario, result, t), optionIds(selfAttentionDebuggerScenarios)],
  "transformer-block": [evaluateTransformerBlockRepair, transformerBlockRepairView, optionIds(transformerBlockDebuggerScenarios)],
  "mini-transformer": [evaluateMiniTransformerRepair, miniTransformerRepairView, optionIds(miniTransformerDebuggerScenarios)],
};

function brokenMarks(panels) {
  return panels.flatMap((panel) => {
    if (panel.kind === "bars") return panel.bars.filter(barBroken);
    if (panel.kind === "grid") return [...panel.cells.flat(), ...(panel.total?.cells ?? [])].filter((cell) => cell.broken);
    if (panel.kind === "route") return [...panel.steps, panel.skip, panel.insert].filter((part) => part?.broken);
    return panel.checked ? panel.blocks.slice(1).filter(({ size }, index) => size[0] !== panel.blocks[index].size[1]) : [];
  });
}

for (const [lab, [evaluate, view, scenarios]] of Object.entries(labs)) {
  test(`${lab} repair figures mark a fault exactly when the repair fails`, () => {
    assert.equal(Object.keys(scenarios).length, 4);
    for (const [scenario, options] of Object.entries(scenarios)) {
      const verdicts = options.map((option) => {
        const result = evaluate(scenario, option);
        const marks = brokenMarks(view(scenario, option, result, ko));
        assert.equal(marks.length === 0, result.correct, `${scenario} / ${option}: ${marks.length} marks, correct=${result.correct}`);
        return result.correct;
      });
      assert.equal(verdicts.filter(Boolean).length, 1, `${scenario} has one repair that works`);
    }
  });

  test(`${lab} repair figures do not give the answer away before the run`, () => {
    for (const [scenario, options] of Object.entries(scenarios)) {
      for (const option of [undefined, ...options]) {
        const panels = view(scenario, option, undefined, ko);
        // The one thing a pick may show early is where it acts, and never whether that is right.
        const marks = panels.flatMap((panel) => panel.kind === "route" ? [] : brokenMarks([panel]));
        assert.equal(marks.length + panels.filter(({ kind, steps, skip, insert }) => kind === "route" && [...steps, skip, insert].some((part) => part?.broken)).length, 0, `${scenario} / ${option}`);
        for (const panel of panels) if (panel.kind === "bars") assert.ok(panel.bars.every(({ value }) => value === undefined), scenario);
      }
      assert.notEqual(describeRepair(view(scenario, options[0], evaluate(scenario, options[0]), ko), ko), describeRepair(view(scenario, undefined, undefined, ko), ko));
    }
  });
}

test("the figures keep the numbers the repair produced", () => {
  const words = (view, scenario, option, evaluate) => describeRepair(view(scenario, option, evaluate(scenario, option), ko), ko);
  assert.match(words(trainingRepairView, "softmax-contract", "column-softmax", evaluateTrainingRepair), /표본 1 1 1 1 행의 합 3/);
  assert.match(words(transformerBlockRepairView, "layernorm-contract", "feature-axis-no-epsilon", evaluateTransformerBlockRepair), /모두 2 NaN NaN NaN NaN 평균 NaN/);
  assert.match(words(miniTransformerRepairView, "autoregressive-loop", "replace-last-token", evaluateMiniTransformerRepair), /step 2 bos the sat 없음/);
  assert.match(words(networkRepairView, "shape-contract", "3x2", evaluateNetworkRepair), /W¹ \[3,2\]/);
});
