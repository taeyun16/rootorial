// 추출: 소스에서 기계가 사실 주장을 뽑는다. 언제든 다시 만들 수 있다(docs/fact-ledger.md 2절).
//
// 뽑는 것
//   - 명령과 그 출력: 객체 리터럴의 { command, output }, 사례의 evidence 문자열(`$ 명령` 다음 줄들, `명령 → 결과`),
//     모델 모듈을 불러 얻은 값의 { command, output }(함수가 만든 출력까지)
//   - 문자열 리터럴 전부(파일·줄·챕터와 함께): 주장의 mentions 규칙으로 본문이 말하는 값을 찾는 데 쓴다
//   - 챕터: chapter-pages.tsx 의 입구에서 import 를 따라가 파일마다 어느 챕터가 쓰는지 센다
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { commandClass, stableId } from "../../src/features/facts/facts.ts";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const SRC = join(ROOT, "src");
const rel = (path) => relative(ROOT, path).split("\\").join("/");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === "node_modules" || name === "generated") continue;
      walk(path, out);
    } else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts") && !name.endsWith(".gen.ts")) out.push(path);
  }
  return out;
}

function resolveImport(from, spec) {
  if (!spec.startsWith(".")) return null;
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {}
  }
  return null;
}

/** chapter-pages.tsx 의 입구마다 import 를 따라가 파일 → 챕터 목록을 만든다. */
export function chapterMap(files) {
  const entriesFile = join(SRC, "features/chapters/chapter-pages.tsx");
  const source = readFileSync(entriesFile, "utf8");
  const entries = [...source.matchAll(/"([a-z-]+\/[a-z-]+)":\s*chapterPage\(\(\) => import\("([^"]+)"\)/g)].map((match) => ({
    chapter: match[1],
    file: resolveImport(entriesFile, match[2]),
  }));
  const imports = new Map();
  for (const file of files) {
    const info = ts.preProcessFile(readFileSync(file, "utf8"), true, true);
    imports.set(file, info.importedFiles.map((item) => resolveImport(file, item.fileName)).filter(Boolean));
  }
  const chaptersOf = new Map();
  for (const entry of entries) {
    const seen = new Set();
    const queue = [entry.file];
    while (queue.length) {
      const file = queue.pop();
      if (!file || seen.has(file)) continue;
      seen.add(file);
      for (const next of imports.get(file) ?? []) queue.push(next);
    }
    for (const file of seen) chaptersOf.set(file, [...(chaptersOf.get(file) ?? []), entry.chapter]);
  }
  // 여러 커리큘럼이 함께 쓰는 파일(틀, 공용 구성 요소)은 어느 챕터의 주장도 아니다.
  for (const [file, chapters] of chaptersOf) {
    if (chapters.length > 8) chaptersOf.set(file, []);
  }
  return { chaptersOf, chapters: entries.map((entry) => entry.chapter) };
}

function literalText(node, sourceFile) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => `\${${span.expression.getText(sourceFile)}}${span.literal.text}`).join("");
  }
  return null;
}

function propertyName(node) {
  if (!node.name) return null;
  if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) return node.name.text;
  return null;
}

