// Visual rules that can be checked without a browser.
// Each check reproduces a finding of the December 2026 design review (docs/design-review-2026-12.md):
//   - a text token and a curriculum accent fell below WCAG AA (4.5:1) on the paper surfaces
//   - commands in dark code blocks were drawn in the dark green of inline code (1.9:1)
//   - header, footer and hero links were 21–36px tall
//   - transfer tasks and prediction answers set whole sentences at 11–12px
// What needs layout (line length, overlap, real hit areas) is measured in the browser survey instead.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

async function stylesheets() {
  const files = [];
  const walk = async (dir) => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, item.name);
      if (item.isDirectory()) await walk(path);
      else if (item.name.endsWith(".css")) files.push(path);
    }
  };
  await walk("src");
  return Promise.all(files.sort().map(async (file) => ({ file, css: await readFile(file, "utf8") })));
}

/** Flat list of `selectors { declarations }` rules; at-rule wrappers are entered, comments dropped. */
function rules(css) {
  const found = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].trim();
    if (selectors.startsWith("@")) continue;
    found.push({ selectors: selectors.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")), body: match[2] });
  }
  return found;
}

function luminance(hex) {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

async function rootTokens() {
  const css = await readFile("src/styles/globals.css", "utf8");
  const root = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1];
  const tokens = new Map();
  for (const match of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(match[1], match[2].trim());
  const resolve = (name) => {
    let value = tokens.get(name);
    for (let depth = 0; depth < 5 && /^var\(/.test(value ?? ""); depth += 1) value = tokens.get(value.match(/var\((--[\w-]+)/)[1]);
    return value;
  };
  return { tokens, resolve };
}

const paperSurfaces = ["--canvas", "--paper", "--paper-raised", "--paper-subtle", "--paper-pressed"];

test("every text token reads at WCAG AA on every paper surface", async () => {
  // Review finding: --quiet (#706c64) was 4.42:1 on --canvas, where the table of contents numbers sit.
  const { resolve } = await rootTokens();
  const textTokens = ["--ink", "--text", "--muted", "--quiet", "--accent", "--data-secondary", "--annotation",
    "--success-fg", "--info-fg", "--warning-fg", "--danger-fg", "--focus"];
  const failures = [];
  for (const token of textTokens) {
    for (const surface of paperSurfaces) {
      const ratio = contrast(resolve(token), resolve(surface));
      if (ratio < 4.5) failures.push(`${token} on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("a curriculum's accent colour is dark enough to carry text and white labels", async () => {
  // Review finding: Linux chapters set --accent to #2c9b67, 3.2–3.5:1 as label and link text on paper
  // and 3.5:1 under the white label of a primary button.
  const { resolve } = await rootTokens();
  const failures = [];
  for (const { file, css } of await stylesheets()) {
    for (const rule of rules(css)) {
      const accent = rule.body.match(/(?:^|[;\s])--accent\s*:\s*(#[0-9a-f]{6})\b/i);
      if (!accent) continue;
      for (const surface of [...paperSurfaces.filter((name) => name !== "--canvas" && name !== "--paper-pressed"), "white"]) {
        const background = surface === "white" ? "#ffffff" : resolve(surface);
        const ratio = contrast(accent[1], background);
        if (ratio < 4.5) failures.push(`${file}: ${rule.selectors[0]} --accent ${accent[1]} on ${surface}: ${ratio.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test("code inside a code block takes the block's colours, not the inline-code chip", async () => {
  // Review finding: `.article-section code` painted every command in dark `<pre>` blocks dark green
  // (1.9:1 in the networking chapters, 2.1:1 in the practice decks).
  const css = await readFile("src/styles/globals.css", "utf8");
  const reset = rules(css).find((rule) =>
    rule.selectors.includes(".article-section pre code") && /color\s*:\s*inherit/.test(rule.body) && /background\s*:\s*(?:none|transparent)/.test(rule.body));
  assert.ok(reset, "globals.css needs `.article-section pre code { color: inherit; background: none }`");
  const chip = css.indexOf(".article-section code {");
  assert.ok(chip >= 0 && css.indexOf(".article-section pre code") > chip, "the reset must come after the inline-code chip rule");
});

test("header, footer and hero links are at least one touch target tall", async () => {
  // Review finding at 390px and 1440px: top navigation links 21px, "back to top" 21px, hero text links 24px,
  // social icons 32px, language switch 36px.
  const { tokens } = await rootTokens();
  assert.equal(tokens.get("--touch-target"), "44px");
  const css = await readFile("src/styles/globals.css", "utf8");
  const sized = new Set();
  for (const rule of rules(css)) {
    if (/min-(?:height|block-size)\s*:\s*var\(--touch-target\)/.test(rule.body)) for (const selector of rule.selectors) sized.add(selector);
  }
  const required = [".topnav a", ".site-footer a", ".text-link", ".language-switcher button", ".social-link-compact"];
  assert.deepEqual(required.filter((selector) => !sized.has(selector)), []);
});

test("transfer tasks and prediction answers set their sentences at reading size", async () => {
  // Review finding: these blocks hold whole sentences (100–138 characters per line) but were set at 11–12px
  // in seven chapters and at 16px in others. Labels (`strong`) may stay small.
  const failures = [];
  const family = /-(?:transfer-task|transfer-answer|prediction-answer)\b(?:\s*>?\s*(?:p|summary))?$/;
  for (const { file, css } of await stylesheets()) {
    for (const rule of rules(css)) {
      if (!rule.selectors.some((selector) => family.test(selector))) continue;
      const size = rule.body.match(/font(?:-size)?\s*:[^;]*?\b(\d+(?:\.\d+)?)px/);
      if (size && Number(size[1]) < 14) failures.push(`${file}: ${rule.selectors.join(", ")} { ${size[0].trim()} }`);
    }
  }
  assert.deepEqual(failures, []);
});

test("inline code tokens read at WCAG AA on the light code chip", async () => {
  // Review finding: the Python token palette was tuned for the dark editor; on the light inline chip
  // keywords were 2.9:1, numbers 3.1:1 and comments 3.1:1.
  const { resolve } = await rootTokens();
  const css = await readFile("src/styles/globals.css", "utf8");
  const chip = rules(css).find((rule) => rule.selectors.includes(".syntax-code")).body
    .match(/background\s*:\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/).slice(1).map(Number);
  const over = (surface) => `#${[1, 3, 5].map((at, index) =>
    Math.round(chip[index] * chip[3] + parseInt(surface.slice(at, at + 2), 16) * (1 - chip[3])).toString(16).padStart(2, "0")).join("")}`;
  const inline = rules(css).filter((rule) => rule.selectors.every((selector) => /^\.syntax-code \.tok-[\w]+$/.test(selector)));
  assert.ok(inline.length >= 11, "every token class needs an inline colour");
  const failures = [];
  for (const rule of inline) {
    const colour = rule.body.match(/color\s*:\s*(#[0-9a-f]{6})/i)[1];
    for (const surface of paperSurfaces) {
      const ratio = contrast(colour, over(resolve(surface)));
      if (ratio < 4.5) failures.push(`${rule.selectors[0]} ${colour} on chip over ${surface}: ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("keyboard focus is drawn on disclosure summaries and custom focusable elements too", async () => {
  // Review finding: the shared focus ring listed button, a, input, select and textarea only; a folded
  // `<details>` (learning objectives, glossary, prediction answers) is opened from its `<summary>`.
  const css = await readFile("src/styles/globals.css", "utf8");
  const ring = rules(css).find((rule) => rule.selectors.includes("button:focus-visible") && /outline\s*:\s*3px solid var\(--focus\)/.test(rule.body));
  assert.ok(ring, "shared focus ring rule");
  assert.deepEqual(["summary:focus-visible", '[tabindex="0"]:focus-visible'].filter((selector) => !ring.selectors.includes(selector)), []);
});

// ── Second pass (the owner asked for the remaining differences to be unified) ─────────────────────

/** Selector fragments by heading role. A heading named here is drawn only by the shared scale in globals.css. */
const headingRoles = {
  "--heading-guide-size": [".curriculum-chapter-compass header h2", ".transformer-learning-guide-header h2"],
  "--heading-lab-size": [".interactive-lab-header h3", ".executable-figure-title", ".namespace-ownership-story-header h3",
    ".concept-check-intro h3", ".tensor-shape-header h3", ".shape-debug-header h3", ".vector-basics-header h3",
    ".notation-guide-heading h3", ".concept-stage-title", '[class*="-lab-header"] h3', ".practice-deck-header h3",
    ".subnet-incident-scene h3", ".network-observability-incident-header h3"],
  "--heading-panel-size": [".transformer-key-terms-heading h3", ".linux-networking-handoff h3", ".curriculum-readiness-copy h3", ".principle-grid h3"],
  "--heading-card-size": [".concept-definition-grid article h3", ".shape-debug-mission-heading h4", ".tensor-broadcast-heading h4",
    ".tensor-stage-copy h4", ".notation-explanation h4", ".practice-deck-stage > header h4", ".vector-first-action h2"],
  "--heading-label-size": ['[class*="-incident-grid"] article h4', ".advanced-incident header h3", ".formula-explorer h3", ".namespace-editor-inspector h4"],
  "--heading-display-size": [".section-heading h2", ".principles h2", ".platform-method > h2", ".platform-footer h2"],
};

test("equivalent headings share one size, weight and face in every curriculum", async () => {
  // Review finding N4/N5: lab titles were 18.72px sans 700 (infrastructure), 26–37px serif 500–800 (others);
  // the chapter compass was 38px/700 beside the Transformer guide's 38px/500; panel titles 25–32px, 500–700;
  // the home page set two section headings in 70–76px sans 700 and one in 57.6px serif 500.
  const { tokens } = await rootTokens();
  const css = await readFile("src/styles/globals.css", "utf8");
  const scale = css.slice(css.indexOf("/* ── Heading scale"));
  assert.ok(scale.length > 100, "globals.css needs a `Heading scale` section");
  const scaleRules = rules(scale);
  const missing = [];
  for (const [token, fragments] of Object.entries(headingRoles)) {
    assert.ok(tokens.has(token), `${token} is defined in :root`);
    for (const fragment of fragments) {
      const drawn = scaleRules.some((rule) => rule.selectors.some((selector) => selector.endsWith(fragment)) && rule.body.includes(`var(${token})`));
      if (!drawn) missing.push(`${fragment} does not use ${token}`);
    }
  }
  assert.deepEqual(missing, []);

  // Nothing after or beside the scale sizes these headings again with a literal.
  const competing = [];
  const fragments = Object.values(headingRoles).flat();
  for (const { file, css: sheet } of await stylesheets()) {
    const body = file.endsWith("globals.css") ? sheet.slice(0, sheet.indexOf("/* ── Heading scale")) : sheet;
    if (file.endsWith("globals.css")) continue; // earlier rules in globals lose to the scale by order and specificity
    for (const rule of rules(body)) {
      const hit = rule.selectors.find((selector) => fragments.some((fragment) => !fragment.startsWith("[") && selector.endsWith(fragment)));
      if (hit && /font(?:-size|-weight|-family)?\s*:/.test(rule.body)) competing.push(`${file}: ${hit}`);
    }
  }
  assert.deepEqual(competing, []);
});

test("every chapter hero is a paper hero", async () => {
  // Review finding N2: the Neural Networks hero alone was a dark violet gradient with light ink.
  const { readFile: read } = await import("node:fs/promises");
  const heroClasses = new Set();
  const walk = async (dir) => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, item.name);
      if (item.isDirectory()) await walk(path);
      else if (item.name.endsWith(".tsx")) {
        for (const match of (await read(path, "utf8")).matchAll(/className="lesson-hero([^"]*)"/g)) {
          for (const name of match[1].trim().split(/\s+/).filter(Boolean)) heroClasses.add(name);
        }
      }
    }
  };
  await walk("src");
  assert.ok(heroClasses.has("neural-networks-hero"));
  const failures = [];
  for (const { file, css } of await stylesheets()) {
    for (const rule of rules(css)) {
      const hero = rule.selectors.find((selector) => [...heroClasses].some((name) => selector === `.${name}` || selector.startsWith(`.${name} `) || selector.startsWith(`.${name} >`)));
      if (!hero) continue;
      const background = rule.body.match(/background(?:-image|-color)?\s*:([^;]*)/)?.[1] ?? "";
      for (const colour of background.match(/#[0-9a-f]{6}\b/gi) ?? []) {
        if (luminance(colour) < 0.5) failures.push(`${file}: ${hero} dark background ${colour}`);
      }
      const ink = rule.body.match(/(?:^|[;\s])color\s*:\s*(#[0-9a-f]{6})\b/i)?.[1];
      if (ink && /\b(?:h1|\.lesson-deck|\.eyebrow)\b/.test(hero) && luminance(ink) > 0.5) failures.push(`${file}: ${hero} light ink ${ink}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("lab controls are one touch target tall wherever the pointer is a finger", async () => {
  // Review finding N3: file-tree rows 29px, command chips 34px, mission buttons 38px and 16px sliders on a
  // tablet, which gets the desktop layout.
  const css = await readFile("src/styles/globals.css", "utf8");
  const block = css.match(/@media \(pointer: coarse\), \(max-width: 760px\) \{([\s\S]*?)\n\}\n/g)?.join("\n") ?? "";
  for (const needle of [":is(button, select, summary", 'input[type="range"]', "min-height: var(--touch-target)", "min-width: var(--touch-target)"]) {
    assert.ok(block.includes(needle), `touch block needs ${needle}`);
  }
});

test("phones tuck the floating feedback button until it is asked for", async () => {
  // Review finding N6: it covered the right edge of the lede until the first scroll.
  const css = await readFile("src/styles/globals.css", "utf8");
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?\.content-feedback\.is-tucked:not\(:focus-within\) \{[\s\S]*?opacity: 0;/);
  const component = await readFile("src/components/ContentFeedback.tsx", "utf8");
  assert.match(component, /useState\(FEEDBACK_STARTS_TUCKED\)/);
});

test("the strongest heatmap cell still carries its ink value at WCAG AA", async () => {
  // Review finding N9 (lab states): at full intensity a matrix heatmap cell was 78% forest/indigo or 73%
  // terracotta under ink text: 3.3–3.8:1.
  const { resolve } = await rootTokens();
  const css = await readFile("src/styles/globals.css", "utf8");
  const cells = [...css.matchAll(/background: rgba\((\d+), (\d+), (\d+), calc\(([\d.]+) \+ var\(--matrix-intensity\) \* ([\d.]+)\)\);/g)];
  assert.equal(cells.length, 7);
  const failures = [];
  for (const cell of cells) {
    const alpha = Number(cell[4]) + Number(cell[5]);
    for (const surface of ["--paper-raised", "--paper", "--paper-subtle"]) {
      const under = resolve(surface);
      const mixed = `#${[1, 2, 3].map((at, index) =>
        Math.round(Number(cell[at]) * alpha + parseInt(under.slice(1 + index * 2, 3 + index * 2), 16) * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
      const ratio = contrast(resolve("--ink"), mixed);
      if (ratio < 4.5) failures.push(`rgba(${cell[1]}, ${cell[2]}, ${cell[3]}) at ${alpha.toFixed(2)} on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("a step that is not reached yet is muted by colour, not by fading its text", async () => {
  // Review finding N9: evidence ladders, boundary sequences and state timelines drew pending steps at
  // opacity .5–.58, which put their labels at 2.4–3.9:1.
  const css = await readFile("src/components/interactive/evidence/EvidenceLens.css", "utf8");
  const faded = rules(css).filter((rule) => /\bli\b/.test(rule.selectors.join(",")) && /opacity\s*:\s*0?\.\d/.test(rule.body));
  assert.deepEqual(faded.map((rule) => rule.selectors.join(", ")), []);
});

test("a paragraph is never set under caption size unless it is styled as a label", async () => {
  // Review finding (English run of all 32 chapters): 124 rules set `p` at 11–13px, among them whole
  // explanations in the training, attention, permission and memory labs. A paragraph that is a label
  // (tracked, uppercase or bold) may stay at label size.
  const isParagraph = (selector) => /(?:^|[ >])p(?:\.[\w-]+|:[\w-]+(?:\([^)]*\))?)*$/.test(selector);
  const isLabel = (body) => /letter-spacing\s*:\s*(?:0?\.(?:0[4-9]|[1-9])\d*em|[1-9])|text-transform\s*:\s*uppercase/.test(body)
    || /font(?:-weight)?\s*:[^;]*\b[78]\d0\b/.test(body);
  const failures = [];
  for (const { file, css } of await stylesheets()) {
    for (const rule of rules(css)) {
      if (!rule.selectors.some(isParagraph) || isLabel(rule.body)) continue;
      const px = rule.body.match(/font(?:-size)?\s*:[^;]*?\b(\d+(?:\.\d+)?)px/);
      const rem = rule.body.match(/font(?:-size)?\s*:[^;]*?(0?\.\d+)rem/);
      const size = px ? Number(px[1]) : rem ? Number(rem[1]) * 16 : null;
      if (size !== null && size < 14) failures.push(`${file}: ${rule.selectors.join(", ").slice(0, 100)} { ${size}px }`);
    }
  }
  assert.deepEqual(failures, []);
});

test("the home page speaks in one display voice, its title included", async () => {
  // Review follow-up: the home hero title "Rootorial" stayed in sans 700 as a wordmark while every other
  // display heading of the site is serif 500. The owner asked for it to match.
  const css = await readFile("src/styles/globals.css", "utf8");
  const scale = rules(css.slice(css.indexOf("/* ── Heading scale")));
  const voiced = (selector) => scale.some((rule) => rule.selectors.includes(selector)
    && /font-family\s*:\s*var\(--heading-family\)/.test(rule.body) && /font-weight\s*:\s*var\(--heading-weight\)/.test(rule.body));
  assert.deepEqual([".platform-hero h1", ".hero-copy h1", ".section-heading h2", ".principles h2", ".platform-method > h2", ".platform-footer h2"]
    .filter((selector) => !voiced(selector)), []);
});
