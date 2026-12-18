import { CourseArtwork } from "./CourseArtwork";
import { ArrowUpRightIcon, ArrowDownIcon, GraphIcon, TerminalWindowIcon, CubeIcon, PlayIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useLocale } from "../features/localization/localization";
import { AuthControls } from "./AuthControls";
import { ConceptLearningStage } from "./ConceptLearningStage";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useProgress } from "./ProgressProvider";
import { RootorialMark } from "./RootorialMark";
import { PublicLearningProof } from "./PublicLearningProof";
import { PUBLIC_SOCIAL_PROOF_MINIMUM, type PublicPlatformReach } from "../features/learning-analytics/learning-analytics";
import type { PublicPublicationCatalog } from "../features/publication/publication";

const socialLinks = [
  {
    label: "X",
    handle: "@taeyun16_",
    href: "https://x.com/taeyun16_",
    icon: "x",
  },
  {
    label: "GitHub",
    handle: "@taeyun16",
    href: "https://github.com/taeyun16",
    icon: "github",
  },
  {
    label: "LinkedIn",
    handle: "taeyun16",
    href: "https://www.linkedin.com/in/taeyun16/",
    icon: "linkedin",
  },
] as const;

const copy = {
  ko: {
    home: "Rootorial 홈",
    nav: "커리큘럼 탐색",
    method: "학습 방식",
    eyebrow: "직접 해보는 기술 교과서",
    summary: "벡터의 방향부터 Linux의 명령어까지, 그림을 움직이고 코드를 실행하며 원리를 익혀 보세요.",
    preview: "60초 학습 미리보기",
    previewHint: "흰 점을 초록색 원 위로 옮겨 화살표 길이를 1로 맞춰 보세요.",
    nextVector: "첫 챕터에서 벡터를 두 배로 늘려 보기",
    start: "첫 챕터 바로 시작",
    explore: "커리큘럼 살펴보기",
    continue: "학습 이어가기",
    social: "Taeyun Jang의 소셜 계정",
    madeBy: "만든 사람",
    opensNewTab: "새 탭에서 열기",
    mapCaption: "FIRST PRINCIPLES · INDEPENDENT LEARNING PATHS",
    catalog: "CURRICULUM CATALOG",
    catalogTitle: "무엇을 바닥부터 이해하고 싶나요?",
    catalogSummary: "관심 있는 주제를 고르세요. 각 과정의 첫 장에서 바로 실습할 수 있어요.",
    available: "학습 가능",
    building: "제작 중",
    planned: "준비 중",
    experiment: "실험 가능",
    chapters: "개 챕터",
    open: "커리큘럼 보기",
    roadmap: "NEXT ON THE ROADMAP",
    roadmapTitle: "다음으로 준비하고 있어요",
    roadmapSummary: "Rootorial의 다음 학습 여정입니다. 공개 전까지 각 커리큘럼의 기초 구조와 실습을 차례로 다듬습니다.",
    philosophy: "ROOTORIAL METHOD",
    philosophyTitle: "그림에서 시작해 직접 확인하는 세 단계",
    principles: [
      ["그림 움직이기", "점을 옮기거나 값을 바꿔 보고, 다음에 무엇이 달라질지 예상해 보세요."],
      ["결과 비교하기", "코드나 명령어를 실행해 예상과 실제 결과가 어디서 달라지는지 확인하세요."],
      ["다시 적용하기", "조건이 달라진 문제를 풀면서 같은 원리가 어떻게 쓰이는지 살펴보세요."],
    ],
    follow: "FOLLOW THE WORK",
    followTitle: "배운 것을 만들고,\n만든 것을 다시 나눕니다.",
    followSummary: "새로운 커리큘럼과 실험 기록은 X, GitHub와 LinkedIn에 가장 먼저 공개합니다.",
  },
  en: {
    home: "Rootorial home",
    nav: "Explore curricula",
    method: "Learning method",
    eyebrow: "INTERACTIVE TEXTBOOK",
    summary: "Move a vector or run a Linux command. See what changes.",
    preview: "Try a 60-second lesson",
    previewHint: "Drag the dot to the green circle to make the arrow one unit long.",
    nextVector: "Double a vector in chapter one",
    start: "Start the first chapter",
    explore: "Explore curricula",
    continue: "Continue learning",
    social: "Taeyun Jang's social accounts",
    madeBy: "Created by",
    opensNewTab: "opens in a new tab",
    mapCaption: "FIRST PRINCIPLES · INDEPENDENT LEARNING PATHS",
    catalog: "CURRICULUM CATALOG",
    catalogTitle: "What do you want to understand from zero?",
    catalogSummary: "Pick a subject and try the first exercise in chapter one.",
    available: "Available",
    building: "In progress",
    planned: "Planned",
    experiment: "Experiment ready",
    chapters: "chapters",
    open: "View curriculum",
    roadmap: "NEXT ON THE ROADMAP",
    roadmapTitle: "What we're preparing next",
    roadmapSummary: "These are the next Rootorial learning journeys. Before launch, we shape each path's foundations and hands-on practice in sequence.",
    philosophy: "ROOTORIAL METHOD",
    philosophyTitle: "Three steps from a picture to a working example",
    principles: [
      ["Intuition first", "See the direction of change through diagrams and direct manipulation."],
      ["Run it yourself", "Change code and experiments, then compare predictions with results."],
      ["Connect the system", "Trace the role each concept plays in the complete structure."],
    ],
    follow: "FOLLOW THE WORK",
    followTitle: "Learn it, build it,\nthen share it forward.",
    followSummary: "New curricula and experiments are shared first on X, GitHub, and LinkedIn.",
  },
} as const;

