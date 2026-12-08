// What a reader sees once every implemented chapter is published.
// Each check here reproduces a defect found in the December 2026 pre-publication review:
//   - Transformer chapters rendered previous/next as dead text ("준비 중", "드래프트") on public URLs
//   - draft/preview wording reached public readers
//   - a heading showed a literal HTML entity ("j&gt;i")
// The pages are rendered through the built Worker on their public URLs, the same surface a reader uses.
import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { curricula } from "../src/data/curriculum.ts";
import { workerTestEnv } from "./worker-test-env.mjs";

register("./cloudflare-workers-loader.mjs", import.meta.url);

const implemented = curricula
  .map((curriculum) => ({
    slug: curriculum.slug,
    chapters: {
      ko: curriculum.chapters.ko.filter((chapter) => chapter.developmentStatus === "complete"),
      en: curriculum.chapters.en.filter((chapter) => chapter.developmentStatus === "complete"),
    },
  }))
  .filter((curriculum) => curriculum.chapters.ko.length > 0);

const row = (resourceKey, resourceKind, curriculumSlug, chapterSlug = null) => ({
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

const everythingPublished = implemented.flatMap((curriculum) => [
  row(`curriculum:${curriculum.slug}`, "curriculum", curriculum.slug),
  ...curriculum.chapters.ko.map((chapter) =>
    row(`chapter:${curriculum.slug}/${chapter.slug}`, "chapter", curriculum.slug, chapter.slug)),
]);

async function renderPublished(pathname) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${pathname}`);
  const { default: worker } = await import(workerUrl.href);
  globalThis.__ROOTORIAL_TEST_PUBLICATION_ROWS__ = everythingPublished;
  try {
    const response = await worker.fetch(
      new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
      workerTestEnv(),
      { waitUntil() {}, passThroughOnException() {} },
    );
    return { status: response.status, html: await response.text() };
  } finally {
    delete globalThis.__ROOTORIAL_TEST_PUBLICATION_ROWS__;
  }
}

/** The page as a reader sees it: markup only, without scripts, styles or serialized state. */
function visibleMarkup(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<head\b[\s\S]*?<\/head>/i, "");
}

const pages = [];
for (const curriculum of implemented) {
  for (const locale of ["ko", "en"]) {
    const chapters = curriculum.chapters[locale];
    chapters.forEach((chapter, index) => {
      pages.push({
        curriculum: curriculum.slug,
        locale,
        chapter,
        previous: chapters[index - 1],
        next: chapters[index + 1],
        path: `/curricula/${curriculum.slug}/chapters/${chapter.slug}${locale === "en" ? "?lang=en" : ""}`,
      });
    });
  }
}

test("the review covered every implemented chapter in both locales", () => {
  // 10 Transformer + 8 Linux systems + 6 Linux networking + 8 infrastructure design, in two locales.
  assert.equal(pages.length, 64);
});

const rendered = new Map();
async function page(entry) {
  if (!rendered.has(entry.path)) rendered.set(entry.path, await renderPublished(entry.path));
  return rendered.get(entry.path);
}

test("a published chapter links to its published neighbours", async () => {
  const failures = [];
  for (const entry of pages) {
    const { status, html } = await page(entry);
    assert.equal(status, 200, entry.path);
    const suffix = entry.locale === "en" ? "\\?lang=en" : "";
    for (const [direction, neighbour] of [["previous", entry.previous], ["next", entry.next]]) {
      if (!neighbour) continue;
      const href = new RegExp(`<a[^>]*href="/curricula/${entry.curriculum}/chapters/${neighbour.slug}${suffix}"`);
      if (!href.test(html)) failures.push(`${entry.path}: no ${direction} link to ${neighbour.slug}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("a published chapter offers its neighbours once, not as a second dead copy", async () => {
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html);
    const navs = markup.match(/<nav[^>]*class="[^"]*chapter-bottom-nav[^"]*"/g) ?? [];
    if (navs.length !== 1) failures.push(`${entry.path}: ${navs.length} chapter navigation blocks`);
  }
  assert.deepEqual(failures, []);
});

