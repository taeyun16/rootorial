import type { RepairPanel, RepairText } from "../learning/repair-view.ts";
import { evaluateSequenceRepair, type SequenceDebuggerScenarioId, type SequenceRepair, type SequenceRepairResult } from "./sequence-model.ts";

const correctRepair: Record<SequenceDebuggerScenarioId, SequenceRepair> = {
  "order-state": "ordered-recurrence",
  "causal-prefix": "prefix-only",
  "cell-update": "forget-old-plus-input-candidate",
  "output-boundary": "output-gates-hidden",
};

export function sequenceRepairView(
  scenario: SequenceDebuggerScenarioId,
  result: SequenceRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  const goal = evaluateSequenceRepair(scenario, correctRepair[scenario]).metrics;
  const now = result?.metrics;
  if (scenario === "order-state") return [{
    kind: "bars",
    name: t("같은 token, 순서만 반대일 때 마지막 state", "Final state for the same tokens in opposite orders"),
    bars: [
      { label: "[1, 0, −1]", value: now?.forwardFinal, required: goal.forwardFinal },
      { label: "[−1, 0, 1]", value: now?.reversedFinal, required: goal.reversedFinal },
    ],
  }];
  if (scenario === "causal-prefix") return [{
    kind: "bars",
    name: t("뒤에 token을 붙이기 전과 후의 앞부분 state", "Prefix states before and after a token is added"),
    bars: [0, 1].flatMap((step) => [
      { label: t(`h${step + 1} · 전`, `h${step + 1} · before`), value: now?.prefixBefore?.[step] },
      { label: t(`h${step + 1} · 후`, `h${step + 1} · after`), value: now?.prefixAfter?.[step], required: now?.prefixBefore?.[step] },
    ]),
  }];
  if (scenario === "cell-update") return [{
    kind: "bars",
    name: t("이전 기억 0.8, 새 후보 −0.3일 때 cell", "Cell for old memory 0.8 and new candidate −0.3"),
    bars: [
      { label: t("기억만 통과", "keep only"), value: now?.carryCell, required: goal.expectedCarryCell },
      { label: t("새 값만 통과", "write only"), value: now?.writeCell, required: goal.expectedWriteCell },
    ],
  }];
  return [{
    kind: "bars",
    name: t("output gate를 닫고 열 때", "Closing and opening the output gate"),
    bars: [
      { label: t("닫힘 · cell", "closed · cell"), value: now?.closedCell, required: goal.closedCell },
      { label: t("열림 · cell", "open · cell"), value: now?.openCell, required: goal.openCell },
      { label: t("닫힘 · hidden", "closed · hidden"), value: now?.closedHidden, required: goal.closedHidden },
      { label: t("열림 · hidden", "open · hidden"), value: now?.openHidden, required: goal.openHidden },
    ],
  }];
}
