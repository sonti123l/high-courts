import { HttpError } from "../../shared/http/http-error.js";
import { allowedSites } from "./allowed-sites.js";
import { cacheControlFor } from "./cache-policy.js";
import { isCourtUrl, mirrorPath, parseMirrorPath } from "./mirror-path.js";
import { decodeText } from "./rewrite/decode.js";
import { rewriteAbsoluteUrls, rewriteHtml } from "./rewrite/html.js";
import { pdfStub, RAW_PARAM } from "./rewrite/pdf-stub.js";
import { fetchFromCourtSite, type ProxyRequest, type Upstream } from "./upstream/index.js";

export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array | string | null;
}

/** Response headers passed back to the browser (never X-Frame-Options, CSP, CORP, cookies…). */
const PASS_BACK = ["cache-control", "expires", "last-modified", "etag", "content-range", "accept-ranges"];

interface Target {
  courtId: number;
  url: URL;
  sites: string[];
}

/** Redirects keep the browser inside the mirror. Returns null when the answer is not a redirect. */
function redirectResponse(t: Target, up: Upstream, method: string, headers: Record<string, string>) {
  if (up.finalUrl && up.finalUrl !== t.url.href && method === "GET") {
    const next = new URL(up.finalUrl);
    if (isCourtUrl(next, t.sites))
      return { status: 302, headers: { location: mirrorPath(t.courtId, next) }, body: null };
  }
  const location = up.headers.get("location");
  if (up.status >= 300 && up.status < 400 && location) {
    const next = new URL(location, t.url);
    headers.location = isCourtUrl(next, t.sites) ? mirrorPath(t.courtId, next) : next.href;
    return { status: up.status, headers, body: null };
  }
  return null;
}

/** Pages and stylesheets are rewritten for the mirror; PDFs are shown inline; the rest passes through. */
function contentResponse(t: Target, up: Upstream, req: ProxyRequest, raw: boolean, headers: Record<string, string>) {
  const contentType = up.headers.get("content-type") ?? "";
  const type = contentType.split(";")[0].trim().toLowerCase();
  const dest = req.headers.get("sec-fetch-dest");
  const isDocument = dest === "document" || dest === "iframe" || dest === "frame";

  if (type === "text/html" || type === "application/xhtml+xml") {
    headers["content-type"] = "text/html; charset=utf-8";
    const html = rewriteHtml(decodeText(up.body, contentType), t.courtId, t.sites, t.url, isDocument);
    return { status: up.status, headers, body: html };
  }
  if (type === "text/css") {
    headers["content-type"] = "text/css; charset=utf-8";
    return {
      status: up.status,
      headers,
      body: rewriteAbsoluteUrls(decodeText(up.body, contentType), t.courtId, t.sites, t.url),
    };
  }

  const isPdf = type === "application/pdf" || new TextDecoder().decode(up.body.subarray(0, 4)) === "%PDF";
  if (isPdf && isDocument && !raw) {
    return {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
      body: pdfStub(mirrorPath(t.courtId, t.url)),
    };
  }
  headers["content-type"] = isPdf ? "application/pdf" : contentType || "application/octet-stream";
  if (isPdf) headers["content-disposition"] = "inline";
  return { status: up.status, headers, body: up.body };
}

/** Serves `path` (pathname + search of /api/courts/:id/site/…) from the court's own site. */
export async function proxyCourtSite(path: string, req: ProxyRequest): Promise<ProxyResponse> {
  const parsed = parseMirrorPath(path);
  if (!parsed) throw new HttpError(400, "Invalid court page address");
  const { courtId, url } = parsed;

  const raw = url.searchParams.get(RAW_PARAM) === "1";
  if (raw) url.searchParams.delete(RAW_PARAM);
  const sites = await allowedSites(courtId);
  if (!isCourtUrl(url, sites)) throw new HttpError(400, "Only pages from this court's own website can be opened here");

  const target = { courtId, url, sites };
  const up = await fetchFromCourtSite(url, req);
  const headers: Record<string, string> = {};
  for (const name of PASS_BACK) {
    const value = up.headers.get(name);
    if (value) headers[name] = value;
  }
  const response = redirectResponse(target, up, req.method, headers) ?? contentResponse(target, up, req, raw, headers);
  const cacheControl = cacheControlFor(req.method, up, (up.headers.get("content-type") ?? "").toLowerCase());
  if (cacheControl) response.headers["cache-control"] = cacheControl;
  return response;
}
