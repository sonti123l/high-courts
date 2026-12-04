import type { CourtCauseList } from "@highcourts/shared";
import { ChevronsDownUp, ChevronsUpDown, Search } from "lucide-react";
import type { useBenchFilter } from "../hooks/useBenchFilter";

interface Props {
  result: CourtCauseList | null;
  loading: boolean;
  compact: boolean;
  filter: ReturnType<typeof useBenchFilter>;
}

function Summary({ result, loading, filter }: Omit<Props, "compact">) {
  if (loading) return <>Loading cause lists…</>;
  if (!result) return <>Entire cause list</>;
  return (
    <>
      <span className="font-semibold text-foreground">{filter.filtering ? filter.shown : result.total}</span>
      {filter.filtering ? ` of ${result.total}` : ""} list{result.total === 1 ? "" : "s"} · {result.date}
    </>
  );
}

/** Count, filter box and expand / collapse all. */
export function PanelToolbar({ result, loading, compact, filter }: Props) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-3">
      <p className="mr-auto text-muted-foreground text-sm">
        <Summary result={result} loading={loading} filter={filter} />
      </p>
      {result && result.total > 0 && (
        <>
          <div className={`relative ${compact ? "w-full xl:w-56" : "w-full sm:w-64"}`}>
            <Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-3.5 text-muted-foreground" />
            <input
              type="search"
              value={filter.filter}
              onChange={(e) => filter.setFilter(e.target.value)}
              placeholder="Filter by judge, list type or bench"
              aria-label="Filter cause lists"
              className="w-full rounded-lg border bg-muted/40 py-1.5 pr-3 pl-8 text-sm outline-none transition focus:bg-background focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          {filter.benches.length > 1 && (
            <button
              type="button"
              onClick={filter.toggleAll}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-muted-foreground text-xs transition hover:bg-muted hover:text-foreground"
            >
              {filter.allOpen ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}
              {filter.allOpen ? "Collapse all" : "Expand all"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
