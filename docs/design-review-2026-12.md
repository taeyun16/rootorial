# Visual design review — December 2026

A design pass before more chapters are published. It covers the home page, the four curriculum home
pages and every implemented chapter (32) of `transformer-from-zero`, `linux-systems`, `linux-networking`
and `infrastructure-design`, at 1440px and 390px, in Korean and English.

Scope of the change that came with this review: CSS and layout, plus the scroll rule of the floating
feedback button. Lesson wording, the Linux runtime (`RealLinuxTerminal`, `V86LinuxTerminal`,
`LinuxBrowserLab`) and dependencies were not touched.

The review was done in two passes. The first fixed what was clearly broken or below a standard and listed
the differences that might have been deliberate. The owner then said they were not, and the second pass
unified them.

## How it was measured

Pages were rendered in the local content preview (`vite dev --mode content-preview`) with system Chrome
through Playwright. The scripts are kept outside the repository.

- **survey**: for each page, the WCAG contrast ratio of every visible text node against its composited
  background, every link and control smaller than 44×44px, characters per line of every paragraph longer
  than 160 characters, and horizontal overflow.
  - *before*: home, 4 curriculum homes, all 32 chapters; ko; 1440 and 390 (74 renders), plus a 16-page
    ko/en sample (64 renders).
  - *final*: the same 37 pages in ko **and en**, 1440 and 390 (148 renders), run once after the last change.
- **heading census**: every visible h2–h5 of the 37 pages with its computed size, weight, face and leading.
- **lab states**: all 32 chapters, ko, 1440px. A script chooses the first (then, in a second run, the last)
  option of every choice group and select, presses every check/run/apply button, three rounds, and then
  measures contrast: 64 renders, 1,590 clicks.
- **touch**: all 32 chapters, ko, 820px with touch emulation (`pointer: coarse`), and the same without.
- **audit**: the existing pre-publication audit (32 chapters × ko/en × 1440/390 = 128 renders: overflow,
  text under 11px, controls under 32px on phones, console and page errors).

Limits: contrast counts leave out disabled controls, the decorative chapter numeral and screen-reader-only
text. Characters per line is an average (length ÷ lines). The lab-state pass is generic (see O5). Nothing was
checked on a real phone or in Safari or Firefox. The public home page with a filled catalogue was not seen
(the local `/` has none published).

## Result in numbers

| Measure | Before | Final |
|---|---|---|
| Text nodes under WCAG AA, 37 pages, ko, 1440/390 | 767 on 59 of 71 measured renders | 4 on 4 of 74 — one v86 placeholder sentence (N1) |
| The same in en | not measured before | 4 on 4 of 74 — the same sentence |
| Text nodes under AA in lab states, 32 chapters | 42 in 9 selectors on a 12-chapter sample, then 4 more in 3 selectors when all 32 were run | 0 in 64 renders |
| Links/controls under 44px at 390px, ko | 64 | 0 |
| Links/controls under 44px at 820px with touch, 32 chapters | 356 (66 lab controls, 289 table-of-contents links, 1 runtime link) | 1 (the runtime link, N1) |
| Links/controls under 44px at 1440px with a mouse, ko | 124 | 66 (54 lab controls, O1; 12 v86, N1) |
| Distinct heading styles (h2–h5), 37 pages, 1440px / 390px | 40 / 38 | 16 / 15 |
| Paragraphs over 80 characters per line, ko | 19 | 0 |
| The same in en | 25 on the 16-page sample | 3 on all 37 pages (1 measuring artefact, O4; 2 runtime notes, N1) |
| Long paragraphs set under 14px, ko / en | 17 / 16 on the sample | 0 / 4 (runtime notes, N1) |
| Pages with horizontal overflow (survey 148, touch 32, audit 128) | 0 | 0 |
| Audit: text under 11px | 0 | 0 |
| Audit: controls under 32px at 390px | 34 | 26 (native radios and checkboxes, each inside a label of 44px or more) |
| Audit: render errors | 2 of 128 | 0 of 128 |

Three of the 74 "before" renders crashed the browser tab (self-attention 1440, transformer-block 390,
mini-transformer 1440), so "before" counts 71 pages and understates the starting point. The paragraph
size change (E1) makes pages longer: the 37 ko pages together went from 666,212px to 691,088px at 390px
(the "before" sum misses one crashed page).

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

