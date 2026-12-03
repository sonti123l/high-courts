/**
 * Client for the backend API (automation/, `npm run dev`, port 4000).
 * Its address comes from VITE_API_BASE_URL in frontend/.env.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");

export interface Bench {
  state: string;
  dist: string;
  court: string;
  label: string;
  link: string;
}

/** A link to one of the court's own pages (display board, roster). */
export interface CourtLink {
  url: string;
  note?: string;
}

export interface Court {
  id: number;
  name: string;
  /** False when no eCourts cause-list link is set up for this court. */
  hasCauseList: boolean;
  benches: Bench[];
  /** Live display board; null when the court publishes none. */
  displayBoard: CourtLink | null;
  /** Judges' roster; null when none was found. */
  roster: CourtLink | null;
  missingEnvKeys: string[];
}

export interface CauseListEntry {
  srNo: string;
  bench: string;
  listType: string;
  date: string;
  pdfPath: string;
}

export interface BenchCauseList {
  bench: Bench;
  entries: CauseListEntry[];
  error?: string;
}

export interface CourtCauseList {
  id: number;
  name: string;
  date: string;
  total: number;
  benches: BenchCauseList[];
}

function backendDown(e: unknown): Error {
  if (e instanceof DOMException && e.name === "TimeoutError") {
    return new Error(`The backend at ${API_BASE_URL} did not answer in time. Is it running, and not paused (Ctrl+Z) in its terminal?`);
  }
  return new Error(`Cannot reach the backend at ${API_BASE_URL}. Start it with: cd automation && npm run dev`);
}

async function request<T>(path: string, timeoutMs = 15_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw backendDown(e);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Backend returned HTTP ${res.status}`);
  return body as T;
}

export const api = {
  courts: () => request<Court[]>("/api/courts"),
  court: (id: number) => request<Court>(`/api/courts/${id}`),
  /** date is DD-MM-YYYY. eCourts can be slow, so this waits up to 90s. */
  causeList: (id: number, date: string) =>
    request<CourtCauseList>(`/api/courts/${id}/cause-list?date=${encodeURIComponent(date)}`, 90_000),
  /** URL that shows a page of the court's own site (display board, roster) in an <iframe>. */
  framePage: (id: number, url: string) => {
    const u = new URL(url);
    return `${API_BASE_URL}/api/courts/${id}/site/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}`;
  },
  /** Full URL of a list's PDF on the backend. */
  pdfUrl: (pdfPath: string) => `${API_BASE_URL}${pdfPath}`,
  /**
   * Downloads a list's PDF and returns a blob: URL for an <iframe>.
   * The caller must URL.revokeObjectURL() it when done.
   */
  async pdf(pdfPath: string, signal: AbortSignal): Promise<string> {
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}${pdfPath}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(180_000)]) });
    } catch (e) {
      if (signal.aborted) throw e;
      throw backendDown(e);
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? `Backend returned HTTP ${res.status}`);
    }
    const blob = await res.blob();
    if (!blob.type.includes("pdf")) throw new Error("The backend did not return a PDF");
    return URL.createObjectURL(blob);
  },
};
