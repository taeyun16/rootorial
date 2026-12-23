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
  await lab.getByRole("button", { name: `${step.choose ? 'Choose' : 'Run'} ${index + 1}: ${step.command}`, exact: true }).click();
  if (id === "diagnose-a-linux-network" && step.command.startsWith("time nc ")) {
    const next = lab.getByRole("button", {name: `Run ${index + 2}: ip netns exec api ss -lnt`, exact: true});
    await expect(next).toBeDisabled();
    await next.press("Enter");
    await expect(lab.locator(".kernel-lab-steps li").nth(index + 1).locator("p")).toHaveCount(0);
  }
  const printed = async () => (await output.textContent() ?? "").slice(before);
  // Wait for the command to finish: the prompt comes back after its output.
  await expect.poll(async () => /⇒\s*$/.test(await printed()) && (await printed()).includes("\n"), { timeout: 15_000 }).toBe(true);
  if (step.expect) expect(await printed(), `step ${index + 1}: ${step.command}`).toMatch(step.expect);
}

for (const id of ["subnets-neighbors-and-gateways", "sockets-ports-and-tcp", "diagnose-a-linux-network"] as const) {
  test(`complete console sequence including long-running commands · ${id}`, async ({ page }) => {
    const lab = await bootLab(page, `/admin/preview/curricula/linux-networking/chapters/${id}`, id);
    for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
  });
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

test("interfaces lab: admin state, carrier and loopback change independently", async ({ page }) => {
  test.setTimeout(150_000);
  const id = "interfaces-addresses-and-loopback";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/interfaces-addresses-and-loopback", id);
  for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
});

test("firewall lab: default drop, one allowed flow with its replies, and the input hook", async ({ page }) => {
  test.setTimeout(180_000);
  const id = "network-policy-and-firewalls";
  const lab = await bootLab(page, "/admin/preview/curricula/infrastructure-design/chapters/network-policy-and-firewalls", id);
  for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
});

test("diagnose lab: the learner picks the next command; a weaker pick explains itself and runs nothing", async ({ page }) => {
  test.setTimeout(180_000);
  const id = "diagnose-a-linux-network";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/diagnose-a-linux-network", id);
  const steps = kernelLabs[id].steps;
  const choiceIndex = steps.findIndex((step) => step.choose);
  expect(choiceIndex).toBeGreaterThan(0);
  for (let index = 0; index < choiceIndex; index += 1) await runStep(lab, id, index);

  const step = steps[choiceIndex];
  const choose = step.choose;
  const expected = step.expect;
  if (!choose || !expected) throw new Error("the first chosen step needs options and an expected output");
  const number = choiceIndex + 1;
  const output = lab.locator(".kernel-terminal-output");
  // Until the learner answers, the step shows neither its command button nor its note.
  await expect(lab.getByRole("button", { name: `Run ${number}: ${step.command}`, exact: true })).toHaveCount(0);
  await expect(lab.getByText(step.note.en.slice(0, 30))).toHaveCount(0);

  const before = await output.textContent();
  const other = choose.others[0];
  await lab.getByRole("button", { name: `Choose ${number}: ${other.command}`, exact: true }).click();
  await expect(lab.getByText(other.why.en)).toBeVisible();
  expect(await output.textContent(), "a weaker pick must not run").toBe(before);

  await lab.getByRole("button", { name: `Choose ${number}: ${step.command}`, exact: true }).click();
  await expect.poll(async () => (await output.textContent() ?? "").slice((before ?? "").length), { timeout: 15_000 }).toMatch(expected);
  await expect(lab.getByRole("button", { name: `Run ${number}: ${step.command}`, exact: true })).toBeVisible();
});

test("DNS lab: the DNS server answers with records, and the hosts file wins for applications", async ({ page }) => {
  test.setTimeout(180_000);
  const id = "dns-and-service-reachability";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/dns-and-service-reachability", id);
  for (let index = 0; index < kernelLabs[id].steps.length; index += 1) await runStep(lab, id, index);
});

test("a skipped diagnosis step cannot claim connectivity and reboot clears its answer", async ({ page }) => {
  test.setTimeout(150_000);
  const id = "diagnose-a-linux-network";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/" + id, id);
  const choice = lab.getByRole("button", { name: "Choose 13: ping -c 1 -W 1 10.30.0.8", exact: true });
  await choice.click();
  await expect(lab.locator(".kernel-terminal-output")).toContainText("100% packet loss");
  const row = lab.locator(".kernel-lab-steps li").nth(12);
  await expect(row).toContainText("Earlier steps were skipped");
  await expect(row).not.toContainText("the server is reachable");
  await lab.getByRole("button", { name: "Reboot" }).click();
  await expect(choice).toBeEnabled({ timeout: 60_000 });
  await expect(row).not.toContainText("Earlier steps were skipped");
});

test("foreground work blocks a second command and interruption allows retry", async ({page}) => {
  const id = "diagnose-a-linux-network";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/" + id, id);
  const input = lab.locator(".kernel-command-form input");
  const first = lab.locator(".kernel-lab-steps button").first();
  await input.fill("sleep 12");
  await input.press("Enter");
  await expect(input).toBeFocused();
  await expect(input).not.toBeEditable();
  await expect(first).toBeDisabled();
  await first.press("Enter");
  await expect(lab.locator(".kernel-lab-steps li").first().locator("p")).toHaveCount(0);
  await lab.getByRole("button", {name:"Ctrl+C"}).press("Enter");
  await expect(input).toBeEditable({timeout:6000});
  await expect(input).toBeFocused();
  await expect(first).toBeEnabled();
  await runStep(lab, id, 0);
  await expect(lab.locator(".kernel-lab-steps li").first().locator("p")).toBeVisible();
});

test("memory observation commands read maps and status for the same guest shell", async ({page}) => {
  const id = "interfaces-addresses-and-loopback";
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/" + id, id);
  const output = lab.locator(".kernel-terminal-output");
  const input = lab.locator(".kernel-command-form input");
  const before = (await output.textContent() ?? "").length;
  await input.fill("pid=$$; sed -n '1,12p' /proc/\"$pid\"/maps; grep -E 'Vm(Size|RSS)' /proc/\"$pid\"/status; getconf PAGESIZE");
  await input.press("Enter");
  await expect.poll(async () => (await output.textContent() ?? "").slice(before)).toMatch(/VmRSS:[\s\S]*⇒\s*$/);
  const result = (await output.textContent() ?? "").slice(before);
  expect(result).toMatch(/[0-9a-f]+-[0-9a-f]+\s+r[-w][-x]p/);
  expect(result).toMatch(/VmSize:\s+\d+ kB/);
  expect(result).toMatch(/\n(4096|16384|65536)\s/);
});
test("observation examples distinguish host and app listeners inside the isolated guest", async ({page}) => {
  const id = "network-policy-and-firewalls";
  const lab = await bootLab(page, "/admin/preview/curricula/infrastructure-design/chapters/" + id, id);
  const output = lab.locator(".kernel-terminal-output");
  const input = lab.locator(".kernel-command-form input");
  async function observe(command: string) {
    const before = (await output.textContent() ?? "").length;
    await input.fill(command);
    await input.press("Enter");
    const printed = async () => (await output.textContent() ?? "").slice(before);
    await expect.poll(printed, { timeout: 15_000 }).toMatch(/\n[\s\S]*⇒\s*$/);
    const result = await printed();
    return result;
  }
  const disks = await observe("df -h; df -i");
  expect(disks).toMatch(/Filesystem\s+Size/);
  expect(disks).toMatch(/Filesystem\s+Inodes/);
  expect(await observe("ip -n client -br address")).toContain("10.20.0.2/24");
  expect(await observe("ip -n client route show")).toContain("default via 10.20.0.1");
  expect(await observe("ip netns exec client ip route get 10.40.0.20")).toContain("via 10.20.0.1");
  expect(await observe("ip netns exec app ip route get 198.51.100.20")).toContain("via 10.30.0.1");
  const host = await observe("ss -lnt '( sport = :8080 )'");
  const app = await observe("ip netns exec app ss -lnt '( sport = :8080 )'");
  expect(host).not.toMatch(/LISTEN.*:8080/);
  expect(app).toMatch(/LISTEN.*:8080/);
});

test("console keeps output and the next step reachable across a resize", async ({page}) => {
  const id = "dns-and-service-reachability";
  await page.setViewportSize({width: 1440, height: 900});
  const lab = await bootLab(page, "/admin/preview/curricula/linux-networking/chapters/" + id, id);
  const input = lab.locator(".kernel-command-form input");
  const output = lab.locator(".kernel-terminal-output");
  const steps = lab.locator(".kernel-guide");
  await expect.poll(async () => {
    const a = await output.boundingBox();
    const b = await steps.boundingBox();
    return a && b && a.x + a.width <= b.x;
  }).toBe(true);
  await runStep(lab, id, 0);
  await input.fill("pwd");
  await input.press("Enter");
  await expect(input).toBeEditable();
  await input.fill("ls /");
  await input.press("ArrowUp");
  await expect(input).toHaveValue("pwd");
  await input.press("ArrowDown");
  await expect(input).toHaveValue("ls /");
  await page.setViewportSize({width: 390, height: 820});
  await expect.poll(() => output.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight)).toBeLessThan(3);
  await lab.getByRole("button", {name:"Find next command"}).click();
  await expect(steps.locator("li").nth(1).locator("button").first()).toBeFocused();
  await lab.getByRole("button", {name:"Latest output"}).click();
  await expect(output).toBeFocused();
  await expect(output).toBeInViewport({ratio:1});
  await expect(input).toHaveValue("ls /");
});
