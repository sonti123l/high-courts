import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  FileStack,
  Hash,
  Loader2,
  MonitorPlay,
  RotateCw,
  ScrollText,
  SearchX,
  UserRound,
} from "lucide-react";

import { api, type CauseListEntry, type Court, type CourtCauseList } from "@/lib/api";
import { CauseListPanel, entryId } from "@/components/court/CauseListPanel";
import { ComingSoonSearch } from "@/components/court/ComingSoonSearch";
import { CourtFrame } from "@/components/court/CourtFrame";
import { DocumentViewer, causeListDocument, type OpenDocument } from "@/components/court/DocumentViewer";

export const Route = createFileRoute("/court/$id")({
  loader: async ({ params }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) throw notFound();
    try {
      return await api.court(id);
    } catch (e) {
      if (e instanceof Error && /not found/i.test(e.message)) throw notFound();
      throw e;
    }
  },
  component: CourtPage,
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <p>{error instanceof Error ? error.message : String(error)}</p>
      </div>
      <Link to="/" className="mt-4 inline-block text-sm underline">
        Back to the map
      </Link>
    </main>
  ),
  notFoundComponent: () => (
    <main className="mx-auto max-w-2xl px-6 py-16 text-sm">
      <p>Court not found.</p>
      <Link to="/" className="underline">
        Back to the map
      </Link>
    </main>
  ),
});

type Tab = "cause-list" | "display-board" | "roster";
type ListMode = "entire" | "case" | "advocate";

const LIST_MODES: { id: ListMode; label: string; icon: ReactNode; ready: boolean }[] = [
  { id: "entire", label: "Entire cause list", icon: <FileStack className="size-4" />, ready: true },
  { id: "case", label: "Case wise", icon: <Hash className="size-4" />, ready: false },
  { id: "advocate", label: "Advocate wise", icon: <UserRound className="size-4" />, ready: false },
];

