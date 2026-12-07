// Content review, December 2026 (docs/content-review-2026-12.md).
// Each check reproduces a defect the review found. Expected values come from the subject matter:
// command output was compared with iproute2, nftables and conntrack on Linux 6.18 in network namespaces.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  advancedLinuxNetworkingConfigs,
  advancedLinuxNetworkingSlugs,
} from "../src/features/linux-networking/advanced-networking.ts";
import { advancedChapterNotes } from "../src/features/linux-networking/advanced-networking-notes.ts";
import {
  networkViewPhaseSnapshot,
  projectNetworkViewCommand,
} from "../src/features/linux-networking/interfaces-addresses-and-loopback.ts";
import { subnetPhaseIds, subnetPhaseSnapshot } from "../src/features/linux-networking/subnets-neighbors-and-gateways.ts";
import { evaluateNamespacePlatformScenario, namespacePlatformPresets } from "../src/features/infrastructure/namespace-platform.ts";

const root = new URL("../", import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), "utf8");
function sources(dir) {
  const out = [];
  for (const item of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(item.name)) out.push(path);
  }
  return out;
}
const lessonSources = [
  ...sources("src/components/linux"),
  ...sources("src/components/linux-networking"),
  ...sources("src/components/infrastructure"),
  ...sources("src/features/linux-networking"),
  ...sources("src/features/linux-runtime"),
  ...sources("src/features/infrastructure"),
];

test("ip -br link prints NO-CARRIER when the admin flag is up and the link below is not", () => {
  // Was: <BROADCAST,MULTICAST,UP>. iproute2 prints <NO-CARRIER,BROADCAST,MULTICAST,UP>.
  const adminUp = networkViewPhaseSnapshot("eth0-up");
  const row = adminUp.commands["ip-brief-link"].lines.find((line) => line.startsWith("eth0"));
  assert.match(row, /^eth0\s+DOWN\s+\S+ <NO-CARRIER,BROADCAST,MULTICAST,UP>$/);
  const down = networkViewPhaseSnapshot("observe");
  assert.match(down.commands["ip-brief-link"].lines.find((line) => line.startsWith("eth0")), /<BROADCAST,MULTICAST>$/);
});

test("ip route get 127.0.0.1 still prints the local route after lo goes down", () => {
  // Was: "... linkdown". On a real kernel the address and its local route stay after `ip link set lo down`;
  // the link row is what shows the fault, so the lab step shows that row too.
  const counterfactual = networkViewPhaseSnapshot("lo-down-counterfactual");
  const line = projectNetworkViewCommand(counterfactual.machine, "route-get-loopback").lines[0];
  assert.equal(line, "local 127.0.0.1 dev lo src 127.0.0.1");
  assert.match(counterfactual.commands["ip-brief-link"].lines.join("\n"), /^lo\s+DOWN\s+00:00:00:00:00:00 <LOOPBACK>$/m);
  assert.equal(counterfactual.localhostTrace.usable, false);
  const figure = read("src/components/linux-networking/LinuxNetworkViewFigure.tsx");
  assert.match(figure, /"lo-down-counterfactual": \["ip-brief-link", "route-get-loopback"\]/);
});

test("interface incident evidence uses the columns ip -br prints", () => {
  const lab = read("src/components/linux-networking/InterfacesAddressesLoopbackIncidentLab.tsx");
  assert.doesNotMatch(lab, /lo\s+UP\s+UNKNOWN/); // operstate comes first and is UNKNOWN for a running lo
  assert.doesNotMatch(lab, /eth0\s+UP\s+02:00:00:00:00:02\\n\$ cat \/sys\/class\/net\/eth0\/carrier\\n0/); // carrier 0 cannot be operstate UP
  assert.match(lab, /eth0\s+DOWN\s+02:00:00:00:00:02 <NO-CARRIER,BROADCAST,MULTICAST,UP>/);
  const namespaces = read("src/components/infrastructure/NetworkNamespaceIncidentLab.tsx");
  assert.doesNotMatch(namespaces, /lo UNKNOWN DOWN/);
  assert.match(namespaces, /lo DOWN 00:00:00:00:00:00 <LOOPBACK>/);
});

