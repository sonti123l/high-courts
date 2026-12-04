import { pageOnOrigin } from "./headless-browser.js";
import { FORWARD_HEADERS, hasBody, type ProxyRequest, type Upstream } from "./types.js";

/**
 * For hosts Node can't talk to (incomplete certificate chain, legacy TLS renegotiation —
 * e.g. bombayhighcourt.gov.in). Chrome handles them, so the request is made with fetch()
 * from a page on that site inside headless Chrome, which also keeps the site's cookies.
 * Bodies cross the page boundary as base64.
 */
export async function fetchInBrowser(url: URL, req: ProxyRequest): Promise<Upstream> {
  const page = await pageOnOrigin(url);
  const headers: Record<string, string> = {};
  for (const name of FORWARD_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  const body = req.body && hasBody(req.method) ? Buffer.from(req.body).toString("base64") : null;

  const res = await page.evaluate(
    async ({ href, method, headers, body }) => {
      const bytes = body ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : undefined;
      const r = await fetch(href, { method, headers, body: bytes, credentials: "include" });
      const buf = new Uint8Array(await r.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + 0x8000)));
      }
      return { url: r.url, status: r.status, headers: [...r.headers.entries()], body: btoa(bin) };
    },
    { href: url.href, method: req.method, headers, body },
  );

  return {
    finalUrl: res.url,
    status: res.status,
    headers: new Headers(res.headers),
    body: new Uint8Array(Buffer.from(res.body, "base64")),
  };
}
