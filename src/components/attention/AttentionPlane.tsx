import { useId, useRef, type PointerEvent } from "react";
import { attentionMemorySlots, type AttentionMemorySlotId } from "../../features/attention/attention-model";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./attention-plane.css";

const reach = 1.75;
const features = ["c0", "c1", "c2"] as const;

export function AttentionPlane({ query, onQuery, weights, progress, prediction, onPick, selected, changed }: {
  query: readonly [number, number] | null;
  /** Null while a graded result is on screen, so the figure keeps showing what was graded. */
  onQuery: ((query: readonly [number, number]) => void) | null;
  weights: readonly number[] | null;
  progress: number;
  prediction: AttentionMemorySlotId | "";
  onPick: (slot: AttentionMemorySlotId) => void;
  selected: AttentionMemorySlotId | null;
  /** One value row replaced while every weight stays the same. */
  changed: { slot: AttentionMemorySlotId; value: readonly number[] } | null;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(700);
  const grabbed = useRef(false);
  const narrow = width < 560;
  const plane = narrow ? Math.min(width - 24, 270) : 310;
  const planeX = narrow ? (width - plane) / 2 : 14;
  const cx = planeX + plane / 2, cy = 12 + plane / 2;
  const unit = plane / 2 / reach;
  const at = ([x, y]: readonly number[]) => [cx + x * unit, cy - y * unit] as const;
  const panelX = narrow ? 14 : planeX + plane + 26;
  const panelY = narrow ? plane + 34 : 28;
  const nameWidth = locale === "ko" ? 78 : 96;
  const barX = panelX + nameWidth;
  const barWidth = width - barX - 62;
  const height = narrow ? panelY + 254 : plane + 24;
  const ease = progress * (2 - progress);
  const label = (slot: (typeof attentionMemorySlots)[number]) => locale === "ko" ? slot.labelKo : slot.labelEn;
  const settled = weights !== null && progress > 0.98;
  const top = weights ? weights.indexOf(Math.max(...weights)) : -1;
  // A typed query can be far outside the plane; keep its direction and stop the arrow at the edge.
  const far = query ? Math.max(Math.abs(query[0]), Math.abs(query[1])) : 0;
  const [qx, qy] = at(query ? far > reach * 0.94 ? query.map((value) => value / far * reach * 0.94) : query : [0, 0]);

  function drag(event: PointerEvent) {
    const transform = ref.current?.getScreenCTM();
    if (!grabbed.current || !transform || !onQuery) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const snap = (value: number) => Number(Math.max(-1.6, Math.min(1.6, value)).toFixed(1)) || 0;
    onQuery([snap((point.x - cx) / unit), snap((cy - point.y) / unit)]);
  }

  const stack = (feature: number, value: (index: number) => number) => {
    let start = 0;
    return attentionMemorySlots.map((slot, index) => {
      const size = (weights?.[index] ?? 0) * value(index) * barWidth * ease;
      const piece = <rect key={slot.id} data-slot={slot.id} className="attention-share" x={barX + start} y="0" width={Math.max(0, size)} height="14" data-feature={feature} />;
      start += size;
      return piece;
    });
  };

  return <svg ref={ref} className="attention-plane" viewBox={`0 0 ${width} ${height}`} height={height} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{t("질문 화살표와 세 단서의 비중", "The query arrow and the share of each clue")}</title>
    <desc id={`${id}-desc`}>{weights
      ? attentionMemorySlots.map((slot, index) => `${label(slot)} ${(weights[index] * 100).toFixed(1)}%`).join(", ")
      : t("질문 q와 가장 비슷한 방향으로 멀리 뻗은 단서를 고르세요. 비중은 확인한 뒤에 나옵니다.", "Pick the clue that points furthest along the query q. The shares appear after the check.")}</desc>
    <g className="attention-grid">
      <rect x={planeX} y="12" width={plane} height={plane} rx="10" />
      <path d={`M${planeX} ${cy}h${plane}M${cx} 12v${plane}`} />
    </g>
    {attentionMemorySlots.map((slot, index) => {
      const [x, y] = at(slot.key);
      const weight = weights ? 0.33 + (weights[index] - 0.33) * ease : 0.33;
      const below = slot.key[1] < 0.5;
      return <g key={slot.id} className="attention-key ff-zone" data-slot={slot.id} data-picked={prediction === slot.id} data-selected={selected === slot.id} data-top={settled && index === top}
        onPointerUp={() => { if (!grabbed.current) onPick(slot.id); }}>
        <line className="attention-key-target" x1={cx} y1={cy} x2={x} y2={y} />
        <line className="attention-key-line" x1={cx} y1={cy} x2={x} y2={y} strokeWidth={weights ? 1.5 + weight * 20 : 4} />
        <circle className="attention-key-target" cx={x} cy={y} r="26" />
        {prediction === slot.id && <circle className="attention-guess" cx={x} cy={y} r="17" />}
        <circle className="attention-key-dot" cx={x} cy={y} r="8" />
        <text x={slot.key[0] < 0 ? x + 24 : Math.min(planeX + plane - 6, x + (slot.key[0] > 0.5 ? 34 : 0))} y={slot.key[0] < 0 ? y + 18 : below ? y + 34 : y - 24} textAnchor={slot.key[0] < 0 ? "start" : slot.key[0] > 0.5 ? "end" : "middle"}>{label(slot)}</text>
      </g>;
    })}
    {query && <g className="attention-query" data-drag={Boolean(onQuery)}
      onPointerDown={onQuery ? (event) => { grabbed.current = true; event.currentTarget.setPointerCapture(event.pointerId); } : undefined}
      onPointerMove={onQuery ? drag : undefined}
      onPointerUp={() => { grabbed.current = false; }}
      onPointerCancel={() => { grabbed.current = false; }}>
      <line x1={cx} y1={cy} x2={qx} y2={qy} />
      {onQuery && <circle className="attention-query-target" cx={qx} cy={qy} r="24" />}
      <circle className="attention-query-grip" cx={qx} cy={qy} r="9" />
      <text x={qx + (qx > cx ? -14 : 14)} y={qy + (qy > cy ? 24 : -14)} textAnchor="middle">q</text>
    </g>}

    <text className="attention-panel-title" x={panelX} y={panelY - 8}>{t("비중 · 합은 1", "Shares · sum to 1")}</text>
    {attentionMemorySlots.map((slot, index) => {
      const y = panelY + 4 + index * 32;
      const share = weights?.[index] ?? 0;
      return <g key={slot.id} className="attention-row ff-zone" data-slot={slot.id} data-picked={prediction === slot.id} data-selected={selected === slot.id} onPointerUp={() => onPick(slot.id)}>
        <rect className="attention-row-target" x={panelX - 6} y={y - 3} width={width - panelX - 2} height="30" rx="7" />
        <text x={panelX} y={y + 17}>{label(slot)}</text>
        <rect className="attention-track" x={barX} y={y + 2} width={barWidth} height="20" rx="4" />
        {weights && <rect className="attention-share" data-slot={slot.id} x={barX} y={y + 2} width={barWidth * share * ease} height="20" rx="4" />}
        <text className="attention-number" x={width - 12} y={y + 17} textAnchor="end">{weights ? `${(share * 100 * ease).toFixed(1)}%` : prediction === slot.id ? t("예측", "guess") : "?"}</text>
      </g>;
    })}
    <text className="attention-panel-title" x={panelX} y={panelY + 124}>{changed ? t("context · 아래 줄이 V를 바꾼 뒤", "Context · lower line after changing V") : t("context · 비중만큼 섞은 값", "Context · values mixed by share")}</text>
    {features.map((name, feature) => {
      const y = panelY + 136 + feature * 40;
      const total = attentionMemorySlots.reduce((sum, slot, index) => sum + (weights?.[index] ?? 0) * slot.value[feature], 0);
      const next = changed ? attentionMemorySlots.reduce((sum, slot, index) => sum + (weights?.[index] ?? 0) * (changed.slot === slot.id ? changed.value[feature] : slot.value[feature]), 0) : null;
      return <g key={name} className="attention-context-bar">
        <text x={panelX} y={y + 12}>{name}</text>
        <rect className="attention-track" x={barX} y={y} width={barWidth} height="14" rx="3" />
        {weights && <g transform={`translate(0 ${y})`}>{stack(feature, (index) => attentionMemorySlots[index].value[feature])}</g>}
        <text className="attention-number" x={width - 12} y={y + 12} textAnchor="end">{weights ? total.toFixed(2) : "?"}</text>
        {changed && next !== null && <>
          <g transform={`translate(0 ${y + 17})`}>{stack(feature, (index) => changed.slot === attentionMemorySlots[index].id ? changed.value[feature] : attentionMemorySlots[index].value[feature])}</g>
          <text className="attention-number is-changed" x={width - 12} y={y + 29} textAnchor="end">{next.toFixed(2)}</text>
        </>}
      </g>;
    })}
  </svg>;
}
