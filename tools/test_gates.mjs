#!/usr/bin/env node
// 게이트 자신이 나쁜 변경을 아직 거부하는지 본다. 한 번도 실패해 본 적 없는 게이트는 아무것도 증명하지 않는다.
//
//   node tools/test_gates.mjs [--only <글귀>] [--keep]
//
// 저장소(추적되는 파일과 아직 커밋하지 않은 새 파일)를 임시 폴더에 복사해 그 자체를 git 저장소로 만들고,
// 알려진 나쁜 변경을 하나씩 심어 해당 게이트의 명령을 돌린다. 게이트가 기대한 종료 코드와 기대한 까닭(출력의 글귀)으로
// 거부해야 통과다. 심을 자리를 찾지 못하면 그것도 실패다(코드가 바뀌어 이 시험이 더는 아무것도 심지 못하는 것을 가리지 않는다).
// 심지 않은 그대로는 통과해야 한다는 것도 본다(무엇이든 거부하는 게이트도 쓸모없다).
// 출력은 libtest 꼴이다(Sillok 과 같다).
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const repo = resolve(".");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const work = mkdtempSync(join(tmpdir(), "rootorial-gates-"));
const sh = (cmd, args, cwd = work, env = {}) => {
  const res = spawnSync(cmd, args, { cwd, encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 1 << 28, timeout: 600_000 });
  return { status: res.status, out: `${res.stdout ?? ""}${res.stderr ?? ""}` };
};
const git = (...a) => execFileSync("git", a, { cwd: work, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const listed = (args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
for (const f of new Set([...listed(["ls-files", "-z"]), ...listed(["ls-files", "-z", "--others", "--exclude-standard"])])) {
  // 파일만 옮긴다. 지워진 파일과, 폴더를 가리키는 링크(public/python-runtime 을 링크로 둔 작업 폴더)는 건너뛴다.
  if (!existsSync(join(repo, f)) || !lstatSync(join(repo, f)).isFile()) continue;
  mkdirSync(dirname(join(work, f)), { recursive: true });
  cpSync(join(repo, f), join(work, f));
}
symlinkSync(join(repo, "node_modules"), join(work, "node_modules"));
git("init", "-q", "-b", "main");
git("add", "-A");
git("-c", "user.name=gates", "-c", "user.email=gates@localhost", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "base");
const reset = () => {
  git("reset", "-q", "--hard", "HEAD");
  git("clean", "-q", "-fd", "-e", "node_modules");
};

// 마이그레이션 시험은 지금 있는 파일 수에서 다음 번호를 셈한다(파일이 늘어도 시험이 낡지 않게). drizzle 은 0000 부터 센다.
const migrationFiles = readdirSync(join(repo, "drizzle")).filter((f) => f.endsWith(".sql")).sort();
const nth = (n) => String(n).padStart(4, "0");
const NEXT = nth(migrationFiles.length);
const SKIP = nth(migrationFiles.length + 1);
const LAST = migrationFiles.at(-1);
const GOOD_SQL = "CREATE TABLE `gate_probe` (`id` text PRIMARY KEY NOT NULL);\n";

/** 새 마이그레이션을 장부(_journal.json)에 올린다: db:generate 가 하는 일을 흉내 낸다. */
function addToJournal(tag) {
  const path = join(work, "drizzle/meta/_journal.json");
  const journal = JSON.parse(readFileSync(path, "utf8"));
  journal.entries.push({ idx: journal.entries.length, version: "6", when: 1800000000000, tag, breakpoints: true });
  writeFileSync(path, `${JSON.stringify(journal, null, 2)}\n`);
}
const newMigration = (name, sql = GOOD_SQL, journal = true) => () => {
  writeFileSync(join(work, "drizzle", `${name}.sql`), sql);
  if (journal) addToJournal(name);
};
/** [파일, 찾을 글, 바꿀 글] (찾을 글이 null 이면 파일 끝에 덧붙인다. 파일이 없으면 만든다) */
const edit = (file, find, replacement) => () => {
  const path = join(work, file);
  if (find === null) {
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, replacement);
    return;
  }
  const text = readFileSync(path, "utf8");
  if (!text.includes(find)) throw new Error(`심을 자리를 찾지 못했다: ${file} 에 \`${find}\``);
  writeFileSync(path, text.replace(find, replacement));
};

const migrations = { cmd: ["node", "tools/migrations_gate.mjs", "--base-rev", "HEAD", "--no-drift"] };
const drift = { cmd: ["node", "tools/migrations_gate.mjs", "--base-rev", "HEAD"] };
const d1 = { cmd: ["node", "tools/d1_apply_gate.mjs", "--base-rev", "HEAD"] };
// 허용 목록은 복사본이 아니라 저장소의 것을 읽힌다: 후보가 목록을 늘려 새 진단을 가리지 못한다는 것까지 본다.
const structure = { cmd: ["node", "tools/structure.mjs", "--allow", join(repo, "tools/structure.allow")] };
const lint = { cmd: ["node", "tools/lint_gate.mjs", "--allow", join(repo, "tools/lint.allow")] };
const runner = (...extra) => ({ cmd: ["node", "tools/gates.mjs", "--base", "HEAD", ...extra] });

// 압축되지 않는 글 약 400 KiB: gzip 으로 +10% 를 넘긴다(지금 Worker 는 gzip 약 2.3 MiB).
function bloat() {
  let seed = 42;
  let text = "";
  while (text.length < 400 * 1024) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    text += seed.toString(36);
  }
  return `\nexport const GATE_PROBE_BLOAT = "${text}";\nif (GATE_PROBE_BLOAT.length < 0) console.log(GATE_PROBE_BLOAT);\n`;
}

const CASES = [
  // ── 심지 않은 그대로는 통과한다 ──
  { name: "그대로: 마이그레이션 게이트 통과", plant: () => {}, ...drift, status: 0, expect: "migrations gate: PASS" },
  { name: "그대로: 새 마이그레이션이 없으면 배포 순서 게이트 통과", plant: () => {}, ...d1, status: 0, expect: "no new migrations" },
  { name: "그대로: 층 구조 통과", plant: () => {}, ...structure, status: 0, expect: "structure: 0 new" },
  { name: "그대로: 린트 통과", plant: () => {}, ...lint, status: 0, expect: "lint: 오류 0" },
  { name: "그대로: 실행기는 바뀐 것이 없으면 GREEN", plant: () => {}, ...runner(), status: 0, expect: "판정: GREEN" },
  { name: "바르게 더한 마이그레이션은 통과", plant: newMigration(`${NEXT}_gate_probe`), ...migrations, status: 0, expect: `migrations: new ${NEXT}_gate_probe.sql` },

  // ── 마이그레이션: 적용된 것은 그대로, 번호는 이어지고, 장부와 맞고, 빈 DB 에 올라가고, 스키마와 같다 ──
  { name: "적용된 마이그레이션을 고침", plant: edit(`drizzle/${migrationFiles[0]}`, null, "\n-- edited\n"), ...migrations, status: 1, expect: `${migrationFiles[0]}: changed since` },
  { name: "적용된 마이그레이션을 지움", plant: () => rmSync(join(work, "drizzle", LAST)), ...migrations, status: 1, expect: `${LAST}: removed` },
  { name: "번호를 건너뛴 새 마이그레이션", plant: newMigration(`${SKIP}_gate_probe`), ...migrations, status: 1, expect: `expected the name to start with ${NEXT}_` },
  { name: "이미 쓴 번호를 다시 씀", plant: newMigration(`${LAST.slice(0, 4)}_gate_probe`), ...migrations, status: 1, expect: "expected the name to start with" },
  { name: "장부에 없는 새 마이그레이션", plant: newMigration(`${NEXT}_gate_probe`, GOOD_SQL, false), ...migrations, status: 1, expect: "is not in drizzle/meta/_journal.json" },
  { name: "빈 DB 에 올라가지 않는 마이그레이션", plant: newMigration(`${NEXT}_gate_probe`, "ALTER TABLE `no_such_table` ADD `x` text;\n"), ...migrations, status: 1, expect: "does not apply to a fresh database" },
  { name: "스키마만 고치고 마이그레이션을 빠뜨림", plant: edit("db/schema.ts", `  importedAt: integer("imported_at").notNull(),`, `  importedAt: integer("imported_at").notNull(),\n  gateProbe: text("gate_probe"),`), ...drift, status: 1, expect: "schema drift" },

  // ── 배포 순서: 새 마이그레이션은 사람이 운영 D1 에 먼저 적용했다고 적어야 한다 ──
  { name: "새 마이그레이션인데 적용 확인이 없음", plant: newMigration(`${NEXT}_gate_probe`), ...d1, status: 2, expect: "BLOCKED — not confirmed as applied" },
  { name: "다른 번호만 적용했다고 적음", plant: newMigration(`${NEXT}_gate_probe`), ...d1, env: { D1_APPLIED: `D1-Applied: ${LAST}` }, status: 2, expect: `not confirmed as applied to the production D1: ${NEXT}_gate_probe.sql` },
  { name: "적용했다고 적으면 PASS 가 아니라 ACCEPTED", plant: newMigration(`${NEXT}_gate_probe`), ...d1, env: { D1_APPLIED: `D1-Applied: ${NEXT}` }, status: 3, expect: "ACCEPTED — a person wrote" },
  { name: "실행기: 새 마이그레이션은 확인 없이는 초록이 아님", plant: newMigration(`${NEXT}_gate_probe`), ...runner("--only", "3,7"), status: 1, expect: "NOT GREEN (7=BLOCKED)" },
  { name: "실행기: 마이그레이션 실패는 받아들일 수 없음", plant: edit(`drizzle/${migrationFiles[0]}`, null, "\n-- edited\n"), ...runner("--only", "3", "--accept", "3=괜찮다"), status: 1, expect: "NOT GREEN (3=FAIL)" },

  // ── 층 구조: 저장소는 서버 모듈에서만 만진다 ──
  { name: "화면이 DB 를 직접 들여옴", plant: edit("src/components/AdminLink.tsx", null, `\nimport { getDb } from "../../db/index";\nexport const gateProbe = getDb;\n`), ...structure, status: 1, expect: "error[ui-imports-server]: src/components/AdminLink.tsx" },
  { name: "서버 모듈이 아닌 곳에서 D1 을 만짐", plant: edit("src/features/feedback/feedback.ts", null, `\nexport const gateProbe = (db: D1Database) => db.prepare("SELECT 1");\n`), ...structure, status: 1, expect: "error[storage-outside-server-module]: src/features/feedback/feedback.ts" },
  { name: "커리큘럼 자료가 화면을 들여옴", plant: edit("src/data/discussionScopes.ts", null, `\nimport { AdminLink } from "../components/AdminLink";\nexport const gateProbe = AdminLink;\n`), ...structure, status: 1, expect: "error[leaf-imports-up]: src/data/discussionScopes.ts" },
  { name: "허용된 부채가 늘어남", plant: () => { edit("src/features/feedback/feedback.ts", null, `\nimport { verifyToken } from "@clerk/backend";\nexport const gateProbe = (db: D1Database) => [verifyToken, db];\n`)(); writeFileSync(join(work, ".structure-probe.allow"), "storage-outside-server-module src/features/feedback/feedback.ts 1\n"); }, cmd: ["node", "tools/structure.mjs", "--allow", ".structure-probe.allow"], status: 1, expect: "src/features/feedback/feedback.ts: 2 found, 1 allowed" },
  { name: "허용 목록을 후보가 늘려도 소용없음", plant: () => { edit("src/components/AdminLink.tsx", null, `\nimport { getDb } from "../../db/index";\nexport const gateProbe = getDb;\n`)(); appendFileSync(join(work, "tools/structure.allow"), "ui-imports-server src/components/AdminLink.tsx 9\nstorage-outside-server-module src/components/AdminLink.tsx 9\n"); }, ...structure, status: 1, expect: "error[ui-imports-server]" },

  // ── 린트: 오류는 0, 경고는 허용 건수를 넘지 않는다 ──
  { name: "새 종류의 린트 오류", plant: edit("src/features/feedback/feedback.ts", null, `\nexport function gateProbe() {\n  debugger;\n}\n`), ...lint, status: 1, expect: "error[lint/suspicious/noDebugger]" },
  { name: "경고가 허용 건수를 넘음", plant: edit("src/features/feedback/feedback.ts", null, `\nexport const gateProbe = (value: any) => value;\n`), ...lint, status: 1, expect: "error[lint/suspicious/noExplicitAny]" },

  // ── 실행기: 보호 경로 ──
  { name: "실행기: 게이트 도구를 바꾸면 통과해도 초록이 아님", plant: edit("tools/structure.mjs", null, "\n// touched\n"), ...runner("--only", "none"), status: 1, expect: "보호 경로가 바뀌어 사람이 본다" },
  { name: "실행기: CI 를 바꾸면 통과해도 초록이 아님", plant: edit(".github/workflows/ci.yml", null, "\n# touched\n"), ...runner("--only", "none"), status: 1, expect: ".github/workflows/ci.yml" },

  // ── 번들 크기: 한 변경에서 +10% ── (두 번 빌드한다. 가장 느린 경우라 맨 뒤에 둔다)
  { name: "Worker 번들이 10% 넘게 커짐", plant: edit("src/server.ts", null, bloat()), cmd: ["node", "tools/bundle_gate.mjs", "--base-dir", "{pristine}", "--output", "{out}"], status: 1, expect: "| FAIL |", pristine: true },
];

// 번들 시험의 기준: 심지 않은 복사본 하나를 따로 둔다(같은 커밋, 같은 node_modules).
let pristine = null;
function needPristine() {
  if (pristine) return pristine;
  pristine = mkdtempSync(join(tmpdir(), "rootorial-gates-base-"));
  cpSync(work, pristine, { recursive: true, verbatimSymlinks: true, filter: (src) => !src.startsWith(join(work, ".git")) });
  return pristine;
}

let passed = 0;
let failed = 0;
const failures = [];
for (const c of CASES) {
  if (only && !c.name.includes(only)) continue;
  reset();
  let verdict = "ok";
  let detail = "";
  try {
    if (c.pristine) needPristine();
    c.plant();
    const out = mkdtempSync(join(tmpdir(), "rootorial-gates-out-"));
    const cmd = c.cmd.map((a) => a.replace("{pristine}", pristine ?? "").replace("{out}", out));
    const res = sh(cmd[0], cmd.slice(1), work, c.env);
    rmSync(out, { recursive: true, force: true });
    if (res.status !== c.status) {
      verdict = "FAILED";
      detail = `종료 코드 ${res.status}, 기대 ${c.status}`;
    } else if (!res.out.includes(c.expect)) {
      verdict = "FAILED";
      detail = `출력에 기대한 글귀가 없다: ${c.expect}`;
    }
    if (verdict === "FAILED") detail += `\n${res.out.split("\n").slice(-25).join("\n")}`;
  } catch (e) {
    verdict = "FAILED";
    detail = e.message;
  }
  console.log(`test ${c.name} ... ${verdict}`);
  if (verdict === "ok") passed++;
  else {
    failed++;
    failures.push(`---- ${c.name} ----\n$ ${c.cmd.join(" ")}\n${detail}\n`);
  }
}

if (failures.length) console.log(`\nfailures:\n\n${failures.join("\n")}`);
console.log(`\ntest result: ${failed ? "FAILED" : "ok"}. ${passed} passed; ${failed} failed`);
if (!process.argv.includes("--keep")) {
  rmSync(work, { recursive: true, force: true });
  if (pristine) rmSync(pristine, { recursive: true, force: true });
} else console.log(`복사본: ${work}`);
process.exit(failed ? 1 : 0);
