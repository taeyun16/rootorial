// 2026-12-23 화면 검토에서 찾은 결함을 다시 보는 시험. 모두 배치나 실제 색이 있어야 보여서 브라우저에서 잰다.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { previewAddress } from "./helpers";

const chapter = (track: string, slug: string, locale: "ko" | "en" = "ko") =>
  previewAddress(`/admin/preview/curricula/${track}/chapters/${slug}?lang=${locale}`);

async function open(page: Page, address: string, width = 1440) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(address);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}

/** 글자색(투명도 포함)과, 위로 올라가며 처음 만나는 불투명한 배경색의 대비. */
function contrast(target: Locator) {
  return target.evaluate((element) => {
    const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.slice(0, 3).map((value) => value / 255)
        .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let background = [255, 255, 255];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const color = channels(getComputedStyle(node).backgroundColor);
      if (color.length === 3 || color[3] === 1) { background = color; break; }
    }
    const color = channels(getComputedStyle(element).color);
    let alpha = color[3] ?? 1;
    for (let node: Element | null = element; node; node = node.parentElement) alpha *= Number(getComputedStyle(node).opacity);
    const shown = background.slice(0, 3).map((value, index) => color[index] * alpha + value * (1 - alpha));
    const [light, dark] = [luminance(shown), luminance(background)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  });
}

test("optional practice headers keep their description and score readable", async ({ page }) => {
  await open(page, chapter("transformer-from-zero", "training"));
  const header = page.locator(".practice-deck-header").first();
  for (const part of [header.locator("div > span"), header.locator(":scope > strong")]) {
    expect(await contrast(part)).toBeGreaterThanOrEqual(4.5);
  }
});

