import { createFileRoute, notFound } from "@tanstack/react-router";
import { LocalContentPreviewCatalog } from "../components/LocalContentPreviewCatalog";
import { getPublicationPreviewCatalog } from "../features/publication/publication.functions";

export const Route = createFileRoute("/admin_/preview/curricula/")({
  // An immediate native link can cancel a lazy route import in WebKit.
  // Keep the list available during hydration so the router won't reload it.
  codeSplitGroupings: [],
  loader: async () => {
    const catalog = await getPublicationPreviewCatalog();
    if (!catalog) throw notFound();
    return catalog;
  },
  head: () => ({
    meta: [
      { title: "전체 커리큘럼 미리보기 · Rootorial" },
      { name: "description", content: "Rootorial 전체 커리큘럼 미리보기" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LocalContentPreviewRoute,
});

function LocalContentPreviewRoute() {
  return <LocalContentPreviewCatalog catalog={Route.useLoaderData()} />;
}
