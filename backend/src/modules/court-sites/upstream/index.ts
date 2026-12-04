import type { Dispatcher } from "undici";
import { HttpError } from "../../../shared/http/http-error.js";
import { fetchDirect } from "./fetch-direct.js";
import { fetchInBrowser } from "./fetch-in-browser.js";
import { isRepairableTlsError, repairedAgent } from "./tls-repair/index.js";
import { hasBody, type ProxyRequest, type Upstream } from "./types.js";

export type { ProxyRequest, Upstream } from "./types.js";

/** How each site was last reached, so the next request goes straight there. */
const route = new Map<string, "repaired" | "browser">();

/** Brief network glitches (some court sites' DNS drops queries now and then): worth one retry. */
const TRANSIENT = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "EPIPE", "UND_ERR_SOCKET"]);
const RETRY_DELAY_MS = 300;

const codeOf = (error: unknown) => (error as { cause?: { code?: string } } | undefined)?.cause?.code ?? "";

/** fetchDirect, retried once after a glitch. Only for requests without a body: a form is never sent twice. */
async function fetchDirectWithRetry(url: URL, req: ProxyRequest, dispatcher?: Dispatcher): Promise<Upstream> {
  try {
    return await fetchDirect(url, req, dispatcher);
  } catch (error) {
    if (hasBody(req.method) || !TRANSIENT.has(codeOf(error))) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return fetchDirect(url, req, dispatcher);
  }
}

const reasonOf = (error: unknown) =>
  error instanceof Error ? ((error.cause as Error | undefined)?.message ?? error.message) : String(error);

async function viaRepairedTls(url: URL, req: ProxyRequest): Promise<Upstream> {
  return fetchDirectWithRetry(url, req, await repairedAgent(url));
}

/** Last resort, for sites Node cannot talk to at all. Needs a local Chrome (not available on Vercel). */
async function viaBrowser(url: URL, req: ProxyRequest, reason: string): Promise<Upstream> {
  try {
    return await fetchInBrowser(url, req);
  } catch (error) {
    console.error(`[court-sites] browser fetch failed for ${url.href}:`, reasonOf(error));
    throw new HttpError(502, `Could not open ${url.hostname}: ${reason}`);
  }
}

/**
 * Fetches from the court's site: directly; if its TLS setup is one browsers tolerate, with a
 * repaired connection (see tls-repair); failing that, through headless Chrome.
 */
export async function fetchFromCourtSite(url: URL, req: ProxyRequest): Promise<Upstream> {
  const known = route.get(url.origin);
  if (known === "repaired") return viaRepairedTls(url, req);
  if (known === "browser") return viaBrowser(url, req, "the site is not reachable from the server");

  let reason: string;
  try {
    return await fetchDirectWithRetry(url, req);
  } catch (error) {
    reason = reasonOf(error);
    if (isRepairableTlsError(error)) {
      try {
        const upstream = await viaRepairedTls(url, req);
        route.set(url.origin, "repaired");
        return upstream;
      } catch (retryError) {
        reason = reasonOf(retryError);
      }
    }
  }
  const upstream = await viaBrowser(url, req, reason);
  route.set(url.origin, "browser");
  return upstream;
}