test("the Linux experiment uses the current colours and stays readable", async ({ page }) => {
  await open(page, "/experiments/linux?lang=ko");
  const lab = page.locator(".linux-lab-shell");
  const warm: string[] = await lab.evaluate((root) => [root, ...root.querySelectorAll("header.topbar, section, article, aside, .linux-filesystem-panel, .linux-file-preview, .linux-task-card, .linux-runtime-card")]
    .filter((element) => {
      const [red, , blue, alpha = 1] = (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      return alpha > 0 && red > blue;
    })
    .map((element) => element.className));
  expect(warm).toEqual([]);
  for (const terminal of [".linux-sim-terminal", ".kernel-terminal-placeholder"]) {
    const [red, green, blue] = await lab.locator(terminal)
      .evaluate((element) => (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? []).map(Number));
    expect(blue, `${terminal} is navy, not green`).toBeGreaterThan(Math.max(red, green));
  }
  for (const selector of [
    ".linux-lab-hero h1", ".linux-lab-hero h1 em", ".linux-lab-hero-copy > p:not(.eyebrow)", ".hero-actions .text-link",
    ".linux-capability-card .section-index", ".linux-capability-card dt", ".linux-capability-card dd",
    ".linux-boot-pipeline span", ".linux-boot-pipeline strong", ".linux-verdict-grid article > strong",
    ".linux-terminal-welcome", ".linux-file-tree button", ".linux-task-card li button", ".linux-experiment-notes article strong",
  ]) expect(await contrast(lab.locator(selector).first()), selector).toBeGreaterThanOrEqual(4.5);
});

test("packet path labels stay clear of the nodes, before and after the route is known", async ({ page }) => {
  for (const locale of ["ko", "en"] as const) {
    await page.setViewportSize({ width: locale === "ko" ? 1180 : 390, height: 844 });
    await open(page, chapter("linux-systems", "networking-from-a-packet", locale));
    const covered = await page.locator(".network-packet-topology").evaluate((svg) => {
      const nodes = [...svg.querySelectorAll<SVGRectElement>(".network-topology-node rect")].map((node) => node.getBBox());
      const labels = [...svg.querySelectorAll<SVGTextElement>(".network-topology-edge-label, .network-topology-edge-value")];
      const hit = (label: SVGTextElement) => {
        const box = label.getBBox();
        return nodes.some((node) => box.x < node.x + node.width && node.x < box.x + box.width
          && box.y < node.y + node.height && node.y < box.y + box.height);
      };
      const found = labels.filter(hit).map((label) => label.textContent);
      // 경로를 찾으면 첫 구간의 "MAC → ?" 자리에 17자 주소가 들어온다.
      const mac = labels.find((label) => label.textContent?.startsWith("MAC →"));
      if (!mac) return [...found, "MAC label not found"];
      mac.textContent = "MAC → 02:00:00:00:00:01";
      if (hit(mac)) found.push(mac.textContent);
      return found;
    });
    expect(covered, locale).toEqual([]);
  }
});

test("the layer formulas sit between the network boxes on a phone", async ({ page }) => {
  await open(page, chapter("transformer-from-zero", "neural-networks"), 390);
  const overlaps = await page.locator(".neural-layer-ladder").evaluate((ladder) => {
    const boxes = [...ladder.querySelectorAll("article")].map((box) => box.getBoundingClientRect());
    return [...ladder.querySelectorAll(":scope > span")].filter((formula) => {
      const own = formula.getBoundingClientRect();
      return boxes.some((box) => own.top < box.bottom - 1 && box.top < own.bottom - 1);
    }).length;
  });
  expect(overlaps).toBe(0);
});

test("an unanswered question shows no option as chosen", async ({ page }) => {
  for (const slug of ["boot-to-shell", "processes-and-signals", "users-and-permissions", "storage-and-filesystems", "networking-from-a-packet", "assemble-a-tiny-linux"]) {
    await open(page, chapter("linux-systems", slug));
    const chosen = await page.locator('.choice-field button[aria-pressed="true"]').allInnerTexts();
    expect(chosen.filter((text) => /—\s*$|선택$|예측하세요/.test(text)), slug).toEqual([]);
  }
  // 값이 비었어도 "경로 없음"은 이 실습의 실제 설정이다. 고른 상태로 보여야 한다.
  await expect(page.getByRole("group", { name: "default return route" }).getByRole("button", { name: "없음" }))
    .toHaveAttribute("aria-pressed", "true");
});

test("the administrator sign-in screens follow the chosen language", async ({ page }) => {
  for (const path of ["/admin", "/admin/facts"]) {
    await open(page, `${path}?lang=en`);
    const screen = page.locator(".admin-access-state");
    await expect(screen.getByRole("heading", { level: 1 })).toHaveText("Sign in with an administrator account");
    await expect(screen).not.toContainText(/[가-힣]/);
    await open(page, `${path}?lang=ko`);
    await expect(screen.getByRole("heading", { level: 1 })).toHaveText("관리자 계정으로 로그인해 주세요");
  }
});

for (const slug of ["vectors", "optimization", "neural-networks", "training", "embeddings", "sequences", "attention", "self-attention", "transformer-block", "mini-transformer"]) {
  test(`lab options in ${slug} are wide enough to read without breaking every word`, async ({ page }) => {
    for (const [width, locale] of [[1440, "ko"], [390, "ko"], [390, "en"]] as const) {
      await open(page, chapter("transformer-from-zero", slug, locale), width);
      const cramped = await page.evaluate(() => {
        for (const details of document.querySelectorAll("details")) details.open = true;
        return [...document.querySelectorAll<HTMLElement>(".direct-choice button strong")].filter((label) => {
          const range = document.createRange();
          range.selectNodeContents(label);
          const lines = new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
          return lines > 3 && label.getBoundingClientRect().width < 130;
        }).map((label) => label.textContent);
      });
      expect(cramped, `${locale} ${width}px`).toEqual([]);
    }
  });
}

test("the length formula fits its box, so its last term is not faded", async ({ page }) => {
  for (const width of [1440, 1100, 390]) {
    await open(page, chapter("transformer-from-zero", "vectors"), width);
    const hidden = await page.locator(".norm-generalization .math-formula-display").evaluate((box) => box.scrollWidth - box.clientWidth);
    expect(hidden, `${width}px`).toBeLessThanOrEqual(0);
  }
});

test("a phone reader is told that the namespace figure continues to the right", async ({ page }) => {
  const address = chapter("infrastructure-design", "network-namespaces-and-boundaries");
  await open(page, address, 390);
  const hint = page.locator(".namespace-ownership-scroll-hint");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("옆으로 밀면");
  await open(page, address, 1440);
  await expect(hint).toBeHidden();
});

test("opening the code on the home page leaves the introduction where it was", async ({ page }) => {
  for (const width of [1440, 1024]) {
    await open(page, "/?lang=ko", width);
    const heading = page.locator(".platform-hero-copy h1");
    await page.waitForTimeout(1200); // 등장 애니메이션(620ms + 지연)이 끝난 뒤의 자리
    const before = await heading.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    await page.locator(".platform-hero-visual .concept-stage-disclosure").click();
    await expect(page.locator("#hero-vector-code")).toBeVisible();
    const after = await heading.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    expect(Math.abs(after - before), `${width}px`).toBeLessThanOrEqual(2);
  }
});

test("callouts, selected choice cards, symbols and verdict numbers meet the text contrast minimum", async ({ page }) => {
  await open(page, chapter("transformer-from-zero", "training"));
  expect(await contrast(page.locator(".concept-callout p").first())).toBeGreaterThanOrEqual(4.5);
  await open(page, chapter("infrastructure-design", "network-policy-and-firewalls"));
  const chosen = page.locator('.infrastructure-choice-card[aria-pressed="true"]').first();
  for (const part of ["small", "span"]) {
    for (const label of await chosen.locator(part).all()) expect(await contrast(label), part).toBeGreaterThanOrEqual(4.5);
  }
  expect(await chosen.locator("small, span").count()).toBeGreaterThan(0);
  for (const [track, slug, selector] of [
    ["transformer-from-zero", "vectors", ".tensor-broadcast-equation > strong"],
    ["linux-systems", "shell-and-filesystem", ".linux-prompt-anatomy b"],
  ]) {
    await open(page, chapter(track, slug));
    expect(await contrast(page.locator(selector).first()), selector).toBeGreaterThanOrEqual(4.5);
  }
  await open(page, "/experiments/linux?lang=ko");
  expect(await contrast(page.locator(".linux-verdict-grid article > span").first())).toBeGreaterThanOrEqual(4.5);
});

for (const slug of ["sequences", "attention", "mini-transformer"]) {
  test(`code cells in ${slug} keep the same gap as in the other chapters`, async ({ page }) => {
    await open(page, chapter("transformer-from-zero", slug));
    const gaps = await page.locator('.article-section[class*="-python-bridge"] > .notebook-cell').evaluateAll((cells) => cells
      .map((cell) => cell.getBoundingClientRect().top - (cell.previousElementSibling?.getBoundingClientRect().bottom ?? 0)));
    expect(gaps.length).toBeGreaterThan(1);
    for (const gap of gaps) expect(Math.round(gap)).toBe(30);
  });
}

test("labels do not run into the value next to them", async ({ page }) => {
  const places = [
    ["infrastructure-design", "network-namespaces-and-boundaries", ".namespace-loopback-strip small"],
    ["infrastructure-design", "network-namespaces-and-boundaries", ".namespace-evidence-pipeline li > span"],
    ["transformer-from-zero", "self-attention", ".self-attention-debug-progress strong"],
    ["transformer-from-zero", "transformer-block", ".transformer-block-debug-progress strong"],
    ["transformer-from-zero", "mini-transformer", ".mini-transformer-debug-progress strong"],
  ] as const;
  for (const [track, slug, selector] of places) {
    await open(page, chapter(track, slug));
    // 라벨과 값이 한 줄이면 글자 사이가, 두 줄이면 줄이 떨어져 있어야 한다.
    const separation = await page.locator(selector).first().evaluate((element) => {
      const box = (node: Node) => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect(); };
      const previous = element.previousSibling;
      const [left, right] = element.tagName === "STRONG" && previous
        ? [box(previous), box(element)]
        : [element.getBoundingClientRect(), box(element.nextElementSibling as Element)];
      return Math.max(right.left - left.right, right.top - left.bottom);
    });
    expect(separation, selector).toBeGreaterThanOrEqual(4);
  }
});

