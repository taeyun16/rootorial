import { useId, type ReactNode } from "react";
import { useLocale } from "../../features/localization/localization";
import { ChapterStartLink } from "../ChapterStartLink";
import "./number-example.css";

export function NumberExampleLink({ href }: { href: string }) {
  const { locale } = useLocale();
  return (
    <ChapterStartLink href={href} className="number-example-link">
      {locale === "ko" ? "수식 전에 숫자부터 바꿔 보기 ↓" : "Try the numbers before the formula ↓"}
    </ChapterStartLink>
  );
}

type ExampleProps = {
  question: string;
  children: ReactNode;
  calculation: ReactNode;
  lab: string;
  practice: string;
};

export function NumberExample({ question, children, calculation, lab, practice }: ExampleProps) {
  const { locale } = useLocale();
  const practiceId = useId();
  const ko = locale === "ko";
  return (
    <aside className="number-example" aria-label={question}>
      <small>{ko ? "숫자 실험 · 채점 없음" : "Try the numbers · ungraded"}</small>
      <h3>{question}</h3>
      {children}
      <details>
        <summary>{ko ? "선택한 숫자로 수식 읽기" : "Read the formula with these numbers"}</summary>
        {calculation}
      </details>
      <div className="number-example-practice">
        <strong>{ko ? "실습에서 확인할 것" : "What to check in the lab"}</strong>
        <p id={practiceId}>{practice}</p>
        <ChapterStartLink href={lab} className="number-example-link" descriptionId={practiceId}>
          {ko ? "필수 실습으로 이동 →" : "Go to the required lab →"}
        </ChapterStartLink>
      </div>
    </aside>
  );
}

export function NumberOptions({ label, options, selected, onSelect }: {
  label: string;
  options: readonly { value: number; label: string }[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div>
        {options.map(option => (
          <button key={option.value} type="button" aria-pressed={selected === option.value}
            onClick={() => onSelect(option.value)}>{option.label}</button>
        ))}
      </div>
    </fieldset>
  );
}
