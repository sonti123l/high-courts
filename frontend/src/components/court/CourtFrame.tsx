import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Loader2, RotateCw } from "lucide-react";

import { API_BASE_URL, api, type CourtLink } from "@/lib/api";

const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Shows a page of the court's own website (display board, roster) as-is, in an iframe.
 * The page comes through the backend's mirror, because court sites refuse to be framed.
 *
 * The frame is sandboxed so a court page can't take over the app. Chrome shows no PDFs
 * in a sandboxed frame, so the mirror hands PDFs to us (postMessage) and we show them in
 * a separate, unsandboxed frame that only ever holds the PDF.
 */
export function CourtFrame({ courtId, title, link }: { courtId: number; title: string; link: CourtLink }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pdf, setPdf] = useState<{ url: string; fromPage: boolean } | null>(null);

  // Slow court sites: never leave the overlay up for ever.
  useEffect(() => {
    setLoading(true);
    setPdf(null);
    const t = setTimeout(() => setLoading(false), 20_000);
    return () => clearTimeout(t);
  }, [reloadKey, link.url]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== API_ORIGIN || e.source !== frame.current?.contentWindow) return;
      const data = e.data as { type?: string; url?: unknown; fromPage?: unknown };
      if (data?.type !== "court-frame:pdf" || typeof data.url !== "string") return;
      if (new URL(data.url).origin !== API_ORIGIN) return;
      setPdf({ url: data.url, fromPage: data.fromPage === true });
      setLoading(false);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const host = new URL(link.url).hostname;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-background shadow-sm">
      <div className="flex shrink-0 items-center gap-3 border-b px-4 py-2.5">
        {pdf?.fromPage && (
          <button
            type="button"
            onClick={() => setPdf(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Back to page
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {host}
            {link.note && <> · {link.note}</>}
          </p>
        </div>
        {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground"
          title="Reload"
          aria-label="Reload"
        >
          <RotateCw className="size-4" />
        </button>
        <a
          href={link.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground"
          title="Open on the court's website"
          aria-label="Open on the court's website"
        >
          <ExternalLink className="size-4" />
        </a>
      </div>

      <div className="relative min-h-0 flex-1 bg-white">
        <iframe
          ref={frame}
          key={reloadKey}
          src={api.framePage(courtId, link.url)}
          title={title}
          onLoad={() => setLoading(false)}
          // No allow-top-navigation: a court page can't take over the app.
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
          className={"absolute inset-0 size-full border-0 " + (pdf ? "invisible" : "")}
        />
        {pdf && <iframe key={pdf.url} src={pdf.url} title={`${title} (PDF)`} className="absolute inset-0 size-full border-0" />}
        {loading && (
          <div className="pointer-events-none absolute inset-0 space-y-3 bg-white p-6" role="status" aria-label="Loading page">
            <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${60 + ((i * 17) % 40)}%` }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
