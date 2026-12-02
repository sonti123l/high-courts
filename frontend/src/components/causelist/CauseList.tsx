import { Link } from "@tanstack/react-router";
import { ChevronRight, Landmark } from "lucide-react";

import { SEARCH_KIND_LABELS, selectors } from "@/helpers/constants/selectors";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function CauseList() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="mb-1 text-2xl font-semibold">High Court Cause Lists</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        Pick a court to search its cause list.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {selectors.map((court) => (
          <Link
            key={court.id}
            to="/court/$id"
            params={{ id: String(court.id) }}
            className="group rounded-4xl focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Card
              size="sm"
              className="h-full transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-muted">
                    <Landmark className="size-4" />
                  </span>
                  <CardTitle className="capitalize">
                    {court.court_name}
                  </CardTitle>
                  <ChevronRight className="ml-auto size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
                </div>
                <CardDescription className="truncate">
                  {new URL(court.court_cause_list_link).hostname}
                </CardDescription>
                <div className="mt-2 flex flex-wrap gap-1">
                  {court.searches.map((s) => (
                    <span
                      key={s.kind}
                      className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                      title={s.steps.some((st) => st.action === "captcha") ? "Has a CAPTCHA" : undefined}
                    >
                      {SEARCH_KIND_LABELS[s.kind]}
                      {s.steps.some((st) => st.action === "captcha") && " 🔒"}
                    </span>
                  ))}
                </div>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
