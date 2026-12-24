import { useId, type ReactNode } from "react";
import {
  splitVirtualAddress,
  type MemoryAccessResult, type MemoryOperation, type MemoryPrediction, type MemoryProcessId, type VirtualMemoryMachine,
} from "../../features/linux-runtime/memory-and-virtual-addresses";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./memory-route-figure.css";

const outcomes = ["mapped", "cow-copy", "demand-zero", "protection-fault", "segmentation-fault"] as const satisfies readonly MemoryPrediction[];
const processIds = ["parent", "child"] as const;
type Box = { x: number; y: number; w: number; h: number };

/** One small drawing per outcome, centred on (0, 0) inside a 96 by 36 space. */
const glyphs: Record<MemoryPrediction, ReactNode> = {
  mapped: <><path className="route-line" d="M-42 0H6m-7 -6l7 6l-7 6" /><rect className="route-frame" x="12" y="-14" width="28" height="28" rx="4" /></>,
  "cow-copy": <><rect className="route-frame is-old" x="-44" y="-14" width="28" height="28" rx="4" /><path className="route-line" d="M-10 0H10m-7 -6l7 6l-7 6" /><rect className="route-frame is-new" x="16" y="-14" width="28" height="28" rx="4" /></>,
  "demand-zero": <><path className="route-line" d="M-42 0H6m-7 -6l7 6l-7 6" /><rect className="route-frame is-new" x="12" y="-14" width="28" height="28" rx="4" /><text x="26" y="5" textAnchor="middle">0</text></>,
  "protection-fault": <><path className="route-line" d="M-42 0H-14" /><path className="route-stop" d="M-6 -15V15M2 -8l16 16m0 -16l-16 16" /></>,
  "segmentation-fault": <><path className="route-line" d="M-42 0H-14" /><rect className="route-frame is-missing" x="-6" y="-14" width="28" height="28" rx="4" /><path className="route-stop" d="M0 -8l16 16m0 -16l-16 16" /></>,
};

