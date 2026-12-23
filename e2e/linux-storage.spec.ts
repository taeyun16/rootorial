import { expect, test } from "@playwright/test";
import { expectCompletionClosedInPreview, previewAddress, previewBanner, publicAddress, signInAsAdminIfConfigured, withoutClosedPageNotice } from "./helpers";
import { findUndersizedVisibleTouchTargets } from "./helpers/touch-targets";

const previewPath = previewAddress("/admin/preview/curricula/linux-systems/chapters/storage-and-filesystems");
const publicPath = "/curricula/linux-systems/chapters/storage-and-filesystems";

type TestPage = Parameters<typeof signInAsAdminIfConfigured>[0];

async function signInAsAdmin(page: TestPage) {
  await signInAsAdminIfConfigured(page);
}

function watchHeavyRuntimeRequests(page: TestPage) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url().toLowerCase();
    if (
      url.includes("unkernel")
      || url.includes("/pyodide-worker.js")
      || url.includes("cdn.jsdelivr.net/pyodide")
      || url.includes("/unkernel/")
      || /\.(?:wasm|onnx)(?:\?|$)/.test(url)
    ) requests.push(request.url());
  });
  return requests;
}

function collectConsoleErrors(page: TestPage) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

async function fillStoragePrediction(page: TestPage, deviceBlock = "44") {
  const lab = page.locator(".storage-path-lab");
  await lab
    .getByRole("group", { name: "filesystem 예측", exact: true })
    .getByRole("button", { name: "datafs", exact: true })
    .click();
  await lab.getByRole("textbox", { name: "inode 번호 예측" }).fill("17");
  await lab.getByRole("textbox", { name: "logical block 예측" }).fill("1");
  await lab.getByRole("textbox", { name: "block 내부 offset 예측" }).fill("0x340");
  await lab.getByRole("textbox", { name: "device block 예측" }).fill(deviceBlock);
  await lab.getByRole("textbox", { name: "device byte 주소 예측" }).fill("0x2c340");
}

async function completeStorageLab(page: TestPage) {
  const lab = page.locator(".storage-path-lab");
  await expect(lab.locator(".storage-evidence")).toContainText("fsync 없이 재시작한 뒤의 값 예측");
  await expect(lab.locator(".storage-evidence")).not.toContainText(/사라짐|남음을/);
  await fillStoragePrediction(page);
  await lab.getByRole("button", { name: "path·block trace 실행" }).click();
  await expect(lab.locator(".storage-feedback")).toContainText("예측이 맞았습니다");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(1);
  await lab.getByRole("button", { name: "path·block trace 실행" }).click();
  await expect(lab.locator(".storage-feedback")).toHaveClass(/is-correct/);

  await lab.getByRole("button", { name: "report.link 만들기" }).click();
  await expect(lab.locator(".storage-feedback")).toContainText("link count는 2");
  await lab.getByRole("button", { name: "원본 report.bin unlink" }).click();
  await expect(lab.locator(".storage-feedback")).toContainText("link count는 1");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(3);

  await lab.getByRole("button", { name: "이 round에 cache 쓰기" }).click();
  await expect(lab.locator(".storage-cache-strip .is-dirty")).toContainText("candidate-v2");
  await lab.getByRole("textbox", { name: "crash 뒤 남을 version marker 예측" }).fill("draft");
  await lab.getByRole("button", { name: "이 round crash 주입·확인" }).click();
  await expect(lab.locator(".storage-feedback")).toContainText("실제로는 fsync 없이도 이미 저장된 경우");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(4);

  await lab.getByRole("button", { name: "이 round에 cache 쓰기" }).click();
  await lab.getByRole("textbox", { name: "crash 뒤 남을 version marker 예측" }).fill("draft");
  await lab.getByRole("button", { name: "이 round crash 주입·확인" }).click();
  await expect(lab.locator(".storage-feedback")).toHaveClass(/is-correct/);
  await expect(lab.locator(".storage-feedback")).toContainText("두 번째 round에서도 fsync를 빠뜨렸습니다");
  await expect(lab.getByRole("textbox", { name: "crash 뒤 남을 version marker 예측" })).toHaveValue("");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(4);

  await lab.getByRole("button", { name: "이 round에 cache 쓰기" }).click();
  await lab.getByRole("button", { name: "두 번째 round: file fsync" }).click();
  await lab.getByRole("textbox", { name: "crash 뒤 남을 version marker 예측" }).fill("durable-v3");
  await lab.getByRole("button", { name: "이 round crash 주입·확인" }).click();
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(5);
  await expect(lab.getByText("필수 실습 완료", { exact: false })).toBeVisible();
}

