#!/usr/bin/env node
// baton.toml 을 읽어 발동한 게이트를 돌리는 실행기. Sillok 의 tools/gates.mjs 를 옮겨 왔다.
//
//   node tools/gates.mjs --base <기준> [--plan] [--all] [--only <id,id>] [--accept <id>=<사유>]...
//
//   --plan    무엇이 왜 발동하는지만 적는다
//   --all     바뀐 경로와 무관하게 모든 게이트를 돌린다
//   --only    적은 게이트만 돌린다. 나머지는 SKIPPED 로 적는다(CI 에서 다른 job 이 이미 보는 게이트를 두 번 돌리지 않으려고).
//             SKIPPED 는 통과가 아니다: 그 게이트를 본 곳(다른 job)의 결과를 따로 본다.
//   --accept  받아들일 수 있는 게이트(baton.toml 의 accept = true)의 실패를 사유와 함께 받아들인다
//
// 정책은 작업 폴더가 아니라 기준 커밋의 baton.toml 을 쓴다(기준에 없으면 작업 폴더의 것을 쓰고 그렇게 적는다).
// 판정: PASS, FAIL, BLOCKED(돌리지 못함. 통과가 아니다), ACCEPTED(실패를 사유와 함께 받아들였거나, 사람이 확인했다고 적은 것),
// NOT_TRIGGERED.
// 종료 코드: 0 모두 PASS/ACCEPTED/NOT_TRIGGERED(또는 --only 로 건너뜀)이고 보호 경로가 그대로일 때, 1 그 밖.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "smol-toml";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const accepts = new Map(args.flatMap((a, i) => (a === "--accept" ? [args[i + 1].split(/=(.*)/s).slice(0, 2)] : [])));
const only = opt("--only")?.split(",").map((s) => s.trim());
const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

const baseRef = opt("--base");
if (!baseRef) {
  console.error("usage: node tools/gates.mjs --base <rev> [--plan] [--all] [--only <id,id>] [--accept <id>=<reason>]");
  process.exit(1);
}
const base = git("rev-parse", baseRef);

let policyText;
let policyFrom = `기준 ${base.slice(0, 12)}`;
try {
  policyText = git("show", `${base}:baton.toml`);
} catch {
  policyText = readFileSync("baton.toml", "utf8");
  policyFrom = "작업 폴더 (기준 커밋에 baton.toml 이 없다)";
}
const policy = parse(policyText);

// 기준 대비 바뀐 경로: 커밋된 것 + 작업 폴더의 것 + 추적되지 않는 새 파일
const changed = [
  ...new Set([...git("diff", "--name-only", base).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean)),
].sort();

// `/` 로 끝나면 폴더, 아니면 `*` 를 쓸 수 있는 경로(`*` 는 `/` 를 넘지 않는다)
const matches = (pattern, path) =>
  pattern.endsWith("/")
    ? path.startsWith(pattern)
    : new RegExp(`^${pattern.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")}$`).test(path);
const triggeredBy = (patterns) => changed.filter((p) => patterns.some((w) => matches(w, p)));

const protectedHits = triggeredBy([...(policy.protected ?? []), "baton.toml"]);
const logs = resolve("outputs/gates", new Date().toISOString().replace(/[:.]/g, "-"));
let baseDir = null;

function needBaseTree() {
  if (baseDir) return baseDir;
  baseDir = resolve("outputs/base", base.slice(0, 12));
  if (!existsSync(baseDir)) {
    mkdirSync(resolve("outputs/base"), { recursive: true });
    execFileSync("git", ["worktree", "prune"], { stdio: "ignore" });
    execFileSync("git", ["worktree", "add", "--detach", "--force", baseDir, base], { stdio: "ignore" });
  }
  return baseDir;
}

const fill = (s) => s.replaceAll("{base_dir}", baseDir ?? "{base_dir}").replaceAll("{base}", base).replaceAll("{logs}", logs);

function runStep(gate, step, index) {
  const cmd = step.run.map(fill);
  const cwd = resolve(step.in_base ? baseDir : ".", step.dir ?? ".");
  const started = Date.now();
  const res = spawnSync(cmd[0], cmd.slice(1), { cwd, encoding: "utf8", timeout: (step.timeout_secs ?? 1800) * 1000, maxBuffer: 256 * 1024 * 1024 });
  const out = `$ ${cmd.join(" ")}\n(cwd ${cwd})\n${res.stdout ?? ""}${res.stderr ?? ""}`;
  const log = join(logs, `${gate.id}-${index + 1}.log`);
  writeFileSync(log, out);
  const code = res.status;
  const verdict =
    res.error || code === null ? "BLOCKED"
    : code === 0 ? "PASS"
    : (step.blocked ?? []).includes(code) ? "BLOCKED"
    : (step.accepted ?? []).includes(code) ? "ACCEPTED"
    : "FAIL";
  const quotes = (step.quote ?? []).length ? out.split("\n").filter((l) => step.quote.some((q) => l.includes(q))).slice(0, 40) : [];
  return { cmd: cmd.join(" "), verdict, code, secs: ((Date.now() - started) / 1000).toFixed(1), log, quotes };
}

