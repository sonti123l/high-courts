import { useEffect, useState } from "react";
import { AlertTriangle, Download, ExternalLink, FileText, RotateCw, X } from "lucide-react";

import { api, type CauseListEntry } from "@/lib/api";

/** A PDF to show: a cause list, a roster, a notice… */
export interface OpenDocument {
  /** Backend path that serves the PDF. */
  pdfPath: string;
  title: string;
  subtitle?: string;
  fileName: string;
}

/** A cause list as an OpenDocument. */
export function causeListDocument(entry: CauseListEntry, benchLabel: string): OpenDocument {
  return {
    pdfPath: entry.pdfPath,
    title: entry.bench,
    subtitle: `${entry.listType} · ${benchLabel} · ${entry.date}`,
    fileName: `causelist_${entry.date}_${entry.srNo}.pdf`,
  };
}

type State =
  | { status: "loading" }
  | { status: "ready"; url: string }
  | { status: "error"; message: string };

/**
 * Right-hand panel that shows one cause list's PDF.
 * Shows a skeleton while the backend fetches the PDF from eCourts, then the document.
 */
export function DocumentViewer({ doc, onClose }: { doc: OpenDocument; onClose?: () => void }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { pdfPath, title, subtitle, fileName } = doc;

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    setState({ status: "loading" });
    setFrameLoaded(false);

    api
      .pdf(pdfPath, controller.signal)
      .then((u) => {
        url = u;
        setState({ status: "ready", url: u });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
      });

    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [pdfPath, attempt]);

  // Some browsers never fire `load` for a PDF in an iframe, so don't wait on it forever:
  // the slow part (fetching from eCourts) is done once the blob is ready.
  useEffect(() => {
    if (state.status !== "ready") return;
    const t = setTimeout(() => setFrameLoaded(true), 1200);
    return () => clearTimeout(t);
  }, [state]);

  // Esc closes the document.
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const loading = state.status === "loading" || (state.status === "ready" && !frameLoaded);

  return (
    <section
      aria-label="Cause list document"
      className="flex h-full flex-col overflow-hidden rounded-2xl border bg-background shadow-xl animate-in fade-in slide-in-from-right-8 duration-300"
    >
      <header className="flex items-start gap-3 border-b px-4 py-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={title}>
            {title}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {subtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {state.status === "ready" && (
            <a href={state.url} download={fileName} className={iconButton} title="Download PDF">
              <Download className="size-4" />
            </a>
          )}
          <a href={api.pdfUrl(pdfPath)} target="_blank" rel="noreferrer" className={iconButton} title="Open in a new tab">
            <ExternalLink className="size-4" />
          </a>
          {onClose && (
            <button type="button" onClick={onClose} className={iconButton} title="Close (Esc)">
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1 bg-muted/50">
        {state.status === "error" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertTriangle className="size-8 text-amber-600" />
            <p className="max-w-sm text-sm text-muted-foreground">{state.message}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-1.5 text-sm hover:bg-muted"
            >
              <RotateCw className="size-3.5" /> Try again
            </button>
          </div>
        ) : (
          <>
            {state.status === "ready" && (
              <iframe
                key={state.url}
                src={state.url}
                title={title}
                onLoad={() => setFrameLoaded(true)}
                className={`size-full transition-opacity duration-300 ${frameLoaded ? "opacity-100" : "opacity-0"}`}
              />
            )}
            {loading && <DocumentSkeleton />}
          </>
        )}
      </div>
    </section>
  );
}

/** A blank "page" with shimmering lines while the PDF loads. */
function DocumentSkeleton() {
  return (
    <div className="absolute inset-0 overflow-hidden p-6" role="status" aria-label="Loading document">
      <div className="mx-auto h-full max-w-2xl rounded-lg bg-background p-8 shadow-sm">
        <div className="mx-auto mb-2 h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="mx-auto mb-8 h-3 w-1/2 animate-pulse rounded bg-muted" />
        {Array.from({ length: 14 }, (_, i) => (
          <div key={i} className="mb-4 flex gap-3">
            <div className="h-3 w-6 animate-pulse rounded bg-muted" />
            <div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
          </div>
        ))}
        <p className="mt-6 text-center text-xs text-muted-foreground">Fetching the cause list from eCourts…</p>
      </div>
    </div>
  );
}

const iconButton =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground";
