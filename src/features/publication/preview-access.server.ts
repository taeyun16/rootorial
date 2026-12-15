import { getRequestHost } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { isLocalContentPreviewAllowed } from "./local-content-preview";

export function localContentPreviewEnabled() {
  const mode = import.meta.env.MODE;
  const configured = (env as { ROOTORIAL_LOCAL_CONTENT_PREVIEW?: string }).ROOTORIAL_LOCAL_CONTENT_PREVIEW
    ?? process.env.ROOTORIAL_LOCAL_CONTENT_PREVIEW;
  return isLocalContentPreviewAllowed({
    development: import.meta.env.DEV,
    enabledValue: mode === "content-preview" ? "1"
      : mode === "development" ? (configured ?? "1") : undefined,
    host: getRequestHost(),
  });
}
