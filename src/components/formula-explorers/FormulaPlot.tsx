import { useEffect, useId, useRef, useState } from "react";

export type Point = [number, number];

type PlotProps = {
  title: string;
  series: { name: string; points: Point[]; dashed?: boolean }[];
  xDomain: Point;
  yDomain: Point;
  xLabel: string;
  yLabel: string;
  markers?: Point[];
  xTicks?: number[];
};

function ticks([min, max]: Point) {
  return [min, (min + max) / 2, max];
}

export function Plot({ title, series, xDomain, yDomain, xLabel, yLabel, markers = [], xTicks = ticks(xDomain) }: PlotProps) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(390);

  // Match the coordinate space to the rendered card, including when a closed lesson opens.
  // Only the plotting area should shrink, not the tick labels or markers.
  useEffect(() => {
    if (!svg.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(svg.current);
    return () => observer.disconnect();
  }, []);

  const yTicks = ticks(yDomain).map(y => ({ y, label: String(Number(y.toFixed(4))) }));
  // Small slopes can require a signed tick such as −0.004.
  const left = Math.max(48, ...yTicks.map(({ label }) => 12 + 8 * label.length));
  const right = width - 20;
  const sx = (n: number) => left + (n - xDomain[0]) / (xDomain[1] - xDomain[0]) * (right - left);
  const sy = (n: number) => 190 - (n - yDomain[0]) / (yDomain[1] - yDomain[0]) * 160;
  return (
    <figure className="formula-explorer-plot">
      <svg ref={svg} viewBox={`0 0 ${width} 246`} role="img" aria-labelledby={id}>
        <title id={id}>{title}</title>
        <g className="formula-explorer-axis">
          {xTicks.map(x => (
            <g key={x}>
              <line x1={sx(x)} x2={sx(x)} y1="30" y2="190" />
              <text x={sx(x)} y="211" textAnchor="middle">{Number(x.toFixed(4))}</text>
            </g>
          ))}
          {yTicks.map(({ y, label }) => (
            <g key={y}>
              <line x1={left} x2={right} y1={sy(y)} y2={sy(y)} />
              <text x={left - 9} y={sy(y) + 4} textAnchor="end">{label}</text>
            </g>
          ))}
        </g>
        {series.map((line, index) => (
          <polyline key={line.name} className={`formula-series formula-series-${index % 4}`}
            points={line.points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ")}
            strokeDasharray={line.dashed ? "6 4" : undefined} />
        ))}
        {markers.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={sx(x)} cy={sy(y)} r="4.5" className="formula-explorer-marker" />
        ))}
        <text x={(left + right) / 2} y="236" textAnchor="middle">{xLabel}</text>
        <text x={left} y="17">{yLabel}</text>
      </svg>
      <figcaption>{series.map((line, index) => (
        <span className={`formula-legend formula-series-${index % 4}`} key={line.name}>
          {line.dashed ? "┄" : "━"} {line.name}
        </span>
      ))}</figcaption>
    </figure>
  );
}
