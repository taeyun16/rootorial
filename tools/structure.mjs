#!/usr/bin/env node
// 층 구조 검사 (게이트 4). rootorial 에서 실제로 지켜지고 있는 경계만 본다(2026-12-07 에 잰 import 그래프에서 뽑았다).
//
//   node tools/structure.mjs --allow <허용 목록> [--root <폴더>] [--update-allow <파일>]
//
// 저장소(D1·Durable Object·Clerk 서버 API)에 닿는 코드는 서버 모듈에만 둔다. 서버 모듈은:
//   src/server.ts, src/start.ts, src/durable-objects/**, 이름이 *.functions.ts(서버 함수)·*.server.ts 인 파일.
// 화면(components·routes)은 서버 함수(*.functions.ts)를 불러 데이터를 얻고 저장소를 직접 알지 못한다.
//
// 규칙
//   storage-outside-server-module  서버 모듈이 아닌 파일이 저장소를 만진다(`cloudflare:workers`, db/, drizzle-orm,
//                                  @clerk/backend, Clerk 의 /server 를 들여오거나 D1Database·`.prepare(` 를 쓴다)
//   ui-imports-server              components·routes·data·styles 가 *.server 모듈, db/, durable-objects 를 들여온다
//   leaf-imports-up                db/ 와 src/data 가 components·features·routes 를 들여온다(스키마와 커리큘럼 자료는 잎이다)
//   route-imported                 routes 의 파일을 routeTree.gen.ts 밖에서 들여온다
//
// components 와 features 사이에는 층이 없다(서로 들여온다: 386건과 40건). 그래서 그 방향은 보지 않는다.
// 이미 있는 부채는 허용 목록(`규칙 파일 건수`)이 덮는다. 목록보다 건수가 늘거나 목록에 없는 진단은 실패한다.
// 목록은 후보가 아니라 기준 커밋의 것을 읽혀야 한다: 후보가 목록을 늘려 새 진단을 가리지 못한다.
// 종료 코드: 0 통과, 1 새 진단, 2 판정하지 못함(목록 없음 등. 통과가 아니다).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const root = opt("--root") ?? ".";
const allowPath = opt("--allow");
const updatePath = opt("--update-allow");

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const imports = (text) => [...text.matchAll(/(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|^\s*import\s*["']([^"']+)["']/gm)].map((m) => m[1] ?? m[2] ?? m[3]);
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

const isServerModule = (rel) => rel === "src/server.ts" || rel === "src/start.ts" || rel.startsWith("src/durable-objects/") || /\.(functions|server)\.tsx?$/.test(rel);
const STORAGE_PACKAGE = /^(cloudflare:workers|drizzle-orm(\/.*)?|@clerk\/backend(\/.*)?|@clerk\/tanstack-react-start\/server)$/;
const UI = ["src/components/", "src/routes/", "src/data/", "src/styles/"];

/** 들여오는 경로를 저장소 뿌리 기준 경로로 푼다(패키지는 null). `@/` 는 뿌리다(tsconfig paths). */
function target(rel, spec) {
  if (spec.startsWith("@/")) return spec.slice(2);
  if (spec.startsWith(".")) return normalize(join(dirname(rel), spec)).replaceAll("\\", "/");
  return null;
}

const diags = [];
const add = (rule, file, line, msg) => diags.push({ rule, file, line, msg });

for (const path of [...walk(join(root, "src")), ...walk(join(root, "db"))]) {
  const rel = relative(root, path).replaceAll("\\", "/");
  if (rel === "src/routeTree.gen.ts") continue;
  const text = readFileSync(path, "utf8");
  const code = stripComments(text);
  const lineOf = (needle) => text.split("\n").findIndex((l) => l.includes(needle)) + 1;

  for (const spec of imports(code)) {
    const to = target(rel, spec);
    const line = lineOf(spec);
    const toDb = to !== null && /^db(\/|$)/.test(to);
    if (rel.startsWith("src/") && !isServerModule(rel) && (STORAGE_PACKAGE.test(spec) || toDb)) {
      add("storage-outside-server-module", rel, line, `imports ${spec}`);
    }
    if (UI.some((p) => rel.startsWith(p)) && to !== null && (/\.server(\.tsx?)?$/.test(to) || toDb || to.startsWith("src/durable-objects/"))) {
      add("ui-imports-server", rel, line, `imports ${spec}`);
    }
    if ((rel.startsWith("db/") || rel.startsWith("src/data/")) && to !== null && /^src\/(components|features|routes)\//.test(to)) {
      add("leaf-imports-up", rel, line, `imports ${spec}`);
    }
    if (to?.startsWith("src/routes/") && !rel.startsWith("src/routes/")) add("route-imported", rel, line, `imports ${spec}`);
  }
  if (rel.startsWith("src/") && !isServerModule(rel)) {
    for (const [needle, re] of [["D1Database", /\bD1Database\b/], [".prepare(", /\.prepare\(/]]) {
      if (re.test(code)) add("storage-outside-server-module", rel, lineOf(needle), `uses ${needle}`);
    }
  }
}

// 허용 목록: `규칙 파일 건수`
const counts = new Map();
for (const d of diags) counts.set(`${d.rule} ${d.file}`, (counts.get(`${d.rule} ${d.file}`) ?? 0) + 1);

if (updatePath) {
  const lines = [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k} ${n}`);
  writeFileSync(
    updatePath,
    `# 이미 있는 구조 부채(규칙 파일 건수). 건수가 늘면 게이트가 실패한다. 줄였으면 node tools/structure.mjs --update-allow tools/structure.allow\n${lines.join("\n")}${lines.length ? "\n" : ""}`,
  );
  console.log(`structure: wrote ${lines.length} entries to ${updatePath}`);
  process.exit(0);
}

// 기준 커밋에 목록이 없으면(게이트를 처음 들이는 변경) 작업 폴더의 것으로 판정하고 그렇게 적는다.
let allowFile = allowPath;
const local = join(root, "tools/structure.allow");
if (allowFile && !existsSync(allowFile) && existsSync(local)) {
  console.log(`structure: ${allowFile} 가 없어 ${local} 로 판정한다(처음 들이는 변경)`);
  allowFile = local;
}
if (!allowFile || !existsSync(allowFile)) {
  console.log(`structure: allow-list ${allowFile ?? "(none)"} not found`);
  process.exit(2);
}
const allow = new Map();
for (const line of readFileSync(allowFile, "utf8").split("\n")) {
  const m = /^(\S+)\s+(\S+)\s+(\d+)$/.exec(line.trim());
  if (m) allow.set(`${m[1]} ${m[2]}`, Number(m[3]));
}

let fresh = 0;
for (const [key, n] of [...counts].sort(([a], [b]) => a.localeCompare(b))) {
  const allowed = allow.get(key) ?? 0;
  if (n <= allowed) continue;
  fresh += n - allowed;
  const [rule, file] = key.split(" ");
  console.log(`error[${rule}]: ${file}: ${n} found, ${allowed} allowed`);
  for (const d of diags.filter((x) => x.rule === rule && x.file === file)) console.log(`    ${d.file}:${d.line} ${d.msg}`);
}
let fixed = 0;
for (const [key, allowed] of allow) fixed += Math.max(0, allowed - (counts.get(key) ?? 0));
const known = [...counts].filter(([k, n]) => n <= (allow.get(k) ?? 0)).length;
console.log(`structure: ${fresh} new, ${known} known entries (${diags.length - fresh} diagnostics covered by the allow-list)`);
if (fixed && !fresh) console.log(`structure: ${fixed} allowed diagnostics are now fixed. Narrow the list in the same change: node tools/structure.mjs --update-allow tools/structure.allow`);
process.exit(fresh ? 1 : 0);