test("lines that a command does not print are marked as notes", () => {
  // Was: "derived network 10.20.0.0/24", "ARP: who has ...", "default route removed", "remaining TTL 18s",
  // "ICMP time exceeded" shown as if ip, getent and traceroute had printed them.
  const realOutput = [
    /^inet \d/, /^[\d.]+ (via|dev) /, /^[\d.]+ dev \S+ lladdr /, /^RTNETLINK answers: /, /^(default|[\d./]+) via /,
    // Shapes captured with tcpdump -env / -nn and traceroute -n between namespaces.
    /^[0-9a-f:]{17} > [0-9a-f:]{17}, ethertype IPv4 \(0x0800\), length \d+: \(tos 0x0, ttl \d+, .*proto TCP \(6\), length \d+\)$/,
    /^ {4}[\d.]+\.\d+ > [\d.]+\.\d+: Flags \[\S+\], /, /^IP [\d.]+\.\d+ > [\d.]+\.\d+: Flags \[\S+\], /,
    /^traceroute to [\d.]+ \([\d.]+\), \d+ hops max, 60 byte packets$/, /^ ?\d+ {2}[\d.]+( {2}[\d.]+ ms){3}$/, /^[\d.]+ +(DGRAM|RAW) +$/,
    /^LISTEN \d+ \d+ \S+ \S+ users:/, /^(SYN|SYN-ACK) /, /^listener fd|^accepted fd|^seq \d|^server receive queue/,
    /^[\d.]+ +(STREAM )?\S+$/, /^\S+\. \d+ IN A [\d.]+$/, /^Connection to [\d.]+ \d+ port \[tcp\/http-alt\] succeeded!$/,
    /^\{"status":"ok"\}$/, /^HTTP \d+$/, /^(lo|eth0) +(UNKNOWN|UP|DOWN) +[\d./]+$/,
  ];
  const lines = [
    ...subnetPhaseIds.flatMap((id) => subnetPhaseSnapshot(id).output),
    ...advancedLinuxNetworkingSlugs.flatMap((slug) => advancedLinuxNetworkingConfigs[slug].figure.phases.flatMap((phase) => phase.output)),
  ];
  const unmarked = lines.filter((line) => !line.startsWith("# ") && !realOutput.some((pattern) => pattern.test(line)));
  assert.deepEqual(unmarked, []);
  assert.deepEqual(subnetPhaseSnapshot("remove-default").output[0], "RTNETLINK answers: Network is unreachable");
});

test("ip route get does not print a metric; fibmatch shows the row that won", () => {
  const phases = advancedLinuxNetworkingConfigs["routes-and-packet-paths"].figure.phases;
  for (const id of ["longest-prefix", "metric-tie"]) {
    const phase = phases.find((candidate) => candidate.id === id);
    assert.match(phase.command, /^ip route get \S+ && ip route get fibmatch \S+$/);
    assert.doesNotMatch(phase.output[0], /metric/);
    assert.match(phase.output[1], /^[\d.]+\/24 via [\d.]+ dev eth0 metric 20$/);
  }
});

test("the router in the routing figure has an address on the remote host's link", () => {
  // Was: 10.20.0.1 / 10.30.0.1 with the remote host 203.0.113.20 drawn directly on its second link.
  const figure = advancedLinuxNetworkingConfigs["routes-and-packet-paths"].figure;
  assert.equal(figure.nodes.find(({ id }) => id === "router").detail, "10.20.0.1 / 203.0.113.1");
  assert.equal(figure.nodes.find(({ id }) => id === "remote").detail, "203.0.113.20");
});

