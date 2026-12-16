import { NumberExampleLink } from "../formula-explorers/NumberExample";
import { useState } from "react";
import { useLocale } from "../../features/localization/localization";

/** A short introduction; it does not count toward chapter completion. */
export function VectorFirstAction() {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [prediction, setPrediction] = useState("");
  const [checked, setChecked] = useState(false);
  return <section className="vector-first-action" id="vector-first-action" aria-labelledby="vector-first-action-title">
    <h2 id="vector-first-action-title">{t("첫 조작 · [3, 2]를 두 배로", "First action · double [3, 2]")}</h2>
    <p>{t("오른쪽 3, 위로 2인 화살표에 2를 곱합니다. 끝 좌표부터 예측하세요.", "Multiply an arrow pointing 3 right and 2 up by 2. Predict its endpoint first.")}</p>
    <fieldset><legend>{t("예상 끝 좌표", "Predicted endpoint")}</legend>
      {["[6, 4]", "[3, 2]", "[5, 4]"].map(value => <label key={value}><input type="radio" name="first-vector-prediction" value={value} checked={prediction === value} onChange={() => { setPrediction(value); setChecked(false); }} />{value}</label>)}
    </fieldset>
    <button type="button" className="button button-secondary" disabled={!prediction} onClick={() => setChecked(true)}>{t("예측 확인", "Check prediction")}</button>
    {checked && <p role="status">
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
    <nav><NumberExampleLink href="#vector-length" /><a href="#orientation">{t("첫 필수 실습 · 배열 구조 맞히기", "First required exercise · array shapes")}</a></nav>
    <small>{t("이 첫 조작은 완료 조건이 아닙니다. 필수 경로는 배열 구조 → 축 조립 → 이해 확인입니다.", "This warm-up does not count toward completion. The required path is array shapes → axis assembly → concept check.")}</small>
  </section>;
}
