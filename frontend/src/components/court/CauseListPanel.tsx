import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Eye,
  FileText,
  Inbox,
  Search,
} from "lucide-react";

import type { BenchCauseList, CauseListEntry, CourtCauseList } from "@/lib/api";

/** eCourts sometimes lists the same file twice in a bench, so Sr no + file identifies a row. */
export const entryId = (e: CauseListEntry) => `${e.srNo}|${e.pdfPath}`;

interface Props {
  result: CourtCauseList | null;
  loading: boolean;
  error: string | null;
  /** entryId() of the list open in the viewer. */
  selected: string | null;
  /** True while the viewer is open (the panel is narrower). */
  compact: boolean;
  onView: (entry: CauseListEntry, benchLabel: string) => void;
}

/**
 * The entire cause list of a court for one date: one collapsible section per bench.
 * Fills its parent's height and scrolls inside itself.
 */
export function CauseListPanel({ result, loading, error, selected, compact, onView }: Props) {
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());

  // New result: open the first bench that has lists, keep the rest closed.
  useEffect(() => {
    setFilter("");
    const first = result?.benches.find((b) => b.entries.length > 0);
    setOpen(new Set(first ? [first.bench.link] : []));
  }, [result]);

  const q = filter.trim().toLowerCase();
  const benches = useMemo(() => {
    if (!result) return [];
    if (!q) return result.benches;
    return result.benches.map((b) => ({
      ...b,
      // A match on the bench name keeps all of its lists.
      entries: b.bench.label.toLowerCase().includes(q)
        ? b.entries
        : b.entries.filter((e) => `${e.bench} ${e.listType} ${e.srNo}`.toLowerCase().includes(q)),
    }));
  }, [result, q]);

  const shown = benches.reduce((n, b) => n + b.entries.length, 0);
  const allOpen = benches.length > 0 && benches.every((b) => open.has(b.bench.link));

  const toggle = (link: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(link)) next.delete(link);
      else next.add(link);
      return next;
    });

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-background shadow-sm">
      {/* Toolbar: count, filter, expand / collapse all */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-3">
        <p className="mr-auto text-sm text-muted-foreground">
          {loading ? (
            "Loading cause lists…"
          ) : result ? (
            <>
              <span className="font-semibold text-foreground">{q ? shown : result.total}</span>
              {q ? ` of ${result.total}` : ""} list{result.total === 1 ? "" : "s"} · {result.date}
            </>
          ) : (
            "Entire cause list"
          )}
        </p>
        {result && result.total > 0 && (
          <>
            <div className={"relative " + (compact ? "w-full xl:w-56" : "w-full sm:w-64")}>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by judge, list type or bench"
                aria-label="Filter cause lists"
                className="w-full rounded-lg border bg-muted/40 py-1.5 pr-3 pl-8 text-sm outline-none transition focus:bg-background focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            {benches.length > 1 && (
              <button
                type="button"
                onClick={() => setOpen(allOpen ? new Set() : new Set(benches.map((b) => b.bench.link)))}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                {allOpen ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            )}
          </>
        )}
      </div>

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {loading ? (
          <ListSkeleton />
        ) : error ? (
          <div className="m-4 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>{error}</p>
          </div>
        ) : !result ? null : result.total === 0 && benches.every((b) => !b.error) ? (
          <EmptyState text={`No cause list was published for ${result.date}. Try another date.`} />
        ) : q && shown === 0 ? (
          <EmptyState text={`Nothing matches “${filter}”.`} />
        ) : (
          <div className="divide-y">
            {benches.map((b) => (
              <BenchSection
                key={b.bench.link}
                bench={b}
                // While filtering, open every bench that has a match.
                open={q ? b.entries.length > 0 : open.has(b.bench.link)}
                onToggle={() => toggle(b.bench.link)}
                selected={selected}
                compact={compact}
                onView={onView}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BenchSection({
  bench,
  open,
  onToggle,
  selected,
  compact,
  onView,
}: {
  bench: BenchCauseList;
  open: boolean;
  onToggle: () => void;
  selected: string | null;
  compact: boolean;
  onView: Props["onView"];
}) {
  const count = bench.entries.length;
  const [place, code] = bench.bench.label.split(" · ");
  const hasViewing = bench.entries.some((e) => entryId(e) === selected);

  return (
    <section>
      {/* The whole row toggles the bench; the link icon opens the bench's eCourts page. */}
      <div
        onClick={onToggle}
        className="sticky top-0 z-10 flex cursor-pointer items-center gap-2 border-b border-transparent bg-background px-4 py-3 transition hover:bg-muted"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          aria-expanded={open}
          className="flex min-w-0 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown
            className={"size-4 shrink-0 text-muted-foreground transition-transform duration-200 " + (open ? "" : "-rotate-90")}
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{place}</span>
            {code && <span className="block text-xs text-muted-foreground">{code}</span>}
          </span>
        </button>
        <a
          href={bench.bench.link}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          title="Open this bench's cause-list page on eCourts"
          aria-label={`Open ${bench.bench.label} on eCourts`}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-foreground"
        >
          <ExternalLink className="size-3.5" />
        </a>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {hasViewing && !open && <span className="size-2 rounded-full bg-zinc-900" title="Viewing a list from this bench" />}
          <span
            className={
              "rounded-full px-2 py-0.5 text-xs " +
              (bench.error
                ? "bg-destructive/10 text-destructive"
                : count
                  ? "bg-zinc-900 text-white"
                  : "bg-muted text-muted-foreground")
            }
          >
            {bench.error ? "error" : `${count} list${count === 1 ? "" : "s"}`}
          </span>
        </span>
      </div>

      {/* Height animates between 0 and auto via a 0fr → 1fr grid row. */}
      <div className={"grid transition-[grid-template-rows] duration-300 ease-out " + (open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="overflow-hidden">
          {bench.error ? (
            <p className="px-11 pb-4 text-sm text-destructive">{bench.error}</p>
          ) : count === 0 ? (
            <p className="px-11 pb-4 text-sm text-muted-foreground">No cause list for this date.</p>
          ) : (
            <ul className="space-y-1 px-2 pb-3">
              {bench.entries.map((e) => (
                <EntryRow key={entryId(e)} entry={e} active={entryId(e) === selected} compact={compact} onView={() => onView(e, bench.bench.label)} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function EntryRow({ entry, active, compact, onView }: { entry: CauseListEntry; active: boolean; compact: boolean; onView: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onView}
        aria-current={active ? "true" : undefined}
        className={
          "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition " +
          (active ? "bg-zinc-900 text-white shadow-md" : "hover:bg-muted")
        }
      >
        <span
          className={
            "flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-medium tabular-nums " +
            (active ? "bg-white/15" : "bg-muted text-muted-foreground group-hover:bg-background")
          }
        >
          {entry.srNo}
        </span>
        <span className="min-w-0 flex-1">
          <span className={"block text-sm leading-snug " + (compact ? "line-clamp-1" : "line-clamp-2")} title={entry.bench}>
            {entry.bench}
          </span>
          <span className={"mt-0.5 block truncate text-xs " + (active ? "text-white/70" : "text-muted-foreground")}>
            {entry.listType}
          </span>
        </span>
        <span
          className={
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition " +
            (active ? "bg-white text-zinc-900" : "border bg-background group-hover:border-foreground/30")
          }
        >
          {active ? <Eye className="size-3.5" /> : <FileText className="size-3.5" />}
          {active ? "Viewing" : "View"}
        </span>
      </button>
    </li>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-sm text-muted-foreground">
      <Inbox className="size-8 text-muted-foreground/60" />
      <p>{text}</p>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y" role="status" aria-label="Loading cause lists">
      {[0, 1].map((s) => (
        <div key={s} className="px-2 pb-3">
          <div className="flex items-center gap-3 px-2 py-3">
            <div className="size-4 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
            <div className="ml-auto h-5 w-14 animate-pulse rounded-full bg-muted" />
          </div>
          {Array.from({ length: s === 0 ? 6 : 2 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <div className="size-7 animate-pulse rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${50 + ((i * 29) % 40)}%` }} />
                <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-6 w-14 animate-pulse rounded-lg bg-muted" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
