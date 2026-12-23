import type { ChapterAbbreviation } from "../data/chapterTerms";
import { useLocale } from "../features/localization/localization";

export function ChapterAbbreviations({ items }: { items: readonly ChapterAbbreviation[] }) {
  const { locale } = useLocale();
  if (!items.length) return null;
  return (
    <div className="chapter-abbreviations">
      <span>{locale === "ko" ? "이 장의 약어" : "ABBREVIATIONS IN THIS CHAPTER"}</span>
      <dl aria-label={locale === "ko" ? "이 장의 약어" : "Abbreviations in this chapter"}>
        {items.map((item) => (
          <div key={item.short}>
            <dt><abbr title={item.expansion}>{item.short}</abbr><small lang="en">{item.expansion}</small></dt>
            <dd>{item.meaning[locale]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
