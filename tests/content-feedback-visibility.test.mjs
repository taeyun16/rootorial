import assert from "node:assert/strict";
import test from "node:test";
import {
  shouldRenderContentFeedback,
} from "../src/features/feedback/content-feedback-visibility.ts";

test("keeps feedback available on public learning routes", () => {
  for (const pathname of [
    "/",
    "/curricula/linux-systems/chapters/shell-and-filesystem",
    "/experiments/linux",
  ]) {
    assert.equal(shouldRenderContentFeedback({ pathname, contentPreviewMode: false }), true);
  }
});

test("enables feedback only for local content-preview admin routes", () => {
  for (const pathname of [
    "/admin/preview",
    "/admin/preview/curricula",
    "/admin/preview/curricula/linux-systems/chapters/shell-and-filesystem",
  ]) {
    assert.equal(shouldRenderContentFeedback({ pathname, contentPreviewMode: true }), true);
    assert.equal(shouldRenderContentFeedback({ pathname, contentPreviewMode: false }), false);
  }
});

test("keeps feedback closed on operational admin routes and prefix lookalikes", () => {
  for (const pathname of [
    "/admin",
    "/admin/publication",
    "/admin/moderation",
    "/admin/previewish",
  ]) {
    assert.equal(shouldRenderContentFeedback({ pathname, contentPreviewMode: true }), false);
  }
});

// December 2026 design review (N6): on a phone the floating button covered the right edge of the lede
// until the first scroll. It now starts tucked and only comes out where it is not over the opening text.
const phone = { viewportHeight: 844, pageHeight: 12000 };

test("the floating feedback button starts tucked and stays tucked on the way down", async () => {
  const { FEEDBACK_STARTS_TUCKED, feedbackTuckedAfterScroll } = await import("../src/features/feedback/content-feedback-visibility.ts");
  assert.equal(FEEDBACK_STARTS_TUCKED, true);
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 0, y: 300, tucked: true }), true);
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 900, y: 1400, tucked: false }), true);
});

test("the floating feedback button comes out when the reader scrolls back up or reaches the end", async () => {
  const { feedbackTuckedAfterScroll } = await import("../src/features/feedback/content-feedback-visibility.ts");
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 1400, y: 1200, tucked: true }), false);
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 10900, y: 11100, tucked: true }), false);
});

test("the floating feedback button is tucked again over the opening screen and ignores jitter", async () => {
  const { feedbackTuckedAfterScroll } = await import("../src/features/feedback/content-feedback-visibility.ts");
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 500, y: 100, tucked: false }), true);
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 1400, y: 1394, tucked: true }), true);
  assert.equal(feedbackTuckedAfterScroll({ ...phone, previousY: 1400, y: 1406, tucked: false }), false);
});