### Not fixed in the first pass — fixed in the second

The owner read the first report and said there was no special reason for the remaining differences, so they
were unified in a second pass on the same branch.

| # | Finding | Evidence (before) | Fix |
|---|---|---|---|
| N2 | The Neural Networks hero alone was a dark violet gradient with light ink. | `.neural-networks-hero`: `linear-gradient(#17131f … #352458)`, h1 `#fbf7ed`. | A paper hero with the light violet wash the neighbouring Transformer chapters use; the ink overrides are gone. |
| N3 | Lab controls under 44px wherever the layout is the desktop one but the pointer is a finger. | At 820px, all 32 chapters: 66 lab controls of 29–42px (file-tree rows 778×29, command chips 42×34, mission buttons 173×38, sliders 161×16) and 289 table-of-contents links of 38px. | One block, `@media (pointer: coarse), (max-width: 760px)`: buttons, selects, summaries, tabs, text inputs and sliders in a lesson are at least `--touch-target` in both directions; the tablet table of contents too. Native radios and checkboxes stay 13–22px but every one sits in a label of 44px or more (0 exceptions in the survey). |
| N4 | Equivalent headings were sized per chapter. | 40 distinct heading styles (size/weight/face/leading) at 1440px, 38 at 390px. Lab titles: 18.72px sans 700 (infrastructure), 36px sans 700 (service discovery), 26–37px serif 500–800 (others). Chapter compass 38px/700 next to the Transformer guide 38px/500. Panel titles 25–32px, 500–700. | Heading tokens in `:root` (`--heading-display-size`, `-section-`, `-guide-`, `-lab-`, `-panel-`, `-card-`, `-label-`, one `--heading-family` and `--heading-weight`) and one "Heading scale" block that is the only place those headings are sized; competing declarations were removed from eight component stylesheets. After: 16 distinct styles at 1440px, 15 at 390px; every lab, figure, practice-deck and check title is 34px/500 serif (27px on phones). |
| N5 | The home page set two section headings in 70–76px sans 700 and one in 57.6px serif 500. | `.platform-method > h2` 70px/700, `.platform-footer h2` 76px/700, catalogue 57.6px/500. | All three use `--heading-display-size` in the serif display voice, like the curriculum home pages. The `Rootorial` h1 was first kept in sans as a wordmark; the owner asked for it to match, so it is serif 500 too, sized to the hero's text column (`clamp(60px, 6vw, 96px)`, 86.4px at 1440; `clamp(48px, 15vw, 62px)` on phones, 58.5px at 390) and never wraps. Measured at 1920, 1440, 1100, 820, 390 and 360px in ko and en: one line, inside its column, no overflow. The header mark stays in sans. |
| N6 | On a phone the floating feedback button covered the right edge of the lede until the first scroll. | 48px button over the text column at 390px (`before/shots/*__390__fold.jpg`). | It starts tucked on phones, comes out when the reader scrolls back up inside the lesson or reaches the end, and tucks again on the way down and over the opening screen. Focus always shows it; in-page "this is confusing" buttons still open it. The rule is a pure function (`feedbackTuckedAfterScroll`) with tests. |
| N9 | Lab states reached by interaction had not been measured. | A scripted pass over all 32 chapters (ko, 1440px, two answer patterns, 1,590 clicks) found: pending steps of evidence ladders, boundary sequences and state timelines at opacity .5–.58 (2.4–3.9:1); command-rail step numbers 2.69:1 and 1.89:1 on the active step; terminal panels drawing commands with the inline-code chip (2.14:1, 1.85:1); heatmap cells at full intensity under ink values (3.3–3.8:1); the capstone's "ready" status 3.86:1. | Pending steps are muted by colour, not opacity; rail numbers use a text token; `code` in terminal panels inherits; heatmap intensity is capped so the darkest cell keeps ink at 4.5:1; lighter status colour. Re-run: 0 failing nodes in 64 renders. |
| E1 | (Found by the English run of all 32 chapters.) 124 stylesheet rules set a paragraph at 11–13px, among them whole explanations in the training, attention, permission, memory and packet labs. | e.g. `.training-adam-card > p` 11px, `.attention-ledger-example > p` 12px at 102 characters per line, `.permission-object-comparison article > p` 11px. | Every paragraph rule under 14px now uses `--text-caption` (14px), unless the paragraph is styled as a label (tracked, uppercase or bold mono). 124 rules changed; 9 label rules left. |
| E2 | Two networking chapters set the lede 920px wide. | `dns-and-service-reachability`, `diagnose-a-linux-network`: 23px lede at 97 characters per line (en, 1440). | The lede keeps `--measure-reading` in every chapter. |

