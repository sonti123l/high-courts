import type { Court } from "@highcourts/shared";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft } from "lucide-react";

const benchCount = (n: number) => `${n} bench${n === 1 ? "" : "es"} on eCourts`;

/** Back button, court name, and a one-line status of its eCourts benches. */
export function CourtHeader({ court }: { court: Court }) {
  return (
    <div className="flex items-center gap-4 px-4 pt-3 sm:px-6">
      <Link
        to="/"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label="Back to the map"
        title="Back to the map"
      >
        <ArrowLeft className="size-4" />
      </Link>
      <div className="min-w-0">
        <h1 className="truncate font-semibold text-lg tracking-tight">{court.name}</h1>
        <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground text-xs">
          {court.hasCauseList ? benchCount(court.benches.length) : "No eCourts cause list yet"}
          {court.invalidBenches.length > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <AlertTriangle className="size-3" /> Invalid eCourts URL: {court.invalidBenches.join(", ")}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
