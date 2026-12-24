import { useId, type ReactNode } from "react";
import type {
  TransformerBlockChallengeId, TransformerBlockConfig, TransformerBlockPrediction, TransformerBlockTrace,
} from "../../features/transformer-block/transformer-block-model";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./block-flow.css";

/** Which part of the drawing each task asks about. */
const focusOf: Record<TransformerBlockChallengeId, "position" | "norm" | "skip1" | "ffn" | "skip2"> = {
  "position-input": "position", layernorm: "norm", "attention-residual": "skip1", "positionwise-ffn": "ffn", "block-handoff": "skip2",
};
const rows = [0, 1, 2, 3] as const;
const rowTones = ["a", "b", "c", "d"] as const;

function Cells({ x, y, on, tones = false, tall = false }: { x: number; y: number; on: (row: number, column: number) => boolean; tones?: boolean; tall?: boolean }) {
  return <g>{rows.map((row) => rows.map((column) => <rect key={`${row}-${rowTones[column]}`} className="block-cell" data-on={on(row, column)} data-tone={tones ? rowTones[row] : undefined}
    x={x + column * 11} y={y + row * (tall ? 6 : 10)} width="10" height={tall ? 5 : 9} rx="1.5" />))}</g>;
}

/** One small drawing per prediction, centred on (0, 0) inside a 100 by 48 space. */
function PredictionGlyph({ prediction }: { prediction: TransformerBlockPrediction }) {
  const line = "M-46 8H46m-6 -5l6 5l-6 5";
  const box = (x: number, name: string) => <g><rect className="block-mini" x={x - 13} y="-2" width="26" height="20" rx="4" /><text className="block-mini-text" x={x} y="12" textAnchor="middle">{name}</text></g>;
  const cross = <path className="block-cross" d="M-6 -22l12 12m0 -12l-12 12" />;
  const glyphs: Record<TransformerBlockPrediction, ReactNode> = {
    "position-omitted": <><path className="block-wire" d={line} />{box(0, "f")}<text className="block-p" x="-34" y="-8" textAnchor="middle">P</text><path className="block-cross" d="M-41 -20l14 14m0 -14l-14 14" /></>,
    "position-added-after-output": <><path className="block-wire" d={line} />{box(-8, "f")}<text className="block-p" x="28" y="-12" textAnchor="middle">P</text><path className="block-skip" d="M28 -8V4" /></>,
    "position-added-before-attention": <><path className="block-wire" d={line} />{box(8, "f")}<text className="block-p" x="-30" y="-12" textAnchor="middle">P</text><path className="block-skip" d="M-30 -8V4" /></>,
    "token-axis-normalized": <Cells x={-22} y={-20} on={(_, column) => column === 1} />,
    "epsilon-unnecessary": <><Cells x={-44} y={-20} on={(row) => row === 1} /><text className="block-p" x="26" y="0" textAnchor="middle">ε</text><path className="block-cross" d="M17 -12l18 16m0 -16l-18 16" /></>,
    "feature-axis-centered-with-epsilon": <><Cells x={-44} y={-20} on={(row) => row === 1} /><text className="block-p" x="26" y="0" textAnchor="middle">+ ε</text></>,
    "attention-replaces-x0": <><path className="block-wire" d={line} />{box(0, "A")}{cross}</>,
    "norm1-is-residual-base": <><path className="block-wire" d={line} />{box(-24, "LN")}{box(10, "A")}<path className="block-skip" d="M-8 8V-16H34V6" /></>,
    "attention-update-adds-to-x0": <><path className="block-wire" d={line} />{box(-20, "LN")}{box(10, "A")}<path className="block-skip" d="M-40 8V-16H34V6" /></>,
    "one-ffn-per-position": <Cells x={-22} y={-20} on={() => true} tones />,
    "ffn-mixes-token-rows": <>{rows.map((row) => <path key={rowTones[row]} className="block-skip" d={`M-34 ${-15 + row * 10}L34 ${-15 + ((row + 2) % 4) * 10}`} />)}{rows.map((row) => <g key={rowTones[row]}><circle className="block-dot" cx="-36" cy={-15 + row * 10} r="3.5" /><circle className="block-dot" cx="36" cy={-15 + row * 10} r="3.5" /></g>)}</>,
    "shared-rowwise-relu-permutation-equivariant": <>{rows.map((row) => <g key={rowTones[row]}><path className="block-skip" d={`M-34 ${-15 + row * 10}H34`} /><circle className="block-dot" cx="-36" cy={-15 + row * 10} r="3.5" /><circle className="block-dot" cx="36" cy={-15 + row * 10} r="3.5" /></g>)}<rect className="block-mini" x="-9" y="-20" width="18" height="40" rx="4" /><text className="block-mini-text" y="4" textAnchor="middle">f</text></>,
    "ffn-output-replaces-stream": <><path className="block-wire" d={line} />{box(0, "F")}{cross}</>,
    "token-axis-concatenates": <><Cells x={-22} y={-25} on={() => false} tall /><Cells x={-22} y={1} on={() => true} tall /></>,
    "second-skip-preserves-tokens-and-width": <><path className="block-wire" d={line} />{box(0, "F")}<path className="block-skip" d="M-36 8V-16H30V6" /></>,
  };
  return glyphs[prediction];
}

