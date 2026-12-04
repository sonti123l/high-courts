import type { CauseListEntry, CourtCauseList } from "@highcourts/shared";
import { ErrorNotice } from "@/components/ErrorNotice";
import { useBenchFilter } from "../hooks/useBenchFilter";
import { BenchSection } from "./BenchSection";
import { EmptyState } from "./EmptyState";
import { ListSkeleton } from "./ListSkeleton";
import { PanelToolbar } from "./PanelToolbar";

interface Props {
  result: CourtCauseList | null;
  loading: boolean;
  error: string | null;
  /** entryId() of the list open in the viewer. */
  selected: string | null;
  /** True while the viewer is open (the panel is narrower). */
  compact: boolean;
  onView: (entry: CauseListEntry, benchName: string) => void;
}

/** A court's entire cause list for one date: one collapsible section per bench. Scrolls inside itself. */
export function CauseListPanel({ result, loading, error, selected, compact, onView }: Props) {
  const filter = useBenchFilter(result);

  const body = () => {
    if (loading) return <ListSkeleton />;
    if (error) return <ErrorNotice message={error} className="m-4" />;
    if (!result) return null;
    if (result.total === 0 && filter.benches.every((b) => !b.error)) {
      return <EmptyState text={`No cause list was published for ${result.date}. Try another date.`} />;
    }
    if (filter.filtering && filter.shown === 0) return <EmptyState text={`Nothing matches “${filter.filter}”.`} />;
    return (
      <div className="divide-y">
        {filter.benches.map((b) => (
          <BenchSection
            key={b.bench.id}
            bench={b}
            open={filter.isOpen(b.bench.id, b.entries.length)}
            onToggle={() => filter.toggle(b.bench.id)}
            selected={selected}
            compact={compact}
            onView={onView}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-background shadow-sm">
      <PanelToolbar result={result} loading={loading} compact={compact} filter={filter} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{body()}</div>
    </div>
  );
}
