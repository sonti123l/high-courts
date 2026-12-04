import { createFileRoute, notFound } from "@tanstack/react-router";
import { PageMessage } from "@/components/PageMessage";
import { CourtPage } from "@/features/court-page/CourtPage";
import { courtsApi } from "@/features/courts/api";

/** /court/:id — one High Court. */
export const Route = createFileRoute("/court/$id")({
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
  component: () => <CourtPage court={Route.useLoaderData()} />,
  errorComponent: ({ error }) => <PageMessage error={error} />,
  notFoundComponent: () => <PageMessage text="Court not found." />,
});
