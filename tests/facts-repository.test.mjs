import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { d1FactRepository } from "../src/features/facts/facts-repository.server.ts";

// 실제 마이그레이션을 올린 메모리 SQLite 를 D1 처럼 쓴다(tests/progress-repository.test.mjs 와 같은 꼴).
function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../drizzle/0011_fact_ledger.sql", import.meta.url), "utf8").replaceAll("--> statement-breakpoint", ""));
  const db = {
    prepare(sql) {
      const bound = (args) => ({
        async all() { return { results: sqlite.prepare(sql).all(...args) }; },
        async first() { return sqlite.prepare(sql).get(...args) ?? null; },
        run() { return sqlite.prepare(sql).run(...args); },
      });
      return { bind: (...args) => bound(args) };
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try { const result = statements.map((statement) => statement.run()); sqlite.exec("COMMIT"); return result; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
  };
  return { sqlite, db };
}
const input = (overrides) => ({ itemKind: "claim", itemId: "linux/default-ttl", digest: "aaaaaaaaaaaaaaaa", verdict: "confirmed", note: null, expectedVersion: 0, ...overrides });

test("a decision is written once per version; a stale screen gets a conflict and the current state", async () => {
  const { db, sqlite } = database();
  try {
    let clock = 10;
    const repo = d1FactRepository(db, () => clock++);
    const first = await repo.decide(input({}), "owner");
    assert.equal(first.ok, true);
    assert.equal(first.decision.version, 1);
    const stale = await repo.decide(input({ verdict: "rejected" }), "owner");
    assert.equal(stale.ok, false);
    assert.equal(stale.reason, "conflict");
    assert.equal(stale.current.verdict, "confirmed", "nothing was overwritten");
    const second = await repo.decide(input({ verdict: "rejected", note: "근거가 약함", expectedVersion: 1 }), "owner");
    assert.equal(second.ok, true);
    assert.deepEqual([second.decision.verdict, second.decision.version, second.decision.note], ["rejected", 2, "근거가 약함"]);
    assert.equal(sqlite.prepare("SELECT count(*) AS n FROM fact_decision_events").get().n, 2, "the refused write left no event");
  } finally { sqlite.close(); }
});

test("undo steps back to the previous decision, then to no decision, and keeps every step in the history", async () => {
  const { db, sqlite } = database();
  try {
    const repo = d1FactRepository(db);
    await repo.decide(input({}), "owner");
    await repo.decide(input({ verdict: "rejected", expectedVersion: 1 }), "owner");
    const back = await repo.undo("claim", "linux/default-ttl", 2, "owner");
    assert.equal(back.ok, true);
    assert.equal(back.decision.verdict, "confirmed");
    assert.equal((await repo.undo("claim", "linux/default-ttl", 1, "owner")).reason, "conflict", "undo also checks the version");
    await repo.decide(input({ itemId: "linux/interface-name-length" }), "owner");
    const cleared = await repo.undo("claim", "linux/interface-name-length", 1, "owner");
    assert.deepEqual([cleared.ok, cleared.decision], [true, null]);
    assert.equal((await repo.undo("claim", "linux/interface-name-length", 0, "owner")).ok, true, "undoing the clear restores the decision");
    assert.deepEqual((await repo.history("claim", "linux/interface-name-length")).map((event) => event.verdict), ["confirmed", "cleared", "confirmed"]);
    assert.equal((await repo.undo("finding", "never-decided", 0, "owner")).reason, "nothing-to-undo");
    assert.deepEqual((await repo.list()).map((decision) => [decision.itemId, decision.verdict]), [["linux/default-ttl", "confirmed"], ["linux/interface-name-length", "confirmed"]]);
  } finally { sqlite.close(); }
});

test("the migration refuses kinds and verdicts outside the ladder", () => {
  const { sqlite } = database();
  try {
    assert.throws(() => sqlite.prepare("INSERT INTO fact_decisions (item_kind, item_id, digest, verdict, decided_by_user_id, decided_at) VALUES ('page', 'x', 'd', 'confirmed', 'u', 1)").run());
    assert.throws(() => sqlite.prepare("INSERT INTO fact_decisions (item_kind, item_id, digest, verdict, decided_by_user_id, decided_at) VALUES ('claim', 'x', 'd', 'maybe', 'u', 1)").run());
  } finally { sqlite.close(); }
});
