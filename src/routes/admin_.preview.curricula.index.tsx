import { createFileRoute, notFound } from "@tanstack/react-router";
import { LocalContentPreviewCatalog } from "../components/LocalContentPreviewCatalog";
import { getPublicationPreviewCatalog } from "../features/publication/publication.functions";

export const Route = createFileRoute("/admin_/preview/curricula/")({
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
