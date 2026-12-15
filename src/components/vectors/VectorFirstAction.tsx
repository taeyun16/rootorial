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
    {checked && <p role="status">{t("예측", "Prediction")}: {prediction} · {t("실제", "Actual")}: [6, 4]. {t("좌표마다 2를 곱해 크기는 두 배, 방향은 같습니다.", "Each coordinate doubles: twice the magnitude, same direction.")}</p>}
    {checked && <p className="vector-shape-bridge">{t(
      "숫자가 두 개여도 [6, 4]는 한 줄이라 축이 하나예요. 배열의 모양은 (2,)입니다. 원래 벡터와 새 벡터를 행으로 쌓은 [[3, 2], [6, 4]]는 2행 2열이라 모양이 (2, 2)예요.",
      "The two numbers in [6, 4] lie along one axis. Its shape is (2,). Stack the original and new vectors as rows in [[3, 2], [6, 4]]. Now there are two rows and two columns, so the shape is (2, 2).",
    )}</p>}
    <nav><a href="#basics">{t("숫자를 바꿔 더 실험하기", "Experiment with other values")}</a><a href="#orientation">{t("첫 필수 실습 · 배열 구조 맞히기", "First required exercise · array shapes")}</a></nav>
    <small>{t("이 첫 조작은 완료 조건이 아닙니다. 필수 경로는 배열 구조 → 축 조립 → 이해 확인입니다.", "This warm-up does not count toward completion. The required path is array shapes → axis assembly → concept check.")}</small>
  </section>;
}
