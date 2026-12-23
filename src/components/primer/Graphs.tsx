import { useState, type PointerEvent } from "react";
import { Experiment, Scale, useText } from "./Experiment";

export function GraphExperiment({ vector }: { vector: boolean }) {
  const t = useText();
  const [value, setValue] = useState(1);
  const lo = vector ? 0.5 : 0;
  const hi = vector ? 3 : 6;
  const x = vector ? 40 + value * 100 : 40 + value * 50;
  const y = vector ? 202 - 50 * value : 202 - 18 * (value - 3) ** 2;
  function move(event: PointerEvent<SVGSVGElement>) {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const next = (point.x - 40) / (vector ? 100 : 50);
    setValue(Math.max(lo, Math.min(hi, Math.round(next * 2) / 2)));
  }
  const result = vector ? `[${value * 2}, ${value}]` : `(${value} − 3)² = ${(value - 3) ** 2}`;
  return (
    <Experiment
      kind={vector ? "vector" : "loss"}
      challenge={{
        goal: vector ? t("끝점을 [4, 2]에 놓기", "Reach [4, 2]") : t("손실을 0으로 만들기", "Bring loss to zero"),
        reached: value === (vector ? 2 : 3),
        show: () => setValue(vector ? 2 : 3),
        reset: () => setValue(1),
      }}
      question={
        vector
          ? t("방향은 그대로, 길이만 바꾸려면?", "Can you stretch an arrow without turning it?")
          : t("목표값 3에 가장 가까운 곳은?", "Where is the error smallest?")
      }
      action={
        vector
          ? t(
              "보라색 점을 오른쪽으로 끌어 보세요. 두 좌표가 함께 변해요.",
              "Drag the purple dot to the right. Watch both coordinates change.",
            )
          : t(
              "곡선 위의 점을 좌우로 옮겨 보세요. 점이 낮을수록 오차가 작아요.",
              "Move the dot left or right. The lower it sits, the smaller the error.",
            )
      }
      controls={
        <Scale
          label={vector ? t("배율", "Scale") : t("예측값", "Prediction")}
          min={lo}
          max={hi}
          step={0.5}
          value={value}
          onChange={setValue}
          format={(n) => (vector ? "× " + n : String(n))}
        />
      }
      result={result}
      explanation={
        vector
          ? t(
              `오른쪽으로 ${2 * value}칸, 위로 ${value}칸이에요. 옆으로 간 거리는 여전히 위로 간 거리의 두 배예요.`,
              `Move ${value * 2} right and ${value} up. The horizontal distance is still twice the vertical distance.`,
            )
          : value === 3
            ? t("예측값과 목표값이 같아서 손실이 0이에요.", "Prediction and target match, so the loss is zero.")
            : t(
                `목표에서 ${Math.abs(3 - value)}만큼 떨어졌어요. 이 거리를 두 번 곱한 값이 여기서 쓰는 손실이에요.`,
                `The distance to the target is ${Math.abs(3 - value)}. Here the loss is that distance squared.`,
              )
      }
    >
      <svg
        className="primer-graph"
        role="img"
        aria-label={result}
        viewBox="0 0 380 242"
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
        }}
      >
        <title>{result}</title>
        {[0, 1, 2, 3, 4, 5, 6].map((n) => (
          <g key={n}>
            <path d={`M${40 + 50 * n} 24V202`} stroke="#dadfee" />
            <text x={40 + n * 50} y="226">
              {n}
            </text>
          </g>
        ))}
        {[1, 2, 3].map((n) => (
          <g key={n}>
            <path d={`M40 ${202 - n * (vector ? 50 : 54)}H350`} stroke="#dadfee" />
            <text x="20" y={207 - n * (vector ? 50 : 54)}>
              {vector ? n : n * 3}
            </text>
          </g>
        ))}
        <path d="M40 18V202H356" stroke="#818ba1" strokeWidth="1.5" fill="none" />
        {vector ? (
          <>
            <path d="M40 202L340 52" stroke="#a49ae1" strokeWidth="2" strokeDasharray="4 6" />
            <path d={`M40 ${y}H${x}V202`} stroke="#695bb8" strokeDasharray="4 4" fill="none" />
            <path d={`M40 202L${x} ${y}`} stroke="#5946ca" strokeWidth="4" />
            <path
              d="M-23 -9L-5 0L-23 9"
              stroke="#5946ca"
              strokeWidth="4"
              strokeLinejoin="round"
              transform={`translate(${x} ${y}) rotate(-26.565)`}
              fill="none"
            />
            <circle cx="40" cy="202" r="4" fill="#222c42" />
          </>
        ) : (
          <>
            <path d="M40 40 Q190 364 340 40" stroke="#6451ce" strokeWidth="4" fill="none" />
            <path d={`M40 ${y}H${x}V202`} stroke="#695bb8" strokeDasharray="4 4" fill="none" />
            <path d="M190 24V202" stroke="#13856e" strokeDasharray="5 5" strokeWidth="2" />
            <text x="190" y="18" fill="#086249">
              {t("목표 3", "Target 3")}
            </text>
          </>
        )}
        <g transform={`translate(${x} ${y})`}>
          <circle r="19" fill="#6049e3" fillOpacity=".16" />
          <circle r="9" stroke="white" strokeWidth="3" fill="#5e46db" />
        </g>
        <g transform={`translate(${Math.min(327, Math.max(74, x))} ${y - 28})`}>
          <rect x="-43" y="-12" width="86" height="26" rx="7" fill="#4934af" />
          <text y="6" fill="white">
            {vector ? result : (value - 3) ** 2}
          </text>
        </g>
      </svg>
    </Experiment>
  );
}
