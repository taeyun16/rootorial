import { createContext, useContext, useId, useRef } from "react";
import { useLocale } from "../features/localization/localization";
import { useProgress } from "./ProgressProvider";

export const LocalLearningContext = createContext(false);
export const useLocalLearning = () => useContext(LocalLearningContext);

export function LocalLearningTools({ showEntry = false }: { showEntry?: boolean }) {
  const local = useLocalLearning();
  const { resetLocal, resetFailed } = useProgress();
  const { locale } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const ko = locale === "ko";
  if (!local && !showEntry) return null;
  return (
    <aside className="publication-preview-banner" aria-label={locale === "ko" ? "로컬 학습 도구" : "Local learning tools"}>
      <a href={`/admin/preview/curricula${locale === "en" ? "?lang=en" : "/"}`}>
        {locale === "ko" ? "로컬 학습 · 전체 커리큘럼" : "Local learning · all curricula"}
      </a>
      {local && resetLocal ? (
        <>
          <span>{locale === "ko" ? "이 연습은 계정 진도에 반영되지 않습니다." : "This practice does not change your account progress."}</span>
          <button type="button" className="text-link" aria-haspopup="dialog" onClick={(event) => {
            // Give WebKit a focus target to restore after Escape or Cancel.
            event.currentTarget.focus({ preventScroll: true });
            dialog.current?.showModal();
          }}>
            {locale === "ko" ? "연습 진도 초기화" : "Reset practice progress"}
          </button>
          <dialog className="practice-confirm" ref={dialog} aria-labelledby={title} aria-describedby={title + "-scope"}>
            <h2 id={title}>{ko ? "모든 과정의 연습 기록을 지울까요?" : "Clear practice across all courses?"}</h2>
            <p id={title + "-scope"}>{ko
              ? "이 브라우저의 로컬 연습 공간에서 완료한 장, 이어보기 위치, 오답 노트와 실습 입력값을 지웁니다. 현재 페이지도 다시 열립니다. 공개 학습 기록과 계정 진도는 유지됩니다. 이 작업은 되돌릴 수 없습니다."
              : "This removes completed chapters, reading positions, review notes and lab inputs for every course in this browser’s local practice space, then reloads the page. Public and account progress stay intact. This cannot be undone."}</p>
            <footer>
              <button type="button" className="button button-secondary" onClick={() => dialog.current?.close()}>{ko ? "취소" : "Cancel"}</button>
              <button type="button" className="button practice-confirm-delete" onClick={() => {
                dialog.current?.close();
                if (resetLocal()) window.location.reload();
              }}>{ko ? "모든 연습 기록 지우기" : "Clear all practice records"}</button>
            </footer>
          </dialog>
          {resetFailed && <span role="alert">{ko ? "일부 기록을 지우지 못했습니다. 브라우저 저장 권한을 확인하세요." : "Some records could not be cleared. Check browser storage permissions."}</span>}
        </>
      ) : null}
    </aside>
  );
}
