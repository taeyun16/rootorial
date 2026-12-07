# Visual design review — December 2026

A design pass before more chapters are published. It covers the home page, the four curriculum home
pages and every implemented chapter (32) of `transformer-from-zero`, `linux-systems`, `linux-networking`
and `infrastructure-design`, at 1440px and 390px, in Korean and English.

Scope of the change that came with this review: CSS and layout only. Lesson wording, the Linux runtime
(`RealLinuxTerminal`, `V86LinuxTerminal`) and dependencies were not touched.

## How it was measured

Pages were rendered in the local content preview (`vite dev --mode content-preview`) with system Chrome
through Playwright. Two scripts were used (kept outside the repository):

- **survey**: for each page, the WCAG contrast ratio of every visible text node against its composited
  background, every link and control smaller than 44×44px, the heading scale, characters per line of every
  paragraph longer than 160 characters, and horizontal overflow. Two sets were run before and after:
  - *sample set* — home, 4 curriculum homes, 10 chapters; ko and en; 1440 and 390 (64 renders);
  - *full set* — home, 4 curriculum homes, all 32 chapters; ko; 1440 and 390 (74 renders).
- **audit**: the existing pre-publication audit (32 chapters × ko/en × 1440/390 = 128 renders: overflow,
  text under 11px, controls under 32px on phones, console and page errors).

Limits: the survey looks at each page in its first state with every `<details>` opened. States reached
only by using a lab (results, errors, solved incidents) were not measured. The contrast count below leaves
out disabled controls, the decorative chapter numeral, screen-reader-only text, and the Neural Networks
hero (light text on a gradient the script cannot read; checked by eye). Characters per line is an average
(length ÷ lines), so the last short line pulls it down slightly.

## Result in numbers

| Measure | Before | After |
|---|---|---|
| Full set: text nodes under WCAG AA | 767 on 59 of 71 measured renders | 4 on 4 of 74 (all one sentence in the v86 placeholder, see N1) |
| Sample set: text nodes under WCAG AA | 524 on 42 of 64 renders | 0 |
| Full set: links/controls under 44px | 188 (64 at 390px) | 82 (16 at 390px) |
| Sample set: paragraphs over 80 characters per line | 25 | 8 at the sample run; 0 on the six pages re-measured after F9's last step |
| Sample set: long paragraphs set under 14px | 16 | 2 (a 12px caption list, N4) |
| Audit: pages with horizontal overflow | 0 | 0 |
| Audit: text under 11px | 0 | 0 |
| Audit: controls under 32px at 390px | 34 | 34 (native radio/checkbox inputs inside larger labels, and sliders; N3) |
| Infrastructure home, ko, page height at 390px | 8461px | 7998px |

Three of the 74 renders of the full set crashed the browser tab in the "before" run (self-attention 1440,
transformer-block 390, mini-transformer 1440), so "before" counts 71 pages and understates the starting point.
Two fixes were made after the final full run and re-measured only on the pages they touch: inline code
inside callouts (F7; that run still counted its 2 nodes, the optimization chapter alone then measured 0) and
the narrower support measure (F9; the sample run before it still had 8 paragraphs at 82–92 characters).

## Findings

Severity: **A** unreadable or broken, **B** below a standard (WCAG AA, 44px, 60–75 characters), **C** inconsistency.

### Fixed

