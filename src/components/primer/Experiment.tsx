import { useId, useState, type ReactNode } from "react";
import { useLocale } from "../../features/localization/localization";

export function useText() {
  const { locale } = useLocale();
  return (ko: string, en: string) => (locale === "ko" ? ko : en);
}

export function Experiment({
  question,
  action,
  children,
  controls,
  result,
  explanation,
  kind,
  challenge,
}: {
  question: string;
  action: string;
  children: ReactNode;
  controls?: ReactNode;
  result: string;
  challenge: { goal: string; reached: boolean; show: () => void; reset: () => void };
  explanation: ReactNode;
  kind: string;
}) {
  const t = useText();
  const heading = useId();
  const [start] = useState(result);
  const changed = start !== result;
  const { goal, reached, show, reset } = challenge;
  return (
    <section className="chapter-example" data-example={kind} data-reached={reached} aria-labelledby={heading}>
      <div className="primer-instruction">
        <div className="primer-caption">{t("첫 실험", "Try it")}<span>{t("자유롭게 바꿔 보세요", "Explore freely")}</span></div>
        <h2 id={heading}>{question}</h2>
        <p>{action}</p>
      </div>
      <div className="primer-surface">
        <div className="primer-model">{children}</div>
        {controls && <div className="primer-controls">{controls}</div>}
      </div>
      <div className="primer-reading" role="status" aria-atomic="true">
        <span>{reached ? t("✓ 목표에 도달했어요", "✓ Target reached")
          : changed ? t("달라진 결과", "New result") : t("지금 보이는 결과", "Current result")}</span>
        <div className="primer-values">
          {changed && <><del><span className="sr-only">{t("처음 값", "Initial value")} </span>{start}</del><i aria-hidden="true">→</i></>}
          <b>{result}</b>
        </div>
        <p>{explanation}</p>
      </div>
      <div className="primer-challenge">
        <span aria-hidden="true">{reached ? "✓" : "◎"}</span>
        <div><small>{t("도전 목표", "Try to reach")}</small><strong>{goal}</strong></div>
        <button type="button" onClick={reached ? reset : show}>
          {reached ? t("처음 값으로", "Restore start") : t("예시 적용", "Show example")}
        </button>
      </div>
    </section>
  );
}

export function Scale({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  format = String,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <label className="primer-scale">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
      <b>{format(value)}</b>
    </label>
  );
}

export function Switch({
  active,
  onChange,
  children,
}: {
  active: boolean;
  onChange: (active: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="primer-switch">
      <input type="checkbox" checked={active} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span aria-hidden="true" />
      {children}
    </label>
  );
}
