import type { BenchCauseList, CauseListEntry } from "@highcourts/shared";
import { entryId } from "../lib/entry-id";
import { BenchHeader } from "./BenchHeader";
import { CourtSiteNotice } from "./CourtSiteNotice";
import { EntryRow } from "./EntryRow";
import { StaleNotice } from "./StaleNotice";
import { UpdatedAt } from "./UpdatedAt";

interface Props {
  bench: BenchCauseList;
  open: boolean;
  onToggle: () => void;
  /** entryId() of the list open in the viewer. */
  selected: string | null;
  compact: boolean;
  onView: (entry: CauseListEntry, benchName: string) => void;
}

/** One bench: its header and, when open, its lists. */
export function BenchSection({ bench, open, onToggle, selected, compact, onView }: Props) {
  const viewing = bench.entries.some((e) => entryId(e) === selected);
  return (
    <section>
      <BenchHeader bench={bench} open={open} viewing={viewing} onToggle={onToggle} />
      {/* Height animates between 0 and auto via a 0fr → 1fr grid row. */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          {bench.stale && bench.fetchedAt && (
            <StaleNotice
              fetchedAt={bench.fetchedAt}
              source={bench.bench.source === "ecourts" ? "eCourts" : "The court's website"}
            />
          )}
          {bench.fromCourtSite && (
            <CourtSiteNotice link={bench.bench.source === "ecourts" ? bench.bench.backupLink : undefined} />
          )}
          {bench.error ? (
            <p className="px-11 pb-4 text-destructive text-sm">{bench.error}</p>
          ) : bench.entries.length === 0 ? (
            <p className="px-11 pb-4 text-muted-foreground text-sm">No cause list for this date.</p>
          ) : (
            <ul className="space-y-1 px-2 pb-3">
              {bench.entries.map((entry) => (
                <EntryRow
                  key={entryId(entry)}
                  entry={entry}
                  active={entryId(entry) === selected}
                  compact={compact}
                  onView={() => onView(entry, bench.bench.name)}
                />
              ))}
            </ul>
          )}
          {!bench.stale && !bench.error && bench.fetchedAt && <UpdatedAt fetchedAt={bench.fetchedAt} />}
        </div>
      </div>
    </section>
  );
}
