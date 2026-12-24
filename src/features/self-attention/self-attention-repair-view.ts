import { missingCell, numberCells, sizedCells, sumCells, unknownRows, type RepairCell, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import { evaluateSelfAttentionRepair, selfAttentionFixture, type SelfAttentionDebuggerScenarioId, type SelfAttentionRepairResult } from "./self-attention-model.ts";

export function selfAttentionRepairView(
  scenario: SelfAttentionDebuggerScenarioId,
  result: SelfAttentionRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  if (scenario === "qkv-projections") {
    const goal = evaluateSelfAttentionRepair(scenario, "project-qkv-independently").matrix;
    const maximum = Math.max(...goal.flat().map(Math.abs), 1);
    return [{
      kind: "grid",
      name: t("첫 token의 Q, K, V", "Q, K, and V of the first token"),
      rows: ["Q", "K", "V"],
      columns: ["1", "2", "3", "4"],
      cells: result?.matrix.map((row, index) => numberCells(row, maximum, goal[index])) ?? unknownRows(3, 4),
    }];
  }
  if (scenario === "score-scaling") {
    const goal = evaluateSelfAttentionRepair(scenario, "divide-by-sqrt-head-dimension").matrix[0];
    return [{
      kind: "bars",
      name: t("세 번째 token이 나눠 준 weight", "Weights given by the third token"),
      bars: goal.slice(0, 3).map((required, index) => ({ label: `token ${index + 1}`, value: result?.matrix[0][index], required })),
    }];
  }
  const tokens = [1, 2, 3].map((index) => `t${index}`);
  if (scenario === "mask-softmax") {
    // The padding leak only shows when later tokens are allowed, so that run is the one to draw.
    const bothWays = result?.reason === "padding-leak";
    const hidden = (query: number, key: number) => !selfAttentionFixture.queryActive[query]
      || !selfAttentionFixture.keyVisible[key] || (!bothWays && key > query);
    const cells: RepairCell[][] = Array.from({ length: 4 }, (_, query) => Array.from({ length: 4 }, (_, key) => {
      const value = result?.matrix[query][key];
      if (hidden(query, key)) return value ? { ...numberCells([value])[0], broken: true } : { text: "", state: "blocked" };
      return value === undefined ? { text: "?", state: "unknown" } : numberCells([value])[0];
    }));
    return [{
      kind: "grid",
      name: bothWays ? t("뒤쪽도 볼 수 있는 실행 · 빗금은 padding", "Run that may look ahead · hatched cells are padding") : t("query마다 나눈 weight · 빗금은 볼 수 없는 곳", "Weights for each query · hatched cells are off limits"),
      rows: [...tokens, "PAD"],
      columns: [...tokens, "PAD"],
      cells,
      total: { name: t("행의 합", "row sum"), cells: sumCells(result?.matrix, [1, 1, 1, 0]) },
    }];
  }
  const rows = Math.max(4, result?.matrix.length ?? 0);
  return [{
    kind: "grid",
    name: t("다음 block이 받을 표 · 4 × 4여야 함", "Table for the next block · must be 4 × 4"),
    rows: Array.from({ length: rows }, (_, index) => index < 4 ? `token ${index + 1}` : t(`남는 행 ${index - 3}`, `extra ${index - 3}`)),
    columns: ["1", "2", "3", "4"],
    cells: result ? sizedCells(result.matrix, 4, 4).map((row) => row.map((cell) => cell.state === "missing" ? missingCell : cell)) : unknownRows(4, 4),
  }];
}
