import { Check, Copy, Link2, Loader2, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { CaseSource } from "../lib/case-source";

/** "just now", "3 min ago", "2 h ago", re-rendered every half minute. */
function useAgo(since: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.floor((now - since) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

/** A button that copies text and says "Copied" for a moment. */
function CopyButton({ text, label, Icon }: { text: () => string; label: string; Icon: typeof Copy }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard blocked (insecure page or permission): nothing sensible to do
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs transition hover:bg-muted"
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Icon className="size-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}

interface Props {
  /** Empty when the source gives none (court sites). */
  cnr: string;
  source: CaseSource;
  /** When the source gave this answer. */
  fetchedAt: number;
  /** Why an older answer is shown. */
  notice?: string;
  refreshing: boolean;
  refreshError?: string;
  onRefresh: () => void;
}

/** When the case was read from its source, a way to read it again, and ways to share it. */
export function ResultToolbar({ cnr, source, fetchedAt, notice, refreshing, refreshError, onRefresh }: Props) {
  const ago = useAgo(fetchedAt);
  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-muted-foreground text-xs" aria-live="polite">
          {refreshing ? `Checking ${source.name} for updates…` : `Checked on ${source.name} ${ago}`}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs transition hover:bg-muted disabled:opacity-60"
        >
          {refreshing ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCw className="size-3.5" />}
          Refresh
        </button>
        <CopyButton text={() => window.location.href} label="Copy link" Icon={Link2} />
        {cnr && <CopyButton text={() => cnr} label="Copy CNR" Icon={Copy} />}
      </div>
      {notice && !refreshError && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 text-xs">
          {notice} Showing what {source.name} said {ago}.
        </p>
      )}
      {refreshError && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 text-xs">
          Could not refresh: {refreshError} Showing what was found {ago}.
        </p>
      )}
    </div>
  );
}
