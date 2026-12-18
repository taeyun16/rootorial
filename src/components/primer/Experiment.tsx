import { useId, type ReactNode } from "react";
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
}: {
  question: string;
  action: string;
  children: ReactNode;
  controls?: ReactNode;
  result: ReactNode;
  explanation: ReactNode;
  kind: string;
}) {
  const t = useText();
  const heading = useId();
  return (
    <section className="chapter-example" data-example={kind} aria-labelledby={heading}>
      <div className="primer-instruction">
        <h2 id={heading}>{question}</h2>
        <p>{action}</p>
      </div>
      <div className="primer-surface">
        <div className="primer-model">{children}</div>
        {controls && <div className="primer-controls">{controls}</div>}
      </div>
      <div className="primer-reading" role="status" aria-atomic="true">
        <span>{t("지금 보이는 결과", "What changed")}</span>
        <b>{result}</b>
        <p>{explanation}</p>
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