export function MemoryRouteFigure({ machine, processId, operation, address, writeValue, prediction, onPredict, result, previousFrame, progress }: {
  machine: VirtualMemoryMachine;
  processId: MemoryProcessId;
  operation: MemoryOperation;
  address: number | null;
  writeValue: string;
  prediction: MemoryPrediction | "";
  onPredict: (prediction: MemoryPrediction) => void;
  /** The executed access, only while it matches the inputs on screen. */
  result: MemoryAccessResult | null;
  previousFrame: number | null;
  progress: number;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(700);
  const narrow = width < 600;
  const half = (width - 38) / 2;
  const cpu: Box = narrow ? { x: 14, y: 12, w: width - 28, h: 78 } : { x: 14, y: 58, w: Math.min(220, width * 0.27), h: 104 };
  const tables: Record<MemoryProcessId, Box> = narrow
    ? { parent: { x: 14, y: 122, w: half, h: 76 }, child: { x: 24 + half, y: 122, w: half, h: 76 } }
    : { parent: { x: width * 0.36, y: 16, w: width * 0.27, h: 82 }, child: { x: width * 0.36, y: 122, w: width * 0.27, h: 82 } };
  const frameWidth = narrow ? Math.min(half, 130) : width * 0.2;
  const frameAt = (slot: MemoryProcessId | "shared"): Box => {
    const h = narrow ? 58 : 70;
    if (narrow) return { x: slot === "shared" ? (width - frameWidth) / 2 : tables[slot].x + (half - frameWidth) / 2, y: 236, w: frameWidth, h };
    return { x: width - 14 - frameWidth, y: slot === "shared" ? 75 : tables[slot].y + 6, w: frameWidth, h };
  };
  const parts = address === null ? null : splitVirtualAddress(address);
  const entries = {
    parent: machine.processes.parent.pages.find((page) => page.vpn === parts?.vpn),
    child: machine.processes.child.pages.find((page) => page.vpn === parts?.vpn),
  };
  const frameOf = (who: MemoryProcessId) => entries[who]?.present ? entries[who]?.frame ?? null : null;
  const shared = frameOf("parent") !== null && frameOf("parent") === frameOf("child");
  const placeOf = (who: MemoryProcessId) => frameAt(shared ? "shared" : who);
  const moved = result !== null && previousFrame !== null && result.frame !== previousFrame;
  const other = processId === "parent" ? "child" : "parent";
  const blocked = result !== null && result.physicalAddress === null;
  const settled = result !== null && progress > 0.98;
  const valueIn = (frame: number) => parts ? machine.frames.find((candidate) => candidate.id === frame)?.bytes[parts.offset] ?? 0 : null;
  const curve = (from: Box, to: Box) => {
    const start = narrow ? [from.x + from.w / 2, from.y + from.h] : [from.x + from.w, from.y + from.h / 2];
    const end = narrow ? [to.x + to.w / 2, to.y - 2] : [to.x - 2, to.y + to.h / 2];
    const middle = narrow ? (start[1] + end[1]) / 2 : (start[0] + end[0]) / 2;
    return narrow
      ? `M${start.join(" ")}C${start[0]} ${middle} ${end[0]} ${middle} ${end.join(" ")}`
      : `M${start.join(" ")}C${middle} ${start[1]} ${middle} ${end[1]} ${end.join(" ")}`;
  };
  const frames = processIds.flatMap((who) => {
    const frame = frameOf(who);
    if (frame === null || (shared && who === "child")) return [];
    return [{ who, frame, box: placeOf(who) }];
  });
  const hex = (value: number) => `0x${value.toString(16).padStart(4, "0")}`;
  const request = operation === "write" ? `write ${writeValue || "?"}` : operation;
  const who = (name: MemoryProcessId) => name === "parent" ? t("부모", "Parent") : t("자식", "Child");
  const firstLeg = Math.min(1, progress * 2), secondLeg = Math.max(0, progress * 2 - 1);
  const permission = (name: MemoryProcessId) => {
    const entry = entries[name];
    if (!entry) return t("행 없음", "no row");
    if (!entry.present) return t("예약만 됨", "reserved only");
    return `${entry.readable ? "r" : "-"}${entry.writable ? "w" : "-"}${entry.executable ? "x" : "-"}${entry.cow ? " · COW" : ""}`;
  };
  const captions: Record<MemoryPrediction, string> = {
    mapped: t("그대로 접근", "Goes straight in"), "cow-copy": t("복사한 뒤 쓰기", "Copy, then write"), "demand-zero": t("0으로 새로 만듦", "New zero page"),
    "protection-fault": t("권한이 없어 멈춤", "No permission"), "segmentation-fault": t("매핑이 없어 멈춤", "Not mapped"),
  };
  const statusY = narrow ? 320 : 228;
  const cardTop = statusY + 40, cardGap = 8, columns = narrow ? 3 : 5, cardHeight = 82;
  const cardWidth = (width - 28 - cardGap * (columns - 1)) / columns;
  const height = cardTop + (narrow ? 2 * cardHeight + cardGap : cardHeight) + 12;
  const split = 0.5;
  const barY = cpu.y + cpu.h - 34;

  return <div className="translation-route memory-map" data-outcome={result?.prediction}>
    <svg ref={ref} className="memory-map-figure" viewBox={`0 0 ${width} ${height}`} height={height} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>{t("가상 주소에서 물리 프레임까지의 길", "The path from a virtual address to a physical frame")}</title>
      <desc id={`${id}-desc`}>{result
        ? t(`결과는 ${result.prediction}입니다.`, `The result is ${result.prediction}.`)
        : t("요청이 어디에서 끝날지 아래 다섯 그림 중 하나로 예측하세요.", "Predict where the request ends with one of the five drawings below.")}</desc>

      <path className="map-link" d={curve(cpu, tables[processId])} />
      {result && <path className="map-flow" d={curve(cpu, tables[processId])} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - firstLeg} />}
      {frames.map(({ frame }) => processIds.map((name) => frameOf(name) === frame
        && <path key={`${frame}-${name}`} className="map-link" data-dim={name !== processId} d={curve(tables[name], placeOf(name))} opacity={moved && name === processId ? secondLeg : 1} />))}
      {moved && !shared && frameOf(other) === previousFrame && <path className="map-old" d={curve(tables[processId], placeOf(other))} />}
      {result && !blocked && <path className="map-flow" d={curve(tables[processId], placeOf(processId))} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - secondLeg} />}

      <g className="map-cpu">
        <rect x={cpu.x} y={cpu.y} width={cpu.w} height={cpu.h} rx="10" />
        <text className="map-strong" x={cpu.x + 12} y={cpu.y + 26}>{address === null ? "—" : hex(address)}</text>
        <text x={narrow ? cpu.x + cpu.w - 12 : cpu.x + 12} y={cpu.y + (narrow ? 26 : 50)} textAnchor={narrow ? "end" : "start"}>{who(processId)} · {request}</text>
        <rect className="map-vpn" x={cpu.x + 12} y={barY} width={(cpu.w - 24) * split - 2} height="24" rx="4" />
        <rect className="map-offset" x={cpu.x + 12 + (cpu.w - 24) * split} y={barY} width={(cpu.w - 24) * (1 - split)} height="24" rx="4" />
        <text className="map-on-dark" x={cpu.x + 12 + (cpu.w - 24) * split / 2} y={barY + 17} textAnchor="middle">{t("페이지", "page")} {parts?.vpn ?? "—"}</text>
        <text className="map-offset-text" x={cpu.x + 12 + (cpu.w - 24) * (1 + split) / 2} y={barY + 17} textAnchor="middle">{t("위치", "offset")} {parts?.offset ?? "—"}</text>
      </g>

      {processIds.map((name) => {
        const box = tables[name];
        return <g key={name} className="map-table" data-active={name === processId}>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="10" />
          <text className="map-name" x={box.x + 12} y={box.y + 23}>{narrow ? who(name) : t(`${who(name)}의 페이지 표`, `${who(name)} page table`)}</text>
          <text className="map-code" x={box.x + 12} y={box.y + 45}>{t("페이지", "page")} {parts?.vpn ?? "—"} → {frameOf(name) === null ? "—" : `F${frameOf(name)}`}</text>
          <text className="map-code" x={box.x + 12} y={box.y + 65}>{permission(name)}</text>
        </g>;
      })}
      {settled && blocked && <path className="route-stop" transform={narrow ? `translate(${tables[processId].x + tables[processId].w / 2} ${tables[processId].y + tables[processId].h + 16})` : `translate(${tables[processId].x + tables[processId].w + 20} ${tables[processId].y + tables[processId].h / 2})`} d="M-12 -12l24 24m0 -24l-24 24" />}

      {frames.map(({ who: name, frame, box }) => <g key={frame} className="map-frame" data-new={moved && frame === result?.frame} opacity={moved && frame === result?.frame ? secondLeg : 1}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="8" />
        <text className="map-strong" x={box.x + 12} y={box.y + (narrow ? 25 : 29)}>F{frame}</text>
        <text className="map-code" x={box.x + box.w - 12} y={box.y + (narrow ? 25 : 29)} textAnchor="end">{t("값", "byte")} {valueIn(frame)}</text>
        <text x={box.x + 12} y={box.y + (narrow ? 46 : 54)}>{shared ? t("둘이 함께 씀", "used by both") : t(`${who(name)}만 씀`, `${who(name)} only`)}</text>
      </g>)}
      {frames.length === 0 && <text className="map-none" x={narrow ? width / 2 : width - 14 - frameWidth / 2} y={narrow ? 268 : 114} textAnchor="middle">{t("연결된 프레임 없음", "No frame mapped")}</text>}

      <text className="map-status" x="14" y={statusY}>
        {result
          ? blocked ? `${request} · ${t("접근 차단", "Blocked")}` : `${request} · ${moved ? `F${previousFrame} → ` : ""}F${result.frame} · PA ${hex(result.physicalAddress ?? 0)} · byte = ${result.value}`
          : `${request} · ${t("실행 전", "not run yet")}`}
      </text>
      <text className="map-question" x="14" y={cardTop - 10}>{t("이 요청은 어떻게 끝날까요?", "How will this request end?")}</text>
      {outcomes.map((outcome, index) => {
        const x = 14 + (index % columns) * (cardWidth + cardGap);
        const y = cardTop + Math.floor(index / columns) * (cardHeight + cardGap);
        const actual = settled && result?.prediction === outcome;
        return <g key={outcome} className="map-card ff-zone" data-spot={outcome} data-picked={prediction === outcome} data-actual={actual} onPointerUp={() => onPredict(outcome)}>
          <rect className="map-card-frame" x={x} y={y} width={cardWidth} height={cardHeight} rx="10" />
          <g transform={`translate(${x + cardWidth / 2} ${y + 34})`}>{glyphs[outcome]}</g>
          <text x={x + cardWidth / 2} y={y + 71} textAnchor="middle">{captions[outcome]}</text>
          {(prediction === outcome || actual) && <text className="map-tag" x={x + cardWidth - 7} y={y + 15} textAnchor="end">{actual ? t("실제", "actual") : t("예측", "guess")}</text>}
        </g>;
      })}
    </svg>
  </div>;
}