| # | Sev | Finding | Evidence (before) | Fix |
|---|---|---|---|---|
| F1 | A | Commands in dark code blocks were drawn in the dark green of inline code. | `pre.network-view-observation-command > code` 1.91:1 (networking ch.1–6), `.practice-support-code pre > code` 2.12:1 (16 renders of Transformer practice decks). `.article-section code` applied inside `<pre>`. | One rule: `.article-section pre code` takes the block's colour and no chip. |
| F2 | A | Egress NAT chapter: the contract strip and all four incident cards had dark ink on `#111827`. | `.nat-incident-card` h4, p, pre, feedback 1.07:1; `.nat-contract-strip span` 1.02:1 (1440 and 390). The surface came from an undefined `--surface` fallback with no text colour. | Light ink on those two surfaces (`egress-nat.css`), same as the flow map above them. |
| F3 | B | Linux accent `#2c9b67` carried label text, links and white button labels. | 3.16–3.50:1 on paper; citation titles (16px links) 3.36:1 on 28 renders; ~200 mono labels in the memory, storage and permission labs; white on the callout fill 3.5:1. | `.linux-chapter-shell --accent: #1c7349` (5.3–5.8:1 on paper, 5.8:1 under white). Same hue, darker. |
| F4 | B | `--quiet` text token under AA on the canvas. | `#706c64` on `--canvas` 4.42:1 (table-of-contents numbers, 264 nodes on 44 renders), 4.31:1 on `--paper-pressed`. | `--quiet: #66625a` (5.0:1 or better on all five paper surfaces). |
| F5 | B | Small labels dimmed by opacity or pale colours. | `.transformer-learning-phases span` 2.98:1; `.step-explorer span` 3.10:1; `.practice-deck-navigation span` 4.46:1; `.advanced-incident header span` 4.35:1; `.linux-file-preview span` 4.09:1; availability incident label `#9ecfb2` on white 1.75:1; namespace inspector step label 2.38:1; namespace map status line 1.37:1 (dark ink on the dark workspace). | Opacity removed or colour moved to a text token; the two namespace labels get light ink on their dark surface. |
| F6 | B | Capstone "live contract" checklist: dimmed text on a translucent red tint over a dark panel. | `li > span` 3.11:1, `li > small` 1.97:1. | Full-strength ink, thinner tint, lighter status colour (5:1 or better). |
| F7 | B | Inline Python tokens used the dark-editor palette on the light chip. | keyword `#c06f42` 2.9:1, number 3.1:1, comment 3.1:1, variable 4.27:1 (computed on the chip over canvas). Inside dark callouts the same tokens were 1.5:1. | A darker inline palette (`.syntax-code .tok-*`, all 4.5:1 or better); code in callouts is white on a light tint. |
| F8 | B | Home hero primary button: paper-white label on orange. | `#fbfaf7` on `#d87552` 3.05:1 at 17px. | Dark ink label on the same orange (5.1:1). The orange is unchanged. |
| F9 | B | Sentences ran far past the reading measure outside the main prose column, and some were set at 11–12px. | Callouts 80–112 characters per line (en, 1440); transfer tasks 102–138 at 11–12px (`self-attention`, `transformer-block`, `mini-transformer`, `sequences`, `attention`, `networking-from-a-packet`), while the Linux memory and storage chapters set the same block at 16px; chapter descriptions on curriculum homes 82–87. | Transfer tasks and prediction answers use `--text-support` (15px) in every chapter; new `--measure-support: 34rem` caps callouts, transfer tasks, prediction answers, notebook notes and chapter descriptions. Re-measured on six en pages at 1440: none over 76. |
| F10 | B | Header, footer and hero links were short targets. | Top navigation links 75×21px; "back to top" 54×21; hero text links 84×24 and 122×24; social icons 32×32; language switch 36px tall at 390. | New `--touch-target: 44px` applied to `.topnav a`, `.site-footer a`, `.text-link`, `.language-switcher button`, `.social-link-compact`. The text-link underline is now drawn on the text so it stays next to the words. |
| F11 | B | Curriculum hero title broke a word. | At 1440 the title was 100.8px in a 638px column: "Transformer를" did not fit and "를" fell onto its own line; the infrastructure title took six lines. At 390 it was 54.6px on six lines. | Title sized to the column: `clamp(48px, 5.6vw, 80px)` on desktop (two to four lines), `clamp(38px, 11.5vw, 52px)` on phones. |
| F12 | B | Hero diagram: the published count overflowed its disc and one label was hidden. | "1 공개" at 42px in a 118px disc (wrapped to "0 / 공개" at 390 and pushed the caption out); the fourth orbit label sat under the progress card. | Count at 24px on one line in a 128px disc; the fourth label moved clear of the card. |
| F13 | B | Phones: the decorative chapter numeral sat under the title and eyebrow. | "벡터와 텐서" over "01", eyebrow over "04" at 390 (`before/shots/*__390__fold.jpg`). | Numeral hidden at 760px and below; the header already shows "3 / 10". |
| F14 | C | Home footer: account handles broke inside the name. | "@taeyun1 / 6", "LinkedI / n" at 1440 and 390. | Handles do not wrap; the row tightens its gaps and wraps as a whole if needed. |
| F15 | C | Curriculum chapter list on phones. | Wrapped titles had 46px leading ("네트워크 / namespace와 격리 / 경계"), "egress·NAT·conntra / ck" broke, "약 / 65분" wrapped. | Title leading 1.25 and 23px on phones; the duration stays on one line. |
| F16 | C | A table shared by six infrastructure chapters had no CSS. | `.network-invariant-table` rendered as "edgepublic tcp/443 · routing…" with no gap between name and value. | Shared two-column rule in `globals.css`. |
| F17 | C | Capstone evidence receipt was a bare `<pre>` on paper while every other chapter draws code on the dark code surface. | `pre.namespace-platform-contract-code`. | Uses the shared `--code-bg` surface. |
| F18 | C | The chapter loading placeholder was one unstyled line at the top left. | `.chapter-loading-shell` had no rule. | Centred, on the canvas, holding 70vh. |
| F19 | B | The shared focus ring did not cover `<summary>`. | Rule listed `button, a, input, select, textarea`; folded learning objectives, glossaries and prediction answers open from a summary. Browsers' default ring applied instead. | `summary:focus-visible` and `[tabindex="0"]:focus-visible` added to the shared 3px ring. |

