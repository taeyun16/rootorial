import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { foundationPrerequisites, transformerLearningGuideSlugs } from "../src/data/transformerLearningGuide.ts";

const chapters = {
  vectors: ["VectorsChapter.tsx", "ConceptCheck.tsx"],
  optimization: ["optimization/OptimizationChapter.tsx", "optimization/OptimizationConceptCheck.tsx"],
  "neural-networks": ["neural-networks/NeuralNetworksChapter.tsx", "neural-networks/NeuralNetworksConceptCheck.tsx"],
};
const source = name => readFileSync(new URL("../src/components/" + name, import.meta.url), "utf8");

test("foundation prerequisites and all fifteen remediation links target existing chapter sections", () => {
  for (const [slug, [chapter, check]] of Object.entries(chapters)) {
    const chapterSource = source(chapter);
    const links = [...source(check).matchAll(/review: \{ href: "(#.*?)"/g)].map(match => match[1]);
    assert.equal(links.length, 5, slug);
    for (const item of foundationPrerequisites[slug].review) links.push(item.href);
    for (const href of links) assert.ok(chapterSource.includes('id="' + href.slice(1) + '"'), slug + ': ' + href);
    for (const locale of ["ko", "en"]) assert.ok(foundationPrerequisites[slug].carry[locale].length > 30);
  }
});

test("each transformer chapter links to its own bilingual worked examples", () => {
  assert.deepEqual(Object.keys(foundationPrerequisites).sort(), [...transformerLearningGuideSlugs].sort());
  for (const slug of transformerLearningGuideSlugs) {
    const file = slug.split("-").map(part => part[0].toUpperCase() + part.slice(1)).join("") + "Chapter.tsx";
    const chapter = source(slug === "vectors" ? file : slug + "/" + file);
    const { carry, review } = foundationPrerequisites[slug];
    assert.ok(review.length > 0, slug);
    assert.equal(new Set(review.map(item => item.href)).size, review.length, slug);
    for (const { href, label } of review) {
      assert.match(href, /^#[a-z-]+$/);
      assert.equal(chapter.split('id="' + href.slice(1) + '"').length, 2, slug + href);
      for (const copy of [carry, label]) {
        assert.match(copy.ko, /[가-힣]/, slug);
        assert.match(copy.en, /[a-z]/i, slug);
        assert.doesNotMatch(copy.en, /[가-힣]/, slug);
      }
    }
  }
});

function loadComponent(name) {
  const compiled = ts.transpileModule(source(name), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const require = createRequire(import.meta.url);
  const localRequire = (specifier) => {
    if (specifier.endsWith(".css")) return {};
    if (specifier === "../ChapterStartLink") return loadComponent("ChapterStartLink.tsx");
    if (specifier === "../../features/progress/ReviewContext") return loadComponent("../features/progress/ReviewContext.tsx");
    if (specifier === "./ChapterReviewNotebook") return loadComponent("interactive/ChapterReviewNotebook.tsx");
    if (specifier === "./ConceptHintExample") return loadComponent("interactive/ConceptHintExample.tsx");
    if (specifier === "./ConceptReviewLink") return loadComponent("interactive/ConceptReviewLink.tsx");
    return require(specifier);
  };
  Function("require", "module", "exports", compiled.outputText)(localRequire, module, module.exports);
  return module.exports;
}

test("an unsubmitted concept check includes choices but no answer, explanation, or review hint", () => {
  const { ConceptCheckRenderer } = loadComponent("interactive/ConceptCheckRenderer.tsx");
  const html = renderToStaticMarkup(createElement(ConceptCheckRenderer, {
    locale: "en",
    questions: [{ id: "probe", index: "01", prompt: "Choose a direction", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }], correctAnswer: "right", answerLabel: "SECRET ANSWER", correctFeedback: "SECRET EXPLANATION", incorrectFeedback: "SECRET EXPLANATION FOR MISS", hints: { left: "SECRET HINT" }, hintExample: "SECRET EXAMPLE", visual: createElement("span", null, "SECRET VISUAL"), review: { href: "#review", label: "SECRET REVIEW" } }],
    copy: { kicker: "CHECK", title: "Predict", description: "Choose first", correct: "Correct", incorrect: "Retry", checkAnswers: "Submit", completed: "Done", retry: "Try again", idle: "Waiting" },
    onMasteryChange() {},
  }));
  assert.match(html, /Left/);
  assert.match(html, /Right/);
  assert.doesNotMatch(html, /SECRET|concept-hint-example|concept-feedback|concept-review-link|concept-retry-list|concept-retry-next|concept-return/);
  assert.match(html, /disabled=""/);
});

test("optional transfer is identified separately from registered completion questions", () => {
  assert.match(source("interactive/TransferCheck.tsx"), /purpose="transfer"/);
  for (const file of ["FoundationTransferCheck.tsx", "AppliedTransferCheck.tsx"]) {
    assert.match(source(file), /<TransferCheck/);
  }
  const renderer = source("interactive/ConceptCheckRenderer.tsx");
  assert.match(renderer, /data-check-purpose=\{purpose\}/);
  assert.match(renderer, /data-question-id=\{purpose === "core" \? question.id : undefined\}/);
  assert.match(renderer, /data-transfer-question-id=\{purpose === "transfer" \? question.id : undefined\}/);
  assert.match(renderer, /data-follow-up-question-id=\{purpose === "follow-up" \? question.id : undefined\}/);
  assert.match(source("interactive/TransferCheck.tsx"), /purpose="follow-up"/);
});
