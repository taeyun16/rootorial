// Content review, December 2026 (docs/content-review-2026-12.md).
// Each check reproduces a defect the review found. Expected values come from the subject matter:
// command output was compared with iproute2, nftables and conntrack on Linux 6.18 in network namespaces.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { curricula } from "../src/data/curriculum.ts";
import { chapterPractice } from "../src/data/chapterPractice.ts";
import { chapterAbbreviations, chapterTerms } from "../src/data/chapterTerms.ts";
import { transformerLearningGuides } from "../src/data/transformerLearningGuide.ts";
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

test("all available chapters explain at least five distinct terms in both languages", () => {
  for (const course of curricula) {
    for (const { slug, status } of course.chapters.ko) {
      if (status !== "available") continue;
      const terms = course.slug === "transformer-from-zero" ? transformerLearningGuides[slug]?.terms : chapterTerms[slug];
      assert.ok(terms?.length >= 5, slug);
      assert.equal(new Set(terms.map(({ english }) => english)).size, terms.length, slug);
      for (const { label, definition } of terms) {
        assert.match(definition.ko, /[가-힣]/, slug);
        assert.match(definition.en, /[a-z]/i, slug);
        assert.ok(label.ko && label.en, slug);
      }
    }
  }
});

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
  const handoff = read("src/components/linux/LinuxTinySystemIncidentLab.tsx");
  assert.match(handoff, /\[model\].*archive: \/init, .*rdinit=\/sbin\/init → ENOENT \(-2\)/);
  assert.doesNotMatch(handoff, /manifest contains only \/init/);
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

// Third pass: every string changed by the scripted wording passes was read; these checks keep what the reading found from coming back.
const allLessonSources = sources("src/components").filter((file) => !/V86LinuxTerminal|RealLinuxTerminal|LinuxBrowserLab|Admin|Discussion/.test(file))
  .concat(sources("src/features/linux-networking"), sources("src/features/linux-runtime"), sources("src/features/infrastructure"), ["src/data/curriculum.ts"]);

