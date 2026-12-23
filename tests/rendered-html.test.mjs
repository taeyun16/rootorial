import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { register } from "node:module";
import test from "node:test";
import { trainingAdamEpochSupportCode } from "../src/data/trainingNotebook.ts";
import { workerTestEnv } from "./worker-test-env.mjs";

register("./cloudflare-workers-loader.mjs", import.meta.url);

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${pathname}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    workerTestEnv(),
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

async function renderWithPublicationRows(pathname, rows) {
  globalThis.__ROOTORIAL_TEST_PUBLICATION_ROWS__ = rows;
  try {
    return await render(pathname);
  } finally {
    delete globalThis.__ROOTORIAL_TEST_PUBLICATION_ROWS__;
  }
}

test("renders the Rootorial curriculum catalog", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /Rootorial/);
  assert.match(html, /<html[^>]+lang="ko"/);
  assert.match(html, /<h1[^>]*>복잡한 기술을<br\/><em>바닥부터\.<\/em><\/h1>/);
  assert.match(html, /복잡한 기술을 바닥부터\./);
  assert.match(html, /Transformer를/);
  assert.match(html, /바닥부터/);
  assert.match(html, /Linux 시스템을 바닥부터/);
  assert.match(html, /href="\/curricula\/linux-systems"/);
  assert.match(html, /샘플 커리큘럼/);
  assert.match(html, /Linux 네트워킹을 바닥부터/);
  assert.match(html, /Linux 네트워크 인프라 설계를 바닥부터/);
  assert.match(html, /시스템 아키텍처를 바닥부터/);
  assert.doesNotMatch(html, /디자인 패턴을 바닥부터/);
  assert.match(html, /다음으로 준비하고 있어요/);
  assert.match(html, /로그인 준비 중/);
  assert.match(html, /한국어로 보기/);
  assert.match(html, /View in English/);
  assert.match(html, /60초 학습 미리보기/);
  assert.match(html, /첫 챕터 바로 시작/);
  assert.match(html, /data-testid="rootorial-learning-scene"/);
  assert.match(html, /aria-controls="hero-learning-preview"/);
  assert.match(html, /href="https:\/\/x\.com\/taeyun16_"/);
  assert.match(html, /href="https:\/\/github\.com\/taeyun16"/);
  assert.match(html, /href="https:\/\/www\.linkedin\.com\/in\/taeyun16\/"/);
  assert.match(html, /aria-label="의견 보내기"/);
  assert.match(html, /Taeyun Jang/);
  assert.match(html, /새로운 커리큘럼과 실험 기록/);
  assert.match(html, /href="\/favicon\.svg"/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("renders the Linux browser runtime experiment", async () => {
  const response = await render("/experiments/linux");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /LINUX SYSTEMS · RUNTIME EXPERIMENT 01/);
  assert.match(html, /Linux를/);
  assert.match(html, /브라우저 안에서/);
  assert.match(html, /교육용 시뮬레이터 · 실제 Linux 아님/);
  assert.match(html, /Rootorial 셸 시뮬레이터/);
  assert.match(html, /실제 Linux 커널 부팅/);
  assert.match(html, /WebAssembly로 컴파일한 Linux 커널\(unkernel\)을 이 브라우저 탭에서 그대로 부팅/);
  assert.match(html, /Linux 부팅 시작/);
  assert.match(html, /브라우저 Linux 실험 · Rootorial/);
  assert.match(html, /교육용 가상 파일시스템과 셸 명령을 실습합니다/);

  const englishResponse = await render("/experiments/linux?lang=en");
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Linux in the Browser Experiment · Rootorial/);
  assert.match(englishHtml, /Teaching simulator · not real Linux/);
  assert.match(englishHtml, /Rootorial shell simulator/);
});

test("renders the English landing on the first server response", async () => {
  const response = await render("/?lang=en");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /<html[^>]+lang="en"/);
  assert.match(html, /Rootorial/);
  assert.match(html, /Technology, understood from the root\./);
  assert.doesNotMatch(html, /복잡한 기술을 바닥부터\./);
  assert.match(html, /Try a 60-second lesson/);
  assert.match(html, /Start the first chapter/);
  assert.match(html, /Taeyun Jang&#x27;s social accounts/);
  assert.match(html, /What we&#x27;re preparing next/);
  assert.match(html, /Linux Networking from the Ground Up/);
  assert.match(html, /Linux Network Infrastructure Design from the Ground Up/);
  assert.match(html, /System Architecture from the Ground Up/);
  assert.doesNotMatch(html, /Design Patterns from the Ground Up/);
  assert.match(html, /Rootorial — Technology, understood from the root\./);
  assert.doesNotMatch(html, /첫 챕터 바로 시작/);
  assert.doesNotMatch(html, /60초 학습 미리보기/);
});

test("renders the Transformer curriculum detail", async () => {
  const response = await render("/curricula/transformer-from-zero");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Rootorial/);
  assert.match(html, /Transformer를/);
  assert.match(html, /벡터와 텐서/);
  assert.match(html, /학습과 최적화/);
  assert.match(html, /분류와 신경망/);
  assert.doesNotMatch(
    html,
    /href="\/curricula\/transformer-from-zero\/chapters\/(?:optimization|neural-networks|training|embeddings|sequences)"/,
  );
  assert.match(html, /Mini Transformer/);
});

