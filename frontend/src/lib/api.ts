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

export interface Court {
  id: number;
  name: string;
  benches: Bench[];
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

async function request<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`);
  } catch {
    throw new Error(`Cannot reach the backend at ${API_BASE_URL}. Is it running? (cd automation && npm run dev)`);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Backend returned HTTP ${res.status}`);
  return body as T;
}

export const api = {
  courts: () => request<Court[]>("/api/courts"),
  court: (id: number) => request<Court>(`/api/courts/${id}`),
  /** date is DD-MM-YYYY */
  causeList: (id: number, date: string) =>
    request<CourtCauseList>(`/api/courts/${id}/cause-list?date=${encodeURIComponent(date)}`),
  /** Full URL of a list's PDF (opened in a new tab). */
  pdfUrl: (pdfPath: string) => `${API_BASE_URL}${pdfPath}`,
};