test("particles agree with the Korean nouns that replaced harness words", () => {
  // 은/는, 을/를, 이/가, 과/와, 으로/로 follow from the final consonant of the noun before them.
  const nouns = ["사례", "문제", "결과", "판단", "확인", "조건", "증거", "규칙", "예시", "검사기", "기록", "기준", "수리", "예측", "후보", "경계", "배치", "주장", "결정", "수명", "불일치", "우회책", "요구사항"];
  const failures = [];
  for (const file of allLessonSources) {
    const text = read(file);
    for (const noun of nouns) {
      const code = (noun.charCodeAt(noun.length - 1) - 0xac00) % 28;
      const closed = code !== 0;
      const rieul = code === 8;
      const pattern = new RegExp(`${noun}(은|는|을|를|과|와|으로|로|이|가)(?=[\\s,.·)"'\`!?])`, "g");
      for (const match of text.matchAll(pattern)) {
        const particle = match[1];
        const ok = { 은: closed, 는: !closed, 을: closed, 를: !closed, 과: closed, 와: !closed, 으로: closed && !rieul, 로: !closed || rieul, 이: closed, 가: !closed }[particle];
        if (!ok) failures.push(`${file}: ${text.slice(Math.max(0, match.index - 15), match.index + noun.length + 4)}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test("stiff or wrong results of the scripted wording passes stay out", () => {
  const forbidden = [
    [/누적된 (?:sinusoidal|position|위치 신호)/, "absolute position was turned into 'accumulated'"],
    [/함께 쓰는 (?:mapping|cell|recurrence|row-wise|ReLU)/, "shared mapping / shared weights are terms, not 'used together'"],
    [/중복된 ACK/, "duplicate ACK is the TCP term"],
    [/선택 (?:dependency|추천|degraded|cascade)/, "'optional' rendered as the bare noun 선택"],
    [/병목 resource/, "stiff hybrid"],
    [/한도를 둔/, "stiff rendering of 'bounded'"],
    [/(?:입력|이벤트)[·, ]*(?:문제|사례)가 오면/, "an event is not an incident"],
    [/결과기|판단기/, "판정기 is 검사기"],
    [/불변식/, "invariant is 조건 in lesson prose"],
    [/문제 \d개/, "question counts keep the form N문제"],
  ];
  const failures = [];
  for (const file of allLessonSources) {
    const text = read(file);
    for (const [pattern, why] of forbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("incident labs and concept questions do not share one Korean word", () => {
  // 사건 first became 문제, which is also the word for a concept question ("이해 확인 다섯 문제").
  // Incident labs are 사례; 문제 is left for questions and for ordinary problems.
  const failures = [];
  for (const file of allLessonSources) {
    for (const match of read(file).matchAll(/"[^"\n]*(?:문제 [1-4] ·|네 문제를? 수리|문제 진단)[^"\n]*"/g)) failures.push(`${file}: ${match[0].slice(0, 60)}`);
  }
  assert.deepEqual(failures, []);
});

test("chapter titles do not join three or more items with a middle dot", () => {
  const catalog = read("src/data/curriculum.ts");
  const failures = [...catalog.matchAll(/(?:title|subtitle): "([^"]*)"/g)]
    .map((match) => match[1])
    .filter((title) => /[^\s·]+·[^\s·]+·[^\s·]+/.test(title));
  assert.deepEqual(failures, []);
});

// Fourth pass: lesson wording read and rewritten by hand (Korean stacked English, then English short strings).
// Each entry below was removed by that pass; the list keeps the stiff or jargon forms from coming back.
const transformerSources = [
  "optimization", "neural-networks", "vectors", "training", "embeddings", "sequences", "attention", "self-attention",
  "transformer-block", "mini-transformer",
].flatMap((dir) => sources(`src/components/${dir}`)).concat(["src/components/AttentionPipelineExplorer.tsx", "src/data/transformerLearningGuide.ts"]);

const fourthPassForbidden = [
  [/핵심 3 challenge lab|Three-core-challenge lab|핵심 challenge/, "say 핵심 과제 / three core challenges"],
  [/필수 [A-Za-z·-]+(?: [A-Za-z·-]+)? lab[을과이은의 ,"]/, "a Korean sentence calls the lab 실습"],
  [/챕터 완료 조건이 열립니다|to unlock the chapter gate|completion gate/, "completion is not a gate the learner unlocks"],
  [/완료 진도와는 분리됩니다|This stays separate from chapter completion|Prove reproduction, diagnosis, and transfer/, "practice-deck descriptions say what the learner does"],
  [/"단일 경계"|"복합 경계"|"Single boundary"|"Multi-boundary"/, "practice levels are 한 단계 / 여러 단계"],
  [/You produced [^"]*evidence\./, "say which challenges were completed"],
  [/로컬 [A-Za-z ]*runtime 실패|Local [A-Za-z ]*runtime failure/, "say what failed, in words"],
  [/안전하게 복구|안전하게 복귀|Recover safely|Return safely/, "a reset is not 'safe recovery'"],
  [/결정적 (?:검사|sandbox)|deterministic (?:check|test)/, "the learner does not need 'deterministic' to read a check result"],
  [/unseen data ?[가-힣]|fresh gradient|ordinary gradient|data-gradient|didactic/, "plain words for unseen, new, teaching"],
  [/원장/, "ledger is not a Korean lesson word"],
  [/challenge 시작 preset/, "say 이 과제의 시작 설정"],
];

test("Transformer lessons keep the fourth-pass wording", () => {
  const failures = [];
  for (const file of transformerSources) {
    const text = read(file);
    for (const [pattern, why] of fourthPassForbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

const linuxSystemsSources = sources("src/components/linux").filter((file) => !file.endsWith("RealLinuxTerminal.tsx"));
const linuxSystemsForbidden = [
  [/수리 완료\.|Repair complete\./, "incident feedback says 바로잡았습니다 / Fixed"],
  [/의미론적|semantically|의미 규칙을 통과/, "say what is checked, not that it is checked 'semantically'"],
  [/결정론적|deterministic|Deterministic/, "the learner does not need 'deterministic' to use a lab"],
  [/프리셋|정답 preset|preset 이름|name of an answer preset|Preset loaded|(?:FAILURE|Failure|permission|scenario|connection) presets?\b/, "examples are 예시 / examples"],
  [/(?:외부 )?네트워크 없이 다시|without (?:a|an|any) (?:network|external)/, "a reset message does not mention the network"],
  [/경계별 증거|boundary-specific evidence|completion evidence|완료 증거/, "say what the learner records or completes"],
  [/commissioning/, "say 가동 점검 / start-up"],
  [/runtime state를|old-or-new (?:crash|완성본)|accepted connection fd가/, "write these in plain Korean"],
];

test("Linux Systems lessons keep the fourth-pass wording", () => {
  const failures = [];
  for (const file of linuxSystemsSources) {
    const text = read(file);
    for (const [pattern, why] of linuxSystemsForbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

const infrastructureSources = sources("src/components/infrastructure");
const infrastructureForbidden = [
  [/완료 조건이 열립니다|unlock (?:chapter )?completion/, "completion is not a gate the learner unlocks"],
  [/[가-힣] scaffold|scaffold를|scaffold's|[Ii]ncomplete scaffold|evidence scaffold|scaffold\."/, "a starting setup is 기본 설정 / 미완성 설정"],
  [/결정론적|[Dd]eterministic/, "the learner does not need 'deterministic' to use a lab"],
  [/설계 preset|[Dd]esign presets/, "examples are 예시 / examples"],
  [/상관 배치|바로 비난|증거 bundle|번역하지만|egress-owned identity/, "write these in plain Korean and English"],
  [/부재를 증명하지 않습니다\.|입증합니다\.|establishes current drops/, "say what the observation shows"],
];

test("Infrastructure Design lessons keep the fourth-pass wording", () => {
  const failures = [];
  for (const file of infrastructureSources) {
    const text = read(file);
    for (const [pattern, why] of infrastructureForbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("Linux Networking lessons keep the fourth-pass wording", () => {
  const files = [...sources("src/components/linux-networking"), ...sources("src/features/linux-networking")];
  const forbidden = [
    [/flag 부재는|증거 경계를 분리합니다|증거 범위를 비교하세요/, "say what each observation shows"],
    [/정상의 증거로 확장하지|application dependency와 health 상태 복구/, "write these in plain Korean"],
  ];
  const failures = [];
  for (const file of files) {
    const text = read(file);
    for (const [pattern, why] of forbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("Transformer English short strings avoid harness words", () => {
  const files = [
    "optimization", "neural-networks", "vectors", "training", "embeddings", "sequences", "attention", "self-attention",
    "transformer-block", "mini-transformer",
  ].flatMap((dir) => sources(`src/components/${dir}`)).concat(["src/components/AttentionPipelineExplorer.tsx", "src/data/transformerLearningGuide.ts"]);
  const forbidden = [
    [/optional remediation|semantically correct|computed deterministically/, "say what the learner can do, in plain words"],
    [/[Mm]astery evidence|MASTERY EVIDENCE|[Ii]nspection evidence recorded|[Cc]ompletion evidence|[Ee]vidence for this challenge/, "say what was recorded or completed"],
    [/challenge presets|[Bb]roken network presets|order presets|query presets|repeated preset/, "examples, orders and challenges are not presets"],
    [/stage ledger|hand-worked ledger|KV-cache semantics/, "plain words for the stage-by-stage values and the cache"],
    [/fresh (?:g\b|batch|token|gradient|grad_logits)|Fresh g\b/, "say new"],
  ];
  const failures = [];
  for (const file of files) {
    const text = read(file);
    for (const [pattern, why] of forbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("Linux Systems and Infrastructure English short strings avoid harness words", () => {
  const files = [...sources("src/components/linux"), ...sources("src/components/infrastructure")].filter((file) => !file.endsWith("RealLinuxTerminal.tsx"));
  const forbidden = [
    [/activity states|chapter gate|[Bb]oundary read correctly|[Ss]tate evidence read correctly/, "say what the learner should check, in plain words"],
    [/fork is the boundary|recorded as learning evidence|recording the target transition|"Fd (?:is local|travels)/, "plain wording for steps and records"],
  ];
  const failures = [];
  for (const file of files) {
    const text = read(file);
    for (const [pattern, why] of forbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("Infrastructure English short strings name the thing, not a boundary", () => {
  const files = sources("src/components/infrastructure");
  const forbidden = [
    [/verify (?:both|the two) required activities|incident states|boundaries are separated correctly|[Bb]oundary is traced correctly/, "say what the learner should check, in plain words"],
    [/correlated boundar|establish absence|evidence bundle|first failed boundary|(?:TTL|expiry) boundary|cache-lifetime boundary/, "name the failure domain, the observation or the moment"],
  ];
  const failures = [];
  for (const file of files) {
    const text = read(file);
    for (const [pattern, why] of forbidden) {
      const found = text.match(pattern);
      if (found) failures.push(`${file}: "${found[0]}" (${why})`);
    }
  }
  assert.deepEqual(failures, []);
});

test("each systems chapter has a localized first action and an observation question", () => {
  const courses = curricula.filter(({ slug }) => slug !== "transformer-from-zero");
  for (const locale of ["ko", "en"]) {
    const slugs = courses.flatMap(course => course.chapters[locale].filter(ch => ch.status === "available").map(ch => ch.slug));
    assert.deepEqual(Object.keys(chapterPractice).sort(), slugs.sort());
    for (const slug of slugs) {
      const { target, steps, observation } = chapterPractice[slug];
      assert.match(target, /^#[a-z][a-z-]+$/, slug);
      assert.equal(new Set(steps[locale]).size, 3, slug);
      for (const line of [...steps[locale], observation[locale]]) {
        assert.ok(line.trim(), slug);
        assert.equal(/[가-힣]/.test(line), locale === "ko", slug);
      }
    }
  }
});

test("chapter abbreviations decode words the chapter uses and do not repeat its terms", async () => {
  const slugs = new Set(curricula.flatMap((course) => course.chapters.ko.map(({ slug }) => slug)));
  for (const [slug, items] of Object.entries(chapterAbbreviations)) {
    assert.ok(slugs.has(slug), slug);
    assert.ok(items.length > 0, slug);
    const termWords = (chapterTerms[slug] ?? []).flatMap(({ english }) => english.split(/[\s/]+/));
    for (const { short, expansion, meaning } of items) {
      assert.ok(!termWords.includes(short), `${slug}: ${short} is already a chapter term`);
      assert.match(expansion, /[a-z]/i, `${slug}: ${short}`);
      assert.match(meaning.ko, /[가-힣]/, `${slug}: ${short}`);
      assert.doesNotMatch(meaning.en, /[가-힣]/, `${slug}: ${short}`);
    }
    assert.equal(new Set(items.map(({ short }) => short)).size, items.length, slug);
  }
});
