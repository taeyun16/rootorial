import { differs, numberCells, repairNumber, unknownRows, type RepairBars, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import type { TransformerBlockDebuggerScenarioId, TransformerBlockRepair, TransformerBlockRepairResult } from "./transformer-block-model.ts";

export function transformerBlockRepairView(
  scenario: TransformerBlockDebuggerScenarioId,
  picked: TransformerBlockRepair | undefined,
  result: TransformerBlockRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  const broken = Boolean(result && !result.correct);
  const gaps = (bars: readonly (readonly [string, number | undefined])[]): RepairBars => ({
    kind: "bars",
    name: t("기준과 다른 정도 · 0이어야 함", "Distance from the reference · must be 0"),
    ownScale: true,
    bars: bars.map(([label, value]) => ({ label, value, required: 0 })),
  });
  if (scenario === "position-placement") {
    const before = picked === "add-position-before-norm1" ? 1 : picked === "add-position-after-block" ? 3 : undefined;
    return [{
      kind: "route",
      name: t("위치 신호 P가 들어가는 곳", "Where position P enters"),
      steps: [{ label: "E" }, { label: "norm 1" }, { label: "block" }, { label: t("출력", "output"), broken: broken && before === undefined, note: picked && before === undefined ? t("P 없음", "no P") : undefined }],
      insert: before === undefined ? undefined : { before, label: "+P", broken },
    }, gaps([[t("block 입력", "block input"), result?.metrics.positionInputError], [t("block 출력", "block output"), result?.metrics.positionOutputError]])];
  }
  if (scenario === "layernorm-contract") {
    const rows = result?.candidate;
    return [{
      kind: "grid",
      name: t("정규화한 값 · 행마다 평균 0이어야 함", "Normalized values · every row needs mean 0"),
      rows: ["t1", "t2", "t3", "t4", t("모두 2", "all 2")],
      columns: ["1", "2", "3", "4"],
      cells: rows?.map((row) => numberCells(row, 2)) ?? unknownRows(5, 4),
      total: {
        name: t("평균", "mean"),
        cells: Array.from({ length: 5 }, (_, index) => {
          if (!rows) return { text: "0", state: "unknown" as const };
          const mean = rows[index].reduce((sum, value) => sum + value, 0) / rows[index].length;
          return { text: repairNumber(mean), broken: differs(mean, 0) };
        }),
      },
      scope: picked ? picked === "token-axis-with-epsilon" ? "columns" : "rows" : undefined,
    }];
  }
  if (scenario === "attention-residual") {
    const from = picked === "add-x0-to-attention" ? 0 : picked === "add-norm1-to-attention" ? 1 : undefined;
    return [{
      kind: "route",
      name: t("Attention 출력에 더하는 값", "What is added to the attention output"),
      steps: [{ label: "x₀" }, { label: "norm 1" }, { label: "Attn" }, { label: "⊕", broken: broken && from === undefined, note: picked && from === undefined ? t("더하지 않음", "nothing added") : undefined }],
      skip: from === undefined ? undefined : { from, to: 3, label: "skip", broken },
    }, gaps([["x₁", result?.metrics.firstResidualError]])];
  }
  const ffnNote = picked === "per-position-parameters-plus-skip" ? t("행마다 다름", "differs by row")
    : picked === "shared-rowwise-linear-plus-second-skip" ? t("ReLU 없음", "no ReLU")
      : picked ? t("ReLU · 공유", "ReLU · shared") : undefined;
  const replaced = picked === "shared-rowwise-relu-replace";
  return [{
    kind: "route",
    name: t("FFN과 두 번째 skip", "FFN and the second skip"),
    steps: [{ label: "x₁" }, { label: "norm 2" }, { label: "FFN", note: ffnNote, broken: broken && !replaced }, { label: "⊕", broken: broken && replaced, note: replaced ? t("더하지 않음", "nothing added") : undefined }],
    skip: picked && !replaced ? { from: 0, to: 3, label: "skip" } : undefined,
  }, gaps([
    [t("행 순서를 바꿀 때", "rows reordered"), result?.metrics.ffnPermutationError],
    [t("x₁을 더한 값", "x₁ added"), result?.metrics.secondResidualError],
    [t("남은 음수", "negatives left"), result?.metrics.negativeHiddenCount],
  ])];
}