function SocialMark({ icon }: { icon: (typeof socialLinks)[number]["icon"] }) {
  if (icon === "linkedin") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V8.98h3.41v1.57h.05c.47-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.29ZM5.32 7.41a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13Zm1.78 13.04H3.54V8.98H7.1v11.47Z" />
      </svg>
    );
  }

  if (icon === "github") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.4c.58.1.79-.25.79-.56v-2.02c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.97.1-.75.4-1.27.74-1.56-2.57-.3-5.27-1.29-5.27-5.69 0-1.26.45-2.29 1.2-3.1-.12-.3-.52-1.47.11-3.06 0 0 .98-.31 3.16 1.18a10.96 10.96 0 0 1 5.76 0c2.18-1.49 3.16-1.18 3.16-1.18.63 1.59.23 2.77.11 3.06.74.81 1.2 1.84 1.2 3.1 0 4.42-2.71 5.39-5.29 5.68.42.36.79 1.06.79 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M18.9 2h3.68l-8.04 9.19L24 22h-7.4l-5.8-7.58L4.18 22H.5l8.58-9.81L0 2h7.59l5.24 6.93L18.9 2Zm-1.29 18.1h2.04L6.48 3.8H4.29l13.32 16.3Z" />
    </svg>
  );
}

function SocialLink({
  link,
  opensNewTab,
  compact = false,
}: {
  link: (typeof socialLinks)[number];
  opensNewTab: string;
  compact?: boolean;
}) {
  return (
    <a
      className={compact ? "social-link social-link-compact" : "social-link"}
      href={link.href}
      target="_blank"
      rel="me noreferrer"
      aria-label={`${link.label} ${link.handle} · ${opensNewTab}`}
    >
      <SocialMark icon={link.icon} />
      {compact ? <span className="sr-only">{link.label} {link.handle}</span> : (
        <span><strong>{link.label}</strong><small>{link.handle}</small></span>
      )}
      <span className={compact ? "sr-only" : "social-link-arrow"} aria-hidden="true">↗</span>
    </a>
  );
}

