import { AlertTriangle, Download, ExternalLink, FileText, RotateCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton, iconButtonClass } from "@/components/IconButton";
import { pdfApi } from "./api";
import { DocumentSkeleton } from "./DocumentSkeleton";
import type { OpenDocument } from "./open-document";
import { usePdfBlob } from "./usePdfBlob";

/** Some browsers never fire `load` for a PDF in an iframe: stop waiting after this. */
const FRAME_LOAD_FALLBACK_MS = 1200;

/** Panel that shows one PDF: a skeleton while the backend fetches it from eCourts, then the document. */
export function DocumentViewer({ doc, onClose }: { doc: OpenDocument; onClose?: () => void }) {
  const { state, retry } = usePdfBlob(doc.pdfPath);
  const [frameLoaded, setFrameLoaded] = useState(false);

  useEffect(() => {
    setFrameLoaded(false);
    if (state.status !== "ready") return;
    const timer = setTimeout(() => setFrameLoaded(true), FRAME_LOAD_FALLBACK_MS);
    return () => clearTimeout(timer);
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
      className="fade-in slide-in-from-right-8 flex h-full animate-in flex-col overflow-hidden rounded-2xl border bg-background shadow-xl duration-300"
    >
      <header className="flex items-start gap-3 border-b px-4 py-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-sm" title={doc.title}>
            {doc.title}
          </p>
          <p className="truncate text-muted-foreground text-xs">{doc.subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {state.status === "ready" && (
            <a
              href={state.url}
              download={state.html ? doc.fileName.replace(/\.pdf$/, ".html") : doc.fileName}
              className={iconButtonClass}
              title={state.html ? "Download" : "Download PDF"}
            >
              <Download className="size-4" />
            </a>
          )}
          <a
            href={pdfApi.url(doc.pdfPath)}
            target="_blank"
            rel="noreferrer"
            className={iconButtonClass}
            title="Open in a new tab"
          >
            <ExternalLink className="size-4" />
          </a>
          {onClose && (
            <IconButton onClick={onClose} title="Close (Esc)">
              <X className="size-4" />
            </IconButton>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1 bg-muted/50">
        {state.status === "error" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertTriangle className="size-8 text-amber-600" />
            <p className="max-w-sm text-muted-foreground text-sm">{state.message}</p>
            {state.retryable && (
              <button
                type="button"
                onClick={retry}
                className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-1.5 text-sm hover:bg-muted"
              >
                <RotateCw className="size-3.5" /> Try again
              </button>
            )}
          </div>
        ) : (
          <>
            {state.status === "ready" && (
              <iframe
                key={state.url}
                src={state.url}
                title={doc.title}
                // A list page from the backend: no scripts, its own origin.
                sandbox={state.html ? "" : undefined}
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