### Not fixed

| # | Sev | Finding | Why not here |
|---|---|---|---|
| N1 | B | v86 placeholder sentence is `#9bac9f` at 11px, 1.98:1 (`boot-to-shell`, `assemble-a-tiny-linux`); its command buttons are 46×32 and 75×34. | Linux runtime, being replaced on another branch. |
| N2 | C | The Neural Networks hero is dark purple; every other chapter hero is paper. Its own text contrast is fine by eye. | A brand decision for one chapter, not a defect; needs the owner's call. |
| N3 | B | Desktop-only: lab buttons of 29–42px height in the vectors chapter and the simulated shell (file tree rows 29px, command chips 34px, mission buttons 38px). Range sliders are 16px tall. Native radios are 13px inside labels of 44px or more. | At 390px these are already 44px or stacked; on a desktop pointer they meet WCAG 2.5.8 (24px). Raising them changes dense lab layouts chapter by chapter. |
| N4 | C | Heading scale inside labs differs by curriculum: figure titles are 37px/700–800 serif in networking and infrastructure, next to 43px/500 section headings; lab h3 are 34, 27, 26, 23 and 22px in Transformer chapters; the chapter compass h2 is 38px/700 in Linux/infrastructure and 38px/500 in Transformer. Step captions in the memory pipeline are 12px. | Needs one heading token set applied across about 20 lab components; too wide for a safe CSS-only pass. Proposed next step: `--heading-section`, `--heading-lab`, `--heading-card` tokens. |
| N5 | C | Home page mixes two display voices: serif 500 (catalogue heading, 57.6px) and sans 700 (method 70px, follow 76px). | Looks deliberate; restyling it is a brand change. |
| N6 | C | Phones: the floating feedback button covers the right edge of the lede until the first scroll (it then tucks away). | Behaviour was set on main last week; moving it needs a decision on where feedback lives on phones. |
| N7 | C | Long tokens still break inside a word on phones ("route·forwarding·NAT·conntrack으 / 로"). | The token is wider than the column; only wording can change that. |
| N8 | C | Chapter prose shows literal backticks (`` `accept` ``, `` `0.0.0.0` ``) in infrastructure chapters, and display math is centred on the full section while prose is left-aligned at 640px. | First is content (other branch). Second is cosmetic and touches every formula. |
| N9 | — | Lab states after interaction (results, errors) were not measured for contrast. | Outside what the survey can reach without scripting each lab. |

## Rules now checked by tests

`tests/design-rules.test.mjs` (7 tests, all failing on the stylesheets before this change):

1. every text token is 4.5:1 or better on every paper surface;
2. a curriculum `--accent` override is 4.5:1 or better on paper and under white;
3. code inside `<pre>` does not take the inline-code chip;
4. header, footer and hero links use `--touch-target`;
5. transfer tasks and prediction answers are not set under 14px;
6. inline code tokens are 4.5:1 or better on the chip over every paper surface;
7. the shared focus ring covers `summary` and `[tabindex="0"]`.

## Deploy check

Nothing here changes runtime behaviour. After deploy, look at: one Linux chapter (accent is a darker green),
the egress NAT incident cards, a networking chapter's command block, and the home page footer at phone width.