for (const [track, slug] of [
  ["transformer-from-zero", "training"],
  ["transformer-from-zero", "attention"],
  ["transformer-from-zero", "transformer-block"],
  ["linux-systems", "storage-and-filesystems"],
  ["linux-networking", "routes-and-packet-paths"],
  ["infrastructure-design", "network-observability-and-capacity"],
  ["infrastructure-design", "assemble-a-namespace-platform"],
] as const) {
  test(`the end of ${slug} is centred and lists its requirements as separate items`, async ({ page }) => {
    for (const width of [1440, 390]) {
      await open(page, chapter(track, slug), width);
      const layout = await page.locator(".chapter-completion").evaluate((completion) => {
        const middle = (box: DOMRect) => (box.left + box.right) / 2;
        const checklist = completion.parentElement?.querySelector('[class*="-completion-checklist"]') as HTMLElement;
        const items = [...checklist.querySelectorAll(":scope > span")].map((item) => item.getBoundingClientRect());
        const article = completion.closest(".lesson-article")?.getBoundingClientRect() as DOMRect;
        const rows = [...new Set(items.map((item) => Math.round(item.top)))].map((top) => items.filter((item) => Math.round(item.top) === top));
        return {
          button: middle(completion.querySelector(".complete-button")?.getBoundingClientRect() as DOMRect) - middle(article),
          rows: rows.map((row) => (Math.min(...row.map((item) => item.left)) + Math.max(...row.map((item) => item.right))) / 2 - middle(article)),
          gaps: rows.flatMap((row) => row.slice(1).map((item, index) => item.left - row[index].right)),
          edge: Math.min(...items.map((item) => item.left)) - article.left,
        };
      });
      expect(Math.abs(layout.button), `button at ${width}px`).toBeLessThanOrEqual(2);
      for (const row of layout.rows) expect(Math.abs(row), `requirements at ${width}px`).toBeLessThanOrEqual(2);
      for (const gap of layout.gaps) expect(gap, `space between requirements at ${width}px`).toBeGreaterThanOrEqual(6);
      expect(layout.edge, `side margin at ${width}px`).toBeGreaterThanOrEqual(8);
    }
  });
}

