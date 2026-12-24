import type { CSSProperties } from "react";
import {
  barBroken,
  describeRepair,
  repairNumber,
  type RepairBars,
  type RepairCell,
  type RepairGrid,
  type RepairPanel,
  type RepairRoute,
  type RepairShapes,
} from "../../features/learning/repair-view";
import { useLocale } from "../../features/localization/localization";
import "./figure-first.css";
import "./repair-stage.css";

const area = (row: string | number, column: string | number): CSSProperties => ({ gridRow: row, gridColumn: column });

type Placed = { at: string; row: number; column: number };
const place = (row: number, column: number): Placed => ({ at: `${row}:${column}`, row, column });

function Cell({ cell, row, column, total }: { cell: RepairCell; row: number; column: number; total?: boolean }) {
  const strength = Math.round(Math.min(1, Math.abs(cell.weight ?? 0)) * 42);
  const tint = strength ? `color-mix(in srgb, ${(cell.weight ?? 0) < 0 ? "var(--ff-cool)" : "var(--accent)"} ${strength}%, white)` : undefined;
  return <span className={total ? "repair-cell repair-total" : "repair-cell"} data-state={cell.state} data-broken={cell.broken || undefined} style={{ ...area(row, column), background: cell.state ? undefined : tint }}>{cell.text}</span>;
}

function Grid({ panel }: { panel: RepairGrid }) {
  const { rows, columns, cells, total, scope } = panel;
  const sumColumn = columns.length + 2;
  // A name can repeat (the "t" in "the cat"), so each part is known by where it sits.
  const heads = [...columns, ...(total ? [total.name] : [])].map((name, index) => ({ name, ...place(1, index + 2) }));
  const names = rows.map((name, index) => ({ name, ...place(index + 2, 1) }));
  const values = cells.flatMap((row, rowIndex) => [...row, ...(total ? [total.cells[rowIndex]] : [])].map((cell, index) => ({ cell, ...place(rowIndex + 2, index + 2) })));
  const down = `2 / span ${rows.length}`, across = `2 / span ${columns.length}`;
  const groups = scope === "rows" ? names.map(({ row }) => area(row, across))
    : scope === "columns" ? columns.map((_, index) => area(down, index + 2))
      : scope === "all" ? [area(down, across)] : [];
  return <div className="repair-grid" style={{ gridTemplateColumns: `max-content repeat(${columns.length}, minmax(min-content, 1fr))${total ? " auto" : ""}` }}>
    {heads.map(({ name, at, row, column }) => <span className="repair-head" key={at} style={area(row, column)}>{name}</span>)}
    {names.map(({ name, at, row, column }) => <span className="repair-row-name" key={at} style={area(row, column)}>{name}</span>)}
    {values.map(({ cell, at, row, column }) => <Cell key={at} cell={cell} row={row} column={column} total={Boolean(total) && column === sumColumn} />)}
    {groups.map((style) => <i className="repair-scope" key={`${style.gridRow} ${style.gridColumn}`} style={style} />)}
  </div>;
}

function Bars({ panel }: { panel: RepairBars }) {
  const finite = (values: readonly (number | undefined)[]) => values.filter((value): value is number => value !== undefined && Number.isFinite(value));
  const shared = finite([0, ...(panel.band ?? []), ...panel.bars.flatMap(({ value, required }) => [value, required])]);
  return <div className="repair-bars">
    {panel.bars.map((bar) => {
      const values = panel.ownScale ? finite([0, bar.value, bar.required]) : shared;
      const low = Math.min(...values), size = Math.max(...values) - low || 1;
      const span = (from: number, to: number): CSSProperties => ({ left: `${(Math.min(from, to) - low) / size * 100}%`, width: `${Math.abs(to - from) / size * 100}%` });
      return <div className="repair-bar" key={bar.label} data-broken={barBroken(bar) || undefined}>
        <span>{bar.label}</span>
        <div className="repair-track">
          {panel.band && <i className="repair-band" style={span(...panel.band)} />}
          <i className="repair-zero" style={{ left: `${-low / size * 100}%` }} />
          {bar.value !== undefined && <i className="repair-value" style={span(0, Number.isFinite(bar.value) ? bar.value : 0)} />}
          {bar.required !== undefined && <i className="repair-required" style={span(0, bar.required)} />}
        </div>
        <b>{bar.value === undefined ? "?" : repairNumber(bar.value)}</b>
      </div>;
    })}
  </div>;
}

function Shapes({ panel }: { panel: RepairShapes }) {
  return <div className="repair-shapes">
    {panel.blocks.map(({ label, size }, index) => {
      const before = panel.blocks[index - 1]?.size;
      const fits = before && size ? before[1] === size[0] : undefined;
      return <div className="repair-shape" key={label}>
        {index > 0 && <span className="repair-link" data-broken={panel.checked && fits === false || undefined} data-fits={panel.checked && fits || undefined}>
          {panel.checked && before && size ? `${before[1]} ${fits ? "=" : "≠"} ${size[0]}` : "×"}
        </span>}
        <div>
          <div className="repair-tiles" data-state={size ? undefined : "unknown"} style={size && { gridTemplateColumns: `repeat(${size[1]}, 14px)` }}>
            {size ? Array.from({ length: size[0] * size[1] }, (_, tile) => tile + 1).map((tile) => <i key={tile} />) : "?"}
          </div>
          <span>{label}{size ? ` [${size.join(",")}]` : ""}</span>
        </div>
      </div>;
    })}
  </div>;
}

function Route({ panel }: { panel: RepairRoute }) {
  const { steps, skip, insert, flat } = panel;
  return <div className="repair-route" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(min-content, 1fr))`, gridTemplateRows: flat ? "0 auto" : undefined }}>
    {skip && <span className="repair-skip" data-broken={skip.broken || undefined}
      style={{ ...area(1, `${skip.from + 1} / ${skip.to + 2}`), marginInline: `${50 / (skip.to - skip.from + 1)}%` }}>{skip.label}</span>}
    {insert && <span className="repair-insert" data-broken={insert.broken || undefined} style={area(1, insert.before + 1)}>{insert.label}</span>}
    {steps.map(({ label, note, broken }, index) => <span className="repair-step" key={label} data-broken={broken || undefined} style={area(2, index + 1)}><b>{label}</b>{note && <small>{note}</small>}</span>)}
  </div>;
}

/** One incident: the figure from the start, and the clue or the verdict directly under it. */
export function RepairStage({ panels, correct, clue, verdict, message, feedbackId, feedbackClassName }: {
  panels: readonly RepairPanel[];
  correct: boolean | undefined;
  clue: string;
  verdict: string;
  message: string;
  feedbackId: string;
  feedbackClassName: string;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const tone = correct === undefined ? "idle" : correct ? "correct" : "error";
  return <div className="repair-stage" data-tone={tone}>
    <div className="ff-stage" role="img" aria-label={describeRepair(panels, t)}>
      {panels.map((panel) => <div className="repair-panel" key={panel.name}>
        <p>{panel.name}</p>
        {panel.kind === "grid" ? <Grid panel={panel} /> : panel.kind === "bars" ? <Bars panel={panel} /> : panel.kind === "shapes" ? <Shapes panel={panel} /> : <Route panel={panel} />}
      </div>)}
    </div>
    <div id={feedbackId} className={`${feedbackClassName} ff-verdict`} data-tone={tone} role="status" aria-live="polite" aria-atomic="true">
      {correct !== undefined && <strong>{verdict}</strong>}
      <p>{correct === undefined ? clue : message}</p>
    </div>
  </div>;
}
