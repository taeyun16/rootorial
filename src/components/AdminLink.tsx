import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLocale } from "../features/localization/localization";

export function AdminLink() {
  const { locale } = useLocale();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    import("../features/admin/admin.functions")
      .then(({ getAdminAccess }) => getAdminAccess())
      .then((access) => { if (active) setVisible(access.isAdmin); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  if (!visible) return null;
  return <Link className="admin-nav-link" to="/admin">{locale === "ko" ? "관리자" : "Admin"}</Link>;
}
