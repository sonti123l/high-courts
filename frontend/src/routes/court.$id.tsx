import { createFileRoute, notFound } from "@tanstack/react-router";
import { PageMessage } from "@/components/PageMessage";
import { CourtPage } from "@/features/court-page/CourtPage";
import { parseCourtSearch } from "@/features/court-page/court-search";
import { courtsApi } from "@/features/courts/api";

/** /court/:id — one High Court. `?tab=` and the case being looked up live in the URL (see court-search.ts). */
export const Route = createFileRoute("/court/$id")({
  validateSearch: parseCourtSearch,
  loader: async ({ params }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) throw notFound();
    try {
      return await courtsApi.get(id);
    } catch (error) {
      if (error instanceof Error && /not found/i.test(error.message)) throw notFound();
      throw error;
    }
  },
  component: CourtRoute,
  errorComponent: ({ error }) => <PageMessage error={error} />,
  notFoundComponent: () => <PageMessage text="Court not found." />,
});

function CourtRoute() {
  const navigate = Route.useNavigate();
  const court = Route.useLoaderData();
  return (
    <CourtPage
      // A different court starts fresh: its own tabs, nothing kept from the last one.
      key={court.id}
      court={court}
      search={Route.useSearch()}
      onSearchChange={(search, { replace }) => navigate({ search, replace })}
    />
  );
}
