import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  advancedLinuxNetworkingConfigs,
  advancedLinuxNetworkingSlugs,
  canCompleteAdvancedChapter,
  canCompleteAdvancedIncidents,
  evaluateAdvancedIncident,
  getAdvancedLinuxNetworkingConfig,
} from "../src/features/linux-networking/advanced-networking.ts";

test("defines four ordered advanced chapters with executable evidence contracts", () => {
  assert.deepEqual(advancedLinuxNetworkingSlugs, [
    "routes-and-packet-paths",
    "sockets-ports-and-tcp",
    "dns-and-service-reachability",
    "diagnose-a-linux-network",
  ]);
  assert.deepEqual(advancedLinuxNetworkingSlugs.map((slug) => getAdvancedLinuxNetworkingConfig(slug).number), [3, 4, 5, 6]);
  for (const slug of advancedLinuxNetworkingSlugs) {
    const config = advancedLinuxNetworkingConfigs[slug];
    assert.equal(config.figure.phases.length, 6);
    assert.equal(config.questions.length, 5);
    assert.ok(config.incidents.length >= 3);
    assert.equal(new Set(config.figure.phases.map(({ id }) => id)).size, 6);
    assert.equal(new Set(config.questions.map(({ id }) => id)).size, 5);
    assert.ok(config.figure.nodes.length >= 3);
    assert.ok(config.figure.edges.length >= 2);
    assert.match(config.linuxCommands, /ip |ss |getent|tcpdump|curl/);
  }
});

test("keeps every phase topology reference valid", () => {
  for (const slug of advancedLinuxNetworkingSlugs) {
    const config = getAdvancedLinuxNetworkingConfig(slug);
    const nodeIds = new Set(config.figure.nodes.map(({ id }) => id));
    const edgeIds = new Set(config.figure.edges.map(({ id }) => id));
    for (const edge of config.figure.edges) {
      assert.ok(nodeIds.has(edge.from), `${slug}: missing edge source ${edge.from}`);
      assert.ok(nodeIds.has(edge.to), `${slug}: missing edge target ${edge.to}`);
    }
    for (const phase of config.figure.phases) {
      for (const id of phase.activeNodes) assert.ok(nodeIds.has(id), `${slug}/${phase.id}: missing node ${id}`);
      for (const id of phase.activeEdges) assert.ok(edgeIds.has(id), `${slug}/${phase.id}: missing edge ${id}`);
    }
  }
});

test("requires the exact minimal repair for every advanced incident", () => {
  for (const slug of advancedLinuxNetworkingSlugs) {
    const config = getAdvancedLinuxNetworkingConfig(slug);
    const repairs = Object.fromEntries(config.incidents.map((incident) => [incident.id, incident.correctRepair]));
    assert.equal(canCompleteAdvancedIncidents(slug, repairs), true);
    for (const incident of config.incidents) {
      assert.equal(evaluateAdvancedIncident(slug, incident.id, incident.correctRepair), true);
      const wrong = incident.repairs.find((repair) => repair.id !== incident.correctRepair);
      assert.equal(evaluateAdvancedIncident(slug, incident.id, wrong.id), false);
    }
  }
});

test("gates completion on figure, incident, and concept mastery", () => {
  assert.equal(canCompleteAdvancedChapter({ figureComplete: true, incidentsComplete: true, conceptsMastered: true }), true);
  assert.equal(canCompleteAdvancedChapter({ figureComplete: false, incidentsComplete: true, conceptsMastered: true }), false);
  assert.equal(canCompleteAdvancedChapter({ figureComplete: true, incidentsComplete: false, conceptsMastered: true }), false);
  assert.equal(canCompleteAdvancedChapter({ figureComplete: true, incidentsComplete: true, conceptsMastered: false }), false);
});

test("advanced incident labs expose a deterministic 44-pixel reset", async () => {
  const source = await readFile(new URL("../src/components/linux-networking/AdvancedNetworkIncidentLab.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../src/components/linux-networking/advanced-networking.css", import.meta.url), "utf8");
  assert.match(source, /className="advanced-incident-reset"/);
  assert.match(source, /onClick=\{\(\) => setRepairs\(\{\}\)\}/);
  assert.doesNotMatch(source, /advanced-incident-reset[\s\S]{0,120}disabled=/);
  assert.match(css, /\.advanced-incident-reset \{[^}]*min-height: 44px;/);
});

