import type { CauseListEntry } from "@highcourts/shared";
import { Eye, FileText } from "lucide-react";

interface Props {
  entry: CauseListEntry;
  /** This list is open in the viewer. */
  active: boolean;
  /** The panel is narrow (viewer open): one line per row. */
  compact: boolean;
  onView: () => void;
}

/** One published list: Sr no, judges, list type, and a View button. */
export function EntryRow({ entry, active, compact, onView }: Props) {
  return (
    <li>
      <button
        type="button"
        onClick={onView}
        aria-current={active ? "true" : undefined}
        className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${active ? "bg-zinc-900 text-white shadow-md" : "hover:bg-muted"}`}
      >
        <span
          className={`flex size-7 shrink-0 items-center justify-center rounded-lg font-medium text-xs tabular-nums ${active ? "bg-white/15" : "bg-muted text-muted-foreground group-hover:bg-background"}`}
        >
          {entry.srNo}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-sm leading-snug ${compact ? "line-clamp-1" : "line-clamp-2"}`}
            title={entry.bench}
          >
            {entry.bench}
          </span>
          <span className={`mt-0.5 block truncate text-xs ${active ? "text-white/70" : "text-muted-foreground"}`}>
            {entry.listType}
          </span>
        </span>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium text-xs transition ${active ? "bg-white text-zinc-900" : "border bg-background group-hover:border-foreground/30"}`}
        >
          {active ? <Eye className="size-3.5" /> : <FileText className="size-3.5" />}
          {active ? "Viewing" : "View"}
        </span>
      </button>
    </li>
  );
}
