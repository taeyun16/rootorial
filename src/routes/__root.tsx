import {
  HeadContent,
  Link,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router";
import { LocalLearningContext, LocalLearningTools } from "../components/LocalLearning";
import { getLocalLearningMode } from "../features/publication/local-learning.functions";
import { useEffect, useState } from "react";
import readerCss from "../styles/reader.css?url";
import labCss from "../styles/lab-studio.css?url";
import learningCss from "../styles/learning-studio.css?url";
import appCss from "../styles/globals.css?url";
import { ClerkBoundary } from "../components/ClerkBoundary";
import { ContentFeedback } from "../components/ContentFeedback";
import { ProgressProvider } from "../components/ProgressProvider";
import { PageMetadataSync } from "../components/PageMetadataSync";
import { shouldRenderContentFeedback } from "../features/feedback/content-feedback-visibility";
import {
  LocalizationProvider,
  localeFromSearch,
  useLocale,
} from "../features/localization/localization";

export const Route = createRootRoute({
  loader: async () => ({ localLearning: await getLocalLearningMode() }),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        title: "Rootorial — 복잡한 기술을 바닥부터.",
      },
      {
        name: "description",
        content:
          "AI, Linux 시스템과 네트워킹, 네트워크 인프라와 시스템 아키텍처를 직접 움직이고 실행하며 바닥부터 이해하는 인터랙티브 커리큘럼.",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: learningCss },
      { rel: "stylesheet", href: labCss },
      { rel: "stylesheet", href: readerCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  const search = useRouterState({ select: (state) => state.location.searchStr });
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const localPreview = Route.useLoaderData()?.localLearning ?? false;
  const preview = pathname.startsWith("/admin/preview/");
  const localLearning = localPreview && (preview || import.meta.env.MODE === "content-preview");
  const documentLocale = localeFromSearch(search) ?? "ko";
  const showContentFeedback = shouldRenderContentFeedback({
    pathname,
    contentPreviewMode: import.meta.env.MODE === "content-preview",
  });

  return (
    <html lang={documentLocale} data-hydrated={hydrated} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <LocalizationProvider>
          <LocalLearningContext.Provider value={localLearning}>
          <ClerkBoundary disabled={localLearning || preview}>
            <ProgressProvider isolated={localLearning || preview} reviewsEnabled={localLearning || !preview}>
              <LocalLearningTools showEntry={localPreview && pathname === "/"} />
              {children}
              {showContentFeedback && <ContentFeedback />}
            </ProgressProvider>
          </ClerkBoundary>
          </LocalLearningContext.Provider>
        </LocalizationProvider>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  const { locale } = useLocale();
  return (
    <>
      <PageMetadataSync
        metadata={{
          ko: {
            title: "페이지를 찾을 수 없음 · Rootorial",
            description: "요청한 Rootorial 페이지를 찾을 수 없습니다.",
          },
          en: {
            title: "Page not found · Rootorial",
            description: "The requested Rootorial page could not be found.",
          },
        }}
      />
      <main className="not-found">
        <p className="eyebrow">404 · PAGE NOT FOUND</p>
        <h1>{locale === "ko" ? "아직 준비되지 않은 페이지입니다." : "This page is not ready yet."}</h1>
        <Link className="button button-primary" to="/">
          {locale === "ko" ? "커리큘럼 홈으로" : "Back to curricula"}
        </Link>
      </main>
    </>
  );
}
