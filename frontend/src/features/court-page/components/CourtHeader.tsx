import type { Court } from "@highcourts/shared";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft } from "lucide-react";

/** "2 benches on eCourts", "Cause lists from the court's website", or both kinds counted. */
function benchSummary({ benches }: Court): string {
  const ecourts = benches.filter((b) => b.source === "ecourts").length;
  const site = benches.length - ecourts;
  const plural = (n: number) => `${n} bench${n === 1 ? "" : "es"}`;
  if (!site) return `${plural(ecourts)} on eCourts`;
  if (!ecourts) return site === 1 ? "Cause lists from the court's website" : `${plural(site)} from the court's website`;
  return `${plural(ecourts)} on eCourts, ${plural(site)} from the court's website`;
}

/** Back button, court name, and a one-line status of where its cause lists come from. */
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
          {court.hasCauseList ? benchSummary(court) : "No cause list yet"}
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