function CourtPage() {
  const court = Route.useLoaderData();
  // Courts without an eCourts cause list open on their display board.
  const [tab, setTab] = useState<Tab>(court.hasCauseList ? "cause-list" : "display-board");

  const tabs: { id: Tab; label: string; icon: ReactNode; missing: boolean }[] = [
    { id: "cause-list", label: "Cause list", icon: <ScrollText className="size-4" />, missing: !court.hasCauseList },
    { id: "display-board", label: "Display board", icon: <MonitorPlay className="size-4" />, missing: !court.displayBoard },
    { id: "roster", label: "Roster", icon: <CalendarRange className="size-4" />, missing: !court.roster },
  ];

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="shrink-0 border-b bg-background">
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
            <h1 className="truncate text-lg font-semibold tracking-tight">{court.name}</h1>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              {court.hasCauseList
                ? `${court.benches.length} bench${court.benches.length === 1 ? "" : "es"} on eCourts`
                : "No eCourts cause list yet"}
              {court.missingEnvKeys.length > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <AlertTriangle className="size-3" /> {court.missingEnvKeys.length} URL(s) missing in automation/.env
                </span>
              )}
            </p>
          </div>
        </div>

        <nav role="tablist" aria-label="Section" className="mt-2 flex gap-1 overflow-x-auto px-4 sm:px-6">
          {tabs.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={
                  "relative inline-flex shrink-0 items-center gap-2 px-3 py-2.5 text-sm transition " +
                  (active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground")
                }
              >
                {t.icon}
                {t.label}
                {t.missing && <span className="rounded-full bg-muted px-1.5 py-px text-[10px] text-muted-foreground">Not found</span>}
                <span className={"absolute inset-x-2 -bottom-px h-0.5 rounded-full " + (active ? "bg-zinc-900" : "bg-transparent")} />
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex min-h-0 flex-1 flex-col bg-muted/40 p-3 sm:p-4">
        {tab === "cause-list" ? (
          court.hasCauseList ? (
            <CauseListTab court={court} />
          ) : (
            <Missing
              title="No eCourts cause list yet"
              text={`${court.name} isn’t on our eCourts list yet. Add its bench URLs to both .env files and to automation/src/data/high-courts.ts.`}
            />
          )
        ) : tab === "display-board" ? (
          court.displayBoard ? (
            <CourtFrame key={`${court.id}-board`} courtId={court.id} title="Display board" link={court.displayBoard} />
          ) : (
            <Missing title="No display board found" text={`${court.name} doesn’t publish a display board that we could find.`} />
          )
        ) : court.roster ? (
          <CourtFrame key={`${court.id}-roster`} courtId={court.id} title="Roster" link={court.roster} />
        ) : (
          <Missing title="No roster found" text={`${court.name} doesn’t publish a roster that we could find.`} />
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ Cause list */

/** YYYY-MM-DD in the browser's own time zone (for <input type="date">). */
function localIsoDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shiftDate(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return localIsoDate(new Date(y, m - 1, d + days));
}

const toApiDate = (iso: string) => iso.split("-").reverse().join("-");

function CauseListTab({ court }: { court: Court }) {
  const [mode, setMode] = useState<ListMode>("entire");
  const [date, setDate] = useState(() => localIsoDate());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CourtCauseList | null>(null);
  const [doc, setDoc] = useState<{ id: string; doc: OpenDocument } | null>(null);

  const retrieve = useCallback(
    async (isoDate: string) => {
      setLoading(true);
      setError(null);
      setDoc(null);
      try {
        setResult(await api.causeList(court.id, toApiDate(isoDate)));
      } catch (e) {
        setResult(null);
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [court.id]
  );

  // Load the lists for today as soon as the tab opens.
  useEffect(() => {
    if (court.benches.length > 0) retrieve(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [court.id]);

  const changeDate = (iso: string) => {
    if (!iso) return;
    setDate(iso);
    retrieve(iso);
  };

  const onView = useCallback(
    (entry: CauseListEntry, benchLabel: string) => setDoc({ id: entryId(entry), doc: causeListDocument(entry, benchLabel) }),
    []
  );
  const onClose = useCallback(() => setDoc(null), []);

  const showViewer = mode === "entire" && doc !== null;
  const columns = {
    "--cols": showViewer ? "minmax(0, 2fr) minmax(0, 3fr)" : "minmax(0, 1fr) minmax(0, 0fr)",
  } as CSSProperties;

  return (
    <>
      {/* Cause list type + date */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Cause list type" className="inline-flex rounded-xl border bg-background p-1 shadow-sm">
          {LIST_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={m.id === mode}
              onClick={() => setMode(m.id)}
              className={
                "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition " +
                (m.id === mode ? "bg-zinc-900 text-white shadow-sm" : "text-muted-foreground hover:text-foreground")
              }
            >
              {m.icon}
              {m.label}
              {m.id === "entire" && result && !loading && (
                <span className={"rounded-full px-1.5 py-px text-[11px] tabular-nums " + (m.id === mode ? "bg-white/15" : "bg-muted")}>
                  {result.total}
                </span>
              )}
              {!m.ready && (
                <span className="rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-medium text-amber-800">Soon</span>
              )}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center rounded-xl border bg-background shadow-sm">
            <button
              type="button"
              onClick={() => changeDate(shiftDate(date, -1))}
              disabled={loading}
              className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-40"
              aria-label="Previous day"
            >
              <ChevronLeft className="size-4" />
            </button>
            <input
              type="date"
              value={date}
              aria-label="Cause list date"
              onChange={(e) => changeDate(e.target.value)}
              className="bg-transparent py-1.5 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => changeDate(shiftDate(date, 1))}
              disabled={loading}
              className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-40"
              aria-label="Next day"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => changeDate(localIsoDate())}
            disabled={loading}
            className="hidden rounded-xl border bg-background px-3 py-2 text-sm text-muted-foreground shadow-sm transition hover:text-foreground disabled:opacity-40 sm:block"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => retrieve(date)}
            disabled={loading || court.benches.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60"
            aria-label="Refresh"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
            <span className="hidden sm:inline">{loading ? "Loading…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {mode === "entire" ? (
          <div
            style={columns}
            className="grid h-full grid-cols-1 gap-4 transition-[grid-template-columns] duration-500 ease-out lg:grid-cols-[var(--cols)]"
          >
            <div className="min-h-0 min-w-0">
              <CauseListPanel
                result={result}
                loading={loading}
                error={error}
                selected={doc?.id ?? null}
                compact={showViewer}
                onView={onView}
              />
            </div>
            <div
              className={
                showViewer
                  ? "fixed inset-0 z-50 bg-black/40 p-3 lg:static lg:z-auto lg:min-h-0 lg:bg-transparent lg:p-0"
                  : "hidden lg:block"
              }
            >
              {showViewer && <DocumentViewer key={doc.id} doc={doc.doc} onClose={onClose} />}
            </div>
          </div>
        ) : mode === "case" ? (
          <ComingSoonSearch
            title="Case wise cause list"
            description={`Find where a case is listed in ${court.name}'s cause list for the selected date.`}
            fields={[
              { label: "Case type", placeholder: "e.g. WP, CRL.A" },
              { label: "Case number", placeholder: "e.g. 1260" },
              { label: "Year", placeholder: "e.g. 2026" },
              { label: "Bench", placeholder: "All benches" },
            ]}
          />
        ) : (
          <ComingSoonSearch
            title="Advocate wise cause list"
            description={`Every case an advocate has in ${court.name}'s cause list for the selected date.`}
            fields={[
              { label: "Advocate name", placeholder: "e.g. SHARMA" },
              { label: "Advocate code", placeholder: "Enrolment / AOR code" },
            ]}
          />
        )}
      </div>
    </>
  );
}

function Missing({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border bg-background p-10 text-center shadow-sm">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