/** `$ 명령` 다음 줄들, `prompt$ 명령 → 결과` 를 명령·출력 쌍으로 나눈다. */
export function parseTranscript(text) {
  const pairs = [];
  let current = null;
  for (const line of text.split("\n")) {
    // 프롬프트는 `$ `, `host$ `, 또는 이름이 붙은 `router# `. 이름 없는 `# ` 는 설명 줄이다.
    const prompt = line.match(/^\s*(?:[\w.-]*\$|[\w.-]+#) (.+)$/);
    if (prompt) {
      if (current) pairs.push(current);
      const [command, arrowed] = prompt[1].split(/\s+→\s+/, 2);
      current = { command: command.trim(), output: arrowed === undefined ? [] : [arrowed.trim()], summary: arrowed !== undefined };
      if (arrowed !== undefined) {
        pairs.push(current);
        current = null;
      }
      continue;
    }
    if (current) current.output.push(line);
  }
  if (current) pairs.push(current);
  return pairs.filter((pair) => pair.command && pair.output.some((line) => line.trim()));
}

/** 모든 문자열 리터럴과 정적인 { command, output } 쌍. */
export function scanLiterals(files, chaptersOf) {
  const texts = [];
  const assertions = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const chapters = chaptersOf.get(file) ?? [];
    const lineOf = (node) => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
    const visit = (node) => {
      const text = literalText(node, sourceFile) ?? (ts.isJsxText(node) ? node.text : null);
      if (text?.trim()) {
        texts.push({ file: rel(file), line: lineOf(node), chapters, text });
        if (/(^|\n)\s*(?:[\w.-]*\$|[\w.-]+#) \S/.test(text)) {
          for (const pair of parseTranscript(text)) {
            assertions.push({ ...pair, file: rel(file), line: lineOf(node), chapters, origin: "literal" });
          }
        }
      }
      if (ts.isObjectLiteralExpression(node)) {
        const props = new Map();
        for (const property of node.properties) {
          if (ts.isPropertyAssignment(property)) props.set(propertyName(property), property.initializer);
        }
        const command = props.get("command") && literalText(props.get("command"), sourceFile);
        const output = props.get("output");
        if (command && output) {
          let lines = null;
          const unwrapped = ts.isCallExpression(output) && output.arguments.length === 1 ? output.arguments[0] : output;
          if (ts.isArrayLiteralExpression(unwrapped)) {
            const items = unwrapped.elements.map((element) => literalText(element, sourceFile));
            if (items.every((item) => item !== null)) lines = items;
          } else {
            const single = literalText(unwrapped, sourceFile);
            if (single !== null) lines = single.split("\n");
          }
          if (lines && !command.includes("${")) {
            assertions.push({ command, output: lines, summary: false, file: rel(file), line: lineOf(node), chapters, origin: "literal" });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  return { texts, assertions };
}

function collectPairs(value, out, seen, depth) {
  if (depth > 10 || value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (typeof value.command === "string") {
    const output = Array.isArray(value.output) && value.output.every((line) => typeof line === "string") ? value.output : typeof value.output === "string" ? value.output.split("\n") : null;
    if (output) out.push({ command: value.command, output });
  }
  for (const key of Object.keys(value)) {
    try {
      collectPairs(value[key], out, seen, depth + 1);
    } catch {}
  }
}

/** 모델 모듈(.ts)을 불러 함수가 만든 출력까지 모은다. 불러오지 못한 파일은 세어 알린다. */
export async function scanModels(files, chaptersOf) {
  const assertions = [];
  const skipped = [];
  for (const file of files) {
    if (!file.endsWith(".ts") || /\.(server|functions)\.ts$/.test(file) || !file.includes(`${join("src", "features")}`)) continue;
    const source = readFileSync(file, "utf8");
    if (!/\bcommand\s*:/.test(source)) continue;
    try {
      const module = await import(pathToFileURL(file).href);
      const pairs = [];
      collectPairs(module, pairs, new Set(), 0);
      for (const pair of pairs) {
        assertions.push({ ...pair, summary: false, file: rel(file), line: 0, chapters: chaptersOf.get(file) ?? [], origin: "model" });
      }
    } catch (error) {
      skipped.push({ file: rel(file), error: String(error?.message ?? error).split("\n")[0] });
    }
  }
  return { assertions, skipped };
}

export async function extract() {
  const files = walk(SRC).filter((file) => !file.includes(`${join("features", "facts")}`));
  const { chaptersOf, chapters } = chapterMap(files);
  const literal = scanLiterals(files, chaptersOf);
  const models = await scanModels(files, chaptersOf);
  const byKey = new Map();
  for (const assertion of [...literal.assertions, ...models.assertions]) {
    const output = assertion.output.map((line) => line.replace(/\s+$/, ""));
    while (output.length && !output[output.length - 1].trim()) output.pop();
    const key = `${assertion.command}\u0000${output.join("\n")}`;
    const existing = byKey.get(key);
    // 같은 명령·출력은 하나로: 소스의 자리가 있는 것(literal)을 남기고, 챕터는 합친다.
    if (existing) {
      existing.chapters = [...new Set([...existing.chapters, ...assertion.chapters])].sort();
      if (existing.origin === "model" && assertion.origin === "literal") Object.assign(existing, { file: assertion.file, line: assertion.line, origin: "literal" });
      continue;
    }
    byKey.set(key, { id: stableId(assertion.command, output.join("\n")), command: assertion.command, output, summary: assertion.summary, file: assertion.file, line: assertion.line, chapters: [...assertion.chapters].sort(), origin: assertion.origin });
  }
  const assertions = [...byKey.values()].filter((assertion) => commandClass(assertion.command.split(/\s*&&\s*/)[0]) !== "").sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.id.localeCompare(b.id));
  return { chapters, texts: literal.texts, assertions, skippedModels: models.skipped };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await extract();
  console.log(`chapters ${result.chapters.length}, literals ${result.texts.length}, output assertions ${result.assertions.length}, models skipped ${result.skippedModels.length}`);
  for (const skipped of result.skippedModels) console.log(`  skipped ${skipped.file}: ${skipped.error}`);
}
