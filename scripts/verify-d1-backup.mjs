// 백업 파일이 되살아나는지 본다. 운영 D1 에 손대지 않는다: 메모리 SQLite 에 올려 보고 표와 줄 수를 적는다.
//
//   npx wrangler r2 object get rootorial-backups/d1/rootorial/2026-12-09.sql.gz --file backup.sql.gz --remote
//   npx wrangler r2 object get rootorial-backups/d1/rootorial/latest.json --file latest.json --remote
//   node scripts/verify-d1-backup.mjs backup.sql.gz latest.json
//
// latest.json 을 주면 체크섬과 표마다의 줄 수를 그것과 견준다(그 백업이 latest 가 가리키는 것일 때만 뜻이 있다).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";

const [file, latestFile] = process.argv.slice(2);
if (!file) {
  console.error("usage: node scripts/verify-d1-backup.mjs <backup.sql.gz> [latest.json]");
  process.exit(2);
}
const bytes = readFileSync(file);
const sha256 = createHash("sha256").update(bytes).digest("hex");
const database = new DatabaseSync(":memory:");
database.exec(gunzipSync(bytes).toString("utf8"));
const tables = database
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map(({ name }) => ({ name, rows: database.prepare(`SELECT count(*) AS n FROM "${name}"`).get().n }));
const integrity = database.prepare("PRAGMA integrity_check").get().integrity_check;
const foreignKeys = database.prepare("PRAGMA foreign_key_check").all().length;
console.log(`sha256 ${sha256}`);
console.log(`${tables.length} tables, ${tables.reduce((total, table) => total + table.rows, 0)} rows, integrity ${integrity}, foreign key violations ${foreignKeys}`);
for (const table of tables) console.log(`  ${table.name}: ${table.rows}`);
let failed = integrity !== "ok" || foreignKeys > 0;
if (latestFile) {
  const latest = JSON.parse(readFileSync(latestFile, "utf8"));
  if (latest.sha256 !== sha256) {
    console.error(`checksum differs from latest.json (${latest.sha256}): is this the backup it points to (${latest.key})?`);
    failed = true;
  }
  const expected = new Map(latest.tables.map((table) => [table.name, table.rows]));
  for (const table of tables) {
    if (expected.get(table.name) !== table.rows) {
      console.error(`row count differs for ${table.name}: restored ${table.rows}, recorded ${expected.get(table.name)}`);
      failed = true;
    }
  }
  if (!failed) console.log("matches latest.json");
}
process.exit(failed ? 1 : 0);
