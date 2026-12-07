#!/usr/bin/env node
// 번들 크기 게이트 (게이트 6). 배포되는 Worker 가 한 변경에서 얼마나 커졌는가.
//
//   node tools/bundle_gate.mjs --base-dir <기준 작업 트리> [--candidate-dir .] [--output <폴더>] [--max-size-pct 10]
//   node tools/bundle_gate.mjs --measure-only [--candidate-dir .]      # 후보만 재서 숫자를 적는다(기록용)
//
// 두 트리를 같은 도구(후보의 node_modules)로 `vite build` 한 뒤 `wrangler deploy --dry-run` 이 적는
// `Total Upload: … KiB / gzip: … KiB` 를 읽어 견준다. 배포하지 않는다.
// 한도: gzip 크기가 한 변경에서 +10%. 넘으면 어디서 늘었는지 적어 받아들인다(--accept 6=<사유>).
// Cloudflare 의 한도는 압축 전 크기에 걸리므로(WORKER_LIMIT_KIB) 그 여유도 함께 적는다. 그 한도를 넘으면 배포가 안 되므로 실패다.
// 기준 트리에 node_modules 가 없으면: package-lock.json 이 후보와 같을 때는 후보의 것을 빌리고, 다르면 npm ci 를 한다.
// 종료 코드: 0 통과, 1 한도 넘음, 2 판정하지 못함(빌드 실패 등. 통과가 아니다).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name, def) => (args.includes(name) ? args[args.indexOf(name) + 1] : def);
const measureOnly = args.includes("--measure-only");
const baseDir = opt("--base-dir");
const candDir = resolve(opt("--candidate-dir", "."));
const output = resolve(opt("--output", "outputs/bundle"));
const LIMIT_PCT = Number(opt("--max-size-pct", "10"));
// Workers 의 크기 한도: 압축 전 64 MiB(Free·Paid 같다. 압축한 크기에는 한도가 없다).
// https://developers.cloudflare.com/workers/platform/limits/ 에서 2026-12-07 에 읽은 값. 바뀌면 여기를 고친다.
const WORKER_LIMIT_KIB = 64 * 1024;
if (!baseDir && !measureOnly) {
  console.log("bundle: --base-dir is required (or --measure-only)");
  process.exit(2);
}
mkdirSync(output, { recursive: true });

const blocked = (msg) => {
  console.log(`bundle: ${msg}`);
  process.exit(2);
};
const bin = (name) => join(candDir, "node_modules/.bin", name);
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
const run = (label, cmd, cwd) => {
  const res = spawnSync(cmd[0], cmd.slice(1), { cwd, encoding: "utf8", env, maxBuffer: 1 << 28 });
  const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  writeFileSync(join(output, `${label}.log`), out, { flag: "a" });
  if (res.status !== 0) blocked(`${label}: \`${cmd.join(" ")}\` failed in ${cwd} (exit ${res.status})\n${out.slice(-2000)}`);
  return out;
};

function prepare(dir) {
  if (existsSync(join(dir, "node_modules"))) return;
  const lock = (d) => readFileSync(join(d, "package-lock.json"), "utf8");
  if (lock(dir) === lock(candDir)) symlinkSync(join(candDir, "node_modules"), join(dir, "node_modules"));
  else run("base", ["npm", "ci", "--no-audit", "--no-fund"], dir);
}

function measure(label, dir) {
  if (!existsSync(join(dir, "package.json"))) blocked(`${label}: ${dir} is not a checkout`);
  prepare(dir);
  // `npm run build` 가 아니라 vite build 만: tsc 와 llms.txt 다시 쓰기, Python 자산 확인은 크기와 무관하고 다른 게이트가 본다.
  run(label, [bin("vite"), "build"], dir);
  const out = run(label, [bin("wrangler"), "deploy", "--dry-run"], dir);
  const m = /Total Upload:\s*([\d.]+)\s*KiB\s*\/\s*gzip:\s*([\d.]+)\s*KiB/.exec(out);
  if (!m) blocked(`${label}: wrangler did not print "Total Upload" (see ${join(output, `${label}.log`)})`);
  const modules = Number(/Total \((\d+) modules?\)/.exec(out)?.[1] ?? 0);
  return { raw: Number(m[1]), gzip: Number(m[2]), modules };
}

const cand = measure("candidate", candDir);
const base = measureOnly ? null : measure("base", resolve(baseDir));
const pct = (b, c) => (b === 0 ? (c === 0 ? 0 : Infinity) : ((c - b) / b) * 100);
const signed = (d) => `${d >= 0 ? "+" : ""}${d.toFixed(2)}%`;
const overLimit = cand.raw > WORKER_LIMIT_KIB;
let failed = overLimit;

const lines = [];
if (base) {
  const d = pct(base.gzip, cand.gzip);
  const over = d > LIMIT_PCT;
  failed ||= over;
  lines.push(
    "| 지표 | 기준 | 후보 | 변화 | 한도 | 판정 |",
    "|---|---:|---:|---:|---:|---|",
    `| Worker 업로드 (gzip) | ${base.gzip} KiB | ${cand.gzip} KiB | ${signed(d)} | +${LIMIT_PCT}% | ${over ? "FAIL" : "PASS"} |`,
    `| Worker 업로드 (압축 전) | ${base.raw} KiB | ${cand.raw} KiB | ${signed(pct(base.raw, cand.raw))} | ${WORKER_LIMIT_KIB} KiB | ${overLimit ? "FAIL" : "PASS"} |`,
    `| 모듈 수 (참고) | ${base.modules} | ${cand.modules} | - | - | 참고 |`,
  );
} else {
  lines.push("| 지표 | 후보 |", "|---|---:|", `| Worker 업로드 (gzip) | ${cand.gzip} KiB |`, `| Worker 업로드 (압축 전) | ${cand.raw} KiB |`, `| 모듈 수 | ${cand.modules} |`);
}
const headroom = `Cloudflare 한도(압축 전 ${WORKER_LIMIT_KIB} KiB)의 ${((cand.raw / WORKER_LIMIT_KIB) * 100).toFixed(1)}% 를 쓴다.`;
const md = `# 번들 크기\n\n${lines.join("\n")}\n\n${headroom}\n\nbundle gate: ${failed ? "FAIL" : "PASS"}\n`;
writeFileSync(join(output, "gate.md"), md);
console.log(md);
process.exit(failed ? 1 : 0);