test("the 404 page, feedback panel, chapter links and home header share the current design", async ({ page }) => {
  const look = (target: Locator) => target.evaluate((element) => {
    let background = "";
    for (let node: Element | null = element; node && !background; node = node.parentElement) {
      const color = getComputedStyle(node).backgroundColor;
      if (!/, 0\)$/.test(color)) background = color;
    }
    const [red, , blue] = (background.match(/[\d.]+/g) ?? []).map(Number);
    // 옛 종이색은 빨강이 파랑보다 세다(#fbfaf7, #edece8). 새 바탕은 흰색이거나 푸른 회색이다.
    return { font: getComputedStyle(element).fontFamily, background, warm: red > blue };
  });
  await open(page, "/?lang=ko");
  const heading = await look(page.locator(".platform-hero h1"));
  const action = await look(page.locator(".platform-hero .button-primary").first());
  expect((await look(page.locator(".platform-home > .topbar"))).warm, "home header").toBe(false);

  await page.goto("/nope?lang=ko");
  expect(await look(page.locator(".not-found h1"))).toMatchObject({ font: heading.font, warm: false });
  expect((await look(page.locator(".not-found .button-primary"))).background).toBe(action.background);

  for (const width of [1440, 390]) {
    await open(page, chapter("linux-systems", "boot-to-shell"), width);
    const links = page.locator(".continuous-chapter-nav > *");
    expect((await look(page.locator(".continuous-chapter-nav-shell"))).warm, `chapter links at ${width}px`).toBe(false);
    for (const link of await links.all()) {
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect(await contrast(link)).toBeGreaterThanOrEqual(4.5);
    }
    // 문서 끝까지 내렸을 때 떠 있는 의견 버튼이 "다음" 링크를 가리지 않는다.
    await expect(async () => {
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      const [next, toggle] = [await links.last().boundingBox(), await page.locator(".content-feedback-toggle").boundingBox()];
      expect((toggle?.y ?? 0) - ((next?.y ?? 0) + (next?.height ?? 0)), `space above the feedback button at ${width}px`).toBeGreaterThanOrEqual(8);
    }).toPass({ timeout: 5_000 });
  }
  await open(page, chapter("linux-systems", "boot-to-shell"));
  await page.locator(".content-feedback-toggle").click();
  const title = page.locator(".content-feedback-header h2");
  expect(await look(title)).toMatchObject({ font: heading.font, warm: false });
  expect((await look(page.locator(".content-feedback-close"))).warm).toBe(false);
});

