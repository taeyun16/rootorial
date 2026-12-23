import { expect, test } from "@playwright/test";
import { vectorMagnitudeCode, cosineCurveCode } from "../src/data/vectorNotebook";
import { optimizationNumpyCode } from "../src/data/optimizationNotebook";
import { neuralNetworksLinearBoundaryCode } from "../src/data/neuralNetworksNotebook";
import { trainingAdamEpochCode } from "../src/data/trainingNotebook";
import { embeddingsLookupMaskedMeanCode } from "../src/data/embeddingsNotebook";
import { sequencesBatchedUnrollCode } from "../src/data/sequencesNotebook";
import { attentionThreeQueryCode } from "../src/data/attentionNotebook";
import { selfAttentionForwardTraceCode } from "../src/data/selfAttentionNotebook";
import { transformerBlockStageLedgerCode } from "../src/data/transformerBlockNotebook";
import { miniTransformerLmHeadUpdateCode } from "../src/data/miniTransformerNotebook";

const preview = process.env.CONTENT_PREVIEW_URL ?? "http://localhost:3101";
const cases: { slug:string; code:string; index?:number; repair?:string; edits:[string,string,string][] }[] = [
  {slug:"vectors", code:vectorMagnitudeCode, edits:[["[3.0, 2.0]", "[6.0, 4.0]", "7.211"]]},
  {slug:"vectors", index:1, code:cosineCurveCode, edits:[["ax.legend()", "ax.scatter([60,120], cosine[[60,120]])\nprint(cosine[[60,120]])\nax.legend()", "-0.5"]]},
  {slug:"optimization", code:optimizationNumpyCode, repair:"gradient = (2 / len(y)) * X.T @ residual", edits:[
    ["learning_rate = 0.30", "learning_rate = 0.02", "step=06"],
    ["learning_rate = 0.30", "learning_rate = 1.10", "step=06"]]},
  {slug:"neural-networks", code:neuralNetworksLinearBoundaryCode, repair:"hidden = sigmoid(hidden_logits)", edits:[
    ["[6.0, 6.0]", "[0.0, 0.0]", "single_affine_correct=2/4"],
    ["range(-3, 4)", "range(0, 1)", "grid_search_best=2/4"]]},
  {slug:"training", index:1, code:trainingAdamEpochCode, repair:"class_axis = 1", edits:[
    [", np.array([6])", "", "missing_rows= [6]"],
    ["reset_moments = False", "reset_moments = True", "EXPERIMENT: moment"]]},
  {slug:"embeddings", code:embeddingsLookupMaskedMeanCode, repair:"np.add.at(gradient, ids, upstream)", edits:[["[2, 5, 0]","[2, 5, 3]","PASS:"]]},
  {slug:"sequences", code:sequencesBatchedUnrollCode, repair:"analytic_gradient *= recurrent_gain * (1 - current_hidden ** 2)", edits:[]},
  {slug:"attention", code:attentionThreeQueryCode, repair:"return weights @ values", edits:[
    ["[1.4, 0.1],\n    [0.1, 1.4]", "[0.1, 1.4],\n    [1.4, 0.1]", "['place', 'subject', 'action']"],
    ["[-1.0, -1.0]", "[-0.2, -0.2]", "PASS:"]]},
  {slug:"self-attention", code:selfAttentionForwardTraceCode, repair:"mask_before_softmax = True", edits:[
    ["key_visible = np.array([True, True, True, False])", "key_visible = np.array([True, True, True, True])", "padding_weight_without_causal= 0.221181"],
    ["key_visible = np.array([True, True", "key_visible = np.array([True, False", "PASS:"]]},
  {slug:"transformer-block", code:transformerBlockStageLedgerCode, repair:"y = x1 + F", edits:[["# x0[0, 2]", "x0[0, 2]", "PASS:"]]},
  {slug:"mini-transformer", code:miniTransformerLmHeadUpdateCode, repair:"prefix.append(next_token_id)", edits:[["learning_rate = 0.2","learning_rate = -0.2","EXPERIMENT:"]]},
];

