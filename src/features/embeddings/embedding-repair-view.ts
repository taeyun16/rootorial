import type { RepairPanel, RepairText } from "../learning/repair-view.ts";
import { embeddingVocabulary, evaluateEmbeddingRepair, type EmbeddingDebuggerScenarioId, type EmbeddingRepair, type EmbeddingRepairResult } from "./embedding-model.ts";

const correctRepair: Record<EmbeddingDebuggerScenarioId, EmbeddingRepair> = {
  "lookup-contract": "direct-lookup",
  "gradient-aggregation": "sum-occurrences",
  "cosine-scale": "cosine-normalized",
  "masked-pooling": "mask-pad",
};

export function embeddingRepairView(
  scenario: EmbeddingDebuggerScenarioId,
  result: EmbeddingRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  const goal = evaluateEmbeddingRepair(scenario, correctRepair[scenario]).metrics;
  const now = result?.metrics;
  if (scenario === "lookup-contract") return [{
    kind: "bars",
    name: t("ID 4(apple)로 꺼낸 vector", "Vector looked up for ID 4 (apple)"),
    bars: [0, 1].map((axis) => ({ label: t(`좌표 ${axis + 1}`, `axis ${axis + 1}`), value: now?.output?.[axis], required: goal.output?.[axis] })),
  }];
  if (scenario === "gradient-aggregation") return [{
    kind: "bars",
    name: t("[cat, cat, runs]를 읽은 뒤 행마다 움직인 거리", "How far each row moved after [cat, cat, runs]"),
    bars: [2, 3, 4, 5, 6].map((id) => ({ label: embeddingVocabulary[id].token, value: now?.rowDeltas?.[id], required: goal.rowDeltas?.[id] })),
  }];
  if (scenario === "cosine-scale") return [{
    kind: "bars",
    name: t("cat과 dog의 score", "Score between cat and dog"),
    bars: [
      { label: "dog", value: now?.score, required: goal.score },
      { label: "dog × 7", value: now?.scaledScore, required: goal.scaledScore },
    ],
  }];
  return [{
    kind: "bars",
    name: t("문장 vector [cat, dog]", "Sentence vector [cat, dog]"),
    bars: ([["basePool", t("PAD 없음", "no PAD")], ["paddedPool", t("PAD 2개", "two PADs")]] as const).flatMap(([key, label]) => (
      [0, 1].map((axis) => ({ label: `${label} · ${axis + 1}`, value: now?.[key]?.[axis], required: goal[key]?.[axis] }))
    )),
  }];
}
