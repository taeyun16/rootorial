#!/usr/bin/env node
// 마이그레이션 게이트 (게이트 3).
//
//   node tools/migrations_gate.mjs --base-rev <기준> [--root <폴더>] [--no-drift]
//
// 1) 기준 커밋에 있던 마이그레이션은 바이트까지 그대로여야 한다(이미 운영 D1 에 적용됐다. 고치면 환경마다 스키마가 갈린다).
// 2) 새 파일은 번호가 이어져야 한다(0000_, 0001_, …. 빈 번호·겹친 번호 없음). drizzle-kit 이 0000 부터 센다.
// 3) drizzle 의 장부(drizzle/meta/_journal.json)가 파일과 같은 순서·이름이어야 한다. 장부가 어긋나면 다음
//    `npm run db:generate` 가 엉뚱한 번호를 낸다. (wrangler 는 장부가 아니라 파일 이름 순서로 적용한다.)
// 4) 전체를 빈 SQLite 에 차례로 올릴 수 있어야 한다.
// 5) db/schema.ts 가 마이그레이션과 같아야 한다: 임시 복사본에서 `drizzle-kit generate` 가 새 파일을 내면
//    스키마만 고치고 마이그레이션을 빠뜨린 것이다. `--no-drift` 로 끈다(drizzle-kit 이 없는 곳).
// 종료 코드: 0 통과, 1 실패, 2 판정하지 못함(git 이 기준을 읽지 못함, sqlite·drizzle-kit 없음. 통과가 아니다).
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const root = resolve(opt("--root") ?? ".");
const base = opt("--base-rev");
const DIR = "drizzle";
if (!base) {
  console.log("migrations: --base-rev is required");
  process.exit(2);
}

let baseFiles;
try {
  baseFiles = execFileSync("git", ["ls-tree", "-r", "--name-only", base, "--", `${DIR}/`], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    .split("\n")
    .filter((f) => /^drizzle\/[^/]+\.sql$/.test(f));
} catch (e) {
  console.log(`migrations: cannot read base ${base}: ${String(e.message).split("\n")[0]}`);
  process.exit(2);
}

const files = readdirSync(join(root, DIR)).filter((f) => f.endsWith(".sql")).sort();
let failed = 0;
const fail = (msg) => {
  failed++;
  console.log(`  FAIL ${msg}`);
};

// 1) 기준에 있던 파일은 그대로
for (const path of baseFiles) {
  const name = path.slice(DIR.length + 1);
  const before = execFileSync("git", ["show", `${base}:${path}`]);
  let after = null;
  try {
    after = readFileSync(join(root, path));
  } catch {}
  if (!after) fail(`${name}: removed (applied migrations are immutable)`);
  else if (!before.equals(after)) fail(`${name}: changed since ${base.slice(0, 12)} (add a new migration instead)`);
}

// 2) 번호가 이어진다
files.forEach((f, i) => {
  const want = `${String(i).padStart(4, "0")}_`;
  if (!f.startsWith(want)) fail(`${f}: expected the name to start with ${want}`);
});

// 3) 장부가 파일과 같다
try {
  const journal = JSON.parse(readFileSync(join(root, DIR, "meta/_journal.json"), "utf8"));
  const tags = journal.entries.map((e) => `${e.tag}.sql`);
  journal.entries.forEach((e, i) => {
    if (e.idx !== i) fail(`journal: entry ${e.tag} has idx ${e.idx}, expected ${i}`);
  });
  for (const f of files) if (!tags.includes(f)) fail(`journal: ${f} is not in drizzle/meta/_journal.json (generate it with npm run db:generate, or add the entry by hand)`);
  for (const t of tags) if (!files.includes(t)) fail(`journal: ${t} is in the journal but the file is missing`);
  if (!failed && tags.join() !== files.join()) fail("journal: entries are not in file order");
} catch (e) {
  fail(`journal: cannot read drizzle/meta/_journal.json: ${e.message}`);
}

// 4) 빈 DB 에 올라간다
let tables = 0;
try {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) {
    try {
      db.exec(readFileSync(join(root, DIR, f), "utf8"));
    } catch (e) {
      fail(`${f}: does not apply to a fresh database: ${e.message}`);
      break;
    }
  }
  tables = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get().n;
} catch (e) {
  console.log(`migrations: sqlite unavailable: ${e.message}`);
  process.exit(2);
}

// 5) 스키마가 마이그레이션과 같다
let drift = "skipped";
if (!args.includes("--no-drift") && !failed) {
  const kit = resolve("node_modules/.bin/drizzle-kit");
  if (!existsSync(kit)) {
    console.log("migrations: drizzle-kit is not installed, cannot compare db/schema.ts with the migrations (run npm ci, or pass --no-drift)");
    process.exit(2);
  }
  const work = mkdtempSync(join(tmpdir(), "rootorial-drift-"));
  try {
    for (const p of [DIR, "db", "drizzle.config.ts", "package.json"]) cpSync(join(root, p), join(work, p), { recursive: true });
    symlinkSync(resolve("node_modules"), join(work, "node_modules"));
    const run = spawnSync(kit, ["generate"], { cwd: work, encoding: "utf8" });
    const made = readdirSync(join(work, DIR)).filter((f) => f.endsWith(".sql") && !files.includes(f));
    if (run.status !== 0) {
      console.log(`migrations: drizzle-kit generate failed (exit ${run.status})\n${(run.stdout + run.stderr).slice(-1500)}`);
      process.exit(2);
    }
    if (made.length) {
      const sql = readFileSync(join(work, DIR, made[0]), "utf8").split("\n").slice(0, 6).join("\n        ");
      fail(`schema drift: db/schema.ts differs from the migrations. npm run db:generate would write ${made[0]}:\n        ${sql}`);
      drift = "drift";
    } else drift = "in sync";
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const added = files.filter((f) => !baseFiles.includes(`${DIR}/${f}`));
console.log(`migrations: ${files.length} files (${baseFiles.length} from base, ${added.length} new), ${tables} tables on a fresh database, schema ${drift}`);
for (const f of added) console.log(`migrations: new ${f}`);
console.log(`migrations gate: ${failed ? "FAIL" : "PASS"}`);
process.exit(failed ? 1 : 0);
