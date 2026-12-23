import type { ReactNode } from "react";

export function SignalReadout({ title, values, labels, reference, selected, unit = 0 }: {
  title: ReactNode;
  values: readonly number[];
  labels: readonly string[];
  reference?: readonly number[];
  selected?: number;
  unit?: number;
}) {
  const extent = Math.max(unit, ...values.map(Math.abs), ...(reference ?? []).map(Math.abs)) || 1;
  const signed = [...values, ...(reference ?? [])].some(value => value < 0);
  const axis = signed ? 50 : 0;
  const position = (n: number) => n / extent * (100 - axis);
  return <figure className="signal-readout">
    <figcaption>{title}</figcaption>
    {values.map((value, i) => {
      const before = reference?.[i];
      return <div key={labels[i]} data-lit={i === selected} data-negative={value < 0}>
        <span>{labels[i]}</span>
        <i>
          <i style={{ left: axis + Math.min(0, position(value)) + "%", width: Math.abs(position(value)) + "%" }} />
          {before !== undefined && <em style={{ left: axis + position(before) + "%" }} />}
        </i>
        <b>{before !== undefined && <small>{+before.toFixed(3)} → </small>}{+value.toFixed(4)}</b>
      </div>;
    })}
  </figure>;
}

export function TraceRail({ title, nodes }: {
  title: ReactNode;
  nodes: readonly { name: string; value: ReactNode; state?: "active" | "done" | "stop" }[];
}) {
  return <figure className="trace-rail">
    <figcaption>{title}</figcaption>
    <ol>{nodes.map(({ name, value, state }) => <li key={name} data-phase={state}>
      <span>{state === "done" ? "✓ " : state === "stop" ? "× " : ""}{name}</span>
      <strong>{value}</strong>
    </li>)}</ol>
  </figure>;
}