test("renders the Linux sample curriculum in both locales", async () => {
  const response = await render("/curricula/linux-systems");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Linux 시스템을/);
  assert.match(html, /첫 샘플 챕터 시작하기/);
  assert.match(html, /셸에서 첫 파일까지/);
  assert.match(html, /전원이 켜지고 셸이 뜨기까지/);
  assert.match(html, /프로세스와 시그널/);
  assert.match(html, /저장장치와 파일시스템/);
  assert.match(html, /패킷에서 소켓까지/);
  assert.match(html, /작은 Linux 조립하기/);
  assert.match(html, /href="\/curricula\/linux-systems\/chapters\/shell-and-filesystem"/);
  assert.doesNotMatch(
    html,
    /href="\/curricula\/linux-systems\/chapters\/(?:boot-to-shell|processes-and-signals|users-and-permissions|memory-and-virtual-addresses|storage-and-filesystems|networking-from-a-packet|assemble-a-tiny-linux)"/,
  );
  assert.match(html, /href="\/experiments\/linux"/);
  assert.match(html, /Linux 실험 열기/);
  assert.match(html, /data-continuation="recommended"/);
  assert.match(html, /Linux 네트워킹을 바닥부터/);
  assert.match(html, /다음 커리큘럼 공개 준비 중/);
  assert.doesNotMatch(html, /href="\/curricula\/linux-networking"/);
  assert.match(html, /Linux 시스템을 바닥부터 · Rootorial/);

  const englishResponse = await render("/curricula/linux-systems?lang=en");
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Linux Systems from the Ground Up · Rootorial/);
  assert.match(englishHtml, /Start the sample chapter/);
  assert.match(englishHtml, /From the Shell to Your First File/);
});

test("renders the interactive Linux shell and filesystem chapter", async () => {
  const response = await render("/curricula/linux-systems/chapters/shell-and-filesystem");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /01\. 셸에서 첫 파일까지 · Rootorial/);
  assert.match(html, /셸은 명령을 받아 프로그램과 파일시스템을 연결합니다/);
  assert.match(html, /경로는 파일의 주소이자 탐색을 시작할 기준입니다/);
  assert.match(html, /교육용 시뮬레이터 · 실제 Linux 아님/);
  assert.match(html, /필수 실습/);
  assert.match(html, /mkdir -p lab/);
  assert.match(html, /리다이렉션이 출력을 화면 대신 상대 경로의 파일에 기록합니다/);
  assert.match(html, /보호된 파일의 권한 오류 관찰/);
  assert.match(html, /명령을 외우기보다 경로와 오류의 규칙을 설명해 보세요/);
  assert.match(html, /실제 Linux 부팅 실험 열기/);
  assert.match(html, /data-completion-ready="false"[^>]*disabled=""/);
  assert.match(html, /진도 불러오는 중/);
  assert.match(html, /class="continuous-chapter-nav-shell"/);
  assert.match(html, /다음: 전원이 켜지고 셸이 뜨기까지/);
  assert.match(html, /continuous-chapter-nav-disabled[^>]*>다음: 전원이 켜지고 셸이 뜨기까지[^<]*<small>준비 중<\/small>/);
  assert.doesNotMatch(html, /href="\/curricula\/linux-systems\/chapters\/boot-to-shell"/);

  const englishResponse = await render("/curricula/linux-systems/chapters/shell-and-filesystem?lang=en");
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /01\. From the Shell to Your First File · Rootorial/);
  assert.match(englishHtml, /The shell connects your commands to programs and the filesystem/);
  assert.match(englishHtml, /Teaching simulator · not real Linux/);
});

test("keeps the completed draft and unknown Linux chapters unavailable", async () => {
  const boot = await render("/curricula/linux-systems/chapters/boot-to-shell");
  const processes = await render(
    "/curricula/linux-systems/chapters/processes-and-signals",
  );
  const permissions = await render(
    "/curricula/linux-systems/chapters/users-and-permissions",
  );
  const permissionsEnglish = await render(
    "/curricula/linux-systems/chapters/users-and-permissions?lang=en",
  );
  const memory = await render(
    "/curricula/linux-systems/chapters/memory-and-virtual-addresses",
  );
  const memoryEnglish = await render(
    "/curricula/linux-systems/chapters/memory-and-virtual-addresses?lang=en",
  );
  const storage = await render(
    "/curricula/linux-systems/chapters/storage-and-filesystems",
  );
  const storageEnglish = await render(
    "/curricula/linux-systems/chapters/storage-and-filesystems?lang=en",
  );
  const networking = await render(
    "/curricula/linux-systems/chapters/networking-from-a-packet",
  );
  const networkingEnglish = await render(
    "/curricula/linux-systems/chapters/networking-from-a-packet?lang=en",
  );
  const tinySystem = await render(
    "/curricula/linux-systems/chapters/assemble-a-tiny-linux",
  );
  const tinySystemEnglish = await render(
    "/curricula/linux-systems/chapters/assemble-a-tiny-linux?lang=en",
  );
  assert.equal(boot.status, 404);
  assert.equal(processes.status, 404);
  assert.equal(permissions.status, 404);
  assert.equal(permissionsEnglish.status, 404);
  assert.equal(memory.status, 404);
  assert.equal(memoryEnglish.status, 404);
  assert.equal(storage.status, 404);
  assert.equal(storageEnglish.status, 404);
  assert.equal(networking.status, 404);
  assert.equal(networkingEnglish.status, 404);
  assert.equal(tinySystem.status, 404);
  assert.equal(tinySystemEnglish.status, 404);
  await Promise.all([
    boot.text(),
    processes.text(),
    permissions.text(),
    permissionsEnglish.text(),
    memory.text(),
    memoryEnglish.text(),
    storage.text(),
    storageEnglish.text(),
    networking.text(),
    networkingEnglish.text(),
    tinySystem.text(),
    tinySystemEnglish.text(),
  ]);

  const unknown = await render("/curricula/linux-systems/chapters/not-a-chapter");
  assert.equal(unknown.status, 404);
  await unknown.text();
});

