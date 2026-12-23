import { Link } from "@tanstack/react-router";
import { useLocale } from "../features/localization/localization";
import { AuthControls } from "./AuthControls";
import { RootorialMark } from "./RootorialMark";

const copy = {
  ko: {
    home: "홈으로 돌아가기",
    unauthorized: ["관리자 계정으로 로그인해 주세요", "로그인하면 이 화면이 열립니다."],
    forbidden: ["관리자 권한이 필요합니다", "이 계정에는 관리자 권한이 없습니다."],
    unavailable: ["관리자 콘솔에 연결할 수 없습니다", "잠시 뒤 다시 열어 주세요. 계속되면 관리자 데이터베이스 연결을 확인해 주세요."],
  },
  en: {
    home: "Back to home",
    unauthorized: ["Sign in with an administrator account", "This page opens once you sign in."],
    forbidden: ["Administrator access is required", "This account does not have administrator access."],
    unavailable: ["The admin console is unavailable", "Try again shortly. If it keeps failing, check the admin database connection."],
  },
} as const;

/** 관리자 화면을 열 수 없을 때 보이는 안내. 로그인하지 않은 사람도 보는 화면이라 두 언어로 쓴다. */
export function AdminAccessState({ kicker, reason }: { kicker: string; reason: "unauthorized" | "forbidden" | "unavailable" }) {
  const { locale } = useLocale();
  const [title, detail] = copy[locale][reason];
  return (
    <main className="admin-access-state">
      <RootorialMark className="admin-access-mark" />
      <p className="eyebrow">{kicker}</p>
      <h1>{title}</h1>
      <p>{detail}</p>
      <div className="admin-access-actions">
        <AuthControls />
        <Link className="button button-secondary" to="/" search={locale === "en" ? { lang: "en" } : {}}>{copy[locale].home}</Link>
      </div>
    </main>
  );
}
