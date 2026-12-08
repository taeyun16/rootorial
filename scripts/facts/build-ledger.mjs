// 장부를 만든다: 관찰(facts/observations) + 추출(소스) + 주장(facts/claims) → 발견(어긋난 곳)과 덮인 정도.
// 결과는 src/features/facts/ledger.generated.json 에 적고, 관리자 화면(/admin/facts)이 이것과 D1 의 확정을 합쳐 보여 준다.
//
//   node --experimental-strip-types scripts/facts/build-ledger.mjs           장부를 다시 쓴다
//   node --experimental-strip-types scripts/facts/build-ledger.mjs --check   적힌 장부가 소스와 같은지, 새 발견이 없는지 본다(npm test)
//
// --check 가 실패하는 경우
//   1. 장부가 소스·관찰·주장에서 다시 만든 것과 다르다(`npm run generate:facts` 를 잊었다)
//   2. facts/known-findings.json 에 없는 발견이 생겼다: 고치거나, 사람이 보고 까닭과 함께 목록에 적는다
//   3. 목록에 있는데 더는 생기지 않는 발견이 있다: 목록에서 지운다(고쳐진 것을 남겨 두면 다음 회귀를 가린다)
//   4. 관찰 파일의 이름이 내용의 해시와 다르다(관찰은 고치지 않는다)
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  checkAssertion,
  claimConflicts,
  claimDigest,
  commandClass,
  decimalTolerance,
  mentionAgrees,
  mentionsIn,
  observedShapes,
  sameValue,
  scopeContains,
  splitCompound,
  stableId,
  tokenize,
} from "../../src/features/facts/facts.ts";
import { kernelLabs } from "../../src/features/linux-runtime/kernel-labs.ts";
import { extract } from "./extract.mjs";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const LEDGER = join(ROOT, "src/features/facts/ledger.generated.json");
const KNOWN = join(ROOT, "facts/known-findings.json");
const check = process.argv.includes("--check");
const errors = [];

function readJsonFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...readJsonFiles(path));
    else if (name.endsWith(".json")) out.push({ path, value: JSON.parse(readFileSync(path, "utf8")) });
  }
  return out;
}

// 1. 관찰: 이름이 내용의 해시인지 본다.
const observations = readJsonFiles(join(ROOT, "facts/observations")).map(({ path, value }) => {
  const expected = stableId(value.environment, value.setup ?? "", value.command, value.output, String(value.exitCode ?? ""));
  if (value.id !== expected || !path.endsWith(`${expected}.json`)) errors.push(`관찰 ${path} 의 이름이 내용과 맞지 않습니다(관찰은 고치지 않습니다. 새로 관찰하면 새 파일이 됩니다)`);
  return value;
});
const observationById = new Map(observations.map((observation) => [observation.id, observation]));

// 2. 추출
const extracted = await extract();
const shapes = observedShapes(observations);

// 3. 주장
const claimFiles = readJsonFiles(join(ROOT, "facts/claims"));
const claims = claimFiles.flatMap(({ path, value }) => value.claims.map((claim) => ({ ...claim, file: path.slice(ROOT.length + 1) })));
const claimIds = new Set();
for (const claim of claims) {
  if (claimIds.has(claim.id)) errors.push(`주장 id 가 겹칩니다: ${claim.id}`);
  claimIds.add(claim.id);
  for (const field of ["id", "subject", "predicate", "value", "scope", "statement", "reason", "proposedBy"]) {
    if (claim[field] === undefined || claim[field] === "") errors.push(`주장 ${claim.id}: ${field} 가 없습니다`);
  }
  for (const id of claim.evidence ?? []) if (!observationById.has(id)) errors.push(`주장 ${claim.id}: 관찰 ${id} 가 없습니다`);
}

const findings = [];
const push = (finding) => findings.push({ ...finding, chapters: [...new Set(finding.chapters ?? [])].sort() });

// 3a. 명령 출력 ↔ 관찰
const assertions = extracted.assertions.map((assertion) => {
  const result = checkAssertion(assertion, shapes);
  for (const problem of result.problems) {
    push({
      id: stableId(problem.kind, assertion.command, problem.line),
      kind: problem.kind,
      detail: problem.detail,
      refs: { assertion: assertion.id, observation: problem.observation, file: assertion.file, line: assertion.line, text: problem.line },
      chapters: assertion.chapters,
    });
  }
  return { ...assertion, classes: splitCompound(assertion.command).map(commandClass).filter(Boolean), covered: result.covered, problems: result.problems.length };
});

