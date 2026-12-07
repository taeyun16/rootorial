// Runs every lab in src/features/linux-runtime/kernel-labs.ts on the real networking image, the
// way a learner does: setup through exec, then each step typed into the console. Fails if a step
// whose lesson promises an output (`expect`) prints something else.
//
//   node scripts/linux-image/verify-labs.mjs <image.erofs> [lab-id ...]     (Node 24+, unkernel installed)
import { createKernel } from "unkernel";
import { resolve } from "node:path";

const [imageArg, ...only] = process.argv.slice(2);
if (!imageArg) {
  console.error("usage: verify-labs.mjs <image.erofs> [lab-id ...]");
  process.exit(2);
}
const image = resolve(imageArg);
const { kernelLabs } = await import(new URL("../../src/features/linux-runtime/kernel-labs.ts", import.meta.url));

const PROMPT = "~ ⇒ ";
// ANSI escape sequences (ESC [ ... letter), built from the code point to keep control characters out of the source.
const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[a-zA-Z]`, "g");
const strip = (text) => text.replace(ansi, "").replace(/\r/g, "");

async function runLab(lab) {
  const vm = await createKernel({
    distro: image,
    cmdline: "console=hvc0 rdinit=/init kw.user=root",
    memoryMiB: 256,
  });
  let output = "";
  vm.onOutput((bytes) => { output += Buffer.from(bytes).toString(); });

  const waitForPrompt = async (from, timeoutMs) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const text = strip(output.slice(from));
      if (text.endsWith(PROMPT)) return text;
      await new Promise((done) => setTimeout(done, 25));
    }
    throw new Error(`no prompt within ${timeoutMs} ms; console ends with: ${JSON.stringify(strip(output.slice(from)).slice(-300))}`);
  };

  const failures = [];
  try {
    await waitForPrompt(0, 30_000);
    const setup = await vm.exec("sh", ["-c", `set -e\n${lab.setup}`], { user: "root" });
    if (setup.exitCode !== 0) {
      failures.push(`setup exited ${setup.exitCode}: ${(setup.stderr || setup.stdout).trim().slice(-400)}`);
      return failures;
    }
    for (const [index, step] of lab.steps.entries()) {
      const from = output.length;
      vm.write(`${step.command}\n`);
      const text = await waitForPrompt(from, 20_000);
      // Drop the echoed command (it may wrap) and the trailing prompt.
      const body = text.slice(0, -PROMPT.length);
      const printed = body.slice(body.indexOf("\n") + 1);
      const ok = !step.expect || step.expect.test(body);
      const mark = ok ? "ok  " : "FAIL";
      console.log(`  ${mark} ${String(index + 1).padStart(2)} ${step.command}`);
      if (!ok) {
        failures.push(`step ${index + 1} \`${step.command}\` expected ${step.expect} but printed:\n${printed.trim().slice(0, 600)}`);
      }
    }
  } finally {
    try { await vm.stop(); } catch {}
  }
  return failures;
}

let failed = 0;
for (const lab of Object.values(kernelLabs)) {
  if (only.length && !only.includes(lab.id)) continue;
  console.log(`${lab.id}`);
  const started = Date.now();
  let failures;
  try {
    failures = await runLab(lab);
  } catch (error) {
    failures = [String(error?.stack ?? error)];
  }
  console.log(`  ${failures.length ? "FAILED" : "passed"} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  for (const failure of failures) console.log(`    ${failure.replaceAll("\n", "\n    ")}`);
  if (failures.length) failed += 1;
}
console.log(failed ? `${failed} lab(s) failed` : "all labs passed");
process.exit(failed ? 1 : 0);
