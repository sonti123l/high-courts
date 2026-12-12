import type { CourtLink } from "@highcourts/shared";
import { ArrowLeft, ExternalLink, Loader2, RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { mirroredPageUrl } from "./api";
import { FrameSkeleton } from "./FrameSkeleton";
import { useFrameMessages } from "./useFrameMessages";

/** The page normally reports "ready" (useFrameMessages) well before this; never leave the skeleton up for ever. */
const LOADING_TIMEOUT_MS = 20_000;
const toolButton =
  "inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground";

/** A link's note; an address in it (a court's second display board) opens on the court's website. */
function NoteText({ note }: { note: string }) {
  const url = note.match(/https:\/\/\S+/)?.[0];
  if (!url) return note;
  const [before, after] = note.split(url);
  return (
    <>
      {before}
      <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
        {new URL(url).hostname}
      </a>
      {after}
    </>
  );
}

/**
 * Shows a page of the court's own website (display board, roster) as-is, in an iframe,
 * through the backend's mirror (court sites refuse to be framed). The frame is sandboxed
 * so a court page can't take over the app; its PDFs open in a second, unsandboxed frame.
 */
export function CourtFrame({ courtId, title, link }: { courtId: number; title: string; link: CourtLink }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const stopLoading = useCallback(() => setLoading(false), []);
  const { pdf, setPdf } = useFrameMessages(frame, stopLoading);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadKey and link.url restart loading
  useEffect(() => {
    setLoading(true);
    setPdf(null);
    const timer = setTimeout(stopLoading, LOADING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [reloadKey, link.url, setPdf, stopLoading]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-background shadow-sm">
      <div className="flex shrink-0 items-center gap-3 border-b px-4 py-2.5">
        {pdf?.fromPage && (
          <button
            type="button"
            onClick={() => setPdf(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-muted-foreground text-xs transition hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Back to page
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-sm">{title}</p>
          <p className="truncate text-muted-foreground text-xs">
            {new URL(link.url).hostname}
            {link.note && (
              <>
                {" "}
                · <NoteText note={link.note} />
              </>
            )}
          </p>
        </div>
        {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className={toolButton}
          title="Reload"
          aria-label="Reload"
        >
          <RotateCw className="size-4" />
        </button>
        <a
          href={link.url}
          target="_blank"
          rel="noreferrer"
          className={toolButton}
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
          src={mirroredPageUrl(courtId, link.url)}
          title={title}
          onLoad={stopLoading}
          // No allow-top-navigation: a court page can't take over the app.
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
          className={`absolute inset-0 size-full border-0 ${pdf ? "invisible" : ""}`}
        />
        {pdf && (
          <iframe
            key={pdf.url}
            src={pdf.url}
            title={`${title} (PDF)`}
            className="absolute inset-0 size-full border-0"
          />
        )}
        {loading && <FrameSkeleton />}
      </div>
    </div>
  );
}