async function completeStorageIncidents(page: TestPage) {
  const cards = page.locator(".storage-incident-card");
  await expect(cards).toHaveCount(4);

  const mount = cards.nth(0);
  await mount
    .getByRole("group", { name: "mounted filesystem", exact: true })
    .getByRole("button", { name: "datafs", exact: true })
    .click();
  await mount.getByRole("spinbutton", { name: "mount 사례 mounted inode" }).fill("17");
  await mount
    .getByRole("group", { name: "unmounted filesystem", exact: true })
    .getByRole("button", { name: "rootfs", exact: true })
    .click();
  await mount.getByRole("spinbutton", { name: "mount 사례 underlay inode" }).fill("4");
  await mount
    .getByRole("group", { name: "두 view가 병합되는가", exact: true })
    .getByRole("button", { name: "아니요", exact: true })
    .click();
  await mount.getByRole("button", { name: "namespace 실행·진단" }).click();
  await expect(mount).toHaveClass(/is-correct/);

  const capacity = cards.nth(1);
  await capacity.getByRole("spinbutton", { name: "고갈 사례 free blocks" }).fill("128");
  await capacity.getByRole("spinbutton", { name: "고갈 사례 free inodes" }).fill("0");
  await capacity
    .getByRole("group", { name: "touch outcome", exact: true })
    .getByRole("button", { name: "ENOSPC", exact: true })
    .click();
  await capacity.getByRole("spinbutton", { name: "수리 뒤 free blocks" }).fill("128");
  await capacity.getByRole("spinbutton", { name: "수리 뒤 free inodes" }).fill("1");
  await capacity
    .getByRole("group", { name: "수리 뒤 touch", exact: true })
    .getByRole("button", { name: "성공", exact: true })
    .click();
  await capacity.getByRole("button", { name: "용량 계산·진단" }).click();
  await expect(capacity).toHaveClass(/is-correct/);

  const lifetime = cards.nth(2);
  await lifetime.getByRole("spinbutton", { name: "deleted-open link count" }).fill("0");
  await lifetime.getByRole("spinbutton", { name: "deleted-open open refs" }).fill("1");
  await lifetime
    .getByRole("group", { name: "close 전 block 유지", exact: true })
    .getByRole("button", { name: "예", exact: true })
    .click();
  await lifetime
    .getByRole("group", { name: "close 뒤 block 유지", exact: true })
    .getByRole("button", { name: "아니요", exact: true })
    .click();
  await lifetime.getByRole("button", { name: "수명 계산·진단" }).click();
  await expect(lifetime).toHaveClass(/is-correct/);

  const crash = cards.nth(3);
  await crash
    .getByRole("group", { name: "1번째 단계", exact: true })
    .getByRole("button", { name: "1. 같은 부모에 temp 쓰기", exact: true })
    .click();
  await crash
    .getByRole("group", { name: "2번째 단계", exact: true })
    .getByRole("button", { name: "2. temp fsync", exact: true })
    .click();
  await crash
    .getByRole("group", { name: "3번째 단계", exact: true })
    .getByRole("button", { name: "3. 최종 이름으로 rename", exact: true })
    .click();
  await crash
    .getByRole("group", { name: "4번째 단계", exact: true })
    .getByRole("button", { name: "4. 그 parent directory fsync", exact: true })
    .click();
  await crash
    .getByRole("group", { name: "crash 뒤 보장", exact: true })
    .getByRole("button", { name: "완성된 이전본 또는 새 본", exact: true })
    .click();
  await crash.getByRole("button", { name: "순서 실행·crash 진단" }).click();
  await expect(crash).toHaveClass(/is-correct/);
  await expect(page.locator(".storage-incident-progress strong")).toHaveText("4 / 4");
}

