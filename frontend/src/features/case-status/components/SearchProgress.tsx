import { Hourglass, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { QueuePlace } from "../api";
import { type CaseSource, capitalised } from "../lib/case-source";

/** Seconds since `startedAt`, ticking once a second. */
function useElapsed(startedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

/** "about 40 s", "about 3 min". */
const roughly = (seconds: number) =>
  seconds < 60 ? `about ${Math.max(5, Math.round(seconds / 5) * 5)} s` : `about ${Math.round(seconds / 60)} min`;

/**
 * Shown while the backend searches the source (on eCourts: session, CAPTCHA, search, case page),
 * or while the search waits its turn: eCourts takes searches at a limited pace, shared by everyone.
 */
export function SearchProgress({
  label,
  source,
  startedAt,
  queue,
  onCancel,
}: {
  /** e.g. "WP 1000/2024". */
  label: string;
  source: CaseSource;
  startedAt: number;
  /** Set while the search waits in line. */
  queue?: QueuePlace;
  onCancel: () => void;
}) {
  const seconds = useElapsed(startedAt);
  const slow = seconds >= 20;
  const waiting = queue && queue.position > 0;
  if (waiting) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border bg-background p-10 text-center shadow-sm">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <Hourglass className="size-6" />
        </span>
        <div>
          <h2 className="font-semibold text-lg">
            {queue.position === 1 ? "Your search is next" : `${queue.position - 1} searches ahead of yours`}
          </h2>
          <p className="mt-1 max-w-md text-muted-foreground text-sm">
            eCourts accepts only a few searches a minute, so searches for {label} and others take turns. Yours starts in{" "}
            {roughly(queue.etaSeconds)}. Keep this page open; it will show the case as soon as it is ready.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition hover:bg-muted"
        >
          <X className="size-3.5" /> Cancel
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border bg-background p-10 text-center shadow-sm">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </span>
      <div>
        <h2 className="font-semibold text-lg">
          Searching {source.name}
          {source.thenEcourts ? ", then eCourts," : ""} for {label}
        </h2>
        <p className="mt-1 max-w-md text-muted-foreground text-sm">
          {slow
            ? `${capitalised(source.name)} is slow right now. Still trying…`
            : source.ecourts
              ? "eCourts asks for a CAPTCHA first, which we solve for you. This usually takes 5–15 seconds."
              : "This usually takes a few seconds."}
        </p>
      </div>
      <p className="text-muted-foreground text-xs tabular-nums" aria-live="off">
        {seconds}s
      </p>
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition hover:bg-muted"
      >
        <X className="size-3.5" /> Cancel
      </button>
    </div>
  );
}
