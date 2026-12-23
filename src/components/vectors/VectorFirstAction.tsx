import { SignalReadout } from "../interactive/SignalReadout";
import { NumberExampleLink } from "../formula-explorers/NumberExample";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import { ChapterStartLink } from "../ChapterStartLink";

const endpoints = { "[6, 4]": [6, 4], "[3, 2]": [3, 2], "[5, 4]": [5, 4] } as const;
type Endpoint = keyof typeof endpoints;

function EndpointPlot({ prediction, checked }: { prediction: Endpoint | ""; checked: boolean }) {
  const { locale } = useLocale();
  const ko = locale === "ko";
  const endpoint = checked ? "[6, 4]" : prediction;
  const [x, y] = endpoints[endpoint || "[3, 2]"];
  const tipX = 28 + x * 25;
  const tipY = 124 - y * 25;
  const label = checked ? (ko ? "두 배" : "Doubled") : (ko ? "예측" : "Your pick");
  return (
    <svg className="endpoint-plot" viewBox="0 0 264 150" role="img"
      aria-label={`${ko ? "원점에서 [3, 2]까지" : "From the origin to [3, 2]"}${endpoint ? `. ${label} ${endpoint}` : ""}`}>
      <path d="M53 24V124 M78 24V124 M103 24V124 M128 24V124 M153 24V124 M178 24V124 M28 99H178 M28 74H178 M28 49H178 M28 24H178" stroke="var(--line)" />
      <path d="M28 12V124H196" stroke="var(--muted)" fill="none" />
      <text x="14" y="140">0</text><text x="98" y="142">3</text><text x="173" y="142">6</text>
      <text x="9" y="79">2</text><text x="9" y="29">4</text>
      {endpoint && <g stroke={checked ? "var(--accent)" : "var(--annotation)"} strokeWidth="3">
        <line x1="28" y1="124" x2={tipX} y2={tipY} strokeDasharray={checked ? undefined : "5 4"} />
        <circle cx={tipX} cy={tipY} r="6" fill="var(--paper)" />
      </g>}
      <path d="M28 124L103 74 M92 74L103 74L99 85" fill="none" stroke="var(--ink)" strokeWidth="3" />
      <text x="110" y="89">[3, 2]</text>
      {endpoint && <text x="189" y="34" fill={checked ? "var(--accent)" : "var(--annotation)"}>
        {label}<tspan x="189" dy="17">{endpoint}</tspan>
      </text>}
    </svg>
  );
}

/** A short introduction; it does not count toward chapter completion. */
export function VectorFirstAction() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [prediction, setPrediction] = useState<Endpoint | "">("");
  const [checked, setChecked] = useState(false);
  const choices = useRef<HTMLFieldSetElement>(null);
  const verdict = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // A native radio can be selected before React attaches its change handler.
    const selected = choices.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    const initial = (Object.keys(endpoints) as Endpoint[]).find(value => value === selected);
    if (initial) setPrediction(current => current || initial);
  }, []);
  useEffect(() => {
    // Removing the previous explanation can leave a retry just below the fold.
    // Reveal the result without moving keyboard focus away from the button.
    if (checked && verdict.current) {
      verdict.current.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [checked]);
  return <section className="vector-first-action" id="vector-first-action" aria-labelledby="vector-first-action-title">
    <h2 id="vector-first-action-title">{t("첫 조작 · [3, 2]를 두 배로", "First action · double [3, 2]")}</h2>
    <p>{t("오른쪽 3, 위로 2인 화살표에 2를 곱합니다. 끝 좌표부터 예측하세요.", "Multiply an arrow pointing 3 right and 2 up by 2. Predict its endpoint first.")}</p>
    <div className="vector-first-experiment">
      <EndpointPlot prediction={prediction} checked={checked} />
      <div>
        <fieldset ref={choices}><legend>{t("예상 끝 좌표를 골라 그림에서 확인하세요", "Choose an endpoint to preview it")}</legend>
          {(Object.keys(endpoints) as Endpoint[]).map(value => <label key={value}><input type="radio" name="first-vector-prediction" value={value} checked={prediction === value} onChange={() => { setPrediction(value); setChecked(false); }} />{value}</label>)}
        </fieldset>
        <button type="button" className="button button-primary" disabled={!prediction} onClick={() => setChecked(true)}>
          <span>{t("예측 확인", "Check prediction")}</span>
          <span className="prediction-pending">{t("선택했어요 · 그림 준비 중…", "Selected · loading plot…")}</span>
        </button>
      </div>
    </div>
    {prediction && <SignalReadout title={checked ? t("예측 → 실제 끝점", "Prediction → endpoint") : t("시작 벡터 → 예측", "Initial vector → prediction")}
      labels={["x →", "y ↑"]} reference={checked ? endpoints[prediction] : [3, 2]}
      values={checked ? [6, 4] : endpoints[prediction]} unit={6} />}
    {checked && <p ref={verdict} role="status" className="vector-verdict" data-correct={prediction === "[6, 4]"}>
      <strong>{prediction === "[6, 4]" ? t("맞았어요. ", "Correct. ")
        : prediction === "[5, 4]" ? t("[5, 4]는 두 좌표에 각각 2를 더한 결과예요. ", "[5, 4] adds 2 to each coordinate. ")
        : t("[3, 2]는 처음 화살표의 끝 좌표예요. ", "[3, 2] is the original endpoint. ")}</strong>
      {t("두 배로 늘리려면 오른쪽으로 3 × 2 = 6칸, 위로 2 × 2 = 4칸 이동해요. 끝은 [6, 4]이고 방향은 그대로예요.",
        "To double the arrow, move 3 × 2 = 6 steps right and 2 × 2 = 4 steps up. The endpoint is [6, 4] and the direction stays the same.")}
    </p>}
    {checked && <p className="vector-shape-bridge">{t(
      "화살표의 길이는 두 배가 됐지만 좌표는 여전히 두 개예요. 배열의 모양(shape)은 축마다 값이 몇 개인지 적은 거예요. [6, 4]는 축이 하나라 (2,), [[3, 2], [6, 4]]는 2행 2열이라 (2, 2)예요.",
      "The arrow is twice as long, but it still has two coordinates. An array’s shape gives the size of each axis. [6, 4] has one axis of length two, so its shape is (2,). Stack the arrows as rows in [[3, 2], [6, 4]] and the shape is (2, 2) for two rows and two columns.",
    )}</p>}
    <nav>
      <ChapterStartLink className="vector-required" href="#orientation">{t("첫 필수 실습 · 배열 구조 맞히기", "First required exercise · array shapes")} →</ChapterStartLink>
      <NumberExampleLink href="#vector-length" />
    </nav>
    <small>{t("이 첫 조작은 완료 조건이 아닙니다. 필수 경로는 배열 구조 → 축 조립 → 이해 확인입니다.", "This warm-up does not count toward completion. The required path is array shapes → axis assembly → concept check.")}</small>
  </section>;
}
