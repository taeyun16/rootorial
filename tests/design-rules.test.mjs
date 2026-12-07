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
