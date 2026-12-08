import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  checkAssertion,
  checkOutputLine,
  claimConflicts,
  claimDigest,
  commandClass,
  findingDigest,
  itemStatus,
  mentionAgrees,
  mentionsIn,
  observedShapes,
  proposalAccuracy,
  reviewItems,
  stableId,
  validateDecisionInput,
} from "../src/features/facts/facts.ts";

function observations() {
  const root = new URL("../facts/observations/", import.meta.url).pathname;
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith(".json")) out.push(JSON.parse(readFileSync(path, "utf8")));
    }
  };
  walk(root);
  return out;
}
const shapes = observedShapes(observations());
const assertion = (command, output, summary = false) => ({ id: "x", command, output, summary, file: "f", line: 1, chapters: [], origin: "literal" });

test("command classes keep what shapes the output and drop arguments, prompts and namespaces", () => {
  assert.equal(commandClass("sudo ip netns exec app ip -br link show lo"), "ip -br link show");
  assert.equal(commandClass("router$ ip -4 route show"), "ip route show");
  assert.equal(commandClass("ip route get fibmatch 198.51.100.8"), "ip route get fibmatch");
  assert.equal(commandClass("ip r get 10.0.0.1"), "ip route get");
  assert.equal(commandClass("ss -tlnp 'sport = :8080'"), "ss -lnpt");
  assert.equal(commandClass("tcpdump -ni eth0 'tcp port 8080'"), "tcpdump");
  assert.equal(commandClass("cat /sys/class/net/eth0/carrier"), "cat /sys/class/net/*/carrier");
  assert.equal(commandClass("nft list chain ip nat postrouting"), "nft list chain");
  assert.equal(commandClass("connect(7, 10.30.0.8:8080)"), "", "a system call is not a command");
});

// 내용 검수(docs/content-review-2026-12.md)에서 사람이 찾은 출력 오류다. 실제 관찰과 견주는 검사가 그 꼴의 오류를
// 다시 잡는지 본다. 고친 꼴은 통과해야 한다(검사가 아무것이나 거부하면 이 시험도 실패한다).
const historicErrors = [
  ["#1 ip -br link columns swapped", "ip -br link", "lo  UP  UNKNOWN", "lo UNKNOWN 00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>"],
  ["#2 operstate UP without carrier", "ip -br link", "eth0 UP 02:00:00:00:00:02 <NO-CARRIER,BROADCAST,MULTICAST,UP>", "eth0 DOWN 02:00:00:00:00:02 <NO-CARRIER,BROADCAST,MULTICAST,UP>"],
  ["#4 loopback lookup marked linkdown", "ip route get 127.0.0.1", "local 127.0.0.1 dev lo src 127.0.0.1 linkdown", "local 127.0.0.1 dev lo src 127.0.0.1 uid 0"],
  ["#6 ip route get printing a metric", "ip route get 198.51.100.8", "198.51.100.8 via 10.20.0.1 dev eth0 src 10.20.0.2 metric 20", "198.51.100.8 via 10.20.0.1 dev eth0 src 10.20.0.2"],
  ["#9 ss rows without the peer column", "ss -lnt", "LISTEN 0 128 10.30.0.8:8080", "LISTEN 0 128 10.30.0.8:8080 0.0.0.0:*"],
];
for (const [name, command, wrong, right] of historicErrors) {
  test(`real observations catch content-review error ${name}`, () => {
    const caught = checkAssertion(assertion(command, [wrong]), shapes);
    assert.equal(caught.covered, true, `${command} has observations`);
    assert.equal(caught.problems.length, 1, `${wrong} should be flagged`);
    assert.deepEqual(checkAssertion(assertion(command, [right]), shapes).problems, [], `${right} should pass`);
  });
}

test("notes, screen-filled lines and prose summaries are not compared with real output", () => {
  const get = [shapes.get("ip route get")];
  assert.equal(checkOutputLine("# the next lookup finds no route", get, false), null);
  assert.equal(checkOutputLine(["$", "{draft.route} metric 20"].join(""), get, false), null);
  assert.equal(checkOutputLine("no listener", [shapes.get("ss -lnt")], true), null);
  assert.notEqual(checkOutputLine("10.0.0.1 via 10.0.0.254 dev eth0 metric 5", get, true), null, "a summary that looks like output is still checked");
});

test("a command class with no observation is reported as uncovered, not as passing or failing", () => {
  const result = checkAssertion(assertion("ethtool eth0", ["Speed: 1000Mb/s"]), shapes);
  assert.deepEqual(result, { covered: false, problems: [] });
});

