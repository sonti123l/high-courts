import CauseList from "@/components/causelist/CauseList";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <CauseList />
    </div>
  );
}
