import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";

import { api, type BenchCauseList, type CourtCauseList } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-2xl px-6 py-10 text-sm text-destructive">{error instanceof Error ? error.message : String(error)}</main>
  ),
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

function CourtPage() {
  const court = Route.useLoaderData();

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CourtCauseList | null>(null);

  async function handleRetrieve() {
    setLoading(true);
    setError(null);
    setResult(null);
    const [y, m, d] = date.split("-");
    try {
      setResult(await api.causeList(court.id, `${d}-${m}-${y}`));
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
          <CardTitle className="text-lg capitalize">{court.name}</CardTitle>
          <CardDescription>
            Entire cause list from eCourts · {court.benches.length} bench{court.benches.length === 1 ? "" : "es"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-1 rounded-2xl bg-muted/60 p-4 text-sm">
            {court.benches.map((b) => (
              <a key={b.link} href={b.link} target="_blank" rel="noreferrer" className="truncate underline">
                {b.label}
              </a>
            ))}
            {court.missingEnvKeys.length > 0 && (
              <span className="text-destructive">
                Missing in automation/.env: {court.missingEnvKeys.join(", ")}
              </span>
            )}
          </div>

          <label className="grid max-w-xs gap-1 text-sm">
            <span className="text-muted-foreground">Cause list date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
        </CardContent>

        <CardFooter>
          <button
            type="button"
            onClick={handleRetrieve}
            disabled={loading || court.benches.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? "Retrieving…" : "Retrieve entire cause list"}
          </button>
        </CardFooter>
      </Card>

      {error && <p className="mt-6 text-sm text-destructive">{error}</p>}
      {result && <Results result={result} />}
    </main>
  );
}

function Results({ result }: { result: CourtCauseList }) {
  const total = result.benches.reduce((n, b) => n + b.entries.length, 0);
  return (
    <section className="mt-8 space-y-6">
      <p className="text-sm text-muted-foreground">
        {total} cause list{total === 1 ? "" : "s"} published for {result.date}
      </p>
      {result.benches.map((b) => (
        <BenchTable key={b.bench.link} bench={b} label={b.bench.label} />
      ))}
    </section>
  );
}

function BenchTable({ bench, label }: { bench: BenchCauseList; label: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border">
      <div className="flex items-center justify-between bg-muted px-4 py-2 text-sm font-medium">
        <span>{label}</span>
        <span className="text-muted-foreground">{bench.entries.length} list(s)</span>
      </div>
      {bench.error ? (
        <p className="px-4 py-3 text-sm text-destructive">{bench.error}</p>
      ) : bench.entries.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">No cause list published for this date.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-normal">Sr</th>
              <th className="px-4 py-2 font-normal">Bench</th>
              <th className="px-4 py-2 font-normal">Cause list type</th>
              <th className="px-4 py-2 font-normal">View</th>
            </tr>
          </thead>
          <tbody>
            {bench.entries.map((e) => (
              <tr key={e.pdfPath} className="border-t">
                <td className="px-4 py-2">{e.srNo}</td>
                <td className="px-4 py-2">{e.bench}</td>
                <td className="px-4 py-2">{e.listType}</td>
                <td className="px-4 py-2">
                  <a
                    href={api.pdfUrl(e.pdfPath)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline"
                  >
                    View <ExternalLink className="size-3" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
