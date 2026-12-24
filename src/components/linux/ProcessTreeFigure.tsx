import { useId } from "react";
import type { ProcessMachine, ProcessOutputTarget, ProcessState } from "../../features/linux-runtime/processes-and-signals";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./process-tree-figure.css";

export type SpawnGuess = "new-child-same-pid" | "shell-replaced" | "two-child-pids";
export type TickResult = { predicted: number; actual: number | undefined };
type Box = { x: number; y: number; w: number; h: number };

const stateCopy: Record<ProcessState, { code: string; ko: string; en: string }> = {
  runnable: { code: "R", ko: "실행 가능", en: "runnable" },
  sleeping: { code: "S", ko: "대기", en: "sleeping" },
  stopped: { code: "T", ko: "정지", en: "stopped" },
  zombie: { code: "Z", ko: "wait 대기", en: "awaiting wait" },
};

export function ProcessTreeFigure({ machine, reapedPids, nextStdout, spawnGuess, target, tickGuess, tickResult, progress, onPick }: {
  machine: ProcessMachine;
  reapedPids: readonly number[];
  nextStdout: ProcessOutputTarget;
  /** What the learner expects fork and exec to do, or the wrong guess kept beside the real result. */
  spawnGuess: SpawnGuess | "";
  target: number | "";
  tickGuess: number | "";
  tickResult: TickResult | null;
  progress: number;
  onPick: (pid: number) => void;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(700);
  const narrow = width < 600;
  const half = (width - 28 - 10) / 2;
  const shell: Box = narrow ? { x: 14, y: 12, w: width - 28, h: 50 } : { x: 14, y: 106, w: 124, h: 84 };
  const slots: readonly Box[] = narrow
    ? [{ x: 14, y: 104, w: half, h: 92 }, { x: 24 + half, y: 104, w: half, h: 92 }]
    : [{ x: 206, y: 26, w: Math.min(230, width - 206 - 270), h: 100 }, { x: 206, y: 170, w: Math.min(230, width - 206 - 270), h: 100 }];
  const outputs: Record<ProcessOutputTarget, Box> = narrow
    ? { terminal: { x: 14, y: 244, w: half, h: 96 }, file: { x: 24 + half, y: 244, w: half, h: 96 } }
    : { terminal: { x: width - 204, y: 22, w: 190, h: 108 }, file: { x: width - 204, y: 166, w: 190, h: 108 } };
  const height = narrow ? 352 : 292;

  const children = machine.processes.filter((process) => process.ppid === 42);
  const placed: Array<(typeof children)[number] | undefined> = [undefined, undefined];
  for (const child of children) {
    const preferred = (child.pid - 73) % 2 === 0 ? 0 : 1;
    placed[placed[preferred] ? 1 - preferred : preferred] = child;
  }
  const nextSlot = placed.findIndex((child) => !child);
  const newestReaped = [...reapedPids].reverse();
  const lineOf = (from: Box, to: Box) => {
    const start = narrow ? [from.x + from.w / 2, from.y + from.h] : [from.x + from.w, from.y + from.h / 2];
    const end = narrow ? [to.x + to.w / 2, to.y] : [to.x, to.y + to.h / 2];
    const middle = narrow ? (start[1] + end[1]) / 2 : (start[0] + end[0]) / 2;
    return {
      path: narrow
        ? `M${start.join(" ")}C${start[0]} ${middle} ${end[0]} ${middle} ${end.join(" ")}`
        : `M${start.join(" ")}C${middle} ${start[1]} ${middle} ${end[1]} ${end.join(" ")}`,
      point: (share: number) => {
        const rest = 1 - share;
        const mix = (a: number, b: number, c: number, d: number) => rest ** 3 * a + 3 * rest ** 2 * share * b + 3 * rest * share ** 2 * c + share ** 3 * d;
        return narrow
          ? [mix(start[0], start[0], end[0], end[0]), mix(start[1], middle, middle, end[1])]
          : [mix(start[0], middle, middle, end[0]), mix(start[1], start[1], end[1], end[1])];
      },
    };
  };
  const ghost = (box: Box, text: string, key: string) => <g key={key} className="process-ghost" pointerEvents="none">
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="10" />
    <text x={box.x + box.w / 2} y={box.y + box.h / 2 + 5} textAnchor="middle">{text}</text>
  </g>;
  const sending = tickResult?.actual !== undefined && progress < 1;

  return <svg ref={ref} className="process-tree" viewBox={`0 0 ${width} ${height}`} height={height} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{t("셸, 자식 프로세스, 그리고 fd 1이 가리키는 곳", "The shell, its children, and where fd 1 points")}</title>
    <desc id={`${id}-desc`}>{children.length
      ? children.map((child) => `PID ${child.pid} ${stateCopy[child.state].code} → ${child.stdout === "file" ? "out.log" : "terminal"}`).join(", ")
      : t("아직 자식이 없습니다. 아래에서 결과를 예측하고 fork → exec를 실행하세요.", "No child yet. Predict the result below, then run fork → exec.")}</desc>

    {placed.map((child, index) => child && <path key={child.pid} className="process-parent" d={lineOf(shell, slots[index]).path} />)}
    {placed.map((child, index) => {
      if (!child || (child.stdout !== "terminal" && child.stdout !== "file")) return null;
      const wire = lineOf(slots[index], outputs[child.stdout]);
      const [dotX, dotY] = wire.point(progress);
      const [labelX, labelY] = wire.point(narrow ? 0.6 : 0.14);
      return <g key={child.pid} className="process-wire" data-slot={index} data-state={child.state}>
        <path d={wire.path} />
        <text x={labelX + (narrow ? 8 : 4)} y={labelY - (narrow ? 0 : 8)}>fd 1</text>
        {sending && tickResult.actual === child.pid && <circle cx={dotX} cy={dotY} r="8" />}
      </g>;
    })}
    {!children.length && nextSlot >= 0 && <path className="process-wire-next" d={lineOf(slots[nextSlot], outputs[nextStdout]).path} />}

    <g className="process-node" data-state="sleeping">
      <rect x={shell.x} y={shell.y} width={shell.w} height={shell.h} rx="10" />
      <text className="process-pid" x={shell.x + 12} y={shell.y + (narrow ? 31 : 28)}>sh · PID 42</text>
      <text x={narrow ? shell.x + shell.w - 12 : shell.x + 12} y={shell.y + (narrow ? 31 : 52)} textAnchor={narrow ? "end" : "start"}>{t("부모 · S 대기", "parent · S")}</text>
    </g>

    {placed.map((child, index) => {
      const box = slots[index];
      if (!child) {
        const reaped = newestReaped.find((pid) => (pid - 73) % 2 === index);
        return <g key={index === 0 ? "first" : "second"} className="process-empty">
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="10" />
          <text x={box.x + box.w / 2} y={box.y + box.h / 2 + 5} textAnchor="middle">{reaped ? t(`PID ${reaped} 회수됨`, `PID ${reaped} reaped`) : t("자식 자리", "child slot")}</text>
        </g>;
      }
      const state = stateCopy[child.state];
      const picked = tickGuess === child.pid || (tickResult?.predicted === child.pid && tickResult.actual !== child.pid);
      const ran = tickResult?.actual === child.pid;
      return <g key={child.pid} className="process-node process-child ff-zone" data-pid={child.pid} data-slot={index} data-state={child.state} data-target={target === child.pid} data-ran={ran}
        onPointerUp={() => onPick(child.pid)}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="10" />
        <text className="process-pid" x={box.x + 12} y={box.y + 27}>PID {child.pid}</text>
        <text x={box.x + 12} y={box.y + 50}>{child.command.split(" ")[0]}</text>
        <g className="process-state">
          <rect x={box.x + 12} y={box.y + 62} width="22" height="22" rx="5" />
          <text className="process-code" x={box.x + 23} y={box.y + 78} textAnchor="middle">{state.code}</text>
          <text x={box.x + 42} y={box.y + 78}>{state[locale]}</text>
        </g>
        {(picked || ran) && <text className="process-tag" x={box.x + box.w - 10} y={box.y + 26} textAnchor="end">{ran ? t("실행됨", "ran") : t("예측", "guess")}</text>}
        {picked && <rect className="process-picked" x={box.x - 4} y={box.y - 4} width={box.w + 8} height={box.h + 8} rx="13" />}
      </g>;
    })}

    {(["terminal", "file"] as const).map((name) => {
      const box = outputs[name];
      const lines = (name === "terminal" ? machine.terminalOutput : machine.fileOutput).slice(-3);
      return <g key={name} className="process-output" data-output={name}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="8" />
        <text className="process-output-name" x={box.x + 10} y={box.y + 21}>{name === "terminal" ? "terminal" : "out.log"}</text>
        {lines.length === 0 && <text x={box.x + 10} y={box.y + 46}>{t("(출력 없음)", "(no output)")}</text>}
        {lines.map((line, index) => {
          const fresh = sending && index === lines.length - 1 && machine.processes.find((process) => process.pid === tickResult.actual)?.stdout === name;
          return <text key={line} className="process-line" x={box.x + 10} y={box.y + 46 + index * 20} opacity={fresh ? 0 : 1}>{line}</text>;
        })}
      </g>;
    })}

    {spawnGuess === "shell-replaced" && ghost({ x: shell.x - 5, y: shell.y - 5, w: shell.w + 10, h: shell.h + 10 }, "", "shell")}
    {spawnGuess === "shell-replaced" && <text className="process-ghost-note" x={shell.x + 4} y={narrow ? shell.y + shell.h + 24 : shell.y - 14}>{t("예측 · 셸이 바뀜", "guess · replaced")}</text>}
    {spawnGuess === "new-child-same-pid" && nextSlot >= 0 && ghost({ ...slots[nextSlot], x: slots[nextSlot].x - 4, y: slots[nextSlot].y - 4, w: slots[nextSlot].w + 8, h: slots[nextSlot].h + 8 }, "", "one")}
    {spawnGuess === "new-child-same-pid" && nextSlot >= 0 && <text className="process-ghost-note" x={slots[nextSlot].x + slots[nextSlot].w / 2} y={slots[nextSlot].y + 24} textAnchor="middle">{t("예측 · PID 하나", "guess · one PID")}</text>}
    {spawnGuess === "two-child-pids" && [0, 1].map((index) => {
      const box = slots[nextSlot >= 0 ? nextSlot : 1];
      return ghost({ x: box.x + index * 14 - 6, y: box.y + index * 14 - 10, w: box.w - 6, h: box.h - 4 }, "", index === 0 ? "fork" : "exec");
    })}
    {spawnGuess === "two-child-pids" && <text className="process-ghost-note" x={slots[nextSlot >= 0 ? nextSlot : 1].x + 12} y={slots[nextSlot >= 0 ? nextSlot : 1].y + 24}>{t("예측 · PID 둘", "guess · two PIDs")}</text>}
  </svg>;
}