test("keeps completed Transformer drafts unavailable on their public URLs", async () => {
  const optimization = await render(
    "/curricula/transformer-from-zero/chapters/optimization",
  );
  const neuralNetworks = await render(
    "/curricula/transformer-from-zero/chapters/neural-networks",
  );
  const training = await render(
    "/curricula/transformer-from-zero/chapters/training",
  );
  const trainingEnglish = await render(
    "/curricula/transformer-from-zero/chapters/training?lang=en",
  );
  const embeddings = await render(
    "/curricula/transformer-from-zero/chapters/embeddings",
  );
  const embeddingsEnglish = await render(
    "/curricula/transformer-from-zero/chapters/embeddings?lang=en",
  );
  const sequences = await render(
    "/curricula/transformer-from-zero/chapters/sequences",
  );
  const sequencesEnglish = await render(
    "/curricula/transformer-from-zero/chapters/sequences?lang=en",
  );
  const attention = await render(
    "/curricula/transformer-from-zero/chapters/attention",
  );
  const attentionEnglish = await render(
    "/curricula/transformer-from-zero/chapters/attention?lang=en",
  );
  const selfAttention = await render(
    "/curricula/transformer-from-zero/chapters/self-attention",
  );
  const selfAttentionEnglish = await render(
    "/curricula/transformer-from-zero/chapters/self-attention?lang=en",
  );
  const transformerBlock = await render(
    "/curricula/transformer-from-zero/chapters/transformer-block",
  );
  const transformerBlockEnglish = await render(
    "/curricula/transformer-from-zero/chapters/transformer-block?lang=en",
  );
  const miniTransformer = await render(
    "/curricula/transformer-from-zero/chapters/mini-transformer",
  );
  const miniTransformerEnglish = await render(
    "/curricula/transformer-from-zero/chapters/mini-transformer?lang=en",
  );
  assert.equal(optimization.status, 404);
  assert.equal(neuralNetworks.status, 404);
  assert.equal(training.status, 404);
  assert.equal(trainingEnglish.status, 404);
  assert.equal(embeddings.status, 404);
  assert.equal(embeddingsEnglish.status, 404);
  assert.equal(sequences.status, 404);
  assert.equal(sequencesEnglish.status, 404);
  assert.equal(attention.status, 404);
  assert.equal(attentionEnglish.status, 404);
  assert.equal(selfAttention.status, 404);
  assert.equal(selfAttentionEnglish.status, 404);
  assert.equal(transformerBlock.status, 404);
  assert.equal(transformerBlockEnglish.status, 404);
  assert.equal(miniTransformer.status, 404);
  assert.equal(miniTransformerEnglish.status, 404);
  await Promise.all([
    optimization.text(),
    neuralNetworks.text(),
    training.text(),
    trainingEnglish.text(),
    embeddings.text(),
    embeddingsEnglish.text(),
    sequences.text(),
    sequencesEnglish.text(),
    attention.text(),
    attentionEnglish.text(),
    selfAttention.text(),
    selfAttentionEnglish.text(),
    transformerBlock.text(),
    transformerBlockEnglish.text(),
    miniTransformer.text(),
    miniTransformerEnglish.text(),
  ]);
});

test("keeps completed infrastructure chapters unavailable on public URLs", async () => {
  const responses = await Promise.all([
    render("/curricula/infrastructure-design/chapters/network-namespaces-and-boundaries"),
    render("/curricula/infrastructure-design/chapters/network-namespaces-and-boundaries?lang=en"),
    render("/curricula/infrastructure-design/chapters/veth-bridges-and-routing"),
    render("/curricula/infrastructure-design/chapters/veth-bridges-and-routing?lang=en"),
    render("/curricula/infrastructure-design/chapters/egress-nat-and-conntrack"),
    render("/curricula/infrastructure-design/chapters/egress-nat-and-conntrack?lang=en"),
    render("/curricula/infrastructure-design/chapters/service-discovery-and-load-balancing"),
    render("/curricula/infrastructure-design/chapters/service-discovery-and-load-balancing?lang=en"),
    render("/curricula/infrastructure-design/chapters/network-policy-and-firewalls"),
    render("/curricula/infrastructure-design/chapters/network-policy-and-firewalls?lang=en"),
    render("/curricula/infrastructure-design/chapters/availability-and-failure-domains"),
    render("/curricula/infrastructure-design/chapters/availability-and-failure-domains?lang=en"),
    render("/curricula/infrastructure-design/chapters/network-observability-and-capacity"),
    render("/curricula/infrastructure-design/chapters/network-observability-and-capacity?lang=en"),
    render("/curricula/infrastructure-design/chapters/assemble-a-namespace-platform"),
    render("/curricula/infrastructure-design/chapters/assemble-a-namespace-platform?lang=en"),
  ]);
  assert.deepEqual(
    responses.map(({ status }) => status),
    [404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404, 404],
  );
  await Promise.all(responses.map((response) => response.text()));
});

test("keeps the new curriculum roadmaps draft-only on public URLs", async () => {
  const responses = await Promise.all([
    render("/curricula/linux-networking"),
    render("/curricula/linux-networking?lang=en"),
    render("/curricula/system-architecture"),
    render("/curricula/system-architecture?lang=en"),
  ]);
  assert.deepEqual(
    responses.map(({ status }) => status),
    [404, 404, 404, 404],
  );
  await Promise.all(responses.map((response) => response.text()));
});

