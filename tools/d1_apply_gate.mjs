#!/usr/bin/env node
// 배포 순서 게이트 (게이트 7). 새 마이그레이션이 든 변경은 합치기 전에 사람이 운영 D1 에 먼저 적용해야 한다.
//
//   node tools/d1_apply_gate.mjs --base-rev <기준> [--root <폴더>] [--check remote|local [--persist-to <폴더>]]
//
// main 에 합치면 Cloudflare Workers Builds 가 `npm run build` → `npx wrangler deploy` 로 바로 배포한다. 이 길은
// D1 마이그레이션을 적용하지 않는다. 새 스키마를 읽는 코드가 먼저 나가면 운영에서 깨진다(PR #53 의 0010 이 그랬다).
//
// 새 파일이 없으면 통과한다. 있으면 파일마다 "적용했다"는 사람의 확인이 있어야 한다:
//   - 커밋 메시지나 PR 본문의 `D1-Applied: 0011_이름.sql` 줄(번호만 적어도 된다. 여러 개는 쉼표나 빈칸으로).
//     PR 본문은 CI 가 환경 변수 D1_APPLIED 로 넘긴다. 손으로 돌릴 때도 같은 변수를 쓴다.
//   - 또는 `--check remote`: `wrangler d1 migrations list DB --remote` 로 적용할 것이 남았는지 직접 본다
//     (Cloudflare 에 로그인한 곳에서만. 읽기만 하지만 운영 D1 에 닿는다).
// 종료 코드: 0 새 마이그레이션이 없거나 원격에서 직접 확인함, 2 확인이 없음(BLOCKED), 3 사람이 적용했다고 적음(ACCEPTED:
// 게이트가 그 말을 검증하지는 못한다).
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const root = resolve(opt("--root") ?? ".");
const base = opt("--base-rev");
if (!base) {
  console.log("d1-apply: --base-rev is required");
  process.exit(2);
}
const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

let baseFiles;
let messages = "";
try {
  baseFiles = git("ls-tree", "-r", "--name-only", base, "--", "drizzle/").split("\n").filter((f) => /^drizzle\/[^/]+\.sql$/.test(f)).map((f) => f.slice(8));
  messages = git("log", "--format=%B", `${base}..HEAD`);
} catch (e) {
  console.log(`d1-apply: cannot read base ${base}: ${String(e.message).split("\n")[0]}`);
  process.exit(2);
}
const added = readdirSync(join(root, "drizzle")).filter((f) => f.endsWith(".sql") && !baseFiles.includes(f)).sort();
if (!added.length) {
  console.log("d1-apply: no new migrations, nothing to apply before merging");
  process.exit(0);
}
console.log(`d1-apply: ${added.length} new migration(s): ${added.join(", ")}`);

const check = opt("--check");
if (check) {
  const persist = opt("--persist-to");
  const cmd = ["d1", "migrations", "list", "DB", `--${check}`, ...(persist ? ["--persist-to", persist] : [])];
  const run = spawnSync(resolve("node_modules/.bin/wrangler"), cmd, { cwd: root, encoding: "utf8", env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
  const out = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  if (run.status !== 0) {
    console.log(`d1-apply: wrangler ${cmd.join(" ")} failed (exit ${run.status})\n${out.slice(-1500)}`);
    process.exit(2);
  }
  const pending = added.filter((f) => out.includes(f));
  if (out.includes("No migrations to apply") || !pending.length) {
    console.log(`d1-apply: ${check} D1 has nothing left to apply (wrangler d1 migrations list)`);
    process.exit(0);
  }
  console.log(`d1-apply: BLOCKED — ${check} D1 has not applied: ${pending.join(", ")}`);
  process.exit(2);
}

const claims = `${messages}\n${process.env.D1_APPLIED ?? ""}`
  .split("\n")
  .flatMap((line) => {
    const m = /^\s*D1-Applied:\s*(.+)$/i.exec(line);
    return m ? m[1].split(/[\s,]+/).filter(Boolean) : [];
  });
const confirmed = (file) => claims.some((c) => c === file || c === file.slice(0, 4) || `${c}.sql` === file);
const missing = added.filter((f) => !confirmed(f));
if (!missing.length) {
  console.log(`d1-apply: ACCEPTED — a person wrote that these are applied to the production D1: ${added.join(", ")}`);
  console.log("d1-apply: the gate cannot verify that claim. `npm run db:status:remote` shows the real state.");
  process.exit(3);
}
console.log(`d1-apply: BLOCKED — not confirmed as applied to the production D1: ${missing.join(", ")}`);
console.log(
  [
    "  합치면 바로 배포되고, 배포는 마이그레이션을 적용하지 않는다. 합치기 전에:",
    "    1. npm run db:status:remote      (적용할 것이 이 파일들뿐인지 본다)",
    "    2. npm run db:migrate:remote     (운영 D1 에 적용. 새 마이그레이션은 옛 코드가 그대로 돌 수 있게 더하기만 한다)",
    "    3. npm run db:status:remote      (남은 것이 없는지 본다)",
    `    4. PR 본문이나 커밋 메시지에 한 줄: D1-Applied: ${missing.join(", ")}`,
    "  자세한 절차는 docs/data-management.md 3절.",
  ].join("\n"),
);
process.exit(2);
