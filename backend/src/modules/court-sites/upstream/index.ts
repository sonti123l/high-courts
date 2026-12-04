import { HttpError } from "../../../shared/http/http-error.js";
import { fetchDirect } from "./fetch-direct.js";
import { fetchInBrowser } from "./fetch-in-browser.js";
import type { ProxyRequest, Upstream } from "./types.js";

export type { ProxyRequest, Upstream } from "./types.js";

/** Origins where a direct fetch failed once: go straight to the browser next time. */
const browserOnly = new Set<string>();

const reasonOf = (error: unknown) =>
  error instanceof Error ? ((error.cause as Error | undefined)?.message ?? error.message) : String(error);

async function viaBrowser(url: URL, req: ProxyRequest, reason?: string): Promise<Upstream> {
  try {
    return await fetchInBrowser(url, req);
  } catch (error) {
    console.error(`[court-sites] browser fetch failed for ${url.href}:`, reasonOf(error));
    throw new HttpError(502, `Could not open ${url.hostname}${reason ? `: ${reason}` : ""}`);
  }
}

/** Fetches from the court's site: directly, falling back to headless Chrome (and remembering that). */
export async function fetchFromCourtSite(url: URL, req: ProxyRequest): Promise<Upstream> {
  if (browserOnly.has(url.origin)) return viaBrowser(url, req);
  try {
    return await fetchDirect(url, req);
  } catch (error) {
    const upstream = await viaBrowser(url, req, reasonOf(error));
    browserOnly.add(url.origin);
    return upstream;
  }
}
