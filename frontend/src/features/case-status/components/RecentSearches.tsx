import { History, X } from "lucide-react";
import { type CaseQuery, sameQuery } from "../api";
import type { RecentSearch } from "../hooks/useRecentSearches";

interface Props {
  items: RecentSearch[];
  /** The case on screen, highlighted among the chips. */
  current: CaseQuery | null;
  onPick: (query: CaseQuery) => void;
  onRemove: (query: CaseQuery) => void;
}

/** One-click repeats of the court's recent lookups. */
export function RecentSearches({ items, current, onPick, onRemove }: Props) {
  if (items.length === 0) return null;
  return (
    <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
      <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground text-xs">
        <History className="size-3.5" /> Recent
      </span>
      {items.map((item) => {
        const active = current !== null && sameQuery(item.query, current);
        return (
          <span
            key={`${item.query.benchId}-${item.caseNumber}`}
            className={`group inline-flex shrink-0 items-center rounded-full border text-xs transition ${active ? "border-zinc-900 bg-zinc-900 text-white" : "bg-background hover:bg-muted"}`}
          >
            <button
              type="button"
              onClick={() => onPick(item.query)}
              title={item.title}
              className="max-w-72 truncate py-1 pr-1 pl-3"
            >
              <span className="font-medium">{item.caseNumber}</span>
              <span className={active ? "text-white/70" : "text-muted-foreground"}> · {item.title}</span>
            </button>
            <button
              type="button"
              onClick={() => onRemove(item.query)}
              aria-label={`Remove ${item.caseNumber} from recent`}
              className={`mr-1 rounded-full p-0.5 transition ${active ? "hover:bg-white/20" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
            >
              <X className="size-3" />
            </button>
          </span>
        );
      })}
    </div>
  );
}
