/**
 * Low-level client for the backend API. Feature code calls its own `api.ts`, which uses this.
 * The backend's address is VITE_API_BASE_URL (frontend/.env).
 */
// Pages render on the server first (TanStack Start), where `window` does not exist,
// so pick the address by build mode: `pnpm dev` → local backend, production build → deployed one.
export const API_BASE_URL = (
  (import.meta.env.DEV ? import.meta.env.VITE_LOCAL_API_BASE_URL : undefined) ??
  import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:4000"
).replace(/\/$/, "");

const DEFAULT_TIMEOUT_MS = 15_000;

/** A network failure (backend down, CORS refused, timeout) — not an error answer from the API. */
export function unreachable(error: unknown): Error {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new Error(`The backend at ${API_BASE_URL} did not answer in time.`);
  }
  return new Error(
    `Cannot reach the backend at ${API_BASE_URL}. It may be down, or it does not allow this site (CORS: FRONTEND_ORIGIN).`,
  );
}

/** Turns a non-2xx answer into an Error with the API's `{ error }` message. */
export async function errorFrom(res: Response): Promise<Error> {
  const body = await res.json().catch(() => null);
  return new Error(body?.error ?? `Backend returned HTTP ${res.status}`);
}

/** GET a JSON endpoint. */
export async function getJson<T>(path: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  let res: Response;
  const url = `${API_BASE_URL}${path}`;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    throw unreachable(error);
  }
  if (!res.ok) throw await errorFrom(res);
  return res.json() as Promise<T>;
}

export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;
