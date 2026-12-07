import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { workerTestEnv } from "./worker-test-env.mjs";

register("./cloudflare-workers-loader.mjs", import.meta.url);

async function render(pathname) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${pathname}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }), workerTestEnv(), { waitUntil() {}, passThroughOnException() {} });
}

// 장부에는 초안 챕터의 문장과 아직 고치지 않은 결함이 들어 있다. 로그인하지 않은 사람에게는 아무것도 보이지 않아야 한다.
test("the fact ledger asks for an administrator and shows none of the ledger to anyone else", async () => {
  const response = await render("/admin/facts");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /관리자 계정으로 로그인해 주세요/);
  assert.match(html, /noindex, nofollow/);
  for (const secret of [/veth-client-host \(16\)/, /IPv4·TCP option/, /관찰로 덮인 것/, /rf-router/, /known-findings/]) {
    assert.doesNotMatch(html, secret);
  }
  assert.match(response.headers.get("cache-control") ?? "", /private|no-store/);
});
