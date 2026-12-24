import { useEffect, useId } from "react";
import {
  optimizerDebuggerScenarios,
  type OptimizerActionId,
  type OptimizerDebuggerScenarioId,
  type OptimizerDebugResult,
} from "../../features/optimization/gradient-descent";
import { actionForDirection, directionForAction, stepPlotSpan, type StepDirection } from "../../features/optimization/loss-step";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { usePlayback } from "../../features/learning/usePlayback";
import { useLocale } from "../../features/localization/localization";
import "./loss-step.css";

const height = 202;
const top = 14;
const floor = 166;

function short(value: number) {
  return Number(value.toFixed(3)).toString();
}

/** One update on its loss curve: the learner picks a side, the run moves the ball by the real step. */
export function LossStepFigure({ scenarioId, action, result, onAction }: {
  scenarioId: OptimizerDebuggerScenarioId;
  action: OptimizerActionId | undefined;
  result: OptimizerDebugResult | undefined;
  onAction: (action: OptimizerActionId) => void;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(420, 240);
  const { progress, play } = usePlayback(900);
  useEffect(() => { if (result) play(); }, [result, play]);

  const { weight, target, lossScale } = optimizerDebuggerScenarios[scenarioId];
  const gradient = 2 * lossScale * (weight - target);
  const span = stepPlotSpan(weight, target);
  const loss = (w: number) => lossScale * (w - target) ** 2;
  const x = (w: number) => width / 2 + (w - target) / span * (width / 2 - 20);
  const y = (w: number) => floor - loss(w) / (lossScale * span ** 2) * (floor - top);
  const curve = Array.from({ length: 49 }, (_, index) => {
    const w = target - span + index / 48 * span * 2;
    return `${index ? "L" : "M"}${x(w).toFixed(1)} ${y(w).toFixed(1)}`;
  }).join("");

  const picked = action ? directionForAction(gradient, action) : null;
  const landed = result ? result.nextWeight : weight;
  const beyond = Math.abs(landed - target) > span;
  const shown = Math.max(target - span, Math.min(target + span, weight + (landed - weight) * progress));
  const settled = Boolean(result) && progress === 1;
  const tone = result ? result.correct ? "correct" : "error" : "idle";

  const side = (direction: StepDirection) => {
    const sign = direction === "left" ? -1 : 1;
    const middle = width / 2 + sign * 34;
    return <g key={direction} className="loss-step-side ff-zone" data-side={direction} data-picked={picked === direction}
      onPointerUp={() => onAction(actionForDirection(gradient, direction))}>
      <rect x={middle - 30} y="34" width="60" height="46" rx="10" />
      <path d={`M${middle - sign * 15} 57H${middle + sign * 15}m${-sign * 9} -7l${sign * 9} 7l${-sign * 9} 7`} />
    </g>;
  };

  return <svg ref={ref} className="loss-step-figure" viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-title ${id}-desc`} data-tone={tone}>
    <title id={`${id}-title`}>{t("손실 곡선 위의 업데이트 한 번", "One update on the loss curve")}</title>
    <desc id={`${id}-desc`}>{result
      ? t(`w가 ${short(weight)}에서 ${short(landed)}로 움직였고 손실은 ${short(result.previousLoss)}에서 ${short(result.nextLoss)}가 됐습니다.`,
        `w moved from ${short(weight)} to ${short(landed)}, and the loss went from ${short(result.previousLoss)} to ${short(result.nextLoss)}.`)
      : t(`현재 w는 ${short(weight)}, 손실이 가장 작은 곳은 w=${short(target)}입니다. 아래 버튼으로도 움직일 방향을 고를 수 있습니다.`,
        `w is ${short(weight)} and the lowest loss is at w=${short(target)}. The buttons below choose the direction too.`)}</desc>
    <line className="loss-step-axis" x1="12" x2={width - 12} y1={floor} y2={floor} />
    <path className="loss-step-curve" d={curve} />
    <line className="loss-step-target" x1={x(target)} x2={x(target)} y1={floor - 5} y2={floor + 5} />
    <text x={x(target)} y={floor + 21} textAnchor="middle">{t("최소", "min")} w={short(target)}</text>
    <circle className="loss-step-start" cx={x(weight)} cy={y(weight)} r="8" />
    {!result && <>
      <text className="loss-step-name" x={width / 2} y="22" textAnchor="middle">{t("어느 쪽으로 움직일까요?", "Which way should w move?")}</text>
      <text className="loss-step-name" x={x(weight) + (weight > target ? 16 : -16)} y={y(weight) + 18} textAnchor={weight > target ? "start" : "end"}>w={short(weight)}</text>
      {side("left")}{side("right")}
    </>}
    {result && <>
      <line className="loss-step-level" x1="12" x2={width - 12} y1={y(weight)} y2={y(weight)} />
      {width > 340 && <text x="14" y={y(weight) + 17}>{t("처음 손실", "start loss")} {short(result.previousLoss)}</text>}
      <line className="loss-step-change" x1={x(shown)} x2={x(shown)} y1={y(weight)} y2={y(shown)} />
      <circle className="loss-step-ball" cx={x(shown)} cy={y(shown)} r="9" />
      {settled && <>
        <text className="loss-step-name" x={width / 2} y="40" textAnchor="middle">{beyond && landed < target ? "← " : ""}w={short(landed)}{beyond && landed > target ? " →" : ""}</text>
        <text className="loss-step-name" x={width / 2} y="62" textAnchor="middle">{t("손실", "loss")} {short(result.previousLoss)} → {short(result.nextLoss)}</text>
        {beyond && <text x={width / 2} y="82" textAnchor="middle">{t("그림 밖으로 나감", "off the plot")}</text>}
      </>}
    </>}
  </svg>;
}
