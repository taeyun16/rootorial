import { Link } from "@tanstack/react-router";
import { createContext, useContext, type ReactNode } from "react";
import { getCurriculum } from "../data/curriculum";
import {
  navigationHasChapter,
  navigationHasCurriculum,
  type ChapterNavigationAccess,
} from "../features/chapters/chapter-navigation";
import { useLocale } from "../features/localization/localization";

const ChapterNavigationContext = createContext<ChapterNavigationAccess>({
  preview: false,
  curriculumSlugs: [],
  chapterIds: [],
});

type ChapterLocation = Readonly<{ curriculumSlug: string; chapterSlug: string }>;

const ChapterLocationContext = createContext<ChapterLocation | null>(null);

export function ChapterNavigationProvider({
  access,
  location,
  children,
}: {
  access: ChapterNavigationAccess;
  /** The chapter being rendered, so links inside the chapter body can resolve their neighbours. */
  location?: ChapterLocation;
  children: ReactNode;
}) {
  return (
    <ChapterNavigationContext.Provider value={access}>
      <ChapterLocationContext.Provider value={location ?? null}>
        {children}
      </ChapterLocationContext.Provider>
    </ChapterNavigationContext.Provider>
  );
}

export function useChapterLocation() {
  return useContext(ChapterLocationContext);
}

export function useChapterNavigationAccess() {
  return useContext(ChapterNavigationContext);
}

function previewHref(
  curriculumSlug: string,
  chapterSlug: string | null,
  english: boolean,
) {
  const chapterPath = chapterSlug ? `/chapters/${chapterSlug}` : "";
  return `/admin/preview/curricula/${curriculumSlug}${chapterPath}${english ? "?lang=en" : ""}`;
}

function Destination({
  curriculumSlug,
  chapterSlug,
  direction,
  label,
}: {
  curriculumSlug: string;
  chapterSlug: string | null;
  direction: "previous" | "next";
  label: string;
}) {
  const { locale } = useLocale();
  const access = useChapterNavigationAccess();
  const available = chapterSlug
    ? navigationHasChapter(access, curriculumSlug, chapterSlug)
    : navigationHasCurriculum(access, curriculumSlug);
  const content = direction === "previous" ? `← ${label}` : `${label} →`;

  if (!available) {
    return (
      <span className="continuous-chapter-nav-disabled" aria-disabled="true">
        {content}
        <small>{locale === "ko" ? "준비 중" : "Coming soon"}</small>
      </span>
    );
  }

  if (access.preview) {
    return (
      <a href={previewHref(curriculumSlug, chapterSlug, locale === "en")}>
        {content}
      </a>
    );
  }

  return chapterSlug ? (
    <Link
      to="/curricula/$curriculumSlug/chapters/$chapterSlug"
      params={{ curriculumSlug, chapterSlug }}
      search={locale === "en" ? { lang: "en" } : {}}
    >
      {content}
    </Link>
  ) : (
    <Link
      to="/curricula/$curriculumSlug"
      params={{ curriculumSlug }}
      search={locale === "en" ? { lang: "en" } : {}}
    >
      {content}
    </Link>
  );
}