test("administrator screens and the preview index take the current colours and typeface", async ({ page }) => {
  await open(page, "/?lang=ko");
  const heading = await page.locator(".platform-hero h1").evaluate((element) => getComputedStyle(element).fontFamily);
  // 관리자 화면의 내용은 로그인해야 나온다. 로그인 없이 보이는 접근 안내를 보고, 본문 틀은 같은 이름의 빈 상자로 본다.
  await open(page, "/admin?lang=ko");
  const looks = await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<div class="admin-shell"><main class="admin-main"><section class="admin-title-row"><div><h1>x</h1></div></section><button class="button button-secondary" disabled>x</button></main></div>');
    return [".admin-access-state", ".admin-shell"].map((selector) => {
      const root = document.querySelector(selector) as Element;
      const [red, , blue] = (getComputedStyle(root).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      return {
        warm: red > blue,
        font: getComputedStyle(root.querySelector("h1") as Element).fontFamily,
        accent: getComputedStyle(root).getPropertyValue("--accent").trim(),
      };
    });
  });
  // 쓸 수 없는 버튼은 쓸 수 있는 버튼과 달라 보여야 한다.
  expect(await page.locator(".admin-shell .button:disabled").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.7);
  expect(looks).toEqual([0, 1].map(() => ({ warm: false, font: heading, accent: "#5041cf" })));
  await open(page, previewAddress("/admin/preview/curricula/?lang=ko"));
  expect(await page.locator(".local-preview-index h1").evaluate((element) => getComputedStyle(element).fontFamily)).toBe(heading);
});

// 이 사이트는 기기에 있는 글꼴을 쓴다. Linux·Windows·Android의 글꼴은 맥보다 넓다.
test("headers fit narrow screens when the device font is wide", async ({ page }) => {
  const measure = async (header: string) => page.locator(header).evaluate((element) => {
    const name = element.querySelector(".wordmark-name") as Element;
    const range = document.createRange();
    range.selectNodeContents(name);
    const shown = [...element.querySelectorAll("a, button, .auth-setup-label, .wordmark-name, .chapter-progress-label")]
      .map((item) => item.getBoundingClientRect()).filter((box) => box.width > 0);
    const actions = element.querySelector(".topnav, .chapter-header-actions") as Element;
    return {
      past: Math.max(0, Math.ceil(Math.max(...shown.map((box) => box.right)) - innerWidth)),
      nameLines: new Set([...range.getClientRects()].map((box) => Math.round(box.y))).size,
      nameUnderActions: name.getBoundingClientRect().width > 0 && range.getBoundingClientRect().right > actions.getBoundingClientRect().left,
    };
  });
  for (const lang of ["ko", "en"]) {
    for (const [address, header] of [
      [`/?lang=${lang}`, ".platform-home > .topbar"],
      [`/curricula/transformer-from-zero?lang=${lang}`, ".course-home > .topbar"],
      [previewAddress(`/admin/preview/curricula/transformer-from-zero/chapters/vectors?lang=${lang}`), ".chapter-topbar"],
      [`/experiments/linux?lang=${lang}`, ".linux-lab-shell > .topbar"],
    ]) {
      await open(page, address);
      await page.addStyleTag({ content: ':root, :root * { --sans: Verdana, "DejaVu Sans", sans-serif !important; }' });
      for (const signIn of [false, true]) {
        // 운영에서는 이 자리에 로그인·가입 버튼이 나온다.
        if (signIn) await page.locator(`${header} .auth-controls`).evaluate((element, labels) => {
          element.innerHTML = `<button class="auth-button auth-button-quiet" type="button">${labels[0]}</button><button class="auth-button auth-button-primary" type="button">${labels[1]}</button>`;
        }, lang === "ko" ? ["로그인", "가입하기"] : ["Sign in", "Sign up"]);
        for (const width of [320, 360, 390, 430, 480]) {
          await page.setViewportSize({ width, height: 820 });
          const { past, nameLines, nameUnderActions } = await measure(header);
          expect.soft({ past, wrapped: nameLines > 1, nameUnderActions }, `${header} ${lang} ${width}px${signIn ? " signed-out buttons" : ""}`)
            .toEqual({ past: 0, wrapped: false, nameUnderActions: false });
        }
      }
    }
  }
});
