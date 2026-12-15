import { createServerFn } from "@tanstack/react-start";
import { localContentPreviewEnabled } from "./preview-access.server";

export const getLocalLearningMode = createServerFn({ method: "GET" })
  .handler(() => localContentPreviewEnabled());