for (const { slug, index = 0, code, edits, repair } of cases) {
  test(`guided edits, keyboard and repair · ${slug} · ${index}`, async ({page}) => {
    test.setTimeout(180_000);
    await page.setViewportSize({width:443, height:900});
    await page.goto(preview + "/admin/preview/curricula/transformer-from-zero/chapters/" + slug);
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", {timeout:30000});
    const cells = page.locator(".notebook-cell");
    await cells.evaluateAll(nodes => {
      for (const node of nodes) for (let p = node.parentElement; p; p = p.parentElement) {
        if (p instanceof HTMLDetailsElement) p.open = true;
      }
    });
    const cell = cells.nth(index);
    await cell.locator(".notebook-cell-toggle").click();
    const editor = cell.locator(".cm-content");
    await expect(cell.locator(".notebook-cell-instruction")).toBeVisible();
    await expect(editor).toHaveAccessibleDescription(/Shift\+Enter.*Tab/);
    if (slug === "training") await expect(editor).toContainText("batches =");
    if (slug === "mini-transformer") await expect(editor).toContainText("learning_rate = 0.2");
    await editor.press("Tab");
    await expect(editor).not.toBeFocused();
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    await page.keyboard.press("Shift+Tab");
    await expect(editor).toBeFocused();
    await editor.press("Shift+Enter");
    await expect(cell).toHaveAttribute("data-status", "done", {timeout:90_000});
    const output = cell.locator(".notebook-cell-output-text");
    const baseline = await output.textContent();
    if (slug === "mini-transformer") {
      expect(baseline).toContain("mean_loss_before=1.655967");
      expect(baseline).toContain("mean_loss_after=1.552597");
      expect(baseline).toContain("PASS:");
      const plus = code.replaceAll(" - learning_rate * gradient_", " + learning_rate * gradient_");
      for (const [program, direction, verdict] of [
        [plus, "ascent", "EXPERIMENT:"],
        [code.replace("learning_rate = 0.2", "learning_rate = -0.2"), "ascent", "EXPERIMENT:"],
        [code.replace("learning_rate = 0.2", "learning_rate = 0.1"), "descent", "PASS:"],
        [plus.replace("learning_rate = 0.2", "learning_rate = 0.1"), "ascent", "EXPERIMENT:"],
        [code.replace("learning_rate = 0.2", "learning_rate = 0"), "stationary", "EXPERIMENT:"],
        [code.replace("vocab_bias - learning_rate", "vocab_bias + learning_rate"), "mixed", "EXPERIMENT:"],
        [code,"descent","PASS:"],
      ]) {
        await editor.fill(program);
        await expect(cell).toHaveAttribute("data-evidence","stale");
        await editor.press("Shift+Enter");
        await expect(cell).toHaveAttribute("data-evidence","current");
        await expect(cell).toHaveAttribute("data-status","done",{timeout:30000});
        await expect(output).toContainText("update_direction= " + direction);
        await expect(output).toContainText(verdict);
        const lines = (await output.textContent())?.split("\n") ?? [];
        console.log(program.split("\n")[1], direction, lines.find(line => line.startsWith("mean_loss_after")), verdict);
        if (direction === "ascent" && program.includes("0.2\n")) await expect(output).toContainText("mean_loss_after=1.764646");
      }
    }
    for (const [from, to, expected] of edits) {
      expect(code).toContain(from);
      await editor.fill(code.replace(from, to));
      await expect(cell).toHaveAttribute("data-evidence", "stale");
      await editor.press("Shift+Enter");
      await expect(cell).toHaveAttribute("data-evidence", "current");
      await expect(cell).toHaveAttribute("data-status", "done", {timeout:30000});
      await expect(output).toContainText(expected);
      if (expected.startsWith("padding_weight")) {
        expect(baseline).toContain("padding_weight_without_causal= 0.0");
        const causal = baseline?.split("\n").find(line => line.startsWith("weights_sat="));
        if (!causal) throw new Error("missing weights_sat baseline");
        await expect(output).toContainText(causal);
      }
      expect(await output.textContent()).not.toBe(baseline);
    }
    if (repair) {
      const broken = cells.nth(1-index);
      const run = broken.locator(".notebook-cell-run");
      await broken.locator(".notebook-cell-toggle").click();
      await broken.locator(".cm-content").press("Shift+Enter");
      await expect(broken).toHaveAttribute("data-status","error",{timeout:30000});
      await expect(broken).toContainText("AssertionError");
      await broken.locator(".notebook-cell-guided-repair input").fill(repair);
      await run.press("Enter");
      await expect(broken).toHaveAttribute("data-status","done",{timeout:30000});
      await expect(broken.locator(".notebook-cell-output-text")).toContainText("PASS:");
    }
  });
}