test("draft and preview wording does not reach public readers", async () => {
  // Phrases, not the bare word: a storage lab legitimately writes the string "draft" into a file.
  const forbidden = /드래프트|미리보기 전용|미리보기에서|공개 준비 중|draft chapter|networking draft|draft preview|still in draft|preview only|admin preview/i;
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html).replace(/<[^>]+>/g, " ");
    const found = markup.match(forbidden);
    if (found) {
      const at = markup.indexOf(found[0]);
      failures.push(`${entry.path}: "${markup.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, " ").trim()}"`);
    }
  }
  assert.deepEqual(failures, []);
});

test("no page shows a literal HTML entity", async () => {
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html);
    const found = markup.match(/&amp;(?:gt|lt|amp|quot|nbsp|#\d+);/);
    if (found) {
      const at = markup.indexOf(found[0]);
      failures.push(`${entry.path}: ${markup.slice(Math.max(0, at - 30), at + 20)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("the chapter opens with the site header and its title before any study guide", async () => {
  // Review finding: on Linux, networking and infrastructure chapters the "study order" compass was drawn
  // above the site header and the chapter title, pushing the title below the first screen.
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html);
    const topbar = markup.indexOf('class="chapter-topbar"');
    const title = markup.search(/<h1[\s>]/);
    const compass = markup.indexOf('class="curriculum-chapter-compass"');
    if (topbar < 0 || title < 0) failures.push(`${entry.path}: missing site header or title`);
    else if (!(topbar < title)) failures.push(`${entry.path}: title before site header`);
    else if (compass >= 0 && compass < title) failures.push(`${entry.path}: compass before title`);
  }
  assert.deepEqual(failures, []);
});

test("authoring vocabulary does not reach public readers", async () => {
  // Review finding: practice decks told readers to fill "learner-owned controls" and named the
  // surrounding code "support code" — words from the authoring spec, not from the lesson.
  const forbidden = /learner-owned|learner 영역|learner가 소유|support code|지원 코드는 고정/i;
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html).replace(/<[^>]+>/g, " ");
    const found = markup.match(forbidden);
    if (found) {
      const at = markup.indexOf(found[0]);
      failures.push(`${entry.path}: "${markup.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, " ").trim()}"`);
    }
  }
  assert.deepEqual(failures, []);
});

test("no stylesheet sets text smaller than 11px", async () => {
  // Review finding: 400+ declarations drew labels at 8–10px, unreadable on a phone.
  const { readdir, readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files = [];
  const walk = async (dir) => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, item.name);
      if (item.isDirectory()) await walk(path);
      else if (item.name.endsWith(".css")) files.push(path);
    }
  };
  await walk("src");
  const failures = [];
  for (const file of files) {
    const css = await readFile(file, "utf8");
    for (const match of css.matchAll(/font(?:-size)?\s*:[^;}]*?\b(\d+(?:\.\d+)?)px/g)) {
      // `font:` shorthand lists size before the optional /line-height; the first px value is the size.
      // An SVG drawn in its own user units (a 0–3 viewBox) sizes text in those units, not screen pixels.
      if (file.endsWith("vector-plane-fallback.css")) continue;
      if (Number(match[1]) < 11) failures.push(`${file}: ${match[0].trim()}`);
    }
    // The same floor in rem (11px = 0.6875rem). Sizes inside clamp() scale with a diagram and are
    // checked in the browser audit instead.
    for (const match of css.matchAll(/font-size\s*:\s*(0?\.\d+)rem\s*[;}!]|font\s*:\s*(?:[a-z0-9]+\s+)*(0?\.\d+)rem[\s/]/g)) {
      if (Number(match[1] ?? match[2]) < 0.6875) failures.push(`${file}: ${match[0].trim()}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("lessons explain in lesson words, not in the words of their test harness", async () => {
  // Review finding (PR #56): Transformer chapters 4–10 said 계약/fixture/evaluator hundreds of times.
  // Review finding (content review, December 2026): the Linux, networking and infrastructure chapters did
  // the same, and added "receipt" and "canonical" for the records and reference runs of their own checks.
  // Prose now says 규칙/예시/검사기/기록/기준 (rule or requirement/example/checker/record/reference).
  // Code samples keep their identifiers.
  // Follow-up (same review): 사건, 판정, verdict and invariant were first kept as ordinary words. They are
  // lab-harness words too: prose now says 문제, 확인/결과, result and condition (조건). "verdict" stays in the
  // network-policy chapter, where it is the nftables term for accept and drop.
  const forbidden = /계약|사건|판정|(?<![\w.-])(?:fixtures?|evaluators?|contracts?|receipts?|canonical|invariants?)(?![\w-])/i;
  const verdict = /(?<![\w.-])verdicts?(?![\w-])/i;
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html)
      .replace(/<(pre|code|textarea)\b[\s\S]*?<\/\1>/g, " ")
      .replace(/<[^>]+>/g, " ");
    const found = markup.match(forbidden) ?? (entry.chapter.slug === "network-policy-and-firewalls" ? null : markup.match(verdict));
    if (found) {
      const at = markup.indexOf(found[0]);
      failures.push(`${entry.path}: "${markup.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, " ").trim()}"`);
    }
  }
  assert.deepEqual(failures, []);
});

test("lessons describe the Linux runtime that actually runs", async () => {
  // The real-kernel experiment moved from v86 (an emulated 32-bit PC booting Buildroot from external
  // servers) to unkernel (the kernel itself as WebAssembly, served by this site).
  const forbidden = /v86|buildroot|seabios|32비트 x86|32-bit x86|copy\.sh/i;
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html).replace(/<[^>]+>/g, " ");
    const found = markup.match(forbidden);
    if (found) {
      const at = markup.indexOf(found[0]);
      failures.push(`${entry.path}: "${markup.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, " ").trim()}"`);
    }
  }
  assert.deepEqual(failures, []);
});

test("the Worker does not fetch Linux boot assets from other servers", async () => {
  const { readFile } = await import("node:fs/promises");
  const server = await readFile("src/server.ts", "utf8");
  assert.doesNotMatch(server, /linux-assets|unpkg\.com|copy\.sh/);
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  assert.equal(pkg.dependencies.v86, undefined);
  // An early-stage dependency: pin it exactly so a new upstream build never arrives unreviewed.
  assert.match(pkg.dependencies.unkernel, /^\d+\.\d+\.\d+(-[\w.-]+)?$/);
});

test("prose does not show Markdown backticks as literal characters", async () => {
  // Review finding: infrastructure prose showed `accept`, `0.0.0.0`, `passed` with the backtick characters,
  // because the strings were written as Markdown but rendered as plain text.
  const failures = [];
  for (const entry of pages) {
    const markup = visibleMarkup((await page(entry)).html)
      .replace(/<(pre|code|textarea)\b[\s\S]*?<\/\1>/g, " ")
      .replace(/<[^>]+>/g, " ");
    const found = markup.match(/`[^`\n]{1,60}`/);
    if (found) failures.push(`${entry.path}: ${found[0]}`);
  }
  assert.deepEqual(failures, []);
});

// The production Worker answers only on rootorial.com. The zone's security headers (HSTS, X-Frame-Options,
// nosniff) are attached by a rule for that host, so a workers.dev address serves the site without them, and a
// preview URL runs an unmerged branch against the production D1 and secrets on a public address.
test("the production Worker has no workers.dev address and no public preview URLs", async () => {
  const { readFileSync } = await import("node:fs");
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, [{ pattern: "rootorial.com", custom_domain: true }]);
});
