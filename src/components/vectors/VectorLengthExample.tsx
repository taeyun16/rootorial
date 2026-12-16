import { useState } from "react";
import { vectorOperationTrace } from "../../features/learning/vector-operation";
import { useLocale } from "../../features/localization/localization";
import { NumberExample, NumberOptions } from "../formula-explorers/NumberExample";
import { MathFormula } from "../MathFormula";

const original = [3, 2] as const;
const factors = [1, 2, -1, 0].map(value => ({ value, label: String(value).replace("-", "−") }));
const square = (n: number) => n < 0 ? `(${n})²` : `${n}²`;

export function VectorLengthExample() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [factor, setFactor] = useState(1);
  const { result: [x, y], resultNorm } = vectorOperationTrace("scale", original, [0, 0], factor);
  const sum = x * x + y * y;
  const length = sum === 0 ? "0" : resultNorm?.toFixed(3);
  const point = `[${x}, ${y}]`;
  const direction = factor === 0
    ? t("끝이 원점에 있어요. 길이가 0인 영벡터는 방향이 없어요.", "The tip is at the origin. This zero vector has no direction.")
    : factor === -1
      ? t("왼쪽 3칸, 아래 2칸입니다. 길이는 같고 반대 방향을 가리켜요.", "Move 3 left and 2 down. The arrow has the same length and points in the opposite direction.")
      : factor === 2
        ? t("두 좌표가 모두 두 배가 되어 방향은 그대로이고 길이는 두 배예요.", "Doubling both coordinates gives twice the length in the same direction.")
        : t("처음 화살표예요. 2를 곱하면 길이와 방향은 어떻게 될까요?", "This is the original arrow. What will happen to its length and direction if you multiply by 2?");

  return <NumberExample
    question={t("두 좌표에 같은 수를 곱하면 무엇이 바뀔까요?", "What changes when you multiply both coordinates by the same number?")}
    lab="#orientation"
    practice={t(
      `지금 ${point}에는 숫자가 두 개 있습니다. 실습은 여섯 개로 시작합니다. (1, 6)과 (6, 1)을 번갈아 눌러 행과 열이 어떻게 바뀌는지 보세요.`,
      `Your vector ${point} has two numbers. The lab starts with six. Switch between (1, 6) and (6, 1) and compare the row and column counts.`,
    )}
    calculation={<>
      <p>{t("두 좌표에 각각 선택한 수를 곱합니다.", "Multiply each coordinate by the chosen number.")}</p>
      <code>[3, 2] × {factor < 0 ? `(${factor})` : factor} = {point}</code>
      <p>{factor === 0
        ? t("가로와 세로 모두 0칸이에요. 두 좌표를 제곱해 더한 값도 0입니다.", "There is no horizontal or vertical movement. Both squares are zero, so their sum is zero too.")
        : t("점선 두 개가 직각을 이룹니다. 피타고라스 정리에 따라 두 좌표를 각각 제곱해 더하면 화살표 길이의 제곱이 됩니다.",
        "The dashed lines meet at a right angle. By the Pythagorean theorem, the sum of their squares gives the squared length of the arrow.")}</p>
      <code>{square(x)} + {square(y)} = {sum}</code>
      <p>{t("√는 제곱근 기호예요. 자기 자신과 곱했을 때 위의 합이 되는 0 이상의 수가 길이(노름)입니다.",
        "√ means square root. The length, or norm, is the nonnegative number that gives this sum when multiplied by itself.")}</p>
      <MathFormula latex={`\\sqrt{${sum}} ${sum === 0 ? "=" : "\\approx"} ${length}`} />
      {sum !== 0 && <p>{t("≈는 두 값이 거의 같다는 뜻이에요. 여기서는 길이를 소수 셋째 자리까지 반올림했어요.", "≈ means approximately equal. The length is rounded here.")}</p>}
    </>}
  >
    <p>{t("검은 점은 출발점 [0, 0]입니다. 한 칸을 1로 세어 보세요.", "Start at the black dot [0, 0]. Each grid square is one unit wide and one unit tall.")}</p>
    <NumberOptions label={t("[3, 2]에 곱할 수", "Multiply [3, 2] by")} options={factors} selected={factor} onSelect={setFactor} />
    <svg className="vector-length-plot" viewBox="-4 -5.5 11 9.5" aria-hidden="true">
      <g transform="scale(1 -1)" fill="none">
        <path d="M-4 0H7 M0 -4V5.5" stroke="var(--quiet)" strokeWidth=".045" />
        {factor !== 0 && <>
          <path d={`M0 0 H${x} V${y}`} stroke="var(--terracotta)" strokeWidth=".07" strokeDasharray=".18 .12" />
          <line data-vector="" x1="0" y1="0" x2={x} y2={y} stroke="var(--forest)" strokeWidth=".13" />
          <path transform={`translate(${x} ${y}) rotate(${Math.atan2(y, x) * 180 / Math.PI})`}
            d="M0 0L-.55 .23V-.23Z" fill="var(--forest)" />
        </>}
        <circle r=".14" fill="var(--ink)" />
      </g>
      <text x={x} y={y < 0 ? -y + 1.1 : -y - .45} textAnchor={x > 0 ? "end" : "start"} fill="var(--forest)" fontSize=".68" fontWeight="700">{point}</text>
    </svg>
    <div role="status" aria-atomic="true">
      <strong>{point} · {t("길이", "Length")} {sum === 0 ? "=" : "≈"} {length}</strong>
      <p>{direction}</p>
      <p>{t("좌표는 여전히 두 개라서 배열 모양(shape)은 (2,)입니다.", "There are still two coordinates, so the array shape stays (2,).")}</p>
    </div>
  </NumberExample>;
}
