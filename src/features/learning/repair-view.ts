/** What a repair incident draws: the rule it must meet, then the numbers the chosen repair really produced. */
export type RepairText = (ko: string, en: string) => string;

export type RepairCell = {
  text: string;
  /** -1 to 1; sets the tint. */
  weight?: number;
  broken?: boolean;
  state?: "unknown" | "blocked" | "missing";
};
export type RepairGrid = {
  kind: "grid";
  name: string;
  rows: readonly string[];
  columns: readonly string[];
  cells: readonly (readonly RepairCell[])[];
  total?: { name: string; cells: readonly RepairCell[] };
  /** Which cells the chosen repair computes together. */
  scope?: "rows" | "columns" | "all";
};
export type RepairBar = { label: string; value?: number; required?: number; broken?: boolean };
export type RepairBars = {
  kind: "bars";
  name: string;
  bars: readonly RepairBar[];
  band?: readonly [number, number];
  /** Bars with different units each fill their own row. */
  ownScale?: boolean;
};
export type RepairShapes = {
  kind: "shapes";
  name: string;
  blocks: readonly { label: string; size?: readonly [number, number] }[];
  /** Compare neighbouring inner sizes; off until the repair runs. */
  checked: boolean;
};
export type RepairRoute = {
  kind: "route";
  name: string;
  steps: readonly { label: string; note?: string; broken?: boolean }[];
  skip?: { from: number; to: number; label: string; broken?: boolean };
  insert?: { before: number; label: string; broken?: boolean };
  /** Nothing is ever drawn above the steps, so no room is kept there. */
  flat?: boolean;
};
export type RepairPanel = RepairGrid | RepairBars | RepairShapes | RepairRoute;

export const unknownCell: RepairCell = Object.freeze({ text: "?", state: "unknown" });
export const missingCell: RepairCell = Object.freeze({ text: "", state: "missing", broken: true });

export function repairNumber(value: number, digits = 3) {
  if (!Number.isFinite(value)) return Number.isNaN(value) ? "NaN" : "∞";
  const rounded = Number(value.toFixed(digits));
  if (rounded !== 0) return String(rounded);
  return Math.abs(value) > 1e-9 ? "≈0" : "0";
}

export function differs(value: number, required: number) {
  return !Number.isFinite(value) || Math.abs(value - required) > 1e-6;
}

export function barBroken({ value, required, broken }: RepairBar) {
  return broken ?? (value !== undefined && required !== undefined && differs(value, required));
}

/** Table cells keep two decimals so four of them fit a phone; the sums beside them keep three. */
export function numberCells(values: readonly number[], maximum = 1, required?: readonly number[]): RepairCell[] {
  return values.map((value, index) => ({
    text: repairNumber(value, 2),
    weight: Number.isFinite(value) ? Math.max(-1, Math.min(1, value / maximum)) : 0,
    broken: !Number.isFinite(value) || (required !== undefined && differs(value, required[index])),
  }));
}

/** Row sums beside a table of shares. Before the run they show the sum the rule asks for. */
export function sumCells(rows: readonly (readonly number[])[] | undefined, required: readonly number[]): RepairCell[] {
  return required.map((goal, index) => {
    if (!rows) return { text: String(goal), state: "unknown" };
    const sum = (rows[index] ?? []).reduce((total, value) => total + value, 0);
    return { text: repairNumber(sum), broken: differs(sum, goal) };
  });
}

export function unknownRows(rows: number, columns: number): RepairCell[][] {
  return Array.from({ length: rows }, () => Array.from({ length: columns }, () => unknownCell));
}

/** A result table drawn over the size it should have: absent cells stay visible, extra ones are marked. */
export function sizedCells(values: readonly (readonly number[])[], rows: number, columns: number): RepairCell[][] {
  const maximum = Math.max(1e-9, ...values.flat().map(Math.abs));
  return Array.from({ length: Math.max(rows, values.length) }, (_, row) => (
    Array.from({ length: Math.max(columns, values[0]?.length ?? 0) }, (_, column) => {
      const value = values[row]?.[column];
      if (value === undefined) return missingCell;
      return { text: repairNumber(value, 2), weight: value / maximum, broken: row >= rows || column >= columns };
    })
  ));
}

/** The figure in words, for readers who do not see it. */
export function describeRepair(panels: readonly RepairPanel[], t: RepairText) {
  return panels.map((panel) => {
    if (panel.kind === "bars") return `${panel.name}: ${panel.bars.map((bar) => [
      bar.label,
      bar.value === undefined ? "?" : repairNumber(bar.value),
      bar.required === undefined ? "" : `(${t("필요", "needed")} ${repairNumber(bar.required)})`,
    ].filter(Boolean).join(" ")).join(", ")}`;
    if (panel.kind === "shapes") return `${panel.name}: ${panel.blocks.map(({ label, size }) => `${label} [${size?.join(",") ?? "?"}]`).join(" · ")}`;
    if (panel.kind === "route") return [
      `${panel.name}: ${panel.steps.map(({ label, note }) => note ? `${label} (${note})` : label).join(" → ")}`,
      panel.skip ? `${panel.skip.label}: ${panel.steps[panel.skip.from].label} → ${panel.steps[panel.skip.to].label}` : "",
      panel.insert ? `${panel.insert.label} → ${panel.steps[panel.insert.before].label}` : "",
    ].filter(Boolean).join(". ");
    return `${panel.name}: ${panel.rows.map((row, index) => [
      row,
      panel.cells[index].map(({ text, state }) => text || (state === "missing" ? t("없음", "missing") : t("막힘", "blocked"))).join(" "),
      panel.total ? `${panel.total.name} ${panel.total.cells[index].text}` : "",
    ].filter(Boolean).join(" ")).join("; ")}`;
  }).join(". ");
}