// 3b. 실습 ↔ 본문: 같은 챕터에서 같은 명령이면, 본문이 보여 주는 주소는 실습의 실제 출력에도 있어야 한다.
const labByChapter = new Map(Object.entries(kernelLabs).map(([slug, lab]) => [slug, lab]));
for (const assertion of assertions) {
  for (const chapter of assertion.chapters) {
    const lab = labByChapter.get(chapter.split("/")[1]);
    if (!lab) continue;
    const observed = observations.filter((observation) => observation.environment.startsWith("unkernel") && observation.setup?.startsWith(`# lab ${lab.id}\n`) && observation.command === assertion.command);
    if (observed.length === 0) continue;
    const actual = new Set(observed.flatMap((observation) => tokenize(observation.output).map((token) => token.text.replace(/[,:]$/, ""))));
    for (const line of assertion.output) {
      if (line.trim().startsWith("#")) continue;
      const addresses = tokenize(line).map((token) => token.text.replace(/[,:]$/, "")).filter((text) => /^(?:\d{1,3}\.){3}\d{1,3}(?:\/\d+)?$/.test(text));
      const missing = addresses.filter((address) => !actual.has(address));
      if (missing.length) {
        push({
          id: stableId("lab-vs-content", chapter, assertion.command, line),
          kind: "lab-vs-content",
          detail: `${chapter} · ${assertion.command}: ${missing.join(", ")}`,
          refs: { assertion: assertion.id, observation: observed[0].id, file: assertion.file, line: assertion.line, text: line },
          chapters: [chapter],
        });
      }
    }
  }
}

// 3c. 주장 ↔ 본문, 주장 ↔ 관찰, 주장 ↔ 주장
const ledgerClaims = claims.map((claim) => {
  const mentions = [];
  if (claim.mentions) {
    const filePattern = claim.mentions.files ? new RegExp(claim.mentions.files) : null;
    for (const text of extracted.texts) {
      if (filePattern && !filePattern.test(text.file)) continue;
      if (!scopeContains(claim.scope, text.chapters) && claim.scope !== "global") continue;
      for (const said of mentionsIn(claim, text.text)) {
        const agrees = mentionAgrees(claim, said);
        mentions.push({ file: text.file, line: text.line, said, agrees, chapters: text.chapters });
        if (!agrees) {
          push({
            id: stableId("mention-vs-claim", claim.id, text.file, said, text.text),
            kind: "mention-vs-claim",
            detail: `${claim.subject}: ${said} ${claim.predicate === "at-most" ? ">" : "≠"} ${claim.value}`,
            refs: { claim: claim.id, file: text.file, line: text.line, text: text.text.slice(0, 300) },
            chapters: text.chapters,
          });
        }
      }
    }
  }
  let observed = null;
  if (claim.check?.kind === "python") {
    const observation = observations.find((item) => item.environment.startsWith("python") && item.command === claim.check.code);
    if (!observation) errors.push(`주장 ${claim.id}: python 검사의 관찰이 없습니다(node scripts/facts/observe.mjs --python)`);
    else {
      observed = { observation: observation.id, value: observation.output.trim() };
      if (!sameValue(observation.output.trim(), claim.value, decimalTolerance(claim.value))) {
        push({ id: stableId("claim-vs-observation", claim.id, observation.id), kind: "claim-vs-observation", detail: `${claim.subject}: ${claim.value} ≠ ${observation.output.trim()}`, refs: { claim: claim.id, observation: observation.id }, chapters: [] });
      }
    }
  }
  if (claim.check?.kind === "observation") {
    const observation = observationById.get(claim.check.observation);
    const match = observation?.output.match(new RegExp(claim.check.pattern, "m"));
    observed = { observation: claim.check.observation, value: match ? (match[1] ?? match[0]) : null };
    if (!match || !sameValue(observed.value, claim.value)) {
      push({ id: stableId("claim-vs-observation", claim.id, claim.check.observation), kind: "claim-vs-observation", detail: `${claim.subject}: ${claim.value} ≠ ${observed.value ?? "(없음)"}`, refs: { claim: claim.id, observation: claim.check.observation }, chapters: [] });
    }
  }
  return {
    id: claim.id,
    subject: claim.subject,
    predicate: claim.predicate,
    value: claim.value,
    scope: claim.scope,
    statement: claim.statement,
    reason: claim.reason,
    proposedBy: claim.proposedBy,
    evidence: claim.evidence ?? [],
    object: claim.object,
    file: claim.file,
    digest: claimDigest(claim),
    observed,
    mentions: mentions.slice(0, 50),
    mentionCount: mentions.length,
  };
});
for (const finding of claimConflicts(claims)) push(finding);

