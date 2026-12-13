import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { BACKUP_CRON, BACKUP_PREFIX, backupDatabase } from "../src/features/backup/d1-backup.server.ts";
import { dumpDatabase, sqlLiteral } from "../src/features/backup/d1-dump.server.ts";

// 실제 마이그레이션을 모두 올린 메모리 SQLite 를 D1 처럼 쓴다.
function migrated() {
  const sqlite = new DatabaseSync(":memory:");
  const dir = new URL("../drizzle/", import.meta.url);
  for (const name of readdirSync(dir).filter((file) => file.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(new URL(name, dir), "utf8").replaceAll("--> statement-breakpoint", ""));
  }
  return sqlite;
}
function asD1(sqlite) {
  const statement = (sql) => ({ sql, async all() { return { results: sqlite.prepare(sql).all() }; } });
  return {
    prepare: statement,
    async batch(statements) {
      sqlite.exec("BEGIN");
      try { return statements.map((item) => ({ results: sqlite.prepare(item.sql).all() })); }
      finally { sqlite.exec("COMMIT"); }
    },
  };
}
function contents(sqlite) {
  const out = {};
  out.schema = sqlite.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name").all();
  for (const { name } of sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()) {
    out[name] = sqlite.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all();
  }
  out.sequence = sqlite.prepare("SELECT name, seq FROM sqlite_sequence ORDER BY name").all();
  return out;
}
// 덤프가 틀리기 쉬운 값들: 따옴표, 줄바꿈, 세미콜론, NULL, 지운 뒤의 AUTOINCREMENT 자리.
function seed(sqlite) {
  const insert = sqlite.prepare("INSERT INTO fact_decision_events (item_kind, item_id, digest, verdict, note, decided_by_user_id, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  insert.run("claim", "linux/default-ttl", "aaaaaaaaaaaaaaaa", "confirmed", "it's 64; see `sysctl`\n둘째 줄 -- 주석처럼 보이는 글", "user_1", 1765200000000);
  insert.run("finding", "f1", "bbbbbbbbbbbbbbbb", "rejected", null, "user_1", 1765200000001);
  insert.run("claim", "gone", "cccccccccccccccc", "cleared", "", "user_2", 1765200000002);
  sqlite.prepare("DELETE FROM fact_decision_events WHERE item_id = 'gone'").run();
  sqlite.prepare("INSERT INTO fact_decisions (item_kind, item_id, digest, verdict, note, version, decided_by_user_id, decided_at) VALUES ('claim', 'linux/default-ttl', 'aaaaaaaaaaaaaaaa', 'confirmed', NULL, 3, 'user_1', 1765200000000)").run();
}

test("a dump restores into an empty database with the same schema, rows and AUTOINCREMENT positions", async () => {
  const source = migrated();
  seed(source);
  const dump = await dumpDatabase(asD1(source));
  const restored = new DatabaseSync(":memory:");
  try {
    restored.exec(dump.sql);
    assert.deepEqual(contents(restored), contents(source));
    assert.equal(dump.tables.find((table) => table.name === "fact_decision_events").rows, 2);
    assert.equal(dump.tables.some((table) => /^sqlite_|^_cf_/.test(table.name)), false);
    // 지운 줄의 id 를 다시 쓰지 않는다: 되살린 DB 의 다음 id 는 4 다.
    restored.prepare("INSERT INTO fact_decision_events (item_kind, item_id, digest, verdict, decided_by_user_id, decided_at) VALUES ('claim', 'next', 'd', 'confirmed', 'u', 1)").run();
    assert.equal(restored.prepare("SELECT max(id) AS id FROM fact_decision_events").get().id, 4);
  } finally { source.close(); restored.close(); }
});

// 운영의 첫 백업을 되살려 보다 찾은 것(2026-12-13): notification_deliveries 는 system_events 를 가리키는데
// 마이그레이션에서는 먼저 만들어진다. 표마다 "만들고 곧바로 줄을 넣으면" 가리키는 표가 아직 없어 되살리기가 멈춘다.
test("a dump restores when a table's rows point at a table created after it", async () => {
  const source = migrated();
  source.prepare("INSERT INTO system_events (id, type, entity_id, payload_json, status, created_at) VALUES ('event-1', 'user.created', 'user_1', '{}', 'delivered', 1765200000000)").run();
  source.prepare("INSERT INTO notification_deliveries (event_id, channel, status, attempts) VALUES ('event-1', 'discord', 'sent', 1)").run();
  const order = source.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY rowid").all().map((row) => row.name);
  assert.ok(order.indexOf("notification_deliveries") < order.indexOf("system_events"), "the fixture no longer has a child table before its parent");
  const dump = await dumpDatabase(asD1(source));
  const restored = new DatabaseSync(":memory:");
  try {
    restored.exec(dump.sql);
    assert.deepEqual(contents(restored), contents(source));
    assert.equal(restored.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally { source.close(); restored.close(); }
});

test("literals keep quotes, NULL, numbers and bytes", () => {
  assert.equal(sqlLiteral("it's"), "'it''s'");
  assert.equal(sqlLiteral(null), "NULL");
  assert.equal(sqlLiteral(-0.5), "-0.5");
  assert.equal(sqlLiteral(new Uint8Array([0, 255, 16])), "X'00ff10'");
  assert.equal(sqlLiteral([1, 2]), "X'0102'");
  assert.throws(() => sqlLiteral({ a: 1 }));
});

function bucket() {
  const objects = new Map();
  return { objects, async put(key, body, options) { objects.set(key, { body: typeof body === "string" ? Buffer.from(body) : Buffer.from(body), options }); } };
}

test("the backup stores a gzip dump under the day's name with its checksum, and says what it stored", async () => {
  const source = migrated();
  seed(source);
  const r2 = bucket();
  try {
    const outcome = await backupDatabase({ DB: asD1(source), BACKUPS: r2 }, new Date("2026-12-09T18:17:00Z"));
    assert.equal(outcome.ok, true);
    assert.equal(outcome.key, "d1/rootorial/2026-12-09.sql.gz");
    assert.ok(outcome.key.startsWith(BACKUP_PREFIX));
    const stored = r2.objects.get(outcome.key);
    assert.equal(createHash("sha256").update(stored.body).digest("hex"), outcome.sha256);
    assert.equal(stored.options.customMetadata.sha256, outcome.sha256);
    const restored = new DatabaseSync(":memory:");
    restored.exec(gunzipSync(stored.body).toString("utf8"));
    assert.deepEqual(contents(restored), contents(source));
    restored.close();
    const latest = JSON.parse(r2.objects.get("d1/rootorial/latest.json").body.toString("utf8"));
    assert.equal(latest.key, outcome.key);
    assert.equal(latest.tables.find((table) => table.name === "fact_decisions").rows, 1);
    assert.equal(outcome.rows, latest.tables.reduce((total, table) => total + table.rows, 0));
  } finally { source.close(); }
});

test("without the database or the bucket nothing is stored and the outcome says which is missing", async () => {
  const r2 = bucket();
  assert.deepEqual(await backupDatabase({ BACKUPS: r2 }), { ok: false, reason: "no-database" });
  const source = migrated();
  try { assert.deepEqual(await backupDatabase({ DB: asD1(source) }), { ok: false, reason: "no-bucket" }); } finally { source.close(); }
  assert.equal(r2.objects.size, 0);
});

test("the Worker has the backup bucket and a daily cron that matches the code", () => {
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(config.r2_buckets, [{ binding: "BACKUPS", bucket_name: "rootorial-backups" }]);
  assert.ok(config.triggers.crons.includes(BACKUP_CRON), `${BACKUP_CRON} is not in wrangler.jsonc`);
  assert.match(readFileSync(new URL("../src/server.ts", import.meta.url), "utf8"), /controller\.cron === BACKUP_CRON/);
});
