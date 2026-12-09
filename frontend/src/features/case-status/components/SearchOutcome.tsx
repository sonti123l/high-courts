import { Clock, ExternalLink, FileSearch, KeyRound, RotateCw, SearchX, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { SearchState } from "../hooks/useCaseSearch";
import { type CaseSource, capitalised } from "../lib/case-source";

type Outcome = Extract<SearchState, { status: "idle" | "notFound" | "limited" | "error" | "captcha" }>;

/**
 * Seconds left until `retryAt`; at zero, `onDue` runs once, and only while the page is in view
 * (a hidden tab would spend a search nobody sees).
 */
function useCountdown(retryAt: number | undefined, onDue: () => void) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (retryAt === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  const left = retryAt === undefined ? undefined : Math.max(0, Math.ceil((retryAt - now) / 1000));
  // biome-ignore lint/correctness/useExhaustiveDependencies: fires when the countdown reaches zero
  useEffect(() => {
    if (left === 0 && document.visibilityState === "visible") onDue();
  }, [left === 0]);
  return left;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Everything but a result: before the first search, nothing found, eCourts limiting, or a failure. */
export function SearchOutcome({
  state,
  label,
  source,
  onRetry,
}: {
  state: Outcome;
  /** The case searched for, e.g. "WP 1000/2024". */
  label: string;
  source: CaseSource;
  onRetry: () => void;
}) {
  const view = {
    idle: {
      Icon: FileSearch,
      tone: "bg-muted text-muted-foreground",
      title: "Look up a case",
      text: `Choose the case type and enter the case number and year to see its status, hearings and orders from ${source.name}.`,
      retry: false,
    },
    notFound: {
      Icon: SearchX,
      tone: "bg-muted text-muted-foreground",
      title: "No case found",
      text: "",
      retry: false,
    },
    limited: {
      Icon: Clock,
      tone: "bg-amber-100 text-amber-800",
      title: "eCourts is busy",
      text: "",
      retry: true,
    },
    captcha: {
      Icon: KeyRound,
      tone: "bg-muted text-muted-foreground",
      title: "Type the code from the court's website",
      text: "",
      retry: false,
    },
    error: {
      Icon: TriangleAlert,
      tone: "bg-destructive/10 text-destructive",
      title: "The search did not go through",
      text: "",
      retry: true,
    },
  }[state.status];
  const left = useCountdown(state.status === "limited" ? state.retryAt : undefined, onRetry);
  const text =
    state.status === "idle"
      ? view.text
      : state.status === "notFound"
        ? source.thenEcourts
          ? `Neither ${source.name} nor eCourts has ${label}. Check the case type, number and year.`
          : `${capitalised(source.name)} has no ${label}${source.ecourts ? " for this bench" : ""}. Check the case type, number and year.`
        : state.status === "limited"
          ? `${state.message} Searches you or others made before still open instantly. This search tries again by itself${left ? ` in ${clock(left)}` : ""}.`
          : state.message;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border bg-background p-10 text-center shadow-sm">
      <span className={`flex size-14 items-center justify-center rounded-2xl ${view.tone}`}>
        <view.Icon className="size-6" />
      </span>
      <h2 className="font-semibold text-lg">{view.title}</h2>
      <p className="max-w-md text-muted-foreground text-sm">{text}</p>
      {view.retry && source.courtSearch && (
        <a
          href={source.courtSearch}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-sm underline underline-offset-2"
        >
          Search on the court's own website <ExternalLink className="size-3.5" />
        </a>
      )}
      {view.retry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition hover:bg-muted"
        >
          <RotateCw className="size-3.5" /> Try again
        </button>
      )}
    </div>
  );
}