test("SSR-locks each advanced Linux Networking visualization behind its prediction", async () => {
  const chapters = [
    ["routes-and-packet-paths", "route-prefix-bars"],
    ["sockets-ports-and-tcp", "tcp-boundary-sequence"],
    ["dns-and-service-reachability", "dns-ttl-timeline"],
    ["diagnose-a-linux-network", "diagnostic-evidence-ladder"],
  ];

  for (const [chapterSlug, visualizationKey] of chapters) {
    const rows = [
      {
        resource_key: "curriculum:linux-networking",
        resource_kind: "curriculum",
        curriculum_slug: "linux-networking",
        chapter_slug: null,
        publication_status: "published",
        listing: "listed",
        scheduled_at: null,
        published_at: 1,
        version: 1,
        updated_by_user_id: "user_test",
        created_at: 1,
        updated_at: 1,
      },
      {
        resource_key: `chapter:linux-networking/${chapterSlug}`,
        resource_kind: "chapter",
        curriculum_slug: "linux-networking",
        chapter_slug: chapterSlug,
        publication_status: "published",
        listing: "listed",
        scheduled_at: null,
        published_at: 1,
        version: 1,
        updated_by_user_id: "user_test",
        created_at: 1,
        updated_at: 1,
      },
    ];
    const response = await renderWithPublicationRows(
      `/curricula/linux-networking/chapters/${chapterSlug}`,
      rows,
    );
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, new RegExp(`data-control-id="${chapterSlug}-prediction"`));
    assert.match(html, /network-evidence-locked/);
    assert.doesNotMatch(html, new RegExp(`data-visualization-key="${visualizationKey}"`));
    assert.doesNotMatch(html, /<select\b/i);
  }
});

test("activates the Linux continuation and next chapter only when publication allows it", async () => {
  const publishedRow = (resourceKey, resourceKind, curriculumSlug, chapterSlug = null) => ({
    resource_key: resourceKey,
    resource_kind: resourceKind,
    curriculum_slug: curriculumSlug,
    chapter_slug: chapterSlug,
    publication_status: "published",
    listing: "listed",
    scheduled_at: null,
    published_at: 1,
    version: 1,
    updated_by_user_id: "user_test",
    created_at: 1,
    updated_at: 1,
  });

  const landingResponse = await renderWithPublicationRows(
    "/curricula/linux-systems",
    [publishedRow("curriculum:linux-networking", "curriculum", "linux-networking")],
  );
  assert.equal(landingResponse.status, 200);
  const landingHtml = await landingResponse.text();
  assert.match(landingHtml, /data-continuation="recommended"/);
  assert.match(landingHtml, /href="\/curricula\/linux-networking"/);
  assert.match(landingHtml, /다음 커리큘럼 보기/);

  const chapterResponse = await renderWithPublicationRows(
    "/curricula/linux-systems/chapters/shell-and-filesystem",
    [publishedRow("chapter:linux-systems/boot-to-shell", "chapter", "linux-systems", "boot-to-shell")],
  );
  assert.equal(chapterResponse.status, 200);
  const chapterHtml = await chapterResponse.text();
  assert.match(chapterHtml, /class="continuous-chapter-nav-shell"/);
  assert.match(chapterHtml, /href="\/curricula\/linux-systems\/chapters\/boot-to-shell"/);
  assert.doesNotMatch(chapterHtml, /continuous-chapter-nav-disabled[^>]*>다음: 전원이 켜지고 셸이 뜨기까지/);
});

test("renders an infrastructure-specific curriculum landing without Transformer content bleed", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];

  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /INTERACTIVE INFRASTRUCTURE DESIGN/);
  assert.match(html, /Linux 네트워크 인프라를/);
  assert.match(html, /namespace 경계에서 검증 가능한 플랫폼까지/);
  assert.match(html, /data-prerequisite="recommended"/);
  assert.match(html, /data-required="false"/);
  assert.match(html, /권장 선수 경로/);
  assert.match(html, /선택 사항 · 현재 커리큘럼을 바로 시작할 수도 있습니다/);
  assert.match(html, /Linux 네트워킹을 바닥부터/);
  assert.match(html, /선수 커리큘럼 공개 준비 중/);
  assert.doesNotMatch(html, /href="\/curricula\/linux-networking"/);
  assert.doesNotMatch(
    // Asset module names are implementation details, not learner-facing content.
    html.replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<script\b[\s\S]*?<\/script>/gi, ""),
    /\b(?:transformers?|vectors?|embeddings?|attention|python|numpy)\b/i,
  );

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Design Linux network infrastructure/);
  assert.match(englishHtml, /From namespace boundaries to a verifiable platform/);
  assert.match(englishHtml, /RECOMMENDED PREREQUISITE/);
  assert.match(englishHtml, /Linux Networking from the Ground Up/);
  assert.match(englishHtml, /Prerequisite curriculum is still in draft/);
  assert.doesNotMatch(
    englishHtml,
    /href="\/curricula\/linux-networking\?lang=en"/,
  );
  assert.doesNotMatch(
    // Asset module names are implementation details, not learner-facing content.
    englishHtml.replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<script\b[\s\S]*?<\/script>/gi, ""),
    /\b(?:transformers?|vectors?|embeddings?|attention|python|numpy)\b/i,
  );
});

