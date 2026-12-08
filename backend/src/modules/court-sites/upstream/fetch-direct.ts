import { type Dispatcher, fetch } from "undici";
import { cookieHeader, storeCookies } from "./cookie-jar.js";
import { FORWARD_HEADERS, hasBody, type ProxyRequest, type Upstream } from "./types.js";

const TIMEOUT_MS = 45_000;

/**
 * Plain server-side fetch. Redirects go back to the browser (rewritten), so relative URLs keep resolving.
 * `dispatcher` is the connection pool to use: the default one, or one from tls-repair.
 */
export async function fetchDirect(url: URL, req: ProxyRequest, dispatcher?: Dispatcher): Promise<Upstream> {
  const headers: Record<string, string> = {};
  for (const name of FORWARD_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  const cookie = cookieHeader(url, req.jar);
  if (cookie) headers.cookie = cookie;

  const res = await fetch(url, {
    method: req.method,
    headers,
    body: hasBody(req.method) ? req.body : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(req.timeoutMs ?? TIMEOUT_MS),
    dispatcher,
  });
  const resHeaders = new Headers([...res.headers]);
  storeCookies(url, resHeaders, req.jar);
  return { status: res.status, headers: resHeaders, body: new Uint8Array(await res.arrayBuffer()) };
}
