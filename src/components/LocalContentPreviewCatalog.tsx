import { useState } from "react";
import { LessonSearch, matchesLesson } from "./LessonSearch";
import { CourseArtwork } from "./CourseArtwork";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { PageMetadataSync } from "./PageMetadataSync";
import { PublicationPreviewBanner } from "./PublicationPreview";
import { useLocale } from "../features/localization/localization";
import type { buildLocalContentPreviewCatalog } from "../features/publication/local-content-preview";

type Catalog = ReturnType<typeof buildLocalContentPreviewCatalog> & { accessMode: "local-development" | "admin" };

function previewHref(curriculumSlug: string, chapterSlug?: string, english = false) {
  const chapterPath = chapterSlug ? `/chapters/${chapterSlug}` : "";
  return `/admin/preview/curricula/${curriculumSlug}${chapterPath}${english ? "?lang=en" : ""}`;
}

export function LocalContentPreviewCatalog({ catalog }: { catalog: Catalog }) {
  const { locale } = useLocale();
  const local = catalog.accessMode === "local-development";
  const isKo = locale === "ko";
  const [query,setQuery] = useState("");
  const filtered = catalog.curricula.map(course => ({
    ...course,
    matches: course.chapters.filter(chapter => matchesLesson(query, [course.title.ko, course.title.en, chapter.title.ko, chapter.title.en, chapter.slug])),
  })).filter(course => !query.trim() || course.matches.length);
  const t = (ko: string, en: string) => isKo ? ko : en;

  return (
    <>
      <PageMetadataSync
        metadata={{
          ko: {
            title: "전체 커리큘럼 미리보기 · Rootorial",
            description: "Rootorial의 구현 및 계획 커리큘럼을 검수합니다.",
          },
          en: {
            title: "Curriculum preview · Rootorial",
            description: "Review implemented and planned Rootorial curricula.",
          },
        }}
      />
      <PublicationPreviewBanner
        title={t("전체 커리큘럼 감사", "All-curriculum audit")}
        localDevelopment={local}
      />
      <main className="local-preview-index">
        <header className="local-preview-index-header">
          <div>
            <p className="eyebrow">{local ? "LOCAL PRACTICE" : "ADMIN PREVIEW · READ ONLY"}</p>
            <h1>{t("전체 학습 과정", "All learning paths")}</h1>
            <p>
              {t(
                "여기서는 구현된 장을 미리 볼 수 있습니다. 미리보기 가능 여부와 실제 공개 상태는 다릅니다. 계획 중인 장은 열리지 않습니다.",
                "You can preview implemented chapters here, including unpublished lessons. Planned chapters cannot be opened yet.",
              )}
            </p>
          </div>
          <LanguageSwitcher />
        </header>

        <section className="local-preview-summary" aria-label={t("감사 요약", "Audit summary")}>
          <article><strong>{catalog.curricula.length}</strong><span>{t("커리큘럼", "curricula")}</span></article>
          <article><strong>{catalog.implementedChapters}</strong><span>{t("구현된 장", "implemented chapters")}</span></article>
          <article><strong>{catalog.plannedChapters}</strong><span>{t("계획 중인 장", "planned chapters")}</span></article>
        </section>

        <div className="preview-tools">
          <LessonSearch value={query} onChange={setQuery} controls="preview-courses" placeholder={t("과정명이나 장 제목으로 찾기", "Search course and chapter titles")} />
          <span role="status">{query.trim() && t(`검색 결과 ${filtered.reduce((n, item) => n + item.matches.length, 0)}장`, `${filtered.reduce((n, item) => n + item.matches.length, 0)} chapters found`)}</span>
          <nav aria-label={t("과정 선택","Jump to course")}>
            {filtered.map(item=><a key={item.slug} href={`#preview-${item.slug}`}>{item.title[locale]}</a>)}
          </nav>
        </div>
        <section id="preview-courses" className="local-preview-curricula" aria-label={t("전체 커리큘럼", "All curricula")}>
          {filtered.map((curriculum) => {
            const implementedCount = curriculum.chapters.filter((chapter) => chapter.previewReady).length;
            return (
              <article className="local-preview-curriculum" id={`preview-${curriculum.slug}`} key={curriculum.slug}>
                <header>
                  <CourseArtwork slug={curriculum.slug} />
                  <div>
                    <span className={`local-preview-state is-${curriculum.status}`}>
                      {implementedCount === 0 ? t("계획", "Planned")
                        : implementedCount === curriculum.chapters.length ? t("전체 미리보기", "Full preview") : t("일부 미리보기", "Partial preview")}
                    </span>
                    <h2>{curriculum.title[locale]}</h2>
                    <p>{curriculum.summary[locale]}</p>
                  </div>
                  <div className="local-preview-curriculum-actions">
                    <span>{implementedCount}/{curriculum.chapters.length} {t("장 구현", "implemented")}</span>
                    {curriculum.previewReady && implementedCount > 0 ? (
                      <a href={previewHref(curriculum.slug, undefined, !isKo)}>
                        {t("커리큘럼 개요 열기", "Open curriculum overview")} <span aria-hidden="true">→</span>
                      </a>
                    ) : null}
                  </div>
                </header>
                <ol className="local-preview-chapters">
                  {curriculum.matches.map((chapter) => (
                    <li className={chapter.previewReady ? "is-ready" : "is-planned"} key={chapter.slug}>
                      <span className="local-preview-chapter-number">{String(chapter.number).padStart(2, "0")}</span>
                      <div><strong>{chapter.title[locale]}</strong><code>{chapter.slug}</code></div>
                      {chapter.previewReady ? (
                        <a href={previewHref(curriculum.slug, chapter.slug, !isKo)}>
                          {t("미리보기", "Preview")} <span aria-hidden="true">↗</span>
                        </a>
                      ) : (
                        <span className="local-preview-planned-label" aria-disabled="true">
                          {t("렌더러 계획 중", "Renderer planned")}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </article>
            );
          })}
        </section>
      </main>
    </>
  );
}
