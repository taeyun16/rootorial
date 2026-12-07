// 관리자 화면(/admin/facts)의 서버 함수. 장부(Git 에서 만든 것)와 확정(D1)을 합쳐 주고, owner 의 확정을 적는다.
// owner 만 쓴다: Clerk 로그인 + ROOTORIAL_ADMIN_USER_IDS. 그 밖의 누구에게도 장부를 보이지 않는다(초안 챕터의 문장이 들어 있다).
import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { currentAdmin, privateResponse } from "../admin/admin-auth.server";
import { d1FactRepository } from "./facts-repository.server";
import { type FactDecision, type ItemKind, type Ledger, proposalAccuracy, reviewItems, validateDecisionInput } from "./facts";

type FactBindings = { DB?: D1Database };

export type FactLedgerView =
  | { available: false; reason: "unauthorized" | "forbidden"; message: string }
  | {
      available: true;
      decisionsAvailable: boolean;
      ledger: Ledger;
      items: ReturnType<typeof reviewItems>;
      accuracy: ReturnType<typeof proposalAccuracy>;
    };

async function loadLedger(): Promise<Ledger> {
  // 관리자 화면에서만 쓰는 큰 JSON 이라 첫 화면의 번들에 넣지 않는다.
  const module = await import("./ledger.generated.json");
  return (module.default ?? module) as unknown as Ledger;
}

async function admin() {
  privateResponse();
  const viewer = await currentAdmin();
  if (!viewer.userId) return { ok: false as const, reason: "unauthorized" as const, message: "관리자 계정으로 로그인해 주세요." };
  if (!viewer.isAdmin) return { ok: false as const, reason: "forbidden" as const, message: "이 계정에는 관리자 권한이 없습니다." };
  return { ok: true as const, userId: viewer.userId };
}

export const getFactLedger = createServerFn({ method: "GET" }).handler(async (): Promise<FactLedgerView> => {
  const viewer = await admin();
  if (!viewer.ok) return { available: false, reason: viewer.reason, message: viewer.message };
  const ledger = await loadLedger();
  const database = (env as unknown as FactBindings).DB;
  let decisions: FactDecision[] = [];
  let decisionsAvailable = false;
  if (database) {
    try {
      decisions = await d1FactRepository(database).list();
      decisionsAvailable = true;
    } catch (error) {
      // 마이그레이션 전이거나 DB 장애: 장부는 보이되 확정은 못 한다는 것을 화면이 알린다(조용히 비우지 않는다).
      console.error("[facts] decisions unavailable", error instanceof Error ? error.message : "unknown");
    }
  }
  const items = reviewItems(ledger, decisions);
  return { available: true, decisionsAvailable, ledger, items, accuracy: proposalAccuracy(ledger, items) };
});

export type DecideResult =
  | { ok: true; decision: FactDecision | null }
  | { ok: false; reason: "unauthorized" | "forbidden" | "unavailable" | "unknown-item" | "conflict" | "nothing-to-undo"; current?: FactDecision | null };

export const decideFact = createServerFn({ method: "POST" })
  .validator((value: unknown) => validateDecisionInput(value))
  .handler(async ({ data }): Promise<DecideResult> => {
    const viewer = await admin();
    if (!viewer.ok) return { ok: false, reason: viewer.reason };
    const database = (env as unknown as FactBindings).DB;
    if (!database) return { ok: false, reason: "unavailable" };
    // 장부에 없는 것(지난 배포의 id, 지어낸 id)은 적지 않는다. digest 도 지금 장부의 것이어야 한다.
    const ledger = await loadLedger();
    const known = reviewItems(ledger, []).find((item) => item.kind === data.itemKind && item.id === data.itemId);
    if (!known || known.digest !== data.digest) return { ok: false, reason: "unknown-item" };
    return d1FactRepository(database).decide(data, viewer.userId);
  });

export const undoFactDecision = createServerFn({ method: "POST" })
  .validator((value: unknown) => {
    const input = validateDecisionInput({ ...(value as object), digest: "0000000000000000", verdict: "cleared", note: null });
    return { itemKind: input.itemKind as ItemKind, itemId: input.itemId, expectedVersion: input.expectedVersion };
  })
  .handler(async ({ data }): Promise<DecideResult> => {
    const viewer = await admin();
    if (!viewer.ok) return { ok: false, reason: viewer.reason };
    const database = (env as unknown as FactBindings).DB;
    if (!database) return { ok: false, reason: "unavailable" };
    return d1FactRepository(database).undo(data.itemKind, data.itemId, data.expectedVersion, viewer.userId);
  });