test("ss -l output keeps its peer column", () => {
  const failures = [];
  for (const file of lessonSources) {
    for (const match of read(file).matchAll(/LISTEN \d+ \d+ [\d.]+:\d+ (\S+)/g)) {
      if (!/^(0\.0\.0\.0|\*|\[::\]):\*$/.test(match[1])) failures.push(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("nftables and conntrack evidence describes states a kernel can be in", () => {
  const nat = read("src/components/infrastructure/NatConntrackIncidentLab.tsx");
  // The kernel refuses snat in a prerouting chain, so such a rule can never be listed there.
  assert.doesNotMatch(nat, /nft list chain ip nat prerouting\\n\s+ip saddr [\d./]+ snat/);
  assert.match(nat, /Error: Could not process rule: Operation not supported/);
  // A flow whose reply went through another router has seen one direction only.
  assert.doesNotMatch(nat, /nat-gw-a · conntrack ESTABLISHED/);
  assert.match(nat, /nat-gw-a · conntrack SYN_SENT \[UNREPLIED\]/);
  // A base chain cannot be declared without a priority.
  for (const file of lessonSources) {
    for (const match of read(file).matchAll(/type (?:filter|nat) hook \w+([^;]*);/g)) {
      assert.match(match[1], /priority/, `${file}: ${match[0]}`);
    }
  }
});

test("kernel and procfs strings match what the kernel prints", () => {
  assert.match(read("src/components/linux/LinuxTinySystemIncidentLab.tsx"), /Failed to execute \/sbin\/init \(error -2\)/);
  assert.doesNotMatch(read("src/components/linux/LinuxMemoryChapter.tsx"), /\/proc\/pagemap/);
  // A page that is not present has no permission bits to show.
  assert.match(read("src/components/linux/VirtualMemoryStateView.tsx"), /entry\.present \? permissions\(entry\)/);
});

test("the capstone names one private address for the data namespace", () => {
  const data = namespacePlatformPresets.working.namespaces.find(({ id }) => id === "data");
  const lab = read("src/components/infrastructure/NamespacePlatformLab.tsx");
  const offered = lab.match(/controlId="platform-data-exposure"[\s\S]*?\{ value: "private", label: "private", detail: "([\d.]+)" \}/);
  assert.equal(offered?.[1], data.address);
});

test("the service-discovery card shows the record TTL, not the expiry time, as TTL", () => {
  const view = read("src/components/infrastructure/ServicePathView.tsx");
  assert.doesNotMatch(view, /`TTL \$\{preview\.dns\.beforeExpiry\.cacheExpiresAtSeconds\}s`/);
});

test("networking chapters 3–6 state their prerequisite and explain the mechanism", () => {
  for (const slug of advancedLinuxNetworkingSlugs) {
    const notes = advancedChapterNotes[slug];
    for (const locale of ["ko", "en"]) {
      assert.ok(notes.prerequisite[locale].length > 40, `${slug} prerequisite ${locale}`);
      assert.ok(notes.foundation.length >= 2 && notes.foundation.every((paragraph) => paragraph[locale].length > 120), `${slug} foundation ${locale}`);
      assert.ok(notes.boundary.length >= 1 && notes.boundary.every((paragraph) => paragraph[locale].length > 120), `${slug} boundary ${locale}`);
    }
  }
  assert.match(advancedChapterNotes["routes-and-packet-paths"].prerequisite.en, /chapter 2/);
});

test("every networking concept question explains its answer, and the answer is not always the first option", () => {
  for (const slug of advancedLinuxNetworkingSlugs) {
    const { questions, incidents } = advancedLinuxNetworkingConfigs[slug];
    const explanations = new Set();
    for (const question of questions) {
      for (const locale of ["ko", "en"]) assert.ok(question.explanation[locale].length > 60, `${slug}/${question.id} ${locale}`);
      explanations.add(question.explanation.en);
      assert.ok(question.options.some(({ value }) => value === question.correctAnswer));
    }
    assert.equal(explanations.size, questions.length, `${slug}: one explanation per question`);
    const positions = new Set(questions.map((question) => question.options.findIndex(({ value }) => value === question.correctAnswer)));
    assert.ok(positions.size >= 2, `${slug}: correct answers all sit at position ${[...positions]}`);
    for (const incident of incidents) assert.ok(incident.explanation.en.length > 60 && incident.explanation.ko.length > 30, `${slug}/${incident.id}`);
  }
  const check = read("src/components/linux-networking/AdvancedNetworkConceptCheck.tsx");
  assert.match(check, /correctFeedback: question\.explanation\[locale\]/);
  // Was: one generic sentence for every question in the chapter.
  for (const file of [
    "src/components/linux-networking/SubnetConceptCheck.tsx",
    "src/components/infrastructure/EgressNatConceptCheck.tsx",
    "src/components/infrastructure/AvailabilityFailureDomainConceptCheck.tsx",
  ]) {
    const source = read(file);
    assert.equal((source.match(/\bwhy: /g) ?? []).length >= 5, true, file);
    assert.match(source, /correctFeedback: (?:question\.why|t\(\.\.\.spec\.why\))/, file);
  }
  // Was: every availability question showed the same "Answer: independent domains, bounded recovery, and degraded mode".
  assert.doesNotMatch(read("src/components/infrastructure/AvailabilityFailureDomainConceptCheck.tsx"), /answerLabel: t\("정답: 독립 domain/);
});

test("concept checks do not put the correct answer first in every question", () => {
  const registry = read("src/features/chapters/chapter-registry.ts");
  const files = sources("src/components").filter((file) => /ConceptCheck\.tsx$/.test(file) && !/interactive\//.test(file));
  const failures = [];
  for (const file of files) {
    const source = read(file);
    const positions = [];
    for (const block of source.matchAll(/options: \[\n([\s\S]*?)\n\s*\],\n\s*correctAnswer: ([^\n]+),/g)) {
      const values = [...block[1].matchAll(/value: "([^"]+)"/g)].map((match) => match[1]);
      const literal = block[2].match(/^"([^"]+)"$/)?.[1];
      const correct = literal ?? values.find((value) => registry.includes(`correctAnswer: "${value}"`));
      positions.push(values.indexOf(correct));
    }
    if (positions.length >= 5 && positions.every((position) => position === 0)) failures.push(file);
  }
  assert.deepEqual(failures, []);
});

test("a capstone route matches on destination address, as in Linux Networking chapter 3", () => {
  // Was: `route tcp/8080` with a "wrong port" variant. A route has no port; listeners and policy rules do.
  const working = namespacePlatformPresets.working;
  const wrongAddress = { ...working, routes: working.routes.map((item) => item.id === "edge-app" ? { ...item, destinationAddress: "10.30.9.10" } : item) };
  assert.equal(evaluateNamespacePlatformScenario(working, "normal-request").passed, true);
  assert.equal(evaluateNamespacePlatformScenario(wrongAddress, "normal-request").passed, false);
  const lab = read("src/components/infrastructure/NamespacePlatformLab.tsx");
  assert.doesNotMatch(lab, /label: "route tcp\//);
  assert.match(lab, /label: "route 10\.30\.0\.10"/);
});
