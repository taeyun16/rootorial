#!/usr/bin/env node
// 린트 게이트(Biome). 오류는 하나도 없어야 하고, 경고로 둔 규칙(갚을 부채)은 허용 목록의 건수를 넘지 않아야 한다.
//
//   node tools/lint_gate.mjs [--allow <허용 목록>] [--root <폴더>] [--update-allow]
//
// 허용 목록(tools/lint.allow)은 `규칙 건수` 한 줄씩이다. 게이트는 기준 커밋의 목록으로 판정한다: 건수가 늘면 실패,
// 줄었으면 통과하고 같은 변경에서 --update-allow 로 목록을 좁히라고 알린다. 기준에 목록이 없으면(처음 들일 때) 작업 폴더의 것을 쓴다.
// 규칙은 biome.json 에 있다. 종료 코드: 0 통과, 1 거부, 2 돌리지 못함.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const root = resolve(arg("--root") ?? ".");
const local = join(root, "tools/lint.allow");
let allowPath = arg("--allow") ?? local;
if (!existsSync(allowPath)) {
  console.log(`lint: ${allowPath} 가 없어 ${local} 로 판정한다(처음 들이는 변경)`);
  allowPath = local;
}

const run = spawnSync("npx", ["--no-install", "biome", "lint", "--reporter=json", "--max-diagnostics=none", "."], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
let report;
try {
  report = JSON.parse(run.stdout);
} catch {
  console.error(`lint: Biome 를 돌리지 못했다 (종료 코드 ${run.status})\n${(run.stderr || run.stdout || "").slice(0, 2000)}`);
  process.exit(2);
}

const where = (d) => `${d.location?.path ?? "?"}:${d.location?.start?.line ?? "?"}`;
const errors = report.diagnostics.filter((d) => d.severity === "error" || d.severity === "fatal");
const warnings = new Map();
for (const d of report.diagnostics.filter((d) => d.severity === "warning")) (warnings.get(d.category) ?? warnings.set(d.category, []).get(d.category)).push(d);

if (process.argv.includes("--update-allow")) {
  const lines = [...warnings].sort(([a], [b]) => a.localeCompare(b)).map(([rule, list]) => `${rule} ${list.length}`);
  writeFileSync(local, `# 경고로 둔 린트 규칙과 그 건수(갚을 부채). 늘면 게이트가 실패한다. 줄였으면 node tools/lint_gate.mjs --update-allow\n${lines.join("\n")}\n`);
  console.log(`lint: ${local} 를 다시 썼다 (${lines.length}개 규칙, 경고 ${report.summary.warnings}건)`);
}

const allow = new Map();
if (existsSync(allowPath)) {
  for (const line of readFileSync(allowPath, "utf8").split("\n")) {
    const m = /^(\S+)\s+(\d+)$/.exec(line.trim());
    if (m) allow.set(m[1], Number(m[2]));
  }
}

let failed = false;
for (const d of errors) {
  failed = true;
  console.log(`error[${d.category}]: ${where(d)} ${d.message}`);
}
let shrunk = 0;
for (const [rule, list] of [...warnings].sort(([a], [b]) => a.localeCompare(b))) {
  const allowed = allow.get(rule) ?? 0;
  if (list.length > allowed) {
    failed = true;
    console.log(`error[${rule}]: 경고 ${list.length}건, 허용 ${allowed}건. 늘어난 만큼 고친다. 지금 있는 곳:`);
    for (const d of list) console.log(`    ${where(d)}`);
  } else if (list.length < allowed) shrunk += allowed - list.length;
}
for (const [rule, allowed] of allow) if (!warnings.has(rule) && allowed > 0) shrunk += allowed;
console.log(`lint: 오류 ${errors.length}, 경고 ${report.summary.warnings} (허용 ${[...allow.values()].reduce((a, b) => a + b, 0)}), 파일 ${report.summary.changed + report.summary.unchanged}개`);
if (shrunk && !failed) console.log(`lint: 경고가 ${shrunk}건 줄었다. 같은 변경에서 --update-allow 로 목록을 좁힌다`);
process.exit(failed ? 1 : 0);