test("advanced journey figures report zero executed states until the prediction unlocks evidence", async () => {
  const source = await readFile(
    new URL("../src/components/linux-networking/AdvancedNetworkJourneyFigure.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /const executedCount = predictionCorrect \? visited\.size : 0;/);
  assert.match(source, /`\$\{executedCount\} \/ \$\{phases\.length\}/);
});

test("DNS response evidence exposes the response body and status code together", () => {
  const config = getAdvancedLinuxNetworkingConfig("dns-and-service-reachability");
  const response = config.figure.phases.find(({ id }) => id === "response");

  assert.ok(response);
  assert.match(response.command, /curl -sS -w/);
  assert.deepEqual(response.output, ['{"status":"ok"}', "HTTP 200"]);
  assert.equal(response.facts.find(({ label }) => label.en === "HEALTH")?.value, "status=ok");
});

test("diagnostic response proof exposes the response body and status code together", () => {
  const config = getAdvancedLinuxNetworkingConfig("diagnose-a-linux-network");
  const response = config.figure.phases.find(({ id }) => id === "scope-response");

  assert.ok(response);
  assert.match(response.command, /curl -fsS -w/);
  assert.deepEqual(response.output, ['{"status":"ok"}', "HTTP 200"]);
  assert.equal(response.facts.find(({ label }) => label.en === "HTTP")?.value, "200");
});

test("DNS TTL copy distinguishes ordinary refresh from serve-stale exceptions", () => {
  const config = getAdvancedLinuxNetworkingConfig("dns-and-service-reachability");
  const ttlQuestion = config.questions.find(({ id }) => id === "ttl-role");
  const correct = ttlQuestion?.options.find(({ value }) => value === ttlQuestion.correctAnswer);

  assert.match(config.foundation.body.en, /serve-stale/);
  assert.equal(correct?.label.en, "Maximum ordinary cache lifetime");
  assert.match(correct?.label.ko ?? "", /일반 캐시.*최대 시간/);
  assert.match(ttlQuestion.explanation.en, /serve-stale/);
  assert.match(ttlQuestion.explanation.ko, /일찍 버릴 수/);
});

test("every journey node card fits inside the 960×310 figure so no node edge is clipped", async () => {
  const figure = await readFile(new URL("../src/components/linux-networking/AdvancedNetworkJourneyFigure.tsx", import.meta.url), "utf8");
  assert.match(figure, /viewBox="0 0 960 310"/);
  assert.match(figure, /translate\(\$\{candidate\.x - 72\} \$\{candidate\.y - 42\}\)/);
  assert.match(figure, /<rect width="144" height="84"/);
  const outside = [];
  for (const slug of advancedLinuxNetworkingSlugs) {
    for (const node of advancedLinuxNetworkingConfigs[slug].figure.nodes) {
      if (node.x - 72 < 0 || node.x + 72 > 960 || node.y - 42 < 0 || node.y + 42 > 310) outside.push(`${slug}/${node.id} (${node.x}, ${node.y})`);
    }
  }
  assert.deepEqual(outside, []);
});

test("recovery objectives and evidence distinguish route, TCP, NSS and DNS", () => {
  const routes = advancedLinuxNetworkingConfigs["routes-and-packet-paths"];
  assert.deepEqual(routes.incidents.map(i => i.id), ["missing-specific-route", "wrong-metric", "forwarding-off"]);
  assert.match(routes.objectives.map(o => o.ko).join(" "), /누락.*metric.*forwarding/);
  const tcp = advancedLinuxNetworkingConfigs["sockets-ports-and-tcp"];
  const send = tcp.figure.phases.find(p => p.id === "send");
  assert.deepEqual(send.activeNodes, ["client-app","client-kernel"]);
  assert.deepEqual(send.activeEdges, ["client-fd"]);
  assert.doesNotMatch(send.output.join(" "), /server|queue|ack/i);
  const dns = advancedLinuxNetworkingConfigs["dns-and-service-reachability"];
  const refusal = dns.questions.find(q => q.id === "refused-boundary");
  const resolver = dns.questions.find(q => q.id === "resolver-evidence");
  assert.equal(refusal.correctAnswer, "listener-boundary");
  assert.equal(resolver.correctAnswer, "getent");
  for (const locale of ["ko", "en"]) {
    assert.match(refusal.prompt[locale], /ss -lnt/);
    assert.match(refusal.explanation[locale], /방화벽|firewall/);
    assert.match(dns.incidents.find(i => i.id === "connection-refused").explanation[locale], /방화벽|firewall/);
    assert.match(resolver.explanation[locale], /NSS/);
    assert.match(resolver.explanation[locale], /getent ahosts/);
  }
});
