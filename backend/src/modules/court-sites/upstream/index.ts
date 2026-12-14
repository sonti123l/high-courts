import type { Dispatcher } from "undici";
import { env } from "../../../config/env.js";
import { HttpError } from "../../../shared/http/http-error.js";
import { CircuitBreaker } from "../../../shared/resilience/circuit-breaker.js";
import { fetchDirect } from "./fetch-direct.js";
import { fetchInBrowser } from "./fetch-in-browser.js";
import { forgetRoute, knownRoute, rememberRoute } from "./route-memory.js";
import { isRepairableTlsError, repairedAgent } from "./tls-repair/index.js";
import { hasBody, type ProxyRequest, type Upstream } from "./types.js";

export type { ProxyRequest, Upstream } from "./types.js";

/** Headless Chrome needs Chrome installed on the server: Vercel has none. */
export const canUseBrowser = !env.isVercel;

/** Brief network glitches (some court sites' DNS drops queries now and then): worth one retry. */
const TRANSIENT = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "EPIPE", "UND_ERR_SOCKET"]);
const RETRY_DELAY_MS = 300;

const codeOf = (error: unknown) => (error as { cause?: { code?: string } } | undefined)?.cause?.code ?? "";

/** fetchDirect, retried once after a glitch. Only for requests without a body: a form is never sent twice. */
export async function fetchDirectWithRetry(url: URL, req: ProxyRequest, dispatcher?: Dispatcher): Promise<Upstream> {
  try {
    return await fetchDirect(url, req, dispatcher);
  } catch (error) {
    if (hasBody(req.method) || !TRANSIENT.has(codeOf(error))) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return fetchDirect(url, req, dispatcher);
  }
}

/** One line: Playwright's messages go on with a multi-line call log. */
export const reasonOf = (error: unknown) =>
  (error instanceof Error ? ((error.cause as Error | undefined)?.message ?? error.message) : String(error)).split(
    "\n",
  )[0];

const unreachable = (url: URL, reason: string) => new HttpError(502, `Could not open ${url.hostname}: ${reason}`);

async function viaRepairedTls(url: URL, req: ProxyRequest): Promise<Upstream> {
  return fetchDirectWithRetry(url, req, await repairedAgent(url));
}

/** Last resort, for sites Node cannot talk to at all. */
async function viaBrowser(url: URL, req: ProxyRequest, reason: string): Promise<Upstream> {
  if (!canUseBrowser) throw unreachable(url, reason);
  try {
    return await fetchInBrowser(url, req);
  } catch (error) {
    console.error(`[court-sites] browser fetch failed for ${url.href}:`, reasonOf(error));
    throw unreachable(url, reason);
  }
}

/**
 * Tries every way in, in order: directly; if the site's TLS setup is one browsers tolerate,
 * with a repaired connection (see tls-repair); failing that, through headless Chrome.
 * Remembers which one worked, so later requests go straight there.
 */
async function findRoute(url: URL, req: ProxyRequest): Promise<Upstream> {
  let reason: string;
  try {
    const upstream = await fetchDirectWithRetry(url, req);
    await forgetRoute(url.origin); // no-op unless the site used to need more
    return upstream;
  } catch (error) {
    reason = reasonOf(error);
    if (isRepairableTlsError(error)) {
      try {
        const upstream = await viaRepairedTls(url, req);
        await rememberRoute(url.origin, "repaired");
        return upstream;
      } catch (retryError) {
        reason = reasonOf(retryError);
      }
    }
  }
  const upstream = await viaBrowser(url, req, reason);
  await rememberRoute(url.origin, "browser");
  return upstream;
}

/** Several failures in a row, not one: a framed page asks for dozens of files, and one slow file is not an outage. */
const sites = new CircuitBreaker({ failures: 5, openMs: 30_000 });

/** Fetches from the court's site. A site that keeps failing is left alone for a moment (CircuitBreaker). */
export const fetchFromCourtSite = (url: URL, req: ProxyRequest): Promise<Upstream> =>
  sites.run(url.host, () => fetchKnownWay(url, req));

/** The way that last worked for the site if one is remembered, else every way in turn. */
async function fetchKnownWay(url: URL, req: ProxyRequest): Promise<Upstream> {
  const known = await knownRoute(url.origin);
  // The routes are shared by every server: a "browser" route found locally is no use on Vercel.
  if (known === undefined || (known === "browser" && !canUseBrowser)) return findRoute(url, req);
  try {
    return known === "repaired" ? await viaRepairedTls(url, req) : await fetchInBrowser(url, req);
  } catch (error) {
    // The site may have changed its setup: try every way again. Never for a form, which must not be sent twice,
    // nor after a timeout: the site is slow, not set up differently, and would only be waited on twice.
    if (hasBody(req.method) || (error as Error | undefined)?.name === "TimeoutError")
      throw unreachable(url, reasonOf(error));
    await forgetRoute(url.origin);
    return findRoute(url, req);
  }
}
