// 주장 장부의 확정을 D1 에 적는다(fact_decisions, fact_decision_events). 누가 정하는지는 서버 경계(facts.functions.ts)가 정한다.
// 낙관적 잠금: 화면이 읽은 version 과 지금 version 이 다르면 아무것도 바꾸지 않고 지금 것을 돌려준다(조용히 덮어쓰지 않는다).
import type { DecisionInput, FactDecision, ItemKind } from "./facts.ts";

type Row = { item_kind: ItemKind; item_id: string; digest: string; verdict: "confirmed" | "rejected"; note: string | null; version: number; decided_by_user_id: string; decided_at: number };
type EventRow = { id: number; digest: string; verdict: "confirmed" | "rejected" | "cleared"; note: string | null; decided_by_user_id: string; decided_at: number };

export type FactRepository = {
  list: () => Promise<FactDecision[]>;
  decide: (input: DecisionInput, actor: string) => Promise<{ ok: true; decision: FactDecision | null } | { ok: false; reason: "conflict"; current: FactDecision | null }>;
  undo: (itemKind: ItemKind, itemId: string, expectedVersion: number, actor: string) => Promise<{ ok: true; decision: FactDecision | null } | { ok: false; reason: "conflict" | "nothing-to-undo"; current: FactDecision | null }>;
  history: (itemKind: ItemKind, itemId: string) => Promise<EventRow[]>;
};

const toDecision = (row: Row): FactDecision => ({
  itemKind: row.item_kind,
  itemId: row.item_id,
  digest: row.digest,
  verdict: row.verdict,
  note: row.note,
  version: row.version,
  decidedByUserId: row.decided_by_user_id,
  decidedAt: row.decided_at,
});

function changes(result: unknown): number {
  const value = result as { meta?: { changes?: number }; changes?: number | bigint } | null;
  return Number(value?.meta?.changes ?? value?.changes ?? 0);
}

export function d1FactRepository(database: D1Database, now = () => Date.now()): FactRepository {
  const current = async (itemKind: ItemKind, itemId: string) => {
    const row = await database.prepare("SELECT * FROM fact_decisions WHERE item_kind = ? AND item_id = ?").bind(itemKind, itemId).first<Row>();
    return row ? toDecision(row) : null;
  };

  /** 상태를 바꾸고 기록을 남긴다. 두 문장을 한 batch 로: 하나만 적히는 일이 없다. */
  async function apply(itemKind: ItemKind, itemId: string, next: { digest: string; verdict: "confirmed" | "rejected" | "cleared"; note: string | null }, expectedVersion: number, actor: string) {
    const at = now();
    const event = database
      .prepare("INSERT INTO fact_decision_events (item_kind, item_id, digest, verdict, note, decided_by_user_id, decided_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0")
      .bind(itemKind, itemId, next.digest, next.verdict, next.note, actor, at);
    let write: D1PreparedStatement;
    if (next.verdict === "cleared") {
      write = database.prepare("DELETE FROM fact_decisions WHERE item_kind = ? AND item_id = ? AND version = ?").bind(itemKind, itemId, expectedVersion);
    } else if (expectedVersion === 0) {
      write = database
        .prepare("INSERT INTO fact_decisions (item_kind, item_id, digest, verdict, note, version, decided_by_user_id, decided_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?) ON CONFLICT (item_kind, item_id) DO NOTHING")
        .bind(itemKind, itemId, next.digest, next.verdict, next.note, actor, at);
    } else {
      write = database
        .prepare("UPDATE fact_decisions SET digest = ?, verdict = ?, note = ?, version = version + 1, decided_by_user_id = ?, decided_at = ? WHERE item_kind = ? AND item_id = ? AND version = ?")
        .bind(next.digest, next.verdict, next.note, actor, at, itemKind, itemId, expectedVersion);
    }
    const [written] = await database.batch([write, event]);
    return changes(written) > 0;
  }

  return {
    async list() {
      const rows = await database.prepare("SELECT * FROM fact_decisions ORDER BY item_kind, item_id").bind().all<Row>();
      return rows.results.map(toDecision);
    },
    async decide(input, actor) {
      const done = await apply(input.itemKind, input.itemId, input, input.expectedVersion, actor);
      const after = await current(input.itemKind, input.itemId);
      return done ? { ok: true, decision: after } : { ok: false, reason: "conflict", current: after };
    },
    async undo(itemKind, itemId, expectedVersion, actor) {
      const before = await current(itemKind, itemId);
      if ((before?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: before };
      const events = await database
        .prepare("SELECT id, digest, verdict, note, decided_by_user_id, decided_at FROM fact_decision_events WHERE item_kind = ? AND item_id = ? ORDER BY id DESC LIMIT 2")
        .bind(itemKind, itemId)
        .all<EventRow>();
      const [latest, previous] = events.results;
      if (!latest) return { ok: false, reason: "nothing-to-undo", current: before };
      // 바로 앞의 상태로 되돌린다. 앞이 없으면 아무도 정하지 않은 상태(제안)로.
      const target = previous && previous.verdict !== "cleared" ? { digest: previous.digest, verdict: previous.verdict, note: previous.note } : { digest: latest.digest, verdict: "cleared" as const, note: null };
      if (target.verdict === "cleared" && !before) return { ok: false, reason: "nothing-to-undo", current: null };
      const done = await apply(itemKind, itemId, target, expectedVersion, actor);
      const after = await current(itemKind, itemId);
      return done ? { ok: true, decision: after } : { ok: false, reason: "conflict", current: after };
    },
    async history(itemKind, itemId) {
      const rows = await database
        .prepare("SELECT id, digest, verdict, note, decided_by_user_id, decided_at FROM fact_decision_events WHERE item_kind = ? AND item_id = ? ORDER BY id")
        .bind(itemKind, itemId)
        .all<EventRow>();
      return rows.results;
    },
  };
}