export function PlatformHome({
  reach,
  catalog,
}: {
  reach: PublicPlatformReach;
  catalog: PublicPublicationCatalog;
}) {
  const { locale } = useLocale();
  const { completed } = useProgress();
  const c = copy[locale];
  const [previewActivationId, setPreviewActivationId] = useState(0);
  const availableCurricula = catalog.curricula.filter(
    ({ publication }) =>
      publication.effectivePublicationStatus === "published" &&
      publication.contentReady,
  );
  const roadmapCurricula = catalog.curricula.filter(
    ({ publication }) =>
      publication.effectivePublicationStatus !== "published" ||
      !publication.contentReady,
  );
  const featured =
    availableCurricula.find(
      ({ curriculum }) => curriculum.slug === "transformer-from-zero",
    ) ?? availableCurricula[0];
  const firstAvailableChapter = featured?.chapters.find(
    ({ publication }) =>
      publication.effectivePublicationStatus === "published" &&
      publication.contentReady,
  );
  const vectorLesson = featured?.curriculum.slug === "transformer-from-zero" &&
    featured.chapters.find(({ chapter, publication }) => chapter.slug === "vectors" &&
      publication.effectivePublicationStatus === "published" && publication.contentReady);
  const continueCurriculum = availableCurricula
    .map((item) => ({
      item,
      completedCount: completed.filter((id) =>
        id.startsWith(`${item.curriculum.slug}/`),
      ).length,
    }))
    .sort((left, right) => right.completedCount - left.completedCount)
    .find(({ completedCount }) => completedCount > 0)?.item ?? featured;

  return (
    <div className="site-shell platform-home">
      <header className="topbar">
        <Link className="wordmark" to="/" search={locale === "en" ? { lang: "en" } : {}} aria-label={c.home}>
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <nav className="topnav" aria-label={locale === "ko" ? "주요 메뉴" : "Main navigation"}>
          <a href="#curricula">{c.nav}</a>
          <a href="#method">{c.method}</a>
          <span className="topnav-socials" role="group" aria-label={c.social}>
            {socialLinks.map((link) => <SocialLink key={link.href} link={link} opensNewTab={c.opensNewTab} compact />)}
          </span>
          <LanguageSwitcher />
          <AuthControls />
        </nav>
      </header>

      <main>
      <section className="platform-hero" aria-labelledby="platform-hero-title">
        <div className="platform-hero-copy">
          <p className="eyebrow">{c.eyebrow}</p>
          <h1 id="platform-hero-title">
            {locale === "ko" ? <>복잡한 기술을<br /><em>바닥부터.</em></> : <>Technology,<br /><em>from the root.</em></>}
          </h1>
          <p className="hero-summary">{c.summary}</p>
          <div className="hero-actions">
            <div className="hero-preview-action">
              <button
                className="button button-primary"
                type="button"
                aria-controls="hero-learning-preview"
                aria-describedby="preview-hint"
                onClick={() => setPreviewActivationId((current) => current + 1)}
              >
                <PlayIcon weight="fill" aria-hidden="true" /> {c.preview}
              </button>
              <span id="preview-hint">{c.previewHint}</span>
            </div>
            {completed.length > 0 && continueCurriculum ? (
              <Link
                className="text-link"
                to="/curricula/$curriculumSlug"
                params={{ curriculumSlug: continueCurriculum.curriculum.slug }}
                search={locale === "en" ? { lang: "en" } : {}}
              >
                {c.continue} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
            ) : firstAvailableChapter && featured ? (
              <Link
                className="text-link"
                to="/curricula/$curriculumSlug/chapters/$chapterSlug"
                params={{
                  curriculumSlug: featured.curriculum.slug,
                  chapterSlug: firstAvailableChapter.chapter.slug,
                }}
                search={locale === "en" ? { lang: "en" } : {}}
              >
                {c.start} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
            ) : featured ? (
              <Link
                className="text-link"
                to="/curricula/$curriculumSlug"
                params={{ curriculumSlug: featured.curriculum.slug }}
              >
                {c.open} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
            ) : (
              <a className="text-link" href="#curricula">
                {c.explore} <span aria-hidden="true">↓</span>
              </a>
            )}
            {featured && <a href="#curricula" className="catalog-jump">
              <ArrowDownIcon aria-hidden="true" />
              <span className="jump-full">{c.explore}</span>
              <span className="jump-short">{locale === "ko" ? "커리큘럼" : "Courses"}</span>
              <b>{availableCurricula.length}</b>
            </a>}
          </div>
        </div>
        <div className="platform-hero-visual">
          <ConceptLearningStage
            locale={locale}
            variant="hero"
            activationId={previewActivationId}
            nextAction={vectorLesson ? (
              <Link
                to="/curricula/$curriculumSlug/chapters/$chapterSlug"
                params={{ curriculumSlug: "transformer-from-zero", chapterSlug: vectorLesson.chapter.slug }}
                search={locale === "en" ? { lang: "en" } : {}}
                hash="vector-first-action"
              >
                {c.nextVector} <span aria-hidden="true">→</span>
              </Link>
            ) : <a href="#curricula">{c.explore} <span aria-hidden="true">↓</span></a>}
          />
        </div>
      </section>

      <section className="catalog-section" id="curricula" aria-labelledby="catalog-title">
        <div className="section-heading">
          <div>
            <p className="section-index">{c.catalog}</p>
            <h2 id="catalog-title">{c.catalogTitle}</h2>
          </div>
          <div className="section-heading-context">
            <p>{c.catalogSummary}</p>
            <PublicLearningProof count={reach.learners} locale={locale} scope="platform" />
          </div>
        </div>
        <div className="curriculum-grid">
          {availableCurricula.map((item, index) => {
            const { curriculum } = item;
            const publishedChapters = item.chapters.filter(
              ({ publication }) =>
                publication.effectivePublicationStatus === "published" &&
                publication.contentReady,
            );
            const upcomingChapters = item.chapters.filter(
              ({ publication }) =>
                publication.effectivePublicationStatus !== "published" ||
                !publication.contentReady,
            );
            const Icon = curriculum.slug === "transformer-from-zero" ? CubeIcon
              : curriculum.slug === "linux-systems" ? TerminalWindowIcon : GraphIcon;
            const ready = curriculum.chapters[locale].filter(chapter =>
              publishedChapters.some(row => row.chapter.slug === chapter.slug && row.publication.listing !== "hidden"));
            const done = ready.filter(chapter => completed.includes(chapter.id)).length;
            const next = ready.find(chapter => !completed.includes(chapter.id));
            const status = curriculum.status === "in-progress" ? c.building : c.available;
            const summaryId = `curriculum-${curriculum.id}-summary`;
            return (
              <Link
                className={`curriculum-card curriculum-card-${curriculum.accent}`}
                to="/curricula/$curriculumSlug"
                params={{ curriculumSlug: curriculum.slug }}
                search={locale === "en" ? { lang: "en" } : {}}
                aria-label={curriculum.title[locale]}
                aria-describedby={ready.length ? `${summaryId} ${summaryId}-step` : summaryId}
                key={curriculum.id}
              >
                <CourseArtwork slug={curriculum.slug} />
                <div className="curriculum-card-topline">
                  <span className="track-topic"><Icon aria-hidden="true" weight="duotone" />{String(index + 1).padStart(2, "0")} · {curriculum.category[locale]}</span>
                  <span className={`curriculum-status status-${curriculum.status}`}>{status}</span>
                </div>
                <div>
                  <p className="curriculum-eyebrow">{curriculum.eyebrow[locale]}</p>
                  <h3>{curriculum.title[locale]}</h3>
                  <p id={summaryId}>{curriculum.summary[locale]}</p>
                </div>
                {ready.length > 0 && <div className="track-step" id={`${summaryId}-step`}>
                  <span>{done ? (locale === "ko" ? `${done}개 완료` : `${done} completed`)
                    : (locale === "ko" ? "첫 챕터" : "First chapter")}</span>
                  <strong>{next ? next.title : (locale === "ko" ? "공개 챕터 복습" : "Review published chapters")}</strong>
                </div>}
                <div className="curriculum-card-footer">
                  <span>
                    {(reach.curricula[curriculum.slug]?.learners ?? 0) >= PUBLIC_SOCIAL_PROOF_MINIMUM
                      ? <>{reach.curricula[curriculum.slug].learners.toLocaleString(locale === "ko" ? "ko-KR" : "en-US")} {locale === "ko" ? "명 학습 중" : "learners"}</>
                      : <>{publishedChapters.length} {locale === "ko" ? "공개" : "published"} · {upcomingChapters.length} {locale === "ko" ? "준비 중" : "coming soon"}</>}
                  </span>
                  <strong>{c.open} ↗</strong>
                </div>
              </Link>
            );
          })}
        </div>

        {roadmapCurricula.length ? <section className="curriculum-roadmap" aria-labelledby="curriculum-roadmap-title">
          <div className="curriculum-roadmap-heading">
            <div>
              <p className="section-index">{c.roadmap}</p>
              <h3 id="curriculum-roadmap-title">{c.roadmapTitle}</h3>
            </div>
            <p>{c.roadmapSummary}</p>
          </div>
          <div className="roadmap-grid">
            {roadmapCurricula.map(({ curriculum }, index) => {
              const content = (
                <>
                  <div className="curriculum-card-topline">
                    <span>{String(index + 1).padStart(2, "0")} · {curriculum.category[locale]}</span>
                    <span className={`curriculum-status ${curriculum.experiment ? "status-experiment" : "status-planned"}`}>
                      {curriculum.experiment ? c.experiment : c.planned}
                    </span>
                  </div>
                  <div>
                    <h4>{curriculum.title[locale]}</h4>
                    <p>{curriculum.summary[locale]}</p>
                  </div>
                  {curriculum.experiment ? (
                    <strong className="roadmap-experiment-link">{curriculum.experiment.label[locale]} ↗</strong>
                  ) : null}
                </>
              );

              if (curriculum.experiment) {
                return (
                  <Link
                    className={`roadmap-card roadmap-card-link curriculum-card-${curriculum.accent}`}
                    to={curriculum.experiment.href}
                    search={locale === "en" ? { lang: "en" } : {}}
                    key={curriculum.id}
                  >
                    {content}
                  </Link>
                );
              }

              return (
                <article className={`roadmap-card curriculum-card-${curriculum.accent}`} key={curriculum.id}>
                  {content}
                </article>
              );
            })}
          </div>
        </section> : null}
      </section>

      <section className="platform-method" id="method" aria-labelledby="method-title">
        <p className="section-index">{c.philosophy}</p>
        <h2 id="method-title">{c.philosophyTitle}</h2>
        <div className="principle-grid">
          {c.principles.map(([title, body], index) => (
            <article key={title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{body}</p></article>
          ))}
        </div>
      </section>
      </main>

      <footer className="platform-footer">
        <div>
          <p className="section-index">{c.follow}</p>
          <h2>{c.followTitle.split("\n").map((line) => <span key={line}>{line}</span>)}</h2>
        </div>
        <div className="platform-footer-action">
          <p>{c.followSummary}</p>
          <div className="footer-social-links" role="group" aria-label={c.social}>
            {socialLinks.map((link) => <SocialLink key={link.href} link={link} opensNewTab={c.opensNewTab} />)}
          </div>
        </div>
      </footer>
    </div>
  );
}
