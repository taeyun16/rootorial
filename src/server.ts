import { BACKUP_CRON, type BackupBindings, runScheduledBackup } from "./features/backup/d1-backup.server";
import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { handleClerkWebhook } from "./features/system-events/clerk-webhook.server";
import {
  consumeSystemEventBatch,
  dispatchPendingSystemEvents,
  type SystemEventBindings,
} from "./features/system-events/system-events.server";
import { renderLlmsText } from "./features/llms/llms";
import {
  loadPublicationCatalog,
  publishDueContent,
} from "./features/publication/publication.server";

export { LearningSession } from "./durable-objects/LearningSession";
export { LearningPresence } from "./durable-objects/LearningPresence";

const startFetch = createStartHandler(defaultStreamHandler);

async function handleLlmsText(
  request: Request,
  env: SystemEventBindings,
): Promise<Response | null> {
  if (new URL(request.url).pathname !== "/llms.txt") return null;

  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });

  if (request.method !== "GET" && request.method !== "HEAD") {
    headers.set("Allow", "GET, HEAD");
    return new Response("Method Not Allowed\n", { status: 405, headers });
  }

  const catalog = await loadPublicationCatalog(env.DB);
  const body = catalog
    ? renderLlmsText(catalog)
    : "# Rootorial\n\n> The public publication catalog is temporarily unavailable.\n";

  return new Response(request.method === "HEAD" ? null : body, {
    status: catalog ? 200 : 503,
    headers,
  });
}

export default {
  async fetch(request: Request, env: SystemEventBindings) {
    const llmsResponse = await handleLlmsText(request, env);
    if (llmsResponse) return llmsResponse;
    const webhookResponse = await handleClerkWebhook(request, env);
    return webhookResponse ?? startFetch(request);
  },
  async queue(batch: MessageBatch<unknown>, env: SystemEventBindings) {
    await consumeSystemEventBatch(batch, env);
  },
  async scheduled(
    controller: ScheduledController,
    env: SystemEventBindings & BackupBindings,
    context: ExecutionContext,
  ) {
    // 하루 한 번의 cron 은 백업만 한다. 2분마다의 cron 은 아래 두 가지를 한다.
    if (controller.cron === BACKUP_CRON) {
      context.waitUntil(runScheduledBackup(env));
      return;
    }
    context.waitUntil(dispatchPendingSystemEvents(env));
    context.waitUntil(publishDueContent(env.DB));
  },
} satisfies ExportedHandler<SystemEventBindings & BackupBindings>;
