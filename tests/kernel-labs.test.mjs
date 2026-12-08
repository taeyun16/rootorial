import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { kernelLabs } from "../src/features/linux-runtime/kernel-labs.ts";

// The outputs each step promises are checked against the real kernel by
// scripts/linux-image/verify-labs.mjs (CI: linux-image.yml, job "labs"). These checks keep the lab
// definitions and the pages that show them consistent without booting anything.

const pin = JSON.parse(await readFile("src/features/linux-runtime/network-image.json", "utf8"));

test("the pinned image names its release by its own checksum", () => {
  assert.match(pin.sha256, /^[0-9a-f]{64}$/);
  assert.equal(pin.tag, `linux-image-${pin.sha256.slice(0, 12)}`);
  assert.equal(pin.size % 512, 0, "a block device must be a whole number of 512-byte sectors");
});

test("every lab is shown in the chapter it was written for", async () => {
  const chapters = {
    "interfaces-addresses-and-loopback": "src/components/linux-networking/InterfacesAddressesLoopbackChapter.tsx",
    "network-policy-and-firewalls": "src/components/infrastructure/NetworkPolicyChapter.tsx",
    "subnets-neighbors-and-gateways": "src/components/linux-networking/SubnetsNeighborsGatewaysChapter.tsx",
    "routes-and-packet-paths": "src/components/linux-networking/AdvancedLinuxNetworkingChapter.tsx",
    "sockets-ports-and-tcp": "src/components/linux-networking/AdvancedLinuxNetworkingChapter.tsx",
    "dns-and-service-reachability": "src/components/linux-networking/AdvancedLinuxNetworkingChapter.tsx",
    "diagnose-a-linux-network": "src/components/linux-networking/AdvancedLinuxNetworkingChapter.tsx",
    "egress-nat-and-conntrack": "src/components/infrastructure/EgressNatChapter.tsx",
  };
  assert.deepEqual(Object.keys(kernelLabs).sort(), Object.keys(chapters).sort());
  for (const [id, file] of Object.entries(chapters)) {
    const source = await readFile(file, "utf8");
    // The four advanced chapters share one component, which picks its lab by its slug prop.
    const mounted = source.includes(`kernelLabs["${id}"]`) || source.includes("lab={kernelLabs[slug]}");
    assert.ok(mounted, `${file} does not show the ${id} lab`);
    assert.equal(kernelLabs[id].id, id);
  }
  const pages = await readFile("src/features/chapters/chapter-pages.tsx", "utf8");
  for (const id of ["routes-and-packet-paths", "sockets-ports-and-tcp", "dns-and-service-reachability", "diagnose-a-linux-network"]) {
    assert.match(pages, new RegExp(`AdvancedLinuxNetworkingChapter slug="${id}"`));
  }
});

test("lab steps are things a learner can type at the root console", () => {
  for (const lab of Object.values(kernelLabs)) {
    assert.ok(lab.steps.length >= 5, `${lab.id} has too few steps`);
    assert.ok(lab.title.ko && lab.title.en && lab.intro.ko && lab.intro.en, `${lab.id} needs both languages`);
    for (const step of lab.steps) {
      const where = `${lab.id}: ${step.command}`;
      assert.ok(step.note.ko && step.note.en, `${where} needs a note in both languages`);
      // The console is root (kw.user=root); sudo would teach a habit the lab does not need.
      assert.doesNotMatch(step.command, /\bsudo\b/, where);
      // $! is the last background job of the console, which the learner cannot see; it breaks when
      // a step is run out of order. Name namespaces instead.
      assert.doesNotMatch(step.command, /\$!/, where);
      assert.doesNotMatch(step.command, /\n/, `${where} must be one line`);
    }
  }
});

test("each lab checks the outcome it teaches, not only that commands ran", () => {
  for (const lab of Object.values(kernelLabs)) {
    const checked = lab.steps.filter((step) => step.expect).length;
    assert.ok(checked >= Math.ceil(lab.steps.length / 2), `${lab.id}: only ${checked} of ${lab.steps.length} steps check their output`);
  }
});

test("a step the learner chooses offers different commands, each with a reason in both languages", () => {
  const chosen = Object.values(kernelLabs).flatMap((lab) => lab.steps.filter((step) => step.choose).map((step) => [lab.id, step]));
  assert.ok(chosen.length >= 3, "the diagnose lab asks the learner to choose at least three times");
  for (const [id, step] of chosen) {
    assert.ok(step.choose.prompt.ko && step.choose.prompt.en, `${id}: ${step.command} needs a prompt`);
    assert.ok(step.choose.others.length >= 2, `${id}: ${step.command} needs at least two other options`);
    const commands = new Set([step.command, ...step.choose.others.map((other) => other.command)]);
    assert.equal(commands.size, step.choose.others.length + 1, `${id}: ${step.command} repeats an option`);
    for (const other of step.choose.others) assert.ok(other.why.ko && other.why.en, `${id}: ${other.command} needs a reason`);
  }
});
