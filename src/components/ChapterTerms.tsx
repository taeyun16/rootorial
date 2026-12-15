import type { ChapterTerm } from "../data/chapterTerms";
import { useLocale } from "../features/localization/localization";
import "../styles/learning-path.css";

export function ChapterTerms({ terms }: { terms: readonly ChapterTerm[] }) {
  const { locale } = useLocale();
  return (
    <dl className="chapter-terms" aria-label={locale === "ko" ? "실습 용어" : "Exercise terms"}>
      {terms.map(({ label, english, definition }) => (
        <div key={english}>
          <dt>{label[locale]}{locale === "ko" && label.ko.toLowerCase() !== english.toLowerCase() && <span> ({english})</span>}</dt>
          <dd>{definition[locale]}</dd>
        </div>
      ))}
    </dl>
  );
}
