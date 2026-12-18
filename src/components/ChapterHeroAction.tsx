import type { ReactNode } from "react";
import { useChapterLocation } from "./ChapterSequenceNavigation";
import { ChapterStartLink } from "./ChapterStartLink";
import { useLocale } from "../features/localization/localization";
import { SystemExperiment } from "./primer/Systems";
import { TransformerExperiment } from "./primer/Transformer";
import "./chapter-example.css";

export function ChapterHeroAction({ href, children }: { href: string; children: ReactNode }) {
  const location = useChapterLocation();
  const ko = useLocale().locale === "ko";
  const slug = location?.chapterSlug;
  return (
    <>
      <ChapterStartLink href={href}>
        <span>{ko ? "실습 바로가기" : "Jump to lab"} ↓</span>
        <span className="sr-only">{children}</span>
      </ChapterStartLink>
      {slug &&
        (location.curriculumSlug === "transformer-from-zero" ? (
          <TransformerExperiment key={slug + ko} slug={slug} />
        ) : (
          <SystemExperiment key={slug + ko} slug={slug} />
        ))}
    </>
  );
}
