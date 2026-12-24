import { barBroken, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import { xorDataset, type NetworkDebuggerRepair, type NetworkDebuggerResult, type NetworkDebuggerScenarioId } from "./forward-pass.ts";

export function networkRepairView(
  scenario: NetworkDebuggerScenarioId,
  picked: NetworkDebuggerRepair | undefined,
  result: NetworkDebuggerResult | undefined,
  t: RepairText,
): RepairPanel[] {
  if (scenario === "shape-contract") {
    const [rows, columns] = picked ? picked.split("x").map(Number) : [];
    return [{
      kind: "shapes",
      name: t("곱하는 순서와 크기", "Sizes in multiplication order"),
      blocks: [{ label: "X", size: [4, 2] }, { label: "W¹", size: picked ? [rows, columns] : undefined }, { label: "W²", size: [2, 1] }],
      checked: Boolean(result),
    }];
  }
  return [{
    kind: "bars",
    name: scenario === "probability-head" ? t("BCE가 받은 값 · 0~1이어야 함", "Value sent to BCE · must be 0 to 1") : t("입력마다 나온 확률", "Probability for each input"),
    band: scenario === "probability-head" ? [0, 1] : undefined,
    bars: xorDataset.map(({ input, label }, index) => {
      const bar = { label: `[${input.join(",")}]`, value: result?.outputs?.[index], required: label };
      // A probability may stop short of 0 or 1; it is wrong when the class flips or the value leaves the range.
      const wrong = bar.value !== undefined && (bar.value < 0 || bar.value > 1 || (bar.value >= 0.5 ? 1 : 0) !== label);
      return { ...bar, broken: barBroken({ ...bar, broken: wrong }) };
    }),
  }];
}