test("SSR-renders the split Adam notebook with fixed setup and learner code", async () => {
  const rows = [
    {
      resource_key: "chapter:transformer-from-zero/training",
      resource_kind: "chapter",
      curriculum_slug: "transformer-from-zero",
      chapter_slug: "training",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/training",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /한 epoch 동안의 Adam 상태 추적/);
  assert.match(html, /고정 실행 준비/);
  const setupLines = trainingAdamEpochSupportCode.split("\n").length;
  assert.ok(html.includes(`${setupLines}줄 · 실행 시 자동 포함`));
  assert.match(html, /핵심 코드 보기/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/training?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /Trace Adam state across one epoch/);
  assert.match(englishHtml, /Fixed runtime setup/);
  assert.ok(englishHtml.includes(`${setupLines} lines · included automatically`));
  assert.match(englishHtml, /Show learner code/);
});

test("SSR-renders the bilingual Self-Attention chapter with an explicit test-only publication override", async () => {
  const rows = [
    {
      resource_key: "chapter:transformer-from-zero/self-attention",
      resource_kind: "chapter",
      curriculum_slug: "transformer-from-zero",
      chapter_slug: "self-attention",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/self-attention",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /the cat 다음에 올 말을 맞힐 때 뒤에 적힌 sat를 볼 수 있다면/);
  assert.match(html, /<h3>cat까지 읽었는데 sat가 보인다면\?<\/h3>/);
  assert.match(html, /raw = \[2, 1, 0, 1\]/);
  assert.match(html, /위의 수치 추적과 mask 고치기를 실제 NumPy로 다시 실행합니다/);
  assert.match(html, /고정 실행 준비/);
  assert.match(html, /43줄 · 실행 시 자동 포함/);
  assert.match(html, /50줄 · 실행 시 자동 포함/);
  assert.match(html, /08 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(html, /CORE LAB · 핵심 3 \+ 선택 2/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/self-attention?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /See how much each word draws on the others and how hiding future words changes those shares/);
  assert.match(englishHtml, /<h3>Can you see “sat” while still at “cat”\?<\/h3>/);
  assert.match(englishHtml, /raw = \[2, 1, 0, 1\]/);
  assert.match(englishHtml, /Rerun the worked trace and the mask fix in real NumPy/);
  assert.match(englishHtml, /Fixed runtime setup/);
  assert.match(englishHtml, /43 lines · included automatically/);
  assert.match(englishHtml, /50 lines · included automatically/);
  assert.match(englishHtml, /08 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(englishHtml, /CORE LAB · 3 CORE \+ 2 OPTIONAL/);
});

test("SSR-renders the bilingual Transformer Block chapter with an explicit test-only publication override", async () => {
  const rows = [
    {
      resource_key: "chapter:transformer-from-zero/transformer-block",
      resource_kind: "chapter",
      curriculum_slug: "transformer-from-zero",
      chapter_slug: "transformer-block",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/transformer-block",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /다른 단어에서 정보를 가져온 뒤, 원래 숫자는 어디로 갈까요/);
  assert.match(html, /<h3>한 번만 덧셈을 빼면 어디서부터 달라질까요\?<\/h3>/);
  assert.match(html, /08 — NUMPY BLOCK LEDGER · OPTIONAL/);
  assert.match(html, /09 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(html, /CORE LAB · 핵심 3 \+ 선택 2/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/transformer-block?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /A word starts with four numbers/);
  assert.match(englishHtml, /<h3>Where does skipping one addition first make a difference\?<\/h3>/);
  assert.match(englishHtml, /08 — NUMPY BLOCK LEDGER · OPTIONAL/);
  assert.match(englishHtml, /09 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(englishHtml, /CORE LAB · 3 CORE \+ 2 OPTIONAL/);
});

test("SSR-renders the bilingual Mini Transformer chapter with an explicit test-only publication override", async () => {
  const rows = [
    {
      resource_key: "chapter:transformer-from-zero/mini-transformer",
      resource_kind: "chapter",
      curriculum_slug: "transformer-from-zero",
      chapter_slug: "mini-transformer",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/mini-transformer",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /the cat을 읽은 모델이 다음 단어로 sat를 고를까요/);
  assert.match(html, /<h3>모델의 첫 선택이 항상 정답일까요\?<\/h3>/);
  assert.match(html, /07 — NUMPY BRIDGE · OPTIONAL/);
  assert.match(html, /한 칸 민 loss와 생성 loop를 실제 NumPy로 따로 확인합니다/);
  assert.match(html, /08 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(html, /CORE LAB · 핵심 3 \+ 선택 2/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/transformer-from-zero/chapters/mini-transformer?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /After “the cat”, will the model pick “sat”/);
  assert.match(englishHtml, /<h3>Is the top prediction always correct\?<\/h3>/);
  assert.match(englishHtml, /07 — NUMPY BRIDGE · OPTIONAL/);
  assert.match(englishHtml, /Verify shifted loss and the generation controller separately in real NumPy/);
  assert.match(englishHtml, /08 — OPTIONAL REMEDIATION · REPAIR CONSOLE/);
  assert.match(englishHtml, /CORE LAB · 3 CORE \+ 2 OPTIONAL/);
});

test("SSR-renders the bilingual packet topology and ACK timeline from the initial NetworkMachine", async () => {
  const rows = [
    {
      resource_key: "chapter:linux-systems/networking-from-a-packet",
      resource_kind: "chapter",
      curriculum_slug: "linux-systems",
      chapter_slug: "networking-from-a-packet",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/linux-systems/chapters/networking-from-a-packet",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /data-testid="network-packet-visualization"/);
  assert.match(html, /data-network-phase="idle"/);
  assert.match(html, /<title[^>]*>패킷 경로 토폴로지<\/title>/);
  assert.match(html, /aria-label="TCP ACK 타임라인"/);
  assert.match(html, /상대 server의 listener fd 3만 LISTEN 상태입니다/);
  assert.match(html, /아직 보낸 segment 없음 · send queue도 비어 있음/);
  assert.match(html, /ETHERNET dst/);
  assert.match(html, /IPv4 dst/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/linux-systems/chapters/networking-from-a-packet?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /data-testid="network-packet-visualization"/);
  assert.match(englishHtml, /<title[^>]*>Packet path topology<\/title>/);
  assert.match(englishHtml, /aria-label="TCP ACK timeline"/);
  assert.match(englishHtml, /Only listener fd 3 on the server is in LISTEN/);
  assert.match(englishHtml, /No segments yet · send queue is empty/);
  assert.doesNotMatch(englishHtml, /<title[^>]*>패킷 경로 토폴로지<\/title>/);
});

test("SSR-renders the bilingual network namespace chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/network-namespaces-and-boundaries",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "network-namespaces-and-boundaries",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-namespaces-and-boundaries",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /네트워크 네임스페이스를 나누고 각 프로그램에서 보이는 장치와 소켓을 비교합니다/);
  assert.match(html, /REQUIRED LAB · DESIGN THE BOUNDARY/);
  assert.match(html, /REQUIRED ACTIVITY · INCIDENT CONSOLE/);
  assert.match(html, /veth, bridge, routing으로 토폴로지 조립/);
  assert.match(html, /data-testid="network-namespace-visualization"/);
  assert.match(html, /data-boundary-state="collapsed"/);
  assert.match(html, /data-grade-state="not-run"/);
  assert.match(html, /data-cross-namespace-path="absent"/);
  assert.match(html, /네트워크 namespace 경계 지도/);
  assert.match(html, /NO VETH · NO BRIDGE · NO ROUTE/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-namespaces-and-boundaries?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Separate the network namespaces and compare the interfaces and sockets/);
  assert.match(englishHtml, /Try the same address from two places/);
  assert.match(englishHtml, /Repair four incidents through observation scope and object ownership/);
  assert.match(englishHtml, /data-testid="network-namespace-visualization"/);
  assert.match(englishHtml, /data-boundary-state="collapsed"/);
  assert.match(englishHtml, /Network namespace boundary map/);
  assert.match(englishHtml, /No data path connects the namespaces yet/);
});

test("SSR-renders the bilingual veth and routing chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/veth-bridges-and-routing",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "veth-bridges-and-routing",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/veth-bridges-and-routing",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /브리지로 연결할 때와 라우터를 거칠 때의 왕복 경로를 비교합니다/);
  assert.match(html, /05 — REQUIRED TOPOLOGY BUILDER/);
  assert.match(html, /같은 두 service를 bridge와 router 두 방식으로 연결하세요/);
  assert.match(html, /06 — DEBUG FOUR TOPOLOGY INCIDENTS/);
  assert.match(html, /증상을 넓은 우회책이 아니라 최초 실패 조건으로 수리합니다/);
  assert.match(html, /data-testid="veth-routing-visualization"/);
  assert.match(html, /data-topology-mode="bridge"/);
  assert.match(html, /data-grade-state="not-run"/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/veth-bridges-and-routing?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Connect two namespaces with a virtual Ethernet pair/);
  assert.match(englishHtml, /05 — REQUIRED TOPOLOGY BUILDER/);
  assert.match(englishHtml, /Connect the same two services through both a bridge and a router/);
  assert.match(englishHtml, /06 — DEBUG FOUR TOPOLOGY INCIDENTS/);
  assert.match(englishHtml, /Repair the first failed condition instead of applying a broad workaround/);
  assert.match(englishHtml, /data-testid="veth-routing-visualization"/);
  assert.match(englishHtml, /data-topology-mode="bridge"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("SSR-renders the bilingual egress NAT chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/egress-nat-and-conntrack",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "egress-nat-and-conntrack",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/egress-nat-and-conntrack",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /주소와 포트를 비교하고 연결 기록을 따라갑니다/);
  assert.match(html, /05 — REQUIRED EGRESS FLOW LAB/);
  assert.match(html, /고정 SNAT와 동적 MASQUERADE flow를 모두 조립하세요/);
  assert.match(html, /06 — DEBUG FOUR NAT AND CONNTRACK INCIDENTS/);
  assert.match(html, /data-testid="nat-conntrack-visualization"/);
  assert.match(html, /data-nat-mode="snat"/);
  assert.match(html, /data-grade-state="not-run"/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/egress-nat-and-conntrack?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Compare addresses and ports before and after NAT/);
  assert.match(englishHtml, /Assemble both static-SNAT and dynamic-masquerade flows/);
  assert.match(englishHtml, /Repair the first failed translation condition/);
  assert.match(englishHtml, /data-testid="nat-conntrack-visualization"/);
  assert.match(englishHtml, /data-nat-mode="snat"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("SSR-renders the bilingual service discovery chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/service-discovery-and-load-balancing",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "service-discovery-and-load-balancing",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/service-discovery-and-load-balancing",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /기존 연결과 다음 연결은 각각 어디로 갈까요/);
  assert.match(html, /06 — REQUIRED SERVICE-PATH LAB/);
  assert.match(html, /TTL handoff와 health-aware affinity를 둘 다 실행하세요/);
  assert.match(html, /07 — DEBUG FOUR SERVICE-PATH INCIDENTS/);
  assert.match(html, /stale endpoint 증상을 최초 실패 control-plane 조건으로 수리합니다/);
  assert.match(html, /data-testid="service-path-visualization"/);
  assert.match(html, /data-service-mode="dns-lifecycle"/);
  assert.match(html, /data-cache-state="not-run"/);
  assert.match(html, /data-grade-state="not-run"/);
  assert.match(html, /data-path-state="not-run"/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/service-discovery-and-load-balancing?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Vary the DNS cache lifetime and server health/i);
  assert.match(englishHtml, /06 — REQUIRED SERVICE-PATH LAB/);
  assert.match(englishHtml, /Execute both TTL handoff and health-aware affinity/);
  assert.match(englishHtml, /07 — DEBUG FOUR SERVICE-PATH INCIDENTS/);
  assert.match(englishHtml, /Repair stale-endpoint symptoms at the first failed control-plane condition/);
  assert.match(englishHtml, /data-testid="service-path-visualization"/);
  assert.match(englishHtml, /data-service-mode="dns-lifecycle"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("SSR-renders the bilingual network policy chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/network-policy-and-firewalls",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "network-policy-and-firewalls",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-policy-and-firewalls",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /방화벽 규칙의 순서를 바꿔 요청과 응답이 각각 어디서 통과하거나 막히는지 확인합니다/);
  assert.match(html, /06 — REQUIRED LEAST-ALLOW POLICY LAB/);
  assert.match(html, /FORWARD와 INPUT policy를 각각 최소 허용으로 완성하세요/);
  assert.match(html, /07 — DEBUG FOUR FIREWALL INCIDENTS/);
  assert.match(html, /rule을 더 넓히기 전에 packet이 본 hook과 첫 terminal verdict를 찾습니다/);
  assert.match(html, /data-testid="network-policy-visualization"/);
  assert.match(html, /data-policy-mode="forward"/);
  assert.match(html, /data-grade-state="not-run"/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-policy-and-firewalls?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Reorder firewall rules and find the decision/);
  assert.match(englishHtml, /06 — REQUIRED LEAST-ALLOW POLICY LAB/);
  assert.match(englishHtml, /Complete FORWARD and INPUT as separate least-allow policies/);
  assert.match(englishHtml, /07 — DEBUG FOUR FIREWALL INCIDENTS/);
  assert.match(englishHtml, /Find the observed hook and first terminal verdict before widening a rule/);
  assert.match(englishHtml, /data-testid="network-policy-visualization"/);
  assert.match(englishHtml, /data-policy-mode="forward"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("SSR-renders the bilingual availability chapter with test-only publication overrides", async () => {
  const rows = [
    { resource_key: "curriculum:infrastructure-design", resource_kind: "curriculum", curriculum_slug: "infrastructure-design", chapter_slug: null, publication_status: "published", listing: "listed", scheduled_at: null, published_at: 1, version: 1, updated_by_user_id: "user_test", created_at: 1, updated_at: 1 },
    { resource_key: "chapter:infrastructure-design/availability-and-failure-domains", resource_kind: "chapter", curriculum_slug: "infrastructure-design", chapter_slug: "availability-and-failure-domains", publication_status: "published", listing: "listed", scheduled_at: null, published_at: 1, version: 1, updated_by_user_id: "user_test", created_at: 1, updated_at: 1 },
  ];
  const response = await renderWithPublicationRows("/curricula/infrastructure-design/chapters/availability-and-failure-domains", rows);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /서버 세 대가 모두 같은 구역에 있다면/);
  assert.match(html, /05 — REQUIRED FAILURE-DOMAIN LAB/);
  assert.match(html, /배치와 dependency recovery 두 mode를 통과하세요/);
  assert.match(html, /06 — DEBUG FOUR AVAILABILITY INCIDENTS/);
  assert.match(html, /data-testid="availability-failure-domain-visualization"/);
  assert.match(html, /data-grade-state="not-run"/);
  const englishResponse = await renderWithPublicationRows("/curricula/infrastructure-design/chapters/availability-and-failure-domains?lang=en", rows);
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Three servers share one zone/);
  assert.match(englishHtml, /Pass both placement and dependency-recovery modes/);
  assert.match(englishHtml, /Separate shared failure domains instead of scaling up/);
  assert.match(englishHtml, /data-testid="availability-failure-domain-visualization"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("SSR-renders the bilingual network observability and capacity chapter with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/network-observability-and-capacity",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "network-observability-and-capacity",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-observability-and-capacity",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /같은 요청의 흔적을 모아 대역폭, 대기열, 동시 연결 중 먼저 한계에 닿는 자원을 찾습니다/);
  assert.match(html, /06 — REQUIRED EVIDENCE · CAPACITY LAB/);
  assert.match(html, /REQUIRED LAB · ALIGN → CALCULATE → PLAN/);
  assert.match(html, /07 — REPAIR FOUR OBSERVABILITY INCIDENTS/);
  assert.match(html, /data-testid="network-observability-visualization"/);
  assert.match(html, /data-evidence-state="unaligned"/);
  assert.match(html, /data-capacity-scenario="bandwidth-saturation"/);
  assert.match(html, /data-bottleneck="not-run"/);
  assert.match(html, /data-grade-state="not-run"/);
  assert.match(html, /경로 밖의 host view에 잘못 놓인 probe/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/network-observability-and-capacity?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Which interface and time window should you inspect/);
  assert.match(englishHtml, /Align four records and calculate three limiting resources/);
  assert.match(englishHtml, /Repair four evidence and capacity incidents at the first failed condition/);
  assert.match(englishHtml, /data-testid="network-observability-visualization"/);
  assert.match(englishHtml, /data-evidence-state="unaligned"/);
  assert.match(englishHtml, /data-bottleneck="not-run"/);
  assert.doesNotMatch(englishHtml, /경로 밖의 host view에 잘못 놓인 probe/);
});

test("SSR-renders the bilingual namespace platform capstone with test-only publication overrides", async () => {
  const rows = [
    {
      resource_key: "curriculum:infrastructure-design",
      resource_kind: "curriculum",
      curriculum_slug: "infrastructure-design",
      chapter_slug: null,
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
    {
      resource_key: "chapter:infrastructure-design/assemble-a-namespace-platform",
      resource_kind: "chapter",
      curriculum_slug: "infrastructure-design",
      chapter_slug: "assemble-a-namespace-platform",
      publication_status: "published",
      listing: "listed",
      scheduled_at: null,
      published_at: 1,
      version: 1,
      updated_by_user_id: "user_test",
      created_at: 1,
      updated_at: 1,
    },
  ];
  const response = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/assemble-a-namespace-platform",
    rows,
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /외부 요청은 한 곳으로만 받고 내부 데이터는 지켜야 합니다/);
  assert.match(html, /06 — REQUIRED NAMESPACE PLATFORM STUDIO/);
  assert.match(html, /1~7장 기본 동작 확인/);
  assert.match(html, /7개 검사기 실행/);
  assert.match(html, /선택한 상황 실행/);
  assert.match(html, /07 — REPAIR FOUR ARCHITECTURE INCIDENTS/);
  assert.match(html, /data-testid="namespace-platform-visualization"/);
  assert.match(html, /data-evidence-state="not-run"/);
  assert.match(html, /data-scenario="normal-request"/);
  assert.match(html, /data-grade-state="not-run"/);
  assert.match(html, /data-edge-state="not-run"/);

  const englishResponse = await renderWithPublicationRows(
    "/curricula/infrastructure-design/chapters/assemble-a-namespace-platform?lang=en",
    rows,
  );
  assert.equal(englishResponse.status, 200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html[^>]+lang="en"/);
  assert.match(englishHtml, /Expose one public entry point while keeping the data service private/i);
  assert.match(englishHtml, /Execute seven records and four scenarios in one workspace/);
  assert.match(englishHtml, /Repair four platform incidents with minimal architecture changes/);
  assert.match(englishHtml, /data-testid="namespace-platform-visualization"/);
  assert.match(englishHtml, /data-evidence-state="not-run"/);
  assert.match(englishHtml, /data-grade-state="not-run"/);
});

test("renders the interactive vectors chapter", async () => {
  const response = await render("/curricula/transformer-from-zero/chapters/vectors");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /Rootorial/);
  assert.match(html, /CHAPTER 01/);
  assert.match(html, /텐서를 읽는 세 가지 축/);
  assert.match(html, /batch, tokens, d_model/);
  assert.match(html, /브로드캐스팅/);
  assert.match(html, /두 벡터를 움직여 보세요/);
  assert.match(html, /LIVE CONCEPT LAB/);
  assert.match(html, /좌표를 탭하거나 방향키로 움직여 보세요/);
  assert.match(html, /원소별로 곱하고 모두 더하기/);
  assert.match(html, /연산을 바꾸고 결과를 예측하세요/);
  assert.match(html, /예측 완료 · 결과 보기/);
  assert.match(html, /수식은 기호로 압축한 문장입니다/);
  assert.match(html, /아래 첨자와 위 첨자는 달라요/);
  assert.match(html, /data-latex="\\sqrt\{13\} \\approx 3\.606"/);
  assert.match(html, /class="katex-mathml"/);
  assert.doesNotMatch(html, /katex-error/);
  assert.ok((html.match(/data-latex=/g) ?? []).length >= 12);
  assert.match(html, /벡터 표기 짧은 확인/);
  assert.match(html, /SHAPE DETECTIVE/);
  assert.match(html, /RESHAPE BLOCKS/);
  assert.match(html, /값은 그대로 두고 shape만 다시 배치해 보세요/);
  assert.match(html, /a\.reshape\(6\)/);
  assert.match(html, /필수 실습 · AXIS BUILDER/);
  assert.match(html, /축을 만들고, 늘리고, 없애 보세요/);
  assert.match(html, /np\.stack\(\[a, b\], axis=0\)/);
  assert.match(html, /전치했는데 왜 세로가 되지 않을까요/);
  assert.match(html, /벡터를 더했는데 표가 생겼습니다/);
  assert.match(html, /숫자보다 먼저 축의 의미를 읽어 보세요/);
  assert.match(html, /예측 확인하기/);
  assert.match(html, /미션 초기화/);
  assert.match(html, /영벡터를 정규화할 수 없는 이유 확인/);
  assert.match(html, /벡터를 만들고 크기와 방향 확인하기/);
  assert.match(html, /두 벡터의 내적은 관계를 하나의 점수로 바꿉니다/);
  assert.doesNotMatch(html, /행렬곱은 내적을 표 전체로 확장합니다/);
  assert.doesNotMatch(html, /한 토큰의 질문이 문맥 벡터가 되는 과정/);
  assert.doesNotMatch(html, /작은 Self-Attention heatmap 만들기/);
  assert.match(html, /DISCUSSION/);
  assert.match(html, /벡터 크기 코드 셀/);
  assert.match(html, /텐서 shape 탐색기/);
  assert.doesNotMatch(html, /토큰 벡터를 문장과 배치로 쌓기/);
  assert.match(html, /shape 이해 확인/);
  assert.match(html, /이해 확인: 계산 전에 구조를 예측하기/);
  assert.match(html, /다섯 문제와 축 조립·shape 탐정 실습을 모두 마치면/);
  assert.match(html, /남은 조건: 축 조립 세 연산 · shape 탐정 세 미션 · 이해 확인 5문제/);
  assert.match(html, /aria-label="v의 x 좌표"/);
  assert.match(html, /aria-label="w의 x 좌표"/);
  assert.match(html, /In \[ \]/);
  assert.match(html, /data-completion-ready="false"[^>]*disabled=""/);
  assert.match(html, /진도 불러오는 중/);
  assert.match(html, /data-language="python"/);
  assert.match(html, /tok-variableName/);
  assert.match(html, /tok-number/);
});

test("redirects the legacy chapter URL to its curriculum-aware canonical URL", async () => {
  const response = await render("/chapters/vectors");
  assert.equal(response.status, 307);
  assert.equal(
    response.headers.get("location"),
    "/curricula/transformer-from-zero/chapters/vectors",
  );
});

test("ships the browser Python worker and removes legacy framework entrypoints", async () => {
  const worker = await readFile(new URL("../public/pyodide-worker.js", import.meta.url), "utf8");
  const favicon = await readFile(new URL("../public/favicon.svg", import.meta.url), "utf8");
  assert.match(worker, /loadPyodide/);
  assert.match(worker, /loadPackagesFromImports/);
  assert.match(worker, /matplotlib\.pyplot/);
  assert.match(worker, /data:image\/png;base64/);
  assert.match(favicon, /M20 49V17h14/);
  assert.match(favicon, /fill="#e08162"/);
  await assert.rejects(access(new URL("../worker/index.ts", import.meta.url)));
  await assert.rejects(access(new URL("../next.config.ts", import.meta.url)));
});
