import type { Court } from "@highcourts/shared";
import { Search } from "lucide-react";
import { useState } from "react";
import { isSupremeCourt } from "../supreme-court";
import { useCourtFilter } from "../useCourtFilter";
import { CourtListItem } from "./CourtListItem";

interface Props {
  courts: Court[];
  hoveredId: number | null;
  onHover: (id: number | null) => void;
}

/** Side panel on the home page: counts, a search box, and every court. */
export function CourtList({ courts, hoveredId, onHover }: Props) {
  const [query, setQuery] = useState("");
  const list = useCourtFilter(courts, query);
  const highCourts = courts.filter((c) => !isSupremeCourt(c));
  const count = (has: (c: Court) => boolean) => highCourts.filter(has).length;

  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col border-t bg-background lg:w-[400px] lg:border-t-0 lg:border-l">
      <div className="shrink-0 space-y-3 border-b p-4">
        <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
          <span className="rounded-full bg-muted px-2 py-0.5">{highCourts.length} High Courts</span>
          <span className="rounded-full bg-muted px-2 py-0.5">{count((c) => c.hasCauseList)} cause lists</span>
          <span className="rounded-full bg-muted px-2 py-0.5">{count((c) => !!c.displayBoard)} display boards</span>
          <span className="rounded-full bg-muted px-2 py-0.5">{count((c) => !!c.roster)} rosters</span>
        </div>
        <div className="relative">
          <Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a court or state"
            aria-label="Search courts"
            className="w-full rounded-xl border bg-muted/40 py-2 pr-3 pl-9 text-sm outline-none transition focus:bg-background focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {list.length === 0 && (
          <li className="p-6 text-center text-muted-foreground text-sm">No court matches “{query}”.</li>
        )}
        {list.map((item) => (
          <CourtListItem key={item.court.id} {...item} highlighted={hoveredId === item.court.id} onHover={onHover} />
        ))}
      </ul>
    </aside>
  );
}
