import { createFileRoute } from "@tanstack/react-router";
import { AdminFactLedger } from "../components/AdminFactLedger";
import { getFactLedger } from "../features/facts/facts.functions";

export const Route = createFileRoute("/admin_/facts")({
  loader: () => getFactLedger(),
  head: () => ({ meta: [{ title: "주장 장부 · Rootorial" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminFactsRoute,
});

function AdminFactsRoute() {
  return <AdminFactLedger initialData={Route.useLoaderData()} />;
}
