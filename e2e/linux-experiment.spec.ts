import { expect, test } from "@playwright/test";

test("runs the guided Linux shell and updates the visible filesystem", async ({ page }) => {
  await page.goto("/experiments/linux");

  await expect(page.getByRole("heading", { name: /Linux를.*브라우저 안에서.*바닥부터/ })).toBeVisible();
  await expect(page.getByText("교육용 시뮬레이터 · 실제 Linux 아님")).toBeVisible();
  await expect(page.locator(".linux-capability-card")).toContainText("사용 가능", { timeout: 20_000 });

  const input = page.getByLabel("교육용 Linux 명령 입력");
  const run = page.locator(".linux-terminal-form").getByRole("button", { name: "실행" });
  await input.fill("pwd");
  await run.click();
  await expect(page.locator(".linux-terminal-entry").last()).toContainText("/home/student");

  await input.fill("mkdir -p lab");
  await run.click();
  await expect(page.getByRole("button", { name: "디렉터리: /home/student/lab", exact: true })).toBeVisible();

  await input.fill('echo "absolute paths start at /" > lab/notes.txt');
  await run.click();
  await page.getByRole("button", { name: "파일: /home/student/lab/notes.txt", exact: true }).click();
  await expect(page.locator(".linux-file-preview")).toContainText("absolute paths start at /");

  await page.getByRole("button", { name: "처음 상태로" }).click();
  await expect(page.getByRole("button", { name: "디렉터리: /home/student/lab", exact: true })).toHaveCount(0);
  await expect(page.locator(".linux-terminal-entry")).toHaveCount(0);
});

test("cancels a stalled Linux asset download without leaving a stale VM", async ({ page }) => {
  let releaseKernel!: () => void;
  let markKernelRequested!: () => void;
  const kernelGate = new Promise<void>((resolve) => { releaseKernel = resolve; });
  const kernelRequested = new Promise<void>((resolve) => { markKernelRequested = resolve; });

  await page.route(/unkernel[^/]*\.wasm/, async (route) => {
    markKernelRequested();
    await kernelGate;
    try {
      await route.fulfill({
        status: 200,
        contentType: "application/wasm",
        body: Buffer.from([0]),
      });
    } catch {
      // The expected AbortController cancellation can close the route first.
    }
  });

  await page.goto("/experiments/linux");
  await expect(page.locator(".linux-capability-card")).toContainText("사용 가능", { timeout: 20_000 });
  const runtime = page.locator(".linux-runtime-card-kernel");
  const runtimeState = runtime.locator(".linux-runtime-state");
  await runtime.getByRole("button", { name: "Linux 부팅 시작" }).click();
  await kernelRequested;
  await expect(runtimeState).toContainText("런타임 내려받는 중");
  await runtime.getByRole("button", { name: "부팅 취소" }).click();
  await expect(runtimeState).toContainText("중지됨");
  await expect(runtime.getByRole("button", { name: "Linux 다시 시작" })).toBeVisible();
  releaseKernel();
});

test("boots the real kernel and joins two network namespaces over a veth pair", async ({ page }) => {
  // The kernel is served by this site, so the run needs no outside network. It proves what the
  // networking lessons rely on: namespaces, a veth pair, addresses, and packets crossing between them.
  test.setTimeout(120_000);

  await page.goto("/experiments/linux");
  await expect(page.locator(".linux-capability-card")).toContainText("사용 가능", { timeout: 20_000 });

  const runtime = page.locator(".linux-runtime-card-kernel");
  const runtimeState = runtime.locator(".linux-runtime-state");
  const terminal = runtime.locator(".kernel-terminal-output");
  await runtime.scrollIntoViewIfNeeded();
  await runtime.getByRole("button", { name: "Linux 부팅 시작" }).click();
  await expect(runtimeState).toContainText("셸 준비 완료", { timeout: 60_000 });
  await expect(runtime).toContainText("부팅 시간");
  await expect(terminal).toContainText("Run /init as init process");

  const input = runtime.getByLabel("실제 Linux 명령");
  const run = runtime.getByRole("button", { name: "실행" });
  const send = async (command: string) => {
    await input.fill(command);
    await run.click();
  };

  await send("uname -sm");
  await expect(terminal).toContainText("Linux aarch64", { timeout: 10_000 });
  await send("mount");
  await expect(terminal).toContainText("proc on /proc type proc", { timeout: 10_000 });

  await send("ip link add va type veth && ip -o link | grep -c veth");
  await send("unshare -n sleep 300 & sleep 1; ip link set veth0 netns $! && echo moved-$!");
  await expect(terminal).toContainText(/moved-\d+/, { timeout: 10_000 });
  await send("ip addr add 10.9.0.1/24 dev va && ip link set va up");
  await send("nsenter -t $! -n sh -c 'ip addr add 10.9.0.2/24 dev veth0 && ip link set veth0 up && echo peer-up'");
  await expect(terminal).toContainText("peer-up", { timeout: 10_000 });
  await send("ping -c 2 -W 2 10.9.0.2");
  await expect(terminal).toContainText("2 packets transmitted, 2 packets received", { timeout: 15_000 });

  await runtime.getByRole("button", { name: "다시 부팅" }).click();
  await expect(runtimeState).toContainText("셸 준비 완료", { timeout: 45_000 });
  await runtime.getByRole("button", { name: "중지" }).click();
  await expect(runtimeState).toContainText("중지됨");
  await expect(runtime.getByRole("button", { name: "Linux 다시 시작" })).toBeVisible();
});