export function BlockFlow({ challengeId, config, trace, progress, row, predictions, prediction, onPredict, onToggle, correct }: {
  challengeId: TransformerBlockChallengeId;
  config: TransformerBlockConfig;
  trace: TransformerBlockTrace | null;
  progress: number;
  /** The token whose first feature travels through the drawing. */
  row: number;
  predictions: readonly TransformerBlockPrediction[];
  prediction: TransformerBlockPrediction | "";
  onPredict: (prediction: TransformerBlockPrediction) => void;
  /** Flips the one setting the current task controls. */
  onToggle: () => void;
  correct: boolean | null;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(700);
  const narrow = width < 560;
  const start = narrow ? 24 : 48;
  const step = (width - start * 2) / 8;
  const at = (column: number) => start + step * column;
  const y = 104;
  const boxWidth = Math.min(64, step - 6), boxHeight = 42;
  const focus = focusOf[challengeId];
  const positioned = Number.isFinite(config.positionScale) && config.positionScale !== 0;
  const reached = trace ? progress * 8 + 0.01 : -1;
  const value = (matrix: readonly (readonly number[])[]) => matrix[row]?.[0]?.toFixed(2) ?? "";
  const cardGap = 8, cardWidth = (width - 28 - cardGap * 2) / 3, cardTop = 222;
  const captions: Record<TransformerBlockPrediction, string> = {
    "position-omitted": t("P를 뺀다", "No P"), "position-added-after-output": t("출력에 더함", "After output"), "position-added-before-attention": t("입력에 더함", "At the input"),
    "token-axis-normalized": t("열끼리 평균", "By column"), "epsilon-unnecessary": t("행 평균, ε 없음", "Row, no ε"), "feature-axis-centered-with-epsilon": t("행 평균, + ε", "Row, plus ε"),
    "attention-replaces-x0": t("출력만 남김", "Output only"), "norm1-is-residual-base": t("LN(x₀)에 더함", "Onto LN(x₀)"), "attention-update-adds-to-x0": t("x₀에 더함", "Onto x₀"),
    "one-ffn-per-position": t("행마다 다른 f", "One f per row"), "ffn-mixes-token-rows": t("행끼리 섞음", "Rows mix"), "shared-rowwise-relu-permutation-equivariant": t("같은 f, 따로", "Same f, apart"),
    "ffn-output-replaces-stream": t("출력만 남김", "Output only"), "token-axis-concatenates": t("아래로 붙임", "Stacked below"), "second-skip-preserves-tokens-and-width": t("x₁에 더함", "Onto x₁"),
  };
  const part = (name: typeof focus, children: ReactNode) => <g key={name} className={focus === name ? "block-part ff-zone is-focus" : "block-part"} data-part={name}
    onPointerUp={focus === name ? onToggle : undefined}>{children}</g>;
  const box = (column: number, name: string, off = false) => <g className="block-box" data-off={off}>
    <rect x={at(column) - boxWidth / 2} y={y - boxHeight / 2} width={boxWidth} height={boxHeight} rx="8" />
    <text x={at(column)} y={y + 5} textAnchor="middle">{name}</text>
    {off && <path d={`M${at(column) - boxWidth / 2 - 3} ${y}H${at(column) + boxWidth / 2 + 3}`} />}
  </g>;
  const skip = (from: number, to: number, on: boolean, name: string) => <g className="block-arc" data-off={!on}>
    <path className="block-arc-target" d={`M${at(from)} ${y}V34H${at(to)}V${y - 14}`} />
    <path d={`M${at(from)} ${y - 6}V34H${at(to)}V${y - 14}`} />
    <text x={(at(from) + at(to)) / 2} y="26" textAnchor="middle">{on ? name : t("끊김", "off")}</text>
  </g>;
  const sum = (column: number, on: boolean) => <g className="block-sum" data-off={!on}><circle cx={at(column)} cy={y} r="12" />{on && <path d={`M${at(column) - 6} ${y}h12M${at(column)} ${y - 6}v12`} />}</g>;
  const reading = (column: number, name: string, number: string, above = false) => <g className="block-reading" data-branch={above}>
    {!above && <text className="block-name" x={at(column)} y={y + 34} textAnchor="middle">{name}</text>}
    {trace && reached >= column && <text className="block-value" x={at(column)} y={above ? y - 29 : y + 53} textAnchor="middle">{number}</text>}
  </g>;

  return <svg ref={ref} className="block-flow" viewBox={`0 0 ${width} ${cardTop + 104}`} height={cardTop + 104} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{t("Transformer block을 지나는 한 값의 길", "The path of one value through a Transformer block")}</title>
    <desc id={`${id}-desc`}>{trace
      ? t(`첫 특징 d0: x₀ ${value(trace.x0)}, x₁ ${value(trace.residual1)}, x₂ ${value(trace.output)}`, `First feature d0: x₀ ${value(trace.x0)}, x₁ ${value(trace.residual1)}, x₂ ${value(trace.output)}`)
      : t("보라색으로 강조한 부분이 이번 과제의 설정입니다. 아래 세 그림 중 하나로 예측하세요.", "The highlighted part is this task's setting. Predict with one of the three drawings below.")}</desc>
    <path className="block-wire" d={`M${at(0) + 12} ${y}H${at(8) - 14}m-7 -6l7 6l-7 6`} />
    {trace && <path className="block-flowing" d={`M${at(0) + 12} ${y}H${Math.max(at(0) + 12, at(0) + (at(8) - at(0) - 14) * progress)}`} />}
    <text className="block-end" x={at(0)} y={y + 6} textAnchor="middle">E</text>
    {part("position", <g className="block-position" data-off={!positioned}>
      <rect className="block-part-target" x={at(1) - 22} y={y - 14} width="44" height="98" rx="8" />
      <path d={`M${at(1)} ${y + 52}V${y + 14}`} />
      {sum(1, positioned)}
      <text x={at(1)} y={y + 70} textAnchor="middle">{positioned ? "P" : t("P 끊김", "P off")}</text>
    </g>)}
    {part("skip1", <>{skip(1.55, 4, config.firstResidual, "x₀")}{sum(4, config.firstResidual)}</>)}
    {part("skip2", <>{skip(4.55, 7, config.secondResidual, "x₁")}{sum(7, config.secondResidual)}</>)}
    {part("norm", <>{box(2, "LN", !config.preNorm)}{box(5, "LN", !config.preNorm)}</>)}
    {box(3, "Attn")}
    {part("ffn", <>{box(6, "FFN")}<g className="block-stripes">{rows.map((stripe) => <rect key={rowTones[stripe]} data-tone={config.sharedFfn ? "shared" : rowTones[stripe]} x={at(6) - boxWidth / 2 + 4 + stripe * ((boxWidth - 8) / 4)} y={y + 13} width={(boxWidth - 8) / 4 - 2} height="5" rx="1" />)}</g></>)}
    <text className="block-end" x={at(8)} y={y + 6} textAnchor="middle">x₂</text>
    <g pointerEvents="none">
      {trace && <>
        {reached >= 1.4 && <text className="block-value" x={at(1) + 4} y={y - 20} textAnchor="end">{value(trace.x0)}</text>}
        {reading(3, "", value(trace.attention.output), true)}
        {reading(6, "", value(trace.ffn.output), true)}
      </>}
      {reading(4, "x₁", trace ? value(trace.residual1) : "")}
      {reading(7, "x₂", trace ? value(trace.output) : "")}
      {trace && <text className="block-caption" x={at(4.6)} y={y + 78} textAnchor="middle">{t(`숫자는 ${row + 1}번째 단어의 첫 값 d0`, `Numbers: first value d0 of word ${row + 1}`)}</text>}
    </g>
    <text className="block-question" x="14" y={cardTop - 12}>{t("내 예측 그림", "My prediction")}</text>
    {predictions.map((candidate, index) => {
      const x = 14 + index * (cardWidth + cardGap);
      const picked = prediction === candidate;
      return <g key={candidate} className="block-card ff-zone" data-prediction={candidate} data-picked={picked} data-verdict={picked && correct !== null ? correct ? "correct" : "wrong" : undefined}
        onPointerUp={() => onPredict(candidate)}>
        <rect className="block-card-frame" x={x} y={cardTop} width={cardWidth} height="92" rx="10" />
        <g transform={`translate(${x + cardWidth / 2} ${cardTop + 35})`}><PredictionGlyph prediction={candidate} /></g>
        <text x={x + cardWidth / 2} y={cardTop + 82} textAnchor="middle">{captions[candidate]}</text>
      </g>;
    })}
  </svg>;
}