findings.sort((a, b) => a.kind.localeCompare(b.kind) || (a.refs.file ?? "").localeCompare(b.refs.file ?? "") || (a.refs.line ?? 0) - (b.refs.line ?? 0) || a.id.localeCompare(b.id));
const uniqueFindings = [...new Map(findings.map((finding) => [finding.id, finding])).values()];

// 4. 알려진 발견과 견준다.
const known = existsSync(KNOWN) ? JSON.parse(readFileSync(KNOWN, "utf8")).findings : {};
const currentIds = new Set(uniqueFindings.map((finding) => finding.id));
const fresh = uniqueFindings.filter((finding) => !(finding.id in known));
const gone = Object.keys(known).filter((id) => !currentIds.has(id));

// 5. 덮인 정도: 콘텐츠가 쓰는 명령의 종류 가운데 관찰이 있는 것.
const classCounts = new Map();
for (const assertion of assertions) {
  for (const name of assertion.classes) {
    const entry = classCounts.get(name) ?? { commandClass: name, assertions: 0, observations: shapes.get(name)?.observations.length ?? 0 };
    entry.assertions += 1;
    classCounts.set(name, entry);
  }
}

const ledger = {
  note: "만든 것: scripts/facts/build-ledger.mjs. 손으로 고치지 않는다. docs/fact-ledger.md",
  counts: {
    observations: observations.length,
    assertions: assertions.length,
    covered: assertions.filter((assertion) => assertion.covered).length,
    claims: ledgerClaims.length,
    findings: uniqueFindings.length,
    literals: extracted.texts.length,
  },
  coverage: [...classCounts.values()].sort((a, b) => b.assertions - a.assertions || a.commandClass.localeCompare(b.commandClass)),
  observations: observations
    .map((observation) => ({ id: observation.id, environment: observation.environment, command: observation.command, output: observation.output.slice(0, 2000), exitCode: observation.exitCode, commandClass: commandClass(splitCompound(observation.command)[0] ?? ""), capturedAt: observation.capturedAt }))
    .sort((a, b) => a.environment.localeCompare(b.environment) || a.command.localeCompare(b.command) || a.id.localeCompare(b.id)),
  assertions,
  claims: ledgerClaims,
  findings: uniqueFindings.map((finding) => ({ ...finding, known: known[finding.id] ?? null })),
};
const text = `${JSON.stringify(ledger, null, 1)}\n`;

for (const finding of fresh) errors.push(`새 발견 ${finding.id} [${finding.kind}] ${finding.detail}  (${finding.refs.file ?? finding.refs.claim}:${finding.refs.line ?? ""})`);
for (const id of gone) errors.push(`알려진 발견 ${id} 는 더 생기지 않습니다: facts/known-findings.json 에서 지웁니다`);

if (check) {
  const current = existsSync(LEDGER) ? readFileSync(LEDGER, "utf8") : "";
  if (current !== text) errors.unshift("장부가 소스와 다릅니다: npm run generate:facts");
} else {
  writeFileSync(LEDGER, text);
}

const summary = `관찰 ${ledger.counts.observations}, 출력 주장 ${ledger.counts.assertions}(관찰로 덮인 것 ${ledger.counts.covered}), 주장 ${ledger.counts.claims}, 발견 ${ledger.counts.findings}(알려진 것 ${uniqueFindings.length - fresh.length}, 새것 ${fresh.length})`;
console.log(summary);
if (errors.length) {
  for (const error of errors) console.error(`  ${error}`);
  if (check || process.argv.includes("--strict")) process.exit(1);
}