const claim = (overrides) => ({ id: "c1", subject: "s", predicate: "has-value", value: "1460", scope: "global", statement: { ko: "가", en: "a" }, reason: "r", proposedBy: "agent:x", ...overrides });

test("mentions agree within the decimals the text states, and at-most compares lengths", () => {
  const value = claim({ predicate: "computes", value: "-0.674144", mentions: { pattern: "trace (−?\\d+\\.\\d+)" } });
  assert.deepEqual(mentionsIn(value, "trace −0.6741 and trace 0.6741"), ["−0.6741", "0.6741"]);
  assert.equal(mentionAgrees(value, "−0.6741"), true);
  assert.equal(mentionAgrees(value, "0.6741"), false);
  const name = claim({ predicate: "at-most", value: "15", mentions: { pattern: "(veth-[a-z-]+)", measure: "length" } });
  const said = mentionsIn(name, "veth-app-host and veth-client-host");
  assert.deepEqual(said, ["veth-app-host (13)", "veth-client-host (16)"]);
  assert.deepEqual(said.map((item) => mentionAgrees(name, item)), [true, false]);
});

test("two live claims about the same thing in the same scope conflict unless one supersedes the other", () => {
  const a = claim({ id: "a", value: "64" });
  const b = claim({ id: "b", value: "128" });
  assert.equal(claimConflicts([a, b]).length, 1);
  assert.equal(claimConflicts([a, claim({ id: "c", value: "64.0" })]).length, 0);
  assert.equal(claimConflicts([a, b, claim({ id: "d", predicate: "supersedes", object: "a", value: "-" })]).length, 0);
  assert.equal(claimConflicts([a, claim({ id: "e", value: "128", scope: "linux-systems" })]).length, 0, "different scopes do not conflict");
});

test("a decision goes stale when the claim's meaning changes, not when its reason does", () => {
  const base = claim({});
  const decision = { itemKind: "claim", itemId: "c1", digest: claimDigest(base), verdict: "confirmed", note: null, version: 1, decidedByUserId: "u", decidedAt: 1 };
  assert.equal(itemStatus(claimDigest({ ...base, reason: "다른 까닭" }), decision), "confirmed");
  assert.equal(itemStatus(claimDigest({ ...base, value: "1500" }), decision), "stale");
  assert.equal(itemStatus(claimDigest(base), undefined), "candidate");
});

test("proposal accuracy counts only what the owner decided", () => {
  const ledger = {
    claims: [claim({ id: "a" }), claim({ id: "b" }), claim({ id: "c", proposedBy: "person" })].map((c) => ({ ...c, digest: claimDigest(c) })),
    findings: [{ id: "f1", kind: "mention-vs-claim", detail: "d", refs: {}, chapters: [], known: null }],
  };
  const decisions = [
    { itemKind: "claim", itemId: "a", digest: ledger.claims[0].digest, verdict: "confirmed", note: null, version: 1, decidedByUserId: "u", decidedAt: 1 },
    { itemKind: "claim", itemId: "b", digest: "0000000000000000", verdict: "rejected", note: null, version: 1, decidedByUserId: "u", decidedAt: 1 },
    { itemKind: "finding", itemId: "f1", digest: findingDigest(ledger.findings[0]), verdict: "rejected", note: null, version: 1, decidedByUserId: "u", decidedAt: 1 },
  ];
  const accuracy = proposalAccuracy(ledger, reviewItems(ledger, decisions));
  assert.deepEqual(accuracy.claims, [
    { key: "agent:x", confirmed: 1, rejected: 0, pending: 1 },
    { key: "person", confirmed: 0, rejected: 0, pending: 1 },
  ]);
  assert.deepEqual(accuracy.findings, [{ key: "mention-vs-claim", confirmed: 0, rejected: 1, pending: 0 }]);
});

test("decision input from the admin screen is validated", () => {
  const ok = { itemKind: "claim", itemId: "networking/mss-ethernet-no-options", digest: stableId("x"), verdict: "confirmed", note: "  봤음 ", expectedVersion: 0 };
  assert.deepEqual(validateDecisionInput(ok), { ...ok, note: "봤음" });
  for (const bad of [
    { ...ok, itemKind: "page" },
    { ...ok, itemId: "../etc" },
    { ...ok, digest: "zz" },
    { ...ok, verdict: "maybe" },
    { ...ok, note: "x".repeat(1001) },
    { ...ok, expectedVersion: -1 },
    null,
  ]) assert.throws(() => validateDecisionInput(bad));
});

test("observation files are never edited: each name is the hash of its content", () => {
  for (const observation of observations()) {
    assert.equal(observation.id, stableId(observation.environment, observation.setup ?? "", observation.command, observation.output, String(observation.exitCode ?? "")), observation.command);
  }
});