test("completes path, durability, incidents, and concepts in the Korean admin draft preview", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = collectConsoleErrors(page);

  await signInAsAdmin(page);
  await page.evaluate(() => localStorage.removeItem("rootorial-progress"));
  const response = await page.goto(previewPath);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[미리보기] 06. 저장장치와 파일시스템 · Rootorial");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(previewBanner(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "공개 URL 확인" })).toHaveAttribute("href", publicPath);
  await expect(page.getByRole("heading", { name: "저장장치와 파일시스템" })).toBeVisible();
  await expect(page.getByText("필수 실습 · PATH → BLOCK → DURABILITY", { exact: true })).toBeVisible();
  await expect(page.getByText("별도 활동 · FILESYSTEM INCIDENTS", { exact: true })).toBeVisible();

  const lab = page.locator(".storage-path-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  await fillStoragePrediction(page, "43");
  await lab.getByRole("button", { name: "path·block trace 실행" }).click();
  await expect(lab.locator(".storage-feedback")).toHaveClass(/is-incorrect/);
  await expect(lab.locator(".storage-feedback")).toContainText("device block 44");
  await lab.getByRole("button", { name: "실습 초기화" }).click();
  await expect(
    lab
      .getByRole("group", { name: "filesystem 예측", exact: true })
      .getByRole("button", { name: "datafs", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await completeStorageLab(page);
  await completeStorageIncidents(page);

  await page.getByRole("button", { name: "inode 안에 /srv/data/report.bin이라는 전체 경로와 이름이 저장돼 있다", exact: true }).click();
  await page.getByRole("button", { name: "기존 내용은 가려지고 새 루트가 보임", exact: true }).click();
  await page.getByRole("button", { name: "두 참조 모두 유효, 마지막 참조 뒤 회수", exact: true }).click();
  await page.getByRole("button", { name: "내용을 담을 공간은 남았지만, 새 파일에 줄 inode가 남아 있지 않다", exact: true }).click();
  await page.getByRole("button", { name: "같은 directory에 임시 파일 쓰기 → 임시 파일 fsync → config로 rename → 그 directory fsync", exact: true }).click();
  await page.getByRole("button", { name: "파일시스템 판단 확인하기" }).click();
  await expect(page.getByText("경로와, 디스크에 남는 것을 다시 확인하세요", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "mount된 filesystem의 root → report.bin directory entry → inode → data block", exact: true }).click();
  await page.getByRole("button", { name: "파일시스템 판단 확인하기" }).click();
  await expect(page.getByText("이해 확인 완료 — 두 활동의 완료 상태를 확인하세요.")).toBeVisible();

  await expect(page.locator(".storage-completion-checklist .is-complete")).toHaveCount(3);
  await expect(page.locator("select")).toHaveCount(0);
  await expectCompletionClosedInPreview(page);
  expect(await page.evaluate(() => localStorage.getItem("rootorial-progress"))).toBeNull();
  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);

  const publicResponse = await page.goto(publicAddress(publicPath));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});

test("keeps the English storage draft keyboard-usable at 390px without heavy runtime or public access", async ({ page }) => {
  test.setTimeout(120_000);
  const heavyRuntimeRequests = watchHeavyRuntimeRequests(page);
  const consoleErrors = collectConsoleErrors(page);

  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto(`${previewPath}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("[Preview] 06. Storage and Filesystems · Rootorial");
  await expect(page.getByRole("heading", { name: "Storage and Filesystems" })).toBeVisible();

  const untranslated = await page.locator(".lesson-article").evaluate((root) => {
    const rows: string[] = [];
    for (const element of Array.from(root.querySelectorAll("*"))) {
      const ownText = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const attributes = ["aria-label", "title", "placeholder"]
        .map((name) => element.getAttribute(name))
        .filter(Boolean)
        .join(" | ");
      const value = [ownText, attributes].filter(Boolean).join(" | ");
      if (/[가-힣]/.test(value)) rows.push(value);
    }
    return rows;
  });
  expect(untranslated).toEqual([]);

  const horizontalOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
  const lab = page.locator(".storage-path-lab");
  await expect(lab.locator('[data-interactive-ready="true"]')).toHaveCount(1, { timeout: 30_000 });
  const underlay = lab.getByRole("button", { name: "Unmount to see what was hidden" });
  expect(await underlay.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");
  await underlay.focus();
  await underlay.press("Enter");
  await expect(lab.getByRole("textbox", { name: "Storage path to trace" })).toHaveValue("/srv/data/README.local");
  const reset = lab.getByRole("button", { name: "Reset lab" });
  await reset.focus();
  await reset.press("Enter");
  await expect(lab.getByRole("textbox", { name: "Storage path to trace" })).toHaveValue("/srv/data/report.bin");

  const predictedFilesystem = lab
    .getByRole("group", { name: "Predict filesystem", exact: true })
    .getByRole("button", { name: "datafs", exact: true });
  await predictedFilesystem.click();
  await lab.getByRole("textbox", { name: "Predicted inode number" }).fill("17");
  await lab.getByRole("textbox", { name: "Predicted logical block" }).fill("1");
  await lab.getByRole("textbox", { name: "Predicted in-block offset" }).fill("0x340");
  await lab.getByRole("textbox", { name: "Predicted device block" }).fill("43");
  await lab.getByRole("textbox", { name: "Predicted device byte address" }).fill("0x2c340");
  const runTrace = lab.getByRole("button", { name: "Run path and block trace" });
  await runTrace.focus();
  await runTrace.press("Enter");
  await expect(lab.locator(".storage-feedback")).toHaveAttribute("role", "status");
  await expect(lab.locator(".storage-feedback")).toContainText("device block 44");
  await lab.getByRole("textbox", { name: "Predicted device block" }).fill("44");
  await runTrace.focus();
  await runTrace.press("Enter");
  await expect(lab.locator(".storage-feedback")).toContainText("Prediction correct");
  await underlay.press("Enter");
  await expect(lab.locator(".mount-view")).toContainText("rootfs");
  await expect(lab.getByRole("textbox", { name: "Storage path to trace" })).toHaveValue("/srv/data/README.local");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(1);
  await lab.getByRole("button", { name: "Remount and resume task" }).press("Enter");
  await expect(lab.getByRole("textbox", { name: "Predicted device block" })).toHaveValue("44");
  await expect(lab.locator(".storage-result-provenance")).toHaveAttribute("data-evidence", "current");
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(1);
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

  await lab.getByRole("button", { name: "Create report.link" }).click();
  await lab.getByRole("button", { name: "Unlink original report.bin" }).click();
  await lab.getByRole("button", { name: "Write cache this round" }).click();
  await lab.getByRole("textbox", { name: "Predicted version marker after crash" }).fill("draft");
  await lab.getByRole("button", { name: "Crash this round and evaluate" }).click();
  await lab.getByRole("button", { name: "Write cache this round" }).click();
  await lab.getByRole("textbox", { name: "Predicted version marker after crash" }).fill("draft");
  await lab.getByRole("button", { name: "Crash this round and evaluate" }).click();
  await lab.getByRole("button", { name: "Write cache this round" }).click();
  await lab.getByRole("button", { name: "Second round: fsync file" }).click();
  await lab.getByRole("textbox", { name: "Predicted version marker after crash" }).fill("durable-v3");
  await lab.getByRole("button", { name: "Crash this round and evaluate" }).click();
  await expect(lab.locator(".storage-evidence .is-complete")).toHaveCount(5);

  await underlay.press("Enter");
  await expect(lab.locator(".storage-lab-mastered")).toBeVisible();
  await lab.getByRole("button", { name: "Remount and resume task" }).press("Enter");
  await expect(lab.locator(".storage-lab-mastered")).toBeVisible();

  const incidentLab = page.locator(".storage-incident-lab");
  const resetIncidents = incidentLab.getByRole("button", { name: "Reset all incidents" });
  await resetIncidents.focus();
  await resetIncidents.press("Enter");
  await expect(incidentLab.locator(".storage-incident-progress strong")).toHaveText("0 / 4");

  const mount = incidentLab.getByRole("group", { name: "01 · A mount mistaken for a merge", exact: true });
  await mount
    .getByRole("group", { name: "Mounted filesystem", exact: true })
    .getByRole("button", { name: "datafs", exact: true })
    .click();
  await mount.getByRole("spinbutton", { name: "Mount incident mounted inode" }).fill("17");
  await mount
    .getByRole("group", { name: "Unmounted filesystem", exact: true })
    .getByRole("button", { name: "rootfs", exact: true })
    .click();
  await mount.getByRole("spinbutton", { name: "Mount incident underlay inode" }).fill("4");
  const merged = mount.getByRole("group", { name: "Are the views merged?", exact: true });
  await merged.getByRole("button", { name: "Yes", exact: true }).click();
  await mount.getByRole("button", { name: "Run namespace diagnosis" }).click();
  await expect(mount).toHaveClass(/is-incorrect/);
  await merged.getByRole("button", { name: "No", exact: true }).click();
  await mount.getByRole("button", { name: "Run namespace diagnosis" }).click();
  await expect(mount).toHaveClass(/is-correct/);

  const capacity = incidentLab.getByRole("group", { name: "02 · ENOSPC diagnosed from blocks alone", exact: true });
  await capacity.getByRole("spinbutton", { name: "Exhaustion incident free blocks" }).fill("128");
  await capacity.getByRole("spinbutton", { name: "Exhaustion incident free inodes" }).fill("0");
  await capacity
    .getByRole("group", { name: "touch outcome", exact: true })
    .getByRole("button", { name: "ENOSPC", exact: true })
    .click();
  await capacity.getByRole("spinbutton", { name: "Free blocks after repair" }).fill("128");
  await capacity.getByRole("spinbutton", { name: "Free inodes after repair" }).fill("1");
  await capacity
    .getByRole("group", { name: "touch after repair", exact: true })
    .getByRole("button", { name: "Succeeds", exact: true })
    .click();
  await capacity.getByRole("button", { name: "Compute capacity and diagnose" }).click();
  await expect(capacity).toHaveClass(/is-correct/);

  const lifetime = incidentLab.getByRole("group", { name: "03 · A deleted file that is still open", exact: true });
  await lifetime.getByRole("spinbutton", { name: "Deleted-open link count" }).fill("0");
  await lifetime.getByRole("spinbutton", { name: "Deleted-open open refs" }).fill("1");
  await lifetime
    .getByRole("group", { name: "Blocks retained before close", exact: true })
    .getByRole("button", { name: "Yes", exact: true })
    .click();
  await lifetime
    .getByRole("group", { name: "Blocks retained after close", exact: true })
    .getByRole("button", { name: "No", exact: true })
    .click();
  await lifetime.getByRole("button", { name: "Compute lifetime and diagnose" }).click();
  await expect(lifetime).toHaveClass(/is-correct/);

  const crash = incidentLab.getByRole("group", { name: "04 · Replacing config with rename alone", exact: true });
  await crash.getByRole("group", { name: "Step 1", exact: true }).getByRole("button", { name: "1. write temp in the same directory", exact: true }).click();
  await crash.getByRole("group", { name: "Step 2", exact: true }).getByRole("button", { name: "2. fsync temp", exact: true }).click();
  await crash.getByRole("group", { name: "Step 3", exact: true }).getByRole("button", { name: "3. rename to final name", exact: true }).click();
  await crash.getByRole("group", { name: "Step 4", exact: true }).getByRole("button", { name: "4. fsync the directory", exact: true }).click();
  await crash
    .getByRole("group", { name: "Post-crash guarantee", exact: true })
    .getByRole("button", { name: "Complete old or complete new", exact: true })
    .click();
  await crash.getByRole("button", { name: "Run sequence and diagnose crash" }).click();
  await expect(crash).toHaveClass(/is-correct/);
  await expect(incidentLab.locator(".storage-incident-progress strong")).toHaveText("4 / 4");

  await page.getByRole("button", { name: "The inode stores the full /srv/data/report.bin path and name directly", exact: true }).click();
  await page.getByRole("button", { name: "The new root hides the old contents", exact: true }).click();
  await page.getByRole("button", { name: "Both references survive until released", exact: true }).click();
  await page.getByRole("button", { name: "There is room for contents, but no free inode is left for a new file", exact: true }).click();
  await page.getByRole("button", { name: "Write a temporary file in the same directory → fsync the file → rename it to config → fsync the directory", exact: true }).click();
  await page.getByRole("button", { name: "Check the filesystem decisions" }).click();
  await expect(page.getByText("Recheck the path and what reaches disk", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mounted root → report.bin directory entry → inode → data block", exact: true }).click();
  await page.getByRole("button", { name: "Check the filesystem decisions" }).click();
  await expect(page.locator(".storage-completion-checklist .is-complete")).toHaveCount(3);

  // 44px page-visible contract for the completed lesson state.
  expect(await findUndersizedVisibleTouchTargets(page.locator(".lesson-article"), 44)).toEqual([]);
  expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
  const overflowingStorageSurfaces = await page.locator('[class*="storage-"]').evaluateAll(
    (elements) => elements.filter((element) => element.scrollWidth - element.clientWidth > 1).map((element) => element.className),
  );
  expect(overflowingStorageSurfaces).toEqual([]);
  await expect(page.locator("select")).toHaveCount(0);

  expect(heavyRuntimeRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
  const publicResponse = await page.goto(publicAddress(`${publicPath}?lang=en`));
  expect(publicResponse?.status()).toBe(404);
  expect(heavyRuntimeRequests).toEqual([]);
  expect(withoutClosedPageNotice(consoleErrors)).toEqual([]);
});
