import { cookieHeader, storeCookies } from "./cookie-jar.js";
import { FORWARD_HEADERS, hasBody, type ProxyRequest, type Upstream } from "./types.js";

const TIMEOUT_MS = 45_000;

/** Plain server-side fetch. Redirects go back to the browser (rewritten), so relative URLs keep resolving. */
export async function fetchDirect(url: URL, req: ProxyRequest): Promise<Upstream> {
  const headers = new Headers();
  for (const name of FORWARD_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  const cookie = cookieHeader(url);
  if (cookie) headers.set("cookie", cookie);

  const res = await fetch(url, {
    method: req.method,
    headers,
    body: hasBody(req.method) ? req.body : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  storeCookies(url, res);
  return { status: res.status, headers: res.headers, body: new Uint8Array(await res.arrayBuffer()) };
}
