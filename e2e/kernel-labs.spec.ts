import { expect, test, type Page } from "@playwright/test";
import { kernelLabs, type KernelLabId } from "../src/features/linux-runtime/kernel-labs";
import { gotoHydrated } from "./helpers/hydration";

// Each networking chapter's optional lab boots the real kernel with the networking image (served from
// public/linux by `npm run linux:ensure`), sets up its namespaces, and runs the steps the learner clicks.
// scripts/linux-image/verify-labs.mjs checks every step's output in Node; this checks the browser path:
// the image served over HTTP ranges, the root console, setup through exec, and the step buttons.

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";

async function bootLab(page: Page, path: string, id: KernelLabId) {
  await gotoHydrated(page, `${preview}${path}?lang=en`);
  const lab = page.locator(`[data-lab="${id}"]`);
  await lab.scrollIntoViewIfNeeded();
  await lab.getByRole("button", { name: "Start Linux boot" }).click();
  await expect(lab.locator(".linux-runtime-state")).toContainText("Shell ready", { timeout: 60_000 });
  await expect(lab.locator(".kernel-terminal-output")).toContainText("The lab is ready.");
  return lab;
}

async function runStep(lab: ReturnType<Page["locator"]>, id: KernelLabId, index: number) {
  const step = kernelLabs[id].steps[index];
  const output = lab.locator(".kernel-terminal-output");
  // Judge only what this step printed, so an earlier step's output cannot satisfy it.
  const before = (await output.textContent() ?? "").length;
  await lab.getByRole("button", { name: `Run ${index + 1}: ${step.command}`, exact: true }).click();
  const printed = async () => (await output.textContent() ?? "").slice(before);
  // Wait for the command to finish: the prompt comes back after its output.
  await expect.poll(async () => /⇒\s*$/.test(await printed()) && (await printed()).includes("\n"), { timeout: 15_000 }).toBe(true);
  if (step.expect) expect(await printed(), `step ${index + 1}: ${step.command}`).toMatch(step.expect);
}

test("routes lab: the more specific route wins and forwarding decides delivery", async ({ page }) => {
  test.setTimeout(120_000);
  const id = "routes-and-packet-paths";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/routes-and-packet-paths", id);
  for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
});

test("NAT lab: replies return only after the snat rule, and conntrack records both directions", async ({ page }) => {
  test.setTimeout(120_000);
  const id = "egress-nat-and-conntrack";
  const lab = await bootLab(page, "/admin/preview/curricula/infrastructure-design/chapters/egress-nat-and-conntrack", id);
  for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
});