const RANK = ["PASS", "ACCEPTED", "FAIL", "BLOCKED"];
const worst = (vs) => vs.reduce((a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a), "PASS");

console.log(`rootorial gates · 기준 ${base.slice(0, 12)} · 정책: ${policyFrom} · 바뀐 경로 ${changed.length}개`);
if (protectedHits.length) console.log(`보호 경로가 바뀌었다 (게이트가 통과해도 사람이 따로 본다):\n${protectedHits.map((p) => `  ${p}`).join("\n")}`);

const plan = policy.gate.map((gate) => {
  const hits = flag("--all") ? ["(--all)"] : triggeredBy(gate.when);
  return { gate, hits, skipped: Boolean(only && !only.includes(gate.id)) };
});
const results = new Map();

if (flag("--plan")) {
  for (const { gate, hits, skipped } of plan) {
    console.log(
      `${hits.length ? "●" : "○"} ${gate.id} ${gate.name}${hits.length ? ` ← ${hits.slice(0, 3).join(", ")}${hits.length > 3 ? ` 외 ${hits.length - 3}` : ""}` : ""}${skipped && hits.length ? " (--only 로 건너뜀)" : ""}`,
    );
  }
  process.exit(0);
}

mkdirSync(logs, { recursive: true });
const tool = spawnSync(policy.toolchain[0], policy.toolchain.slice(1), { encoding: "utf8" });
const toolchain = (tool.stdout ?? "").trim();
const toolchainOk = !policy.toolchain_expect || toolchain.startsWith(policy.toolchain_expect);
console.log(`툴체인: ${toolchain || "(읽지 못함)"}${toolchainOk ? "" : ` — "${policy.toolchain_expect}" 로 시작해야 한다. 아무 게이트도 돌리지 않는다`}\n`);

for (const { gate, hits, skipped } of plan) {
  let verdict;
  const steps = [];
  if (!hits.length) verdict = "NOT_TRIGGERED";
  else if (skipped) verdict = "SKIPPED";
  else if (!toolchainOk) verdict = "BLOCKED";
  else {
    if (gate.base_tree) needBaseTree();
    for (const [i, step] of (gate.step ?? []).entries()) {
      if (step.when?.length && !flag("--all") && !triggeredBy(step.when).length) continue;
      const result = runStep(gate, step, i);
      steps.push(result);
      // 돌리지 못한 단계 뒤의 단계는 돌리지 않는다(자산이 없는데 빌드를 돌려 실패로 적지 않게)
      if (result.verdict === "BLOCKED") break;
    }
    verdict = worst(steps.map((s) => s.verdict));
  }
  const reason = accepts.get(gate.id);
  if (reason && gate.accept && verdict === "FAIL") verdict = "ACCEPTED";
  results.set(gate.id, verdict);

  console.log(`[${verdict}] ${gate.id} ${gate.name}${verdict === "SKIPPED" ? " (--only 밖. 이 실행에서는 보지 않았다)" : ""}`);
  if (verdict === "ACCEPTED" && reason) console.log(`    받아들인 사유: ${reason}`);
  for (const s of steps) {
    console.log(`    ${s.verdict.padEnd(12)} ${s.secs ?? "-"}s  ${s.cmd}`);
    for (const q of s.quotes) console.log(`        | ${q.trim()}`);
    if (!["PASS", "ACCEPTED"].includes(s.verdict) && s.log) console.log(`        로그: ${s.log}`);
  }
}

const bad = [...results].filter(([, v]) => !["PASS", "ACCEPTED", "NOT_TRIGGERED", "SKIPPED"].includes(v));
const skippedIds = [...results].filter(([, v]) => v === "SKIPPED").map(([id]) => id);
const green = !bad.length && !protectedHits.length;
console.log(
  `\n판정: ${green ? "GREEN" : bad.length ? `NOT GREEN (${bad.map(([id, v]) => `${id}=${v}`).join(", ")})` : "게이트는 통과, 보호 경로가 바뀌어 사람이 본다"}${skippedIds.length ? ` · 보지 않은 게이트: ${skippedIds.join(", ")}` : ""}`,
);
console.log(`로그: ${logs}`);
process.exit(green ? 0 : 1);
