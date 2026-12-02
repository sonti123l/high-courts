import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Loader2 } from "lucide-react";

import { SEARCH_KIND_LABELS, selectors, type CourtSearch } from "@/helpers/constants/selectors";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  fetchCauseList,
  type FetchCauseListInput,
} from "@/server/causeList";

export const Route = createFileRoute("/court/$id")({
  loader: ({ params }) => {
    const court = selectors.find((c) => c.id === Number(params.id));
    if (!court) throw notFound();
    return court;
  },
  component: CourtPage,
  notFoundComponent: () => (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <p>Court not found.</p>
      <Link to="/" className="underline">
        Back to courts
      </Link>
    </main>
  ),
});

type Result = Awaited<ReturnType<typeof fetchCauseList>>;

function CourtPage() {
  const court = Route.useLoaderData();
  const [kind, setKind] = useState(court.searches[0].kind);
  const search = court.searches.find((s) => s.kind === kind) ?? court.searches[0];

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  // One set of values per search, so switching tabs keeps what was typed.
  const [values, setValues] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(
      court.searches.map((s) => [s.kind, Object.fromEntries(s.fields.map((f) => [f.input, f.default ?? ""]))])
    )
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function handleRetrieve() {
    setLoading(true);
    setError(null);
    setResult(null);

    const [y, m, d] = date.split("-");
    const data: FetchCauseListInput = { id: court.id, kind: search.kind, date: `${d}-${m}-${y}` };
    for (const f of search.fields) {
      const value = values[search.kind]?.[f.input]?.trim();
      if (value) data[f.input] = value;
    }

    try {
      setResult(await fetchCauseList({ data }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All courts
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg capitalize">{court.court_name}</CardTitle>
          <CardDescription>
            <a
              href={court.court_cause_list_link}
              target="_blank"
              rel="noreferrer"
              className="break-all underline"
            >
              {court.court_cause_list_link}
            </a>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {court.notes && <p className="text-sm text-muted-foreground">{court.notes}</p>}

          <div role="tablist" className="flex flex-wrap gap-2">
            {court.searches.map((s) => (
              <button
                key={s.kind}
                type="button"
                role="tab"
                aria-selected={s.kind === search.kind}
                onClick={() => {
                  setKind(s.kind);
                  setResult(null);
                  setError(null);
                }}
                className={
                  "rounded-full px-4 py-1.5 text-sm transition " +
                  (s.kind === search.kind
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground")
                }
              >
                {SEARCH_KIND_LABELS[s.kind]}
              </button>
            ))}
          </div>

          <SearchInfo search={search} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Cause list date">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </Field>
            {search.fields.map((f) => (
              <Field key={f.input} label={f.label + (f.required ? " *" : "")}>
                <input
                  type="text"
                  value={values[search.kind]?.[f.input] ?? ""}
                  placeholder={f.placeholder}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [search.kind]: { ...v[search.kind], [f.input]: e.target.value } }))
                  }
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
        </CardContent>

        <CardFooter>
          <button
            type="button"
            onClick={handleRetrieve}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? "Retrieving…" : `Retrieve ${SEARCH_KIND_LABELS[search.kind].toLowerCase()}`}
          </button>
        </CardFooter>
      </Card>

      {loading && search.steps.some((s) => s.action === "captcha" && s.mode === "manual") && (
        <p className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          A browser window has opened on the court's site. Type the CAPTCHA shown there; the search
          continues automatically (waits up to 3 minutes).
        </p>
      )}

      {error && (
        <p className="mt-6 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </p>
      )}

      {result && <Results result={result} />}
    </main>
  );
}

function SearchInfo({ search }: { search: CourtSearch }) {
  const captcha = search.steps.find((s) => s.action === "captcha");
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-muted px-4 py-3 text-sm">
      <dt className="text-muted-foreground">On the site</dt>
      <dd>
        {search.label}
        {!search.verified && (
          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
            selectors unverified
          </span>
        )}
      </dd>
      <dt className="text-muted-foreground">CAPTCHA</dt>
      <dd>
        {!captcha
          ? "No"
          : captcha.mode === "ocr"
            ? "Yes (read by the project's OCR)"
            : "Yes (you type it in the browser window that opens)"}
      </dd>
      {search.notes && (
        <>
          <dt className="text-muted-foreground">Note</dt>
          <dd>{search.notes}</dd>
        </>
      )}
    </dl>
  );
}

function Results({ result }: { result: Result }) {
  const rows = result.tables.reduce((n, t) => n + t.length, 0);
  const empty = result.tables.length === 0 && result.links.length === 0;

  return (
    <section className="mt-8 space-y-6">
      <p className="text-sm text-muted-foreground">
        {result.links.length > 0 && `${result.links.length} document(s) · `}
        {result.tables.length > 0 && `${rows} row(s) in ${result.tables.length} table(s) · `}
        {result.pages > 1 && `${result.pages} result pages · `}
        {result.search} · 
        from{" "}
        <a href={result.url} target="_blank" rel="noreferrer" className="break-all underline">
          {result.url}
        </a>
      </p>

      {result.links.length > 0 && (
        <div className="overflow-hidden rounded-2xl ring-1 ring-foreground/10">
          <h2 className="bg-muted px-4 py-2 text-sm font-medium">Documents</h2>
          <ul className="divide-y text-sm">
            {result.links.map((l) => (
              <li key={l.href} className="flex items-start justify-between gap-4 px-4 py-2">
                <span>{l.context || l.text || new URL(l.href).pathname.split("/").pop()}</span>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-medium text-primary underline"
                >
                  {/\.pdf($|\?)/i.test(l.href) ? "Open PDF" : l.text || "Open"}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {empty && (
        <pre className="max-h-[32rem] overflow-auto rounded-2xl bg-muted p-4 text-xs whitespace-pre-wrap">
          {result.text || "The site returned no results for this search."}
        </pre>
      )}

      {result.tables.map((table, i) => {
        const width = Math.max(...table.map((row) => row.length));
        return (
          <div key={i} className="overflow-x-auto rounded-2xl ring-1 ring-foreground/10">
            <table className="w-full text-left text-sm">
              <tbody>
                {table.map((cells, r) => {
                  // Single-cell rows are section headings (court, bench, stage): span the table.
                  const heading = cells.length === 1 && width > 1;
                  return (
                    <tr
                      key={r}
                      className={
                        r === 0 || heading ? "border-t bg-muted font-medium first:border-t-0" : "border-t"
                      }
                    >
                      {cells.map((cell, c) => (
                        <td
                          key={c}
                          colSpan={heading ? width : undefined}
                          className="px-3 py-2 align-top whitespace-pre-line"
                        >
                          <CellContent cell={cell} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}

function CellContent({ cell }: { cell: Result["tables"][number][number][number] }) {
  if (!cell.links?.length) return <>{cell.text}</>;
  const onlyLinks = cell.links.map((l) => l.text).join(" ").replace(/\s+/g, " ").trim() ===
    cell.text.replace(/\s+/g, " ").trim();
  return (
    <>
      {!onlyLinks && <div>{cell.text}</div>}
      {cell.links.map((l) => (
        <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="block underline break-all">
          {l.text}
        </a>
      ))}
    </>
  );
}

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="capitalize text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
