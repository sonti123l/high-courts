import { Link } from "@tanstack/react-router";
import { ChevronRight, Landmark } from "lucide-react";

import type { Court } from "@/lib/api";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function CauseList({ courts }: { courts: Court[] }) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="mb-1 text-2xl font-semibold">High Court Cause Lists</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        Pick a court to see its entire cause list for a date.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courts.map((court) => {
          const benches = court.benches.length;
          return (
            <Link
              key={court.id}
              to="/court/$id"
              params={{ id: String(court.id) }}
              className="group rounded-4xl focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Card size="sm" className="h-full transition hover:-translate-y-0.5 hover:shadow-lg">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-full bg-muted">
                      <Landmark className="size-4" />
                    </span>
                    <CardTitle className="capitalize">{court.name}</CardTitle>
                    <ChevronRight className="ml-auto size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
                  </div>
                  <CardDescription>
                    {benches} bench{benches === 1 ? "" : "es"} · eCourts
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