### Still open

| # | Sev | Finding | Why |
|---|---|---|---|
| N1 | B | v86 placeholder sentence 1.98:1 at 11px (8 nodes: `boot-to-shell`, `assemble-a-tiny-linux`, ko/en, both widths); its buttons 46×32 and 75×34 on a desktop pointer; one runtime note link 41px wide on touch; the runtime heading is 64px, outside the heading scale. | That component is being replaced by PR #57; `RealLinuxTerminal`, `V86LinuxTerminal` and `LinuxBrowserLab` were left alone. |
| N7 | C | Long tokens still break inside a word on phones ("route·forwarding·NAT·conntrack으 / 로"). | Wording; the content branch is fixing it. |
| N8 | C | Literal backticks in infrastructure prose. | Wording; the content branch is fixing it. |
| O1 | C | With a mouse, lab controls of 29–42px remain (106 in the final survey at 1440px, all in the vectors chapter and the simulated shell). | Deliberate: they meet WCAG 2.5.8 (24px) for a fine pointer, and the 44px rule applies wherever the pointer is coarse. |
| O2 | C | Mono caption headings inside diagrams (`h4`/`h5` at 11–14px mono in the process, veth, NAT and availability maps) are not part of the heading scale. | They are captions of a diagram cell, styled as labels like the eyebrows. |
| O3 | C | Display math is centred on the full section while prose is left-aligned at 640px. | Cosmetic; touches every formula. Not asked for. |
| O4 | — | One survey item is a measuring artefact: a callout in the optimization chapter reads 86 characters per line because its inline formulas add hidden text. The training preset note (a full-width band) is 14px now but is not capped to the measure. | — |
| O5 | — | The interaction pass clicks generically (choose first or last option, press every check/run button, three rounds). Labs that need a specific sequence were only partly driven: 1 click each in `routes-and-packet-paths` and `diagnose-a-linux-network`. | Driving each lab to every state needs a script per lab. |

## Rules now checked by tests

`tests/design-rules.test.mjs` (15 tests) and `tests/content-feedback-visibility.test.mjs` (3 new). Every one
fails on the stylesheets before the change that introduced it.

First pass:

1. every text token is 4.5:1 or better on every paper surface;
2. a curriculum `--accent` override is 4.5:1 or better on paper and under white;
3. code inside `<pre>` does not take the inline-code chip;
4. header, footer and hero links use `--touch-target`;
5. transfer tasks and prediction answers are not set under 14px;
6. inline code tokens are 4.5:1 or better on the chip over every paper surface;
7. the shared focus ring covers `summary` and `[tabindex="0"]`.

Second pass:

8. every heading named in a role is sized by the heading scale with that role's token, and no component stylesheet sizes it again;
9. no chapter hero paints a dark background or light ink;
10. the coarse-pointer block raises lab controls and sliders to `--touch-target`;
11. phones tuck the feedback button until asked (`feedbackTuckedAfterScroll`: starts tucked, comes out on scroll-up and at the end, tucked over the opening screen, ignores jitter);
12. the strongest heatmap cell keeps its ink value at 4.5:1;
13. a pending step is not faded by opacity;
14. no paragraph rule is under 14px unless it is styled as a label.
15. the home page's title and section headings share the display voice (`--heading-family`, `--heading-weight`).

## Deploy check

Nothing here changes data or server behaviour. After deploy, look at: one Linux chapter (accent is a darker
green), the Neural Networks chapter's hero (paper, not violet), the egress NAT incident cards, a networking
chapter's command block, one infrastructure lab header (serif title), the home page's method and footer
headings, and on a phone that the feedback button is hidden at the top of a chapter, appears on scrolling
back up, and is there at the end.
