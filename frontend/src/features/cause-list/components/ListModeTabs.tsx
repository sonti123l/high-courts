import { FileStack, Hash, UserRound } from "lucide-react";
import { LIST_MODES, type ListMode } from "../lib/list-modes";

const ICONS: Record<ListMode, typeof FileStack> = { entire: FileStack, case: Hash, advocate: UserRound };

interface Props {
  mode: ListMode;
  onChange: (mode: ListMode) => void;
  /** Number of lists, shown on the "Entire cause list" tab once loaded. */
  total: number | null;
}

/** Entire / case wise / advocate wise. */
export function ListModeTabs({ mode, onChange, total }: Props) {
  return (
    <div
      role="tablist"
      aria-label="Cause list type"
      className="inline-flex rounded-xl border bg-background p-1 shadow-sm"
    >
      {LIST_MODES.map((m) => {
        const Icon = ICONS[m.id];
        const active = m.id === mode;
        return (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(m.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition ${active ? "bg-zinc-900 text-white shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="size-4" />
            {m.label}
            {m.id === "entire" && total !== null && (
              <span
                className={`rounded-full px-1.5 py-px text-[11px] tabular-nums ${active ? "bg-white/15" : "bg-muted"}`}
              >
                {total}
              </span>
            )}
            {!m.ready && (
              <span className="rounded-full bg-amber-100 px-1.5 py-px font-medium text-[10px] text-amber-800">
                Soon
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
