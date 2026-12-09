// 매일 한 번 운영 D1 을 덤프해 R2(`rootorial-backups`, 공개 주소 없음)에 둔다. D1 과 R2 모두 binding 으로 닿으므로
// API 토큰이 없다. 지우는 것은 버킷의 lifecycle 규칙(`d1/` 35일)이 한다. 되살리기는 docs/data-management.md 4절.
import { dumpDatabase, type DumpDatabase } from "./d1-dump.server.ts";

/** UTC 18:17 = 한국 03:17. wrangler.jsonc 의 crons 와 같아야 한다(tests/d1-backup.test.mjs 가 본다). */
export const BACKUP_CRON = "17 18 * * *";
export const BACKUP_PREFIX = "d1/rootorial/";

export type BackupBindings = { DB?: D1Database; BACKUPS?: R2Bucket };
export type BackupOutcome =
  | { ok: true; key: string; bytes: number; sha256: string; tables: number; rows: number }
  | { ok: false; reason: "no-database" | "no-bucket" };

async function gzip(text: string): Promise<ArrayBuffer> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function backupDatabase(env: BackupBindings, now = new Date()): Promise<BackupOutcome> {
  if (!env.DB) return { ok: false, reason: "no-database" };
  if (!env.BACKUPS) return { ok: false, reason: "no-bucket" };
  const dump = await dumpDatabase(env.DB as unknown as DumpDatabase);
  const body = await gzip(dump.sql);
  const sha256 = await sha256Hex(body);
  const rows = dump.tables.reduce((total, table) => total + table.rows, 0);
  // 날짜가 이름이다: 같은 날 다시 돌면 덮어쓴다. 시각은 metadata 에 있다.
  const key = `${BACKUP_PREFIX}${now.toISOString().slice(0, 10)}.sql.gz`;
  await env.BACKUPS.put(key, body, {
    httpMetadata: { contentType: "application/gzip" },
    customMetadata: { sha256, createdAt: now.toISOString(), tables: String(dump.tables.length), rows: String(rows), sqlBytes: String(dump.sql.length) },
  });
  // 가장 새 백업이 무엇이고 표마다 몇 줄이었는지. 되살린 뒤 줄 수를 견주는 데 쓴다.
  await env.BACKUPS.put(`${BACKUP_PREFIX}latest.json`, JSON.stringify({ key, sha256, bytes: body.byteLength, createdAt: now.toISOString(), tables: dump.tables }, null, 2), {
    httpMetadata: { contentType: "application/json" },
  });
  return { ok: true, key, bytes: body.byteLength, sha256, tables: dump.tables.length, rows };
}

/** cron 에서 부른다. 실패는 삼키지 않는다: 오류로 끝나야 Workers 의 로그와 cron 기록에 실패로 남는다. */
export async function runScheduledBackup(env: BackupBindings): Promise<void> {
  const outcome = await backupDatabase(env);
  if (!outcome.ok) {
    console.error(`[backup] skipped: ${outcome.reason}`);
    throw new Error(`D1 backup did not run: ${outcome.reason}`);
  }
  console.log(`[backup] stored ${outcome.key} (${outcome.bytes} bytes, sha256 ${outcome.sha256}, ${outcome.tables} tables, ${outcome.rows} rows)`);
}