export function ChapterSequenceNavigation({
  curriculumSlug,
  chapterSlug,
}: {
  curriculumSlug: string;
  chapterSlug: string;
}) {
  const { locale } = useLocale();
  const access = useChapterNavigationAccess();
  const curriculum = getCurriculum(curriculumSlug);
  if (!curriculum) return null;
  const chapters = curriculum.chapters[locale];
  const index = chapters.findIndex((chapter) => chapter.slug === chapterSlug);
  if (index < 0) return null;

  const previous = chapters[index - 1];
  const next = chapters[index + 1];
  const prerequisite = curriculum.recommendedPrerequisite
    ? getCurriculum(curriculum.recommendedPrerequisite.curriculumSlug)
    : undefined;
  const continuation = curriculum.recommendedContinuation
    ? getCurriculum(curriculum.recommendedContinuation.curriculumSlug)
    : undefined;

  const hasContinuation = continuation?.chapters[locale].some(chapter =>
    navigationHasChapter(access, continuation.slug, chapter.slug));
  return (
    <div className="continuous-chapter-nav-shell">
      <nav
        className="chapter-bottom-nav continuous-chapter-nav"
        aria-label={locale === "ko" ? "연속 커리큘럼 이동" : "Continuous curriculum navigation"}
      >
        {previous ? (
          <Destination
            curriculumSlug={curriculumSlug}
            chapterSlug={previous.slug}
            direction="previous"
            label={`${locale === "ko" ? "이전" : "Previous"}: ${previous.title}`}
          />
        ) : prerequisite ? (
          <Destination
            curriculumSlug={prerequisite.slug}
            chapterSlug={null}
            direction="previous"
            label={`${locale === "ko" ? "선수 과정" : "Prerequisite"}: ${prerequisite.title[locale]}`}
          />
        ) : (
          <Destination
            curriculumSlug={curriculumSlug}
            chapterSlug={null}
            direction="previous"
            label={locale === "ko" ? "커리큘럼" : "Curriculum"}
          />
        )}

        {next ? (
          <Destination
            curriculumSlug={curriculumSlug}
            chapterSlug={next.slug}
            direction="next"
            label={`${locale === "ko" ? "다음" : "Next"}: ${next.title}`}
          />
        ) : continuation && hasContinuation ? (
          <Destination
            curriculumSlug={continuation.slug}
            chapterSlug={null}
            direction="next"
            label={`${locale === "ko" ? "다음 과정" : "Next curriculum"}: ${continuation.title[locale]}`}
          />
        ) : (
          <Destination
            curriculumSlug={curriculumSlug}
            chapterSlug={null}
            direction="next"
            label={locale === "ko" ? "커리큘럼으로" : "Back to curriculum"}
          />
        )}
      </nav>
    </div>
  );
}

/**
 * The "review the previous chapter" link shown inside a chapter's prerequisite note.
 * Like the bottom navigation, it follows publication state: a link when the destination
 * is available to this reader, nothing otherwise. Chapters never hardcode this link.
 */
export function PreviousChapterLink() {
  const { locale } = useLocale();
  const access = useChapterNavigationAccess();
  const location = useContext(ChapterLocationContext);
  if (!location) return null;
  const curriculum = getCurriculum(location.curriculumSlug);
  if (!curriculum) return null;
  const chapters = curriculum.chapters[locale];
  const index = chapters.findIndex((chapter) => chapter.slug === location.chapterSlug);
  if (index < 0) return null;

  const previous = chapters[index - 1];
  const prerequisite = !previous && curriculum.recommendedPrerequisite
    ? getCurriculum(curriculum.recommendedPrerequisite.curriculumSlug)
    : undefined;
  const target = previous
    ? { curriculumSlug: location.curriculumSlug, chapterSlug: previous.slug as string | null, title: previous.title }
    : prerequisite
      ? { curriculumSlug: prerequisite.slug, chapterSlug: null, title: prerequisite.title[locale] }
      : null;
  if (!target) return null;

  const available = target.chapterSlug
    ? navigationHasChapter(access, target.curriculumSlug, target.chapterSlug)
    : navigationHasCurriculum(access, target.curriculumSlug);
  if (!available) return null;

  const label = previous
    ? `${locale === "ko" ? "이전 챕터 다시 보기" : "Review the previous chapter"}: ${target.title} →`
    : `${locale === "ko" ? "선수 과정 다시 보기" : "Review the prerequisite curriculum"}: ${target.title} →`;

  if (access.preview) {
    return (
      <a className="previous-chapter-link" href={previewHref(target.curriculumSlug, target.chapterSlug, locale === "en")}>
        {label}
      </a>
    );
  }
  return target.chapterSlug ? (
    <Link
      className="previous-chapter-link"
      to="/curricula/$curriculumSlug/chapters/$chapterSlug"
      params={{ curriculumSlug: target.curriculumSlug, chapterSlug: target.chapterSlug }}
      search={locale === "en" ? { lang: "en" } : {}}
    >
      {label}
    </Link>
  ) : (
    <Link
      className="previous-chapter-link"
      to="/curricula/$curriculumSlug"
      params={{ curriculumSlug: target.curriculumSlug }}
      search={locale === "en" ? { lang: "en" } : {}}
    >
      {label}
    </Link>
  );
}
