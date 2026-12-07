export type ContentFeedbackVisibility = Readonly<{
  pathname: string;
  contentPreviewMode: boolean;
}>;

function isAdminPreviewPath(pathname: string) {
  return pathname === "/admin/preview" || pathname.startsWith("/admin/preview/");
}

export function shouldRenderContentFeedback({
  pathname,
  contentPreviewMode,
}: ContentFeedbackVisibility) {
  if (!pathname.startsWith("/admin")) return true;
  return contentPreviewMode && isAdminPreviewPath(pathname);
}

/** On phones the floating button is tucked away when the page opens, so it never sits on the lede. */
export const FEEDBACK_STARTS_TUCKED = true;

const OPENING_SCREEN = 240;
const END_OF_PAGE = 160;
const JITTER = 12;

export type FeedbackScroll = Readonly<{
  previousY: number;
  y: number;
  viewportHeight: number;
  pageHeight: number;
  tucked: boolean;
}>;

/**
 * Whether the floating feedback button is tucked after a scroll (the tucked state only hides it on phones).
 * It comes out at the end of the page and when the reader scrolls back up inside the lesson; it is tucked
 * on the way down and over the opening screen, where the title and lede are.
 */
export function feedbackTuckedAfterScroll({ previousY, y, viewportHeight, pageHeight, tucked }: FeedbackScroll) {
  if (y + viewportHeight >= pageHeight - END_OF_PAGE) return false;
  if (y <= OPENING_SCREEN) return true;
  if (Math.abs(y - previousY) < JITTER) return tucked;
  return y > previousY;
}
