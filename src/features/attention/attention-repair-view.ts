import { numberCells, sizedCells, sumCells, unknownRows, type RepairGrid, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import type { AttentionDebuggerScenarioId, AttentionRepair, AttentionRepairResult } from "./attention-model.ts";

const scopes: Partial<Record<AttentionRepair, RepairGrid["scope"]>> = {
  "normalize-over-keys-per-query": "rows",
  "normalize-over-queries-per-key": "columns",
  "run-each-query-row-independently": "rows",
  "normalize-entire-score-table": "all",
};

export function attentionRepairView(
  scenario: AttentionDebuggerScenarioId,
  picked: AttentionRepair | undefined,
  result: AttentionRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  const queries = [t("누가?", "who?"), t("어디서?", "where?"), t("무엇을?", "what?")];
  const keys = [t("주체", "subject"), t("장소", "place"), t("행동", "action")];
  if (scenario === "context-source") return [{
    kind: "grid",
    name: t("query마다 받은 context · 3칸이어야 함", "Context for each query · needs three columns"),
    rows: queries,
    columns: ["1", "2", "3"],
    cells: result ? sizedCells(result.candidate, 3, 3) : unknownRows(3, 3),
  }];
  if (scenario === "qk-shape") {
    const swapped = picked === "keys-times-queries-transposed";
    const flat = picked === "queries-times-keys";
    const grid: RepairPanel[] = result?.candidate.length ? [{
      kind: "grid",
      name: swapped ? t("나온 score · 행이 key가 됨", "Scores · rows became keys") : t("나온 score · 행이 query", "Scores · rows are queries"),
      rows: swapped ? keys : queries,
      columns: swapped ? queries : keys,
      cells: sizedCells(result.candidate, 3, 3).map((row) => row.map((cell) => ({ ...cell, broken: swapped }))),
    }] : [];
    return [{
      kind: "shapes",
      name: t("곱하는 순서와 크기", "Sizes in multiplication order"),
      blocks: picked
        ? swapped ? [{ label: "K", size: [3, 2] }, { label: "Qᵀ", size: [2, 3] }]
          : [{ label: "Q", size: [3, 2] }, flat ? { label: "K", size: [3, 2] } : { label: "Kᵀ", size: [2, 3] }]
        : [{ label: t("왼쪽", "left") }, { label: t("오른쪽", "right") }],
      checked: Boolean(result),
    }, ...grid];
  }
  // Softmax over value features fills the same 3 by 3 space, but its columns are no longer the clues.
  const overValues = result?.repair === "normalize-values-by-feature";
  const repeated = result?.repair === "reuse-first-query-row";
  return [{
    kind: "grid",
    name: overValues ? t("value의 숫자끼리 나눈 비율", "Shares across value features") : t("query마다 나눈 weight", "Weights for each query"),
    rows: overValues ? keys : queries,
    columns: overValues ? ["v1", "v2", "v3"] : keys,
    cells: result?.candidate.map((row, index) => numberCells(row).map((cell) => ({ ...cell, broken: overValues || (repeated && index > 0) }))) ?? unknownRows(3, 3),
    total: { name: t("행의 합", "row sum"), cells: sumCells(result?.candidate, [1, 1, 1]) },
    scope: picked && scopes[picked],
  }];
}
