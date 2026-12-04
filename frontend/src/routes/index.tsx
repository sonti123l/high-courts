import { createFileRoute } from "@tanstack/react-router";
import { PageMessage } from "@/components/PageMessage";
import { courtsApi } from "@/features/courts/api";
import { CourtDirectoryPage } from "@/features/courts/CourtDirectoryPage";

/** / — the map and list of High Courts. */
export const Route = createFileRoute("/")({
  loader: () => courtsApi.list(),
  component: () => <CourtDirectoryPage courts={Route.useLoaderData()} />,
  errorComponent: ({ error }) => <PageMessage error={error} />,
});
