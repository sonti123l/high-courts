import CauseList from "@/components/causelist/CauseList";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@/lib/api";

export const Route = createFileRoute("/")({
  loader: () => api.courts(),
  component: RouteComponent,
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-2xl px-6 py-10 text-sm text-destructive">{error instanceof Error ? error.message : String(error)}</main>
  ),
});

function RouteComponent() {
  return (
    <div>
      <CauseList courts={Route.useLoaderData()} />
    </div>
  );
}
