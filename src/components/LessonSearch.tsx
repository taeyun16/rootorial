import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useLocale } from "../features/localization/localization";

export function matchesLesson(query: string, terms: string[]) {
  const normalize = (text: string) => text.toLowerCase().normalize("NFKC").replace(/[\s-]/g, "");
  return normalize(terms.join(" ")).includes(normalize(query));
}

export function LessonSearch({
  value,
  onChange,
  controls,
  placeholder,
}: {
  value: string;
  onChange: (text: string) => void;
  controls: string;
  placeholder?: string;
}) {
  const ko = useLocale().locale === "ko";
  const label = placeholder ?? (ko ? "제목이나 개념으로 찾기" : "Search titles or concepts");
  return (
    <div className="lesson-search">
      <MagnifyingGlassIcon aria-hidden="true" size={21} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        aria-controls={controls}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {value && (
        <button
          type="button"
          aria-label={ko ? "검색어 지우기" : "Clear search"}
          onClick={(event) => {
            event.currentTarget.parentElement?.querySelector("input")?.focus();
            onChange("");
          }}
        >
          <XIcon aria-hidden="true" size={18} />
        </button>
      )}
    </div>
  );
}
