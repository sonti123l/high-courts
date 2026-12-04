import { ChevronLeft, ChevronRight, Loader2, RotateCw } from "lucide-react";
import { localIsoDate, shiftDate } from "../lib/dates";

interface Props {
  /** YYYY-MM-DD */
  date: string;
  loading: boolean;
  onChange: (isoDate: string) => void;
  onRefresh: () => void;
}

const stepButton = "p-2 text-muted-foreground hover:text-foreground disabled:opacity-40";

/** ‹ date › · Today · Refresh */
export function DateNavigator({ date, loading, onChange, onRefresh }: Props) {
  return (
    <div className="ml-auto flex items-center gap-2">
      <div className="flex items-center rounded-xl border bg-background shadow-sm">
        <button
          type="button"
          onClick={() => onChange(shiftDate(date, -1))}
          disabled={loading}
          className={stepButton}
          aria-label="Previous day"
        >
          <ChevronLeft className="size-4" />
        </button>
        <input
          type="date"
          value={date}
          aria-label="Cause list date"
          onChange={(e) => onChange(e.target.value)}
          className="bg-transparent py-1.5 text-sm outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(shiftDate(date, 1))}
          disabled={loading}
          className={stepButton}
          aria-label="Next day"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onChange(localIsoDate())}
        disabled={loading}
        className="hidden rounded-xl border bg-background px-3 py-2 text-muted-foreground text-sm shadow-sm transition hover:text-foreground disabled:opacity-40 sm:block"
      >
        Today
      </button>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3.5 py-2 font-medium text-sm text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60"
        aria-label="Refresh"
      >
        {loading ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
        <span className="hidden sm:inline">{loading ? "Loading…" : "Refresh"}</span>
      </button>
    </div>
  );
}
