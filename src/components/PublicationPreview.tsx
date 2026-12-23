import { Link } from "@tanstack/react-router";
import { createContext, useContext } from "react";
import { useLocale } from "../features/localization/localization";

const PublicationPreviewContext = createContext(false);

export function PublicationPreviewProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PublicationPreviewContext.Provider value>
      {children}
    </PublicationPreviewContext.Provider>
  );
}

export function usePublicationPreview() {
  return useContext(PublicationPreviewContext);
}

export function PublicationPreviewBanner({
  title,
  publicHref,
  localDevelopment = false,
}: {
  title: string;
  publicHref?: string;
  localDevelopment?: boolean;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  return (
    <aside className="publication-preview-banner" role="status">
      <div>
        <strong>
          {localDevelopment
            ? isKo ? "로컬 학습 연습" : "Local learning rehearsal"
            : isKo ? "관리자 미리보기" : "Admin preview"}
        </strong>
        <span>
          {title} · {localDevelopment ? (isKo ? "진도는 연습 공간에만 저장됩니다. 분석과 토론은 비활성화됩니다." : "Progress stays in the practice space. Analytics and discussions are disabled.") : isKo
            ? "공개 분석, 토론, 진도 저장이 비활성화됩니다."
            : "Public analytics, discussions, and progress saving are disabled."}
        </span>
        {publicHref && <span>{isKo
          ? "공개 전인 페이지는 공개 URL에서 열리지 않습니다. 아래 미리보기에서 학습하세요."
          : "Unpublished pages won’t open at the public URL. Use the preview below to study."}</span>}
      </div>
      <nav aria-label={isKo ? "미리보기 도구" : "Preview tools"}>
        <a href={`/admin/preview/curricula${isKo ? "/" : "?lang=en"}`}>
          {isKo ? "전체 감사 인덱스" : "All-curriculum audit"}
        </a>
        {publicHref ? <a href={publicHref}>{isKo ? "공개 URL 확인" : "Check public URL"}</a> : null}
        {localDevelopment ? null : (
          <Link to="/admin">{isKo ? "관리자 콘솔로 돌아가기" : "Back to admin console"}</Link>
        )}
      </nav>
    </aside>
  );
}
