import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { networkMatrices, xorDataset, type XorNetworkConfig, type XorNetworkRun } from "../../features/neural-networks/forward-pass";
import {
  boundaryInRange, hiddenPosition, hiddenRange, lineGrips, linePredicts, lineScore, lineThrough,
  type PlaneLine, type PlanePoint,
} from "../../features/neural-networks/xor-plane";
import { useLocale } from "../../features/localization/localization";
import "./xor-planes.css";

const size = 320, pad = 34;
const inputRange: PlanePoint = [-0.35, 1.35];
type Scale = (point: PlanePoint) => PlanePoint;

function scaleFor([low, high]: PlanePoint, left = 0, top = 0): Scale {
  const unit = (size - 2 * pad) / (high - low);
  return ([x, y]) => [left + pad + (x - low) * unit, top + size - pad - (y - low) * unit];
}

function Axes({ range, names }: { range: PlanePoint; names: readonly [string, string] }) {
  const at = scaleFor(range);
  const [ox, oy] = at([0, 0]);
  const top = range[1] > 2 ? 12 : 1;
  const [tx, ty] = at([top, top]);
  return <g className="xor-axes">
    <rect x={pad / 2} y={pad / 2} width={size - pad} height={size - pad} rx="8" />
    <path d={`M${pad / 2} ${oy}H${size - pad / 2}M${ox} ${pad / 2}V${size - pad / 2}`} />
    <path className="xor-guide" d={`M${ox} ${ty}H${tx}V${oy}`} />
    <text x={size - pad / 2 - 6} y={oy - 8} textAnchor="end">{names[0]}</text>
    <text x={ox + 8} y={pad / 2 + 14}>{names[1]}</text>
  </g>;
}

function Dot({ at: [x, y], label, name, wrong, unknown, marked }: {
  at: PlanePoint; label: 0 | 1; name: string; wrong?: boolean; unknown?: boolean; marked?: boolean;
}) {
  return <g className="xor-dot" data-label={unknown ? "unknown" : label} data-marked={marked} transform={`translate(${x} ${y})`}>
    <circle r="13" />
    <text y="5" textAnchor="middle">{unknown ? "?" : label}</text>
    {wrong && <path className="xor-wrong" d="M10 -18l10 10m0 -10l-10 10" />}
    <text className="xor-dot-name" y="29" textAnchor="middle">{name}</text>
  </g>;
}

