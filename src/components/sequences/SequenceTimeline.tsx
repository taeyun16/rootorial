import { useId } from "react";
import {
  RETAINED_GRADIENT_THRESHOLD, sequencePresets,
  type SequenceCellKind, type SequencePrediction, type SequencePresetId, type SequenceTraceResult,
} from "../../features/sequences/sequence-model";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./sequence-timeline.css";

const inputBase = 52, stateBase = 142, ribbonBase = 252, bottom = 312;
const stateScale = 58, ribbonScale = 104;

/** A band whose thickness is how strongly each state still answers to the +1 input. */
function ribbon(columns: readonly number[], values: readonly number[], half: number) {
  if (!columns.length) return "";
  const spread = (value: number) => Math.min(38, Math.abs(value) * ribbonScale / 2);
  const points = columns.map((x, index) => [x, spread(values[index])] as const);
  const first = points[0], last = points[points.length - 1];
  const upper = [[first[0] - half, first[1]] as const, ...points, [last[0] + half, last[1]] as const];
  return `M${upper.map(([x, y]) => `${x} ${ribbonBase - y}`).join("L")}L${[...upper].reverse().map(([x, y]) => `${x} ${ribbonBase + y}`).join("L")}Z`;
}

export function SequenceTimeline({ preset, cellKind, trace, progress, prediction, onPredict, selected, onSelect, shortGapFinal }: {
  preset: SequencePresetId;
  cellKind: SequenceCellKind;
  trace: SequenceTraceResult | null;
  progress: number;
  prediction: SequencePrediction | "";
  onPredict: ((prediction: SequencePrediction) => void) | null;
  selected: number | null;
  onSelect: (index: number) => void;
  /** The last h of the short gap, which the reverse-order question compares against. */
  shortGapFinal: number | null;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(700);
  const narrow = width < 520;
  const spotWidth = narrow ? 92 : 156;
  const left = narrow ? 10 : 92;
  const right = width - spotWidth - (narrow ? 20 : 40);
  const tokens = sequencePresets[preset].tokens;
  const signal = tokens.findIndex((token) => token.id === "signal");
  const step = (right - left) / tokens.length;
  const at = (index: number) => left + step * (index + 0.5);
  const shown = trace ? Math.floor(progress * tokens.length + 1e-6) : 0;
  const settled = Boolean(trace) && progress > 0.98;
  const signed = (value: number) => value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
  const after = tokens.map((_, index) => index).filter((index) => index >= signal);
  const spots = ([
    ["retained", t("영향이 남음", "Still there")],
    ["faded", t("거의 사라짐", "Faded")],
    ["reversed", narrow ? t("부호 뒤집힘", "Flipped") : t("h의 부호가 뒤집힘", "Sign of h flips")],
  ] as const);
  const spotHeight = 78, spotTop = 28;
  const spotX = width - spotWidth - 10;

  return <svg ref={ref} className="sequence-timeline" viewBox={`0 0 ${width} ${bottom + 8}`} height={bottom + 8} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{t("입력 순서와 기억의 변화", "Input order and how memory changes")}</title>
    <desc id={`${id}-desc`}>{trace
      ? t(`마지막 h는 ${trace.finalHidden.toFixed(3)}, 첫 +1에 대한 민감도는 ${trace.signalGradient.toFixed(3)}입니다.`, `The final h is ${trace.finalHidden.toFixed(3)}; its sensitivity to the +1 is ${trace.signalGradient.toFixed(3)}.`)
      : t("오른쪽 세 자리 중 마지막 기억의 모습을 고릅니다. 결과는 확인한 뒤에 나옵니다.", "Pick how the final memory will look from the three spots on the right. The result appears after the check.")}</desc>
    <defs>
      <clipPath id={`${id}-shown`}><rect x="0" y="0" width={trace ? left + (right - left) * progress : 0} height={bottom + 8} /></clipPath>
    </defs>
    {tokens.map((token, index) => <g key={token.id} className={trace ? "sequence-column is-ready" : "sequence-column"} data-signal={index === signal} data-selected={selected === index}
      onPointerUp={trace ? () => onSelect(index) : undefined}>
      <rect x={at(index) - step / 2 + 2} y="8" width={step - 4} height={bottom - 8} rx="8" />
      <path className="sequence-input" data-negative={token.input < 0} d={`M${at(index)} ${inputBase}V${inputBase - token.input * 15}`} />
      <text className="sequence-value" x={at(index)} y={token.input < 0 ? inputBase - 8 : token.input > 0 ? inputBase - 20 : inputBase - 8} textAnchor="middle">{signed(token.input)}</text>
      <circle cx={at(index)} cy={inputBase} r="3.5" />
      <text className="sequence-time" x={at(index)} y={bottom - 1} textAnchor="middle">t{index}</text>
    </g>)}
    <path className="sequence-axis" d={`M${left} ${stateBase}H${right}M${left} ${ribbonBase}H${right}`} />
    {!narrow && <g className="sequence-lane">
      <text x="14" y={inputBase - 2}>{t("입력 x", "Input x")}</text>
      <text x="14" y={stateBase + 5}>{t("기억 h", "Memory h")}</text>
      <text x="14" y={ribbonBase - 2}><tspan x="14">{t("+1의", "Effect")}</tspan><tspan x="14" dy="18">{t("영향", "of +1")}</tspan></text>
    </g>}
    {narrow && <g className="sequence-lane">
      <text x="14" y="86">{t("기억 h", "Memory h")}</text>
      <text x="14" y="212">{t("+1의 영향", "Effect of +1")}</text>
    </g>}
    {trace ? <g clipPath={`url(#${id}-shown)`} pointerEvents="none">
      {cellKind === "lstm" && <path className="sequence-ribbon-cell" d={ribbon(after.map(at), after.map((index) => trace.steps[index].cellGradientToSignal ?? 0), step / 2)} />}
      <path className="sequence-ribbon" d={ribbon(after.map(at), after.map((index) => trace.steps[index].gradientToSignal), step / 2)} />
      {cellKind === "lstm" && <>
        <text className="sequence-cell-name" x={at(signal) - step / 2 + 6} y={ribbonBase - 26}>{narrow ? "c" : t("c에 저장된 영향", "stored in c")}</text>
      </>}
    </g> : null}
    {trace?.steps.map((entry, index) => index < shown && <g key={entry.tokenId} className="sequence-state" data-negative={entry.hidden < 0} pointerEvents="none">
      <rect x={at(index) - Math.min(13, step / 4)} y={entry.hidden >= 0 ? stateBase - entry.hidden * stateScale : stateBase}
        width={Math.min(26, step / 2)} height={Math.max(1.5, Math.abs(entry.hidden) * stateScale)} rx="2" />
      {(!narrow || index === tokens.length - 1 || index === selected) && <text x={at(index)} y={entry.hidden >= 0 ? stateBase - entry.hidden * stateScale - 6 : stateBase - entry.hidden * stateScale + 17} textAnchor="middle">{entry.hidden.toFixed(2)}</text>}
    </g>)}
    {!trace && <text className="sequence-ask" x={(at(tokens.length - 1))} y={stateBase + 7} textAnchor="middle">?</text>}
    {preset === "reversed" && shortGapFinal !== null && <g className="sequence-reference" pointerEvents="none">
      <path d={`M${at(tokens.length - 1) - 24} ${stateBase - shortGapFinal * stateScale}h48`} />
      <text x={at(tokens.length - 1) - 30} y={stateBase - shortGapFinal * stateScale + 5} textAnchor="end">{t("짧은 간격의 h", "h, short gap")}</text>
    </g>}
    {settled && trace && <text className="sequence-final" x={right} y={ribbonBase + 37} textAnchor="end">
      {trace.signalGradient.toFixed(3)} {trace.signalGradient >= RETAINED_GRADIENT_THRESHOLD ? "≥" : "<"} {RETAINED_GRADIENT_THRESHOLD}
    </text>}
    <path className="sequence-link" d={`M${right + 4} ${stateBase}H${spotX - 8}m-7 -6l7 6l-7 6`} />
    <text className="sequence-spot-title" x={spotX} y="18">{t("마지막 기억은?", "Final memory?")}</text>
    {spots.map(([value, label], index) => {
      const y = spotTop + index * (spotHeight + 10);
      const cx = spotX + spotWidth / 2;
      return <g key={value} className={onPredict ? "sequence-spot ff-zone" : "sequence-spot"} data-spot={value}
        data-picked={prediction === value} data-actual={settled && trace?.outcome === value}
        onPointerUp={onPredict ? () => onPredict(value) : undefined}>
        <rect x={spotX} y={y} width={spotWidth} height={spotHeight} rx="10" />
        {value === "retained" && <path className="sequence-spot-shape" d={`M${cx - 30} ${y + 16}L${cx + 30} ${y + 21}V${y + 37}L${cx - 30} ${y + 42}Z`} />}
        {value === "faded" && <path className="sequence-spot-shape" d={`M${cx - 30} ${y + 16}Q${cx - 14} ${y + 29} ${cx + 30} ${y + 28.5}V${y + 29.5}Q${cx - 14} ${y + 29} ${cx - 30} ${y + 42}Z`} />}
        {value === "reversed" && <path className="sequence-spot-flip" d={`M${cx - 38} ${y + 31}h60M${cx - 22} ${y + 33}v13M${cx + 6} ${y + 29}v-13m-5 5l5 -5l5 5`} />}
        <text x={cx} y={y + 65} textAnchor="middle">{label}</text>
        {(prediction === value || (settled && trace?.outcome === value)) && <text className="sequence-tag" x={spotX + spotWidth - 7} y={y + 16} textAnchor="end">
          {settled && trace?.outcome === value ? t("실제", "actual") : t("예측", "guess")}
        </text>}
      </g>;
    })}
  </svg>;
}
