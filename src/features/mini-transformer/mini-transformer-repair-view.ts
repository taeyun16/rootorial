import { missingCell, numberCells, sumCells, unknownRows, type RepairCell, type RepairPanel, type RepairText } from "../learning/repair-view.ts";
import {
  evaluateMiniTransformerRepair,
  MINI_TRANSFORMER_BOS_ID,
  MINI_TRANSFORMER_EOS_ID,
  MINI_TRANSFORMER_LAB_PROMPT,
  MINI_TRANSFORMER_VOCAB_SIZE,
  miniTransformerVocabulary,
  type MiniTransformerDebuggerScenarioId,
  type MiniTransformerRepair,
  type MiniTransformerRepairResult,
} from "./mini-transformer-model.ts";

const tokenText = (id: number) => miniTransformerVocabulary[id]?.text ?? String(id);

export function miniTransformerRepairView(
  scenario: MiniTransformerDebuggerScenarioId,
  picked: MiniTransformerRepair | undefined,
  result: MiniTransformerRepairResult | undefined,
  t: RepairText,
): RepairPanel[] {
  if (scenario === "tokenizer-boundary") {
    const ids = result?.candidate?.[0];
    // Without BOS every ID keeps its own column, and the empty first slot shows what is missing.
    const slots: (number | undefined)[] | undefined = ids && (ids[0] === MINI_TRANSFORMER_BOS_ID ? [...ids] : [undefined, ...ids]);
    const characters = result?.repair === "character-codepoints";
    return [{
      kind: "grid",
      name: t(`"${MINI_TRANSFORMER_LAB_PROMPT}"의 ID · 0~7만 읽을 수 있음`, `IDs for "${MINI_TRANSFORMER_LAB_PROMPT}" · only 0 to 7 exist`),
      rows: ["ID"],
      columns: slots?.map((id, index) => index === 0 ? "BOS" : characters ? MINI_TRANSFORMER_LAB_PROMPT[index - 1].replace(" ", "␣") : tokenText(id ?? 0)) ?? ["BOS", "the", "cat"],
      cells: [slots?.map((id): RepairCell => id === undefined ? missingCell : { text: String(id), broken: id >= MINI_TRANSFORMER_VOCAB_SIZE }) ?? unknownRows(1, 3)[0]],
    }];
  }
  if (scenario === "causal-attention") {
    const tokens = ["BOS", "the", "cat"];
    return [{
      kind: "grid",
      name: t("query마다 나눈 weight · 빗금은 미래", "Weights for each query · hatched cells are the future"),
      rows: tokens,
      columns: tokens,
      cells: tokens.map((_, query) => tokens.map((_, key): RepairCell => {
        const value = result?.candidate?.[query][key];
        if (key > query) return value ? { ...numberCells([value])[0], broken: true } : { text: "", state: "blocked" };
        return value === undefined ? { text: "?", state: "unknown" } : numberCells([value])[0];
      })),
      total: { name: t("행의 합", "row sum"), cells: sumCells(result?.candidate, [1, 1, 1]) },
    }];
  }
  if (scenario === "vocab-probabilities") {
    const broken = Boolean(result && !result.correct);
    const step = (label: string, repair: MiniTransformerRepair, note: string) => (
      picked === repair ? { label, note, broken } : { label }
    );
    return [{
      kind: "route",
      name: t("block 다음, update까지의 순서", "After the block, up to the update"),
      flat: true,
      steps: [
        step("norm", "skip-final-norm", t("건너뜀", "skipped")),
        { label: "V head" },
        step("softmax", "sequence-axis-softmax", t("token 축", "token axis")),
        step("update", "gradient-ascent-lm-head", t("더하기", "added")),
      ],
    }, {
      kind: "bars",
      name: t("loss는 줄고 확률 합의 오차는 0이어야 함", "Loss must drop and probability sums must be exact"),
      ownScale: true,
      bars: [
        { label: t("고친 뒤 loss", "loss after"), value: result?.metrics.lossAfter, required: evaluateMiniTransformerRepair(scenario, "final-norm-vocab-softmax-ce-descent").metrics.lossAfter },
        { label: t("행 합 오차", "row-sum error"), value: result?.metrics.maxProbabilityRowSumError, required: 0 },
      ],
    }];
  }
  const ignoresEos = result?.repair === "ignore-eos";
  const reads = result?.candidate?.slice(0, 3);
  const goal = ignoresEos ? reads ?? [] : evaluateMiniTransformerRepair(scenario, "append-recompute-stop").candidate?.slice(0, 3) ?? [];
  const width = Math.max(...goal.map((row) => row.length));
  return [{
    kind: "grid",
    name: ignoresEos ? t("step마다 읽은 token · <eos>에서 멈춰야 함", "Tokens read at each step · must stop at <eos>") : t("step마다 읽은 token · 한 칸씩 늘어야 함", "Tokens read at each step · one more each time"),
    rows: goal.map((_, index) => `step ${index + 1}`),
    columns: Array.from({ length: width }, (_, index) => String(index + 1)),
    cells: goal.map((expected, row) => Array.from({ length: width }, (_, column): RepairCell => {
      if (column >= expected.length) return { text: "", state: "blocked" };
      if (!reads) return { text: "?", state: "unknown" };
      const id = reads[row]?.[column];
      if (id === undefined) return missingCell;
      return { text: tokenText(id).replace(/[<>]/g, ""), broken: ignoresEos ? id === MINI_TRANSFORMER_EOS_ID : id !== expected[column] };
    })),
  }];
}