/** Step 1: turn one line over the four points. The best line and the crossing diagonals appear only after the check. */
export function XorLineStage({ line, onLine, marked, onMark, known, checked }: {
  line: PlaneLine;
  onLine: (line: PlaneLine) => void;
  marked: readonly string[];
  onMark: (point: string) => void;
  /** The learner already worked out which points are 1. */
  known: boolean;
  checked: boolean;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const grabbed = useRef<number | null>(null);
  const at = scaleFor(inputRange);
  const unit = at([1, 0])[0] - at([0, 0])[0];
  const [cx, cy] = at([0.5, 0.5]);
  const grips = lineGrips(line);
  const [a, b] = lineGrips(line, 2).map(at);
  const [bestA, bestB] = ([[-0.35, 0.85], [0.85, -0.35]] as const).map(at);
  const score = lineScore(line);
  const showLabels = known || checked;

  function drag(event: PointerEvent) {
    const transform = svg.current?.getScreenCTM();
    if (grabbed.current === null || !transform) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const [ox, oy] = at([0, 0]);
    const limit = (value: number) => Math.max(inputRange[0], Math.min(inputRange[1], value));
    const moved: PlanePoint = [limit((point.x - ox) / unit), limit((oy - point.y) / unit)];
    const next = grabbed.current === 0 ? lineThrough(moved, grips[1]) : lineThrough(grips[0], moved);
    if (next) onLine(next);
  }

  return <svg ref={svg} className="xor-plane" viewBox={`0 0 ${size} ${size}`} role="img" aria-labelledby={`${id}-title ${id}-desc`} data-line-score={checked ? score : undefined}>
    <title id={`${id}-title`}>{t("네 입력점과 내 직선", "The four inputs and your line")}</title>
    <desc id={`${id}-desc`}>{checked
      ? t(`내 직선은 네 점 중 ${score}점을 맞힙니다. 점선은 3점을 맞히는 직선입니다.`, `Your line gets ${score} of 4 points right. The dashed line gets 3.`)
      : t("색칠한 쪽을 1로 예측합니다. 손잡이를 끌거나 아래 막대로 직선을 옮기세요.", "The shaded side is predicted 1. Drag a grip or use the sliders to move the line.")}</desc>
    <defs><clipPath id={`${id}-clip`}><rect x={pad / 2} y={pad / 2} width={size - pad} height={size - pad} rx="8" /></clipPath></defs>
    <Axes range={inputRange} names={["x₁", "x₂"]} />
    <g clipPath={`url(#${id}-clip)`}>
      <rect className="xor-side" x={line.offset * unit} y="-600" width="1200" height="1200" transform={`translate(${cx} ${cy}) rotate(${-line.angle})`} />
      {checked && <g className="xor-diagonals">
        <line x1={at([0, 0])[0]} y1={at([0, 0])[1]} x2={at([1, 1])[0]} y2={at([1, 1])[1]} data-label="0" />
        <line x1={at([0, 1])[0]} y1={at([0, 1])[1]} x2={at([1, 0])[0]} y2={at([1, 0])[1]} data-label="1" />
        <line className="xor-best" x1={bestA[0]} y1={bestA[1]} x2={bestB[0]} y2={bestB[1]} />
      </g>}
      <line className="xor-line" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
    </g>
    {xorDataset.map(({ input, label }) => {
      const name = input.join("");
      return <g key={name} className="ff-zone" onPointerUp={() => { if (grabbed.current === null) onMark(name); }}>
        <Dot at={at(input)} label={label} name={`(${input.join(", ")})`} unknown={!showLabels} marked={marked.includes(name)}
          wrong={checked && linePredicts(line, input) !== label} />
      </g>;
    })}
    {grips.map((grip, index) => <g key={index === 0 ? "first" : "second"} className="xor-grip" transform={`translate(${at(grip).join(" ")})`}
      onPointerDown={(event) => { grabbed.current = index; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={drag}
      onPointerUp={(event) => { event.stopPropagation(); grabbed.current = null; }}
      onPointerCancel={() => { grabbed.current = null; }}>
      <circle className="xor-grip-target" r="24" /><circle r="8" />
    </g>)}
    {checked && <text className="xor-score" x={size - pad / 2 - 8} y={size - pad / 2 - 10} textAnchor="end">{t("내 직선", "your line")} {score}/4</text>}
  </svg>;
}

/** Step 2: each hidden unit is a line on the left; running the network carries the points to the right. */
export function HiddenSpaceStage({ config, run, progress, stale }: {
  config: XorNetworkConfig;
  run: XorNetworkRun | null;
  progress: number;
  stale: boolean;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [stacked, setStacked] = useState(false);
  // Side by side the two planes shrink below readable text on a phone, so the second one moves underneath.
  useEffect(() => {
    const plot = svg.current;
    if (!plot) return;
    const observer = new ResizeObserver(() => { if (plot.clientWidth) setStacked(plot.clientWidth < 540); });
    observer.observe(plot);
    return () => observer.disconnect();
  }, []);
  const left = scaleFor(inputRange);
  const shift = stacked ? 0 : size + 40;
  const drop = stacked ? size + 56 : 0;
  const shownConfig = run?.config ?? config;
  const range = hiddenRange(shownConfig.activation);
  const right = scaleFor(range, shift, drop);
  const { firstWeights, firstBias } = networkMatrices(config);
  const { secondWeights, secondBias } = networkMatrices(shownConfig);
  const units = ([0, 1] as const).map((index) => boundaryInRange([firstWeights[0][index], firstWeights[1][index]], firstBias[0][index], inputRange));
  const output: PlanePoint = [secondWeights[0][0], secondWeights[1][0]];
  const cut = boundaryInRange(output, secondBias, range);
  const ease = progress * progress * (3 - 2 * progress);
  const targets = xorDataset.map(({ input }) => right(hiddenPosition(shownConfig, input)));
  const places = targets.map(([x, y], index) => {
    // Points that land on the same spot are drawn side by side so both stay readable.
    const same = targets.map(([ox, oy], other) => Math.hypot(ox - x, oy - y) < 12 ? other : -1).filter((other) => other >= 0);
    const spread = (same.indexOf(index) - (same.length - 1) / 2) * 27;
    const [sx, sy] = left(xorDataset[index].input);
    const inside = Math.max(shift + pad, Math.min(shift + size - pad, x + spread));
    return [sx + (inside - sx) * ease, sy + (y - sy) * ease] as const;
  });
  const settled = Boolean(run) && progress > 0.98;
  const [ex, ey] = cut ? right(cut[0]) : [0, 0];
  const [fx, fy] = cut ? right(cut[1]) : [0, 0];
  const angle = Math.atan2(output[1], output[0]) * 180 / Math.PI;
  const summary = run
    ? t(`hidden 공간에서 직선 하나로 ${run.correctCount}/4를 맞힙니다.`, `One line in hidden space gets ${run.correctCount}/4 right.`)
    : t("실행하면 네 점이 hidden 공간으로 옮겨집니다.", "Running the network carries the four points into hidden space.");

  return <svg ref={svg} className="xor-hidden" viewBox={`0 0 ${shift + size} ${drop + size + 22}`} role="img" aria-labelledby={`${id}-title ${id}-desc`} data-stale={stale}>
    <title id={`${id}-title`}>{t("입력 공간에서 hidden 공간으로", "From input space to hidden space")}</title>
    <desc id={`${id}-desc`}>{summary}</desc>
    <defs>
      <clipPath id={`${id}-left`}><rect x={pad / 2} y={pad / 2} width={size - pad} height={size - pad} rx="8" /></clipPath>
      <clipPath id={`${id}-right`}><rect x={shift + pad / 2} y={drop + pad / 2} width={size - pad} height={size - pad} rx="8" /></clipPath>
    </defs>
    <Axes range={inputRange} names={["x₁", "x₂"]} />
    <g transform={`translate(${shift} ${drop})`}><Axes range={range} names={["h₁", "h₂"]} /></g>
    <path className="xor-carry" d={stacked ? `M${size / 2} ${size + 16}v40m-7 -9l7 9l7 -9` : `M${size - 6} ${size / 2}h44m-9 -7l9 7l-9 7`} />
    <g clipPath={`url(#${id}-left)`}>
      {units.map((ends, index) => {
        if (!ends) return null;
        const [p, q] = ends.map((end) => left(end));
        const [x, y] = [p, q].sort((one, other) => one[1] - other[1])[0];
        const inset = Math.min(size - pad - 24, x + 26);
        return <g key={index === 0 ? "h1" : "h2"} className={`xor-unit xor-unit-${index + 1}`}>
          <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />
          <text x={inset} y={Math.max(pad + 14, y + 20)}>{index ? "h₂" : "h₁"}</text>
        </g>;
      })}
    </g>
    {xorDataset.map(({ input, label }) => <g key={input.join("")} className={run ? "xor-origin" : undefined}>
      <Dot at={left(input)} label={label} name={`(${input.join(", ")})`} />
    </g>)}
    {settled && cut && <g clipPath={`url(#${id}-right)`}>
      <rect className="xor-side" x="0" y="-600" width="1200" height="1200" transform={`translate(${(ex + fx) / 2} ${(ey + fy) / 2}) rotate(${-angle})`} />
      <line className="xor-line" x1={ex} y1={ey} x2={fx} y2={fy} />
    </g>}
    {run ? run.rows.map((row, index) => <Dot key={row.input.join("")} at={places[index]} label={row.label} name={settled ? row.input.join("") : ""}
      wrong={settled && row.predictedClass !== row.label} />)
      : <text className="xor-empty" x={shift + size / 2} y={drop + size / 2 - 40} textAnchor="middle">{t("실행하면 점이 여기로 옵니다", "Points land here after a run")}</text>}
    <text className="xor-caption" x={size / 2} y={size + 10} textAnchor="middle">{t("입력 공간 · hidden unit마다 직선 하나", "Input space · one line per hidden unit")}</text>
    <text className="xor-caption" x={shift + size / 2} y={drop + size + 10} textAnchor="middle">{t("hidden 공간", "Hidden space")}{settled && run ? ` · ${run.correctCount}/4` : ""}</text>
  </svg>;
}
