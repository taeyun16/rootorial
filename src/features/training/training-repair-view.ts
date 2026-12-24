import { numberCells, sumCells, unknownRows, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import { evaluateTrainingRepair, type TrainingDebuggerScenarioId, type TrainingRepair, type TrainingRepairResult } from "./training-simulator.ts";

export function trainingRepairView(
  scenario: TrainingDebuggerScenarioId,
  picked: TrainingRepair | undefined,
  result: TrainingRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  const number = (source: TrainingRepairResult | undefined, key: string) => {
    const value = source?.metrics[key];
    return typeof value === "number" ? value : undefined;
  };
  const list = (key: string) => {
    const value = result?.metrics[key];
    return Array.isArray(value) ? value : undefined;
  };
  if (scenario === "softmax-contract") return [{
    kind: "grid",
    name: t("표본마다 나온 확률", "Probabilities per sample"),
    rows: [t("표본 1", "sample 1"), t("표본 2", "sample 2")],
    columns: ["A", "B", "C"],
    cells: result?.candidate?.map((row) => numberCells(row)) ?? unknownRows(2, 3),
    total: { name: t("행의 합", "row sum"), cells: sumCells(result?.candidate, [1, 1]) },
    scope: picked === "row-stable" ? "rows" : picked === "column-softmax" ? "columns" : picked === "global-softmax" ? "all" : undefined,
  }];
  if (scenario === "loss-contract") {
    const mean = number(evaluateTrainingRepair(scenario, "true-class-mean-logits"), "loss");
    return [{
      kind: "bars",
      name: t("같은 batch의 loss", "Loss of the same batch"),
      bars: [
        { label: "batch", value: number(result, "loss"), required: mean },
        { label: t("두 번 복제", "duplicated"), value: number(result, "duplicatedLoss"), required: mean },
      ],
    }];
  }
  if (scenario === "state-lifetime") {
    const goal = evaluateTrainingRepair(scenario, "clear-gradient-keep-moments");
    return [{
      kind: "bars",
      name: t("batch 2에서 남아 있는 값", "What is left at batch two"),
      ownScale: true,
      bars: [["gradient", "gradientBuffer"], ["Adam m", "moment"], ["step t", "step"]].map(([label, key]) => ({
        label, value: number(result, key), required: number(goal, key),
      })),
    }];
  }
  const activations = [1, 2, 3, 4];
  return [{
    kind: "grid",
    name: t("dropout을 지난 값", "Values after dropout"),
    rows: [t("원래 값", "original"), t("train 평균", "train mean"), "eval · seed 1", "eval · seed 2"],
    columns: ["a", "b", "c", "d"],
    cells: [
      numberCells(activations, 8),
      ...["trainMean", "evalSeedOne", "evalSeedTwo"].map((key) => {
        const values = list(key);
        return values ? numberCells(values, 8, activations) : unknownRows(1, 4)[0];
      }),
    ],
  }];
}
