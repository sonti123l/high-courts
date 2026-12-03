import { chromium, type Browser, type Page } from "playwright";

import type { CourtLink } from "../@types/court.js";
import { HttpError } from "../utils/http-error.js";
import { getCourt } from "./courts.service.js";

/**
 * Mirror proxy that lets the app show a court's own display board / roster page, as-is,
 * inside an <iframe>.
 *
 * Court sites send X-Frame-Options / frame-ancestors (no framing), and many also send
 * Cross-Origin-Resource-Policy on their CSS / JS / fonts. So the whole page — document
 * and assets — is served from this API under one path per court website:
 *
 *     /api/courts/:id/site/https/bombayhighcourt.gov.in/bhc/displayboard
 *
 * Relative URLs in the page then resolve inside the proxy by themselves. Root-relative
 * ones ("/bhc/theme/style.css") hit this API's root and are sent back here by
 * `rootRedirect()` using the Referer. Absolute links to the court's site are rewritten,
 * and a small script routes AJAX calls / clicks. Only the court's own sites are served.
 */

const PREFIX = "/api/courts/";

let browser: Promise<Browser> | undefined;
function getBrowser() {
    browser ??= chromium.launch({ headless: true }).then(
        (b) => {
            // If Chromium crashes or is closed, launch a fresh one on the next request.
            b.on("disconnected", () => {
                browser = undefined;
            });
            return b;
        },
        (e) => {
            browser = undefined;
            throw e;
        }
    );
    return browser;
}

/** "displayboard.tshc.gov.in" → "tshc.gov.in", "www.allahabadhighcourt.in" → "allahabadhighcourt.in". */
function siteOf(host: string) {
    const h = host.toLowerCase();
    const keep = /\.(gov|nic|co|org|ac|res)\.in$/.test(h) ? 3 : 2;
    return h.split(".").slice(-keep).join(".");
}

/** Sites this court's pages may be served from (its own websites only). */
function allowedSites(courtId: number) {
    const court = getCourt(courtId);
    const links = [court.displayBoard, court.roster].filter((l): l is CourtLink => !!l);
    return [...new Set(links.map((l) => siteOf(new URL(l.url).hostname)))];
}

const isCourtUrl = (url: URL, sites: string[]) => /^https?:$/.test(url.protocol) && sites.includes(siteOf(url.hostname));

/** https://host/a/b?c → /api/courts/:id/site/https/host/a/b?c */
export function mirrorPath(courtId: number, url: URL) {
    return `${PREFIX}${courtId}/site/${url.protocol.slice(0, -1)}/${url.host}${url.pathname}${url.search}`;
}

/** Inverse of mirrorPath (path = pathname + search of a request to this API). */
function parseMirrorPath(path: string): { courtId: number; url: URL } | null {
    const m = /^\/api\/courts\/(\d+)\/site\/(https?)\/([^/?#]+)(.*)$/.exec(path);
    if (!m) return null;
    try {
        return { courtId: Number(m[1]), url: new URL(`${m[2]}://${m[3]}${m[4] || "/"}`) };
    } catch {
        return null;
    }
}

/**
 * A request from a framed court page that missed the mirror, e.g.
 *   - root-relative URLs: "/bhc/theme/style.css", or "/api/events/footer" (MP's own API);
 *   - "../" climbing above the site root, which the real site clamps at "/" but which in
 *     the mirror eats into the prefix: "/api/courts/18/site/https/Images/logo.jpg".
 * Returns the mirror path it should have hit (using the page in the Referer), or null.
 */
export function mirrorRedirect(pathAndQuery: string, referer: string | undefined): string | null {
    if (!referer) return null;
    let ref: URL;
    try {
        ref = new URL(referer);
    } catch {
        return null;
    }
    const from = parseMirrorPath(ref.pathname + ref.search);
    if (!from) return null;

    // Already a valid mirror path of this court's sites: nothing to fix.
    const self = parseMirrorPath(pathAndQuery);
    if (self) {
        try {
            if (isCourtUrl(self.url, allowedSites(self.courtId))) return null;
        } catch {
            return null; // unknown court id: let the route answer 404
        }
    }

    const scheme = from.url.protocol.slice(0, -1);
    let real = pathAndQuery;
    for (const prefix of [`${PREFIX}${from.courtId}/site/${scheme}/`, `${PREFIX}${from.courtId}/site/`]) {
        if (pathAndQuery.startsWith(prefix)) {
            real = "/" + pathAndQuery.slice(prefix.length);
            break;
        }
    }
    return mirrorPath(from.courtId, new URL(real, from.url.origin));
}

/* ------------------------------------------------------------------ cookies */

// Some court pages keep a session (ASP.NET, PHP). One small jar per site.
const jars = new Map<string, Map<string, string>>();

function cookieHeader(url: URL) {
    const jar = jars.get(siteOf(url.hostname));
    return jar?.size ? [...jar].map(([k, v]) => `${k}=${v}`).join("; ") : undefined;
}

function storeCookies(url: URL, res: Response) {
    const site = siteOf(url.hostname);
    const jar = jars.get(site) ?? new Map<string, string>();
    for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(";");
        const i = pair.indexOf("=");
        if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    jars.set(site, jar);
}

/* ------------------------------------------------------------------ fetching */

export interface ProxyRequest {
    method: string;
    body?: ArrayBuffer;
    headers: Headers;
}

interface Upstream {
    /** Set when the request was redirected on the way (browser fetch follows redirects). */
    finalUrl?: string;
    status: number;
    headers: Headers;
    body: Uint8Array;
}

/** Request headers passed on to the court's site. */
const FORWARD = ["accept", "accept-language", "content-type", "x-requested-with", "range", "if-none-match", "if-modified-since"];

async function fetchUpstream(url: URL, req: ProxyRequest): Promise<Upstream> {
    const headers = new Headers();
    for (const h of FORWARD) {
        const v = req.headers.get(h);
        if (v) headers.set(h, v);
    }
    const cookie = cookieHeader(url);
    if (cookie) headers.set("cookie", cookie);

    const res = await fetch(url, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
        // Redirects go back to the browser (rewritten), so relative URLs keep resolving correctly.
        redirect: "manual",
        signal: AbortSignal.timeout(45_000),
    });
    storeCookies(url, res);
    return { status: res.status, headers: res.headers, body: new Uint8Array(await res.arrayBuffer()) };
}

/**
 * Hosts Node can't talk to (incomplete certificate chain, legacy TLS renegotiation —
 * e.g. bombayhighcourt.gov.in). Chrome handles them, so their requests are made from a
 * page on that site inside the headless browser, which also keeps the site's cookies.
 */
const browserOnly = new Set<string>();
const sessions = new Map<string, Promise<Page>>();

function browserSession(url: URL) {
    let s = sessions.get(url.origin);
    if (!s) {
        s = (async () => {
            const ctx = await (await getBrowser()).newContext();
            const page = await ctx.newPage();
            // Any page of the origin will do: requests are made from it with fetch().
            await page.goto(url.origin + "/", { waitUntil: "commit", timeout: 45_000 });
            page.on("close", () => sessions.delete(url.origin));
            return page;
        })();
        s.catch(() => sessions.delete(url.origin));
        sessions.set(url.origin, s);
    }
    return s;
}

async function fetchWithBrowser(url: URL, req: ProxyRequest): Promise<Upstream> {
    const page = await browserSession(url);
    const headers: Record<string, string> = {};
    for (const h of FORWARD) {
        const v = req.headers.get(h);
        if (v) headers[h] = v;
    }
    const body = req.body && req.method !== "GET" && req.method !== "HEAD" ? Buffer.from(req.body).toString("base64") : null;
    const res = await page.evaluate(
        async ({ href, method, headers, body }) => {
            const bytes = body ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : undefined;
            const r = await fetch(href, { method, headers, body: bytes, credentials: "include" });
            const buf = new Uint8Array(await r.arrayBuffer());
            let bin = "";
            for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + 0x8000)));
            return { url: r.url, status: r.status, headers: [...r.headers.entries()], body: btoa(bin) };
        },
        { href: url.href, method: req.method, headers, body }
    );
    return {
        finalUrl: res.url,
        status: res.status,
        headers: new Headers(res.headers),
        body: new Uint8Array(Buffer.from(res.body, "base64")),
    };
}

/* ------------------------------------------------------------------ rewriting */

/** Runs inside the framed page. */
function shimScript(courtId: number, sites: string[]) {
    return `(function () {
  var ID = ${courtId}, SITES = ${JSON.stringify(sites)};
  function siteOf(h) { h = h.toLowerCase(); return h.split(".").slice(/\\.(gov|nic|co|org|ac|res)\\.in$/.test(h) ? -3 : -2).join("."); }
  function abs(u) { try { return new URL(u, document.baseURI); } catch (e) { return null; } }
  function ours(a) { return !!a && /^https?:$/.test(a.protocol) && a.origin !== location.origin && SITES.indexOf(siteOf(a.hostname)) >= 0; }
  // This page's mirror root, e.g. "/api/courts/7/site/https/bombayhighcourt.gov.in".
  var ROOT = (location.pathname.match(/^\\/api\\/courts\\/\\d+\\/site\\/https?\\/[^\\/]+/) || [""])[0];
  var MIRROR = "/api/courts/" + ID + "/site/";
  /** Any URL the page uses → the mirror URL to request instead (or the URL unchanged). */
  function wrap(u) {
    var a = abs(u);
    if (!a || !/^https?:$/.test(a.protocol)) return u;
    if (a.origin === location.origin) {
      // Root-relative ("/documents/x.pdf"), or "../" above the site root: back into the mirror.
      return ROOT && a.pathname.indexOf(MIRROR) !== 0 ? location.origin + ROOT + a.pathname + a.search + a.hash : a.href;
    }
    return ours(a) ? location.origin + MIRROR + a.protocol.slice(0, -1) + "/" + a.host + a.pathname + a.search + a.hash : u;
  }
  // The frame is sandboxed, and Chrome shows no PDFs there: the app opens them instead.
  function showPdf(u, fromPage) {
    parent.postMessage({ type: "court-frame:pdf", url: u + (u.indexOf("?") < 0 ? "?" : "&") + "__raw=1", fromPage: fromPage }, "*");
  }
  // Pages of the court's site stay in the frame, PDFs open in the app's viewer,
  // other websites open in a new tab.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!el || e.defaultPrevented) return;
    var href = el.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return;
    var a = abs(href);
    if (!a || !/^https?:$/.test(a.protocol)) return;
    var w = abs(wrap(a.href));
    if (w.origin !== location.origin) {
      e.preventDefault();
      window.open(a.href, "_blank", "noopener");
    } else if (/\\.pdf$/i.test(w.pathname)) {
      e.preventDefault();
      showPdf(w.href, true);
    } else if (w.href !== a.href || el.target) {
      e.preventDefault();
      location.href = w.href;
    }
  }, true);
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f && f.tagName === "FORM") f.action = wrap(f.action);
  }, true);
  // AJAX (many display boards refresh themselves this way)
  var open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) { arguments[1] = wrap(String(u)); return open.apply(this, arguments); };
  if (window.fetch) {
    var f0 = window.fetch;
    window.fetch = function (input, init) {
      if (typeof input === "string" || input instanceof URL) input = wrap(String(input));
      else if (input && input.url) input = new Request(wrap(input.url), input);
      return f0.call(this, input, init);
    };
  }
})();`;
}

/** Absolute (and protocol-relative) URLs of the court's sites inside HTML / CSS → mirror paths. */
function rewriteAbsoluteUrls(text: string, courtId: number, sites: string[], pageUrl: URL) {
    return text.replace(/(["'(=\s])((?:https?:)?\/\/[a-z0-9.-]+(?::\d+)?)(?=[/"')\s?#])/gi, (whole, lead: string, origin: string) => {
        try {
            const u = new URL(origin.startsWith("//") ? pageUrl.protocol + origin : origin);
            return isCourtUrl(u, sites) ? lead + PREFIX + courtId + "/site/" + u.protocol.slice(0, -1) + "/" + u.host : whole;
        } catch {
            return whole;
        }
    });
}

function rewriteHtml(html: string, courtId: number, sites: string[], pageUrl: URL, isDocument: boolean) {
    let out = rewriteAbsoluteUrls(html, courtId, sites, pageUrl)
        // These would block our script or strip the Referer that root-relative URLs rely on.
        .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "")
        .replace(/<meta\b[^>]*name\s*=\s*["']?referrer["']?[^>]*>/gi, "");
    if (!isDocument) return out;

    const inject = `<script>${shimScript(courtId, sites)}</script>`;
    if (/<head\b[^>]*>/i.test(out)) out = out.replace(/<head\b[^>]*>/i, (m) => m + inject);
    else if (/<html\b[^>]*>/i.test(out)) out = out.replace(/<html\b[^>]*>/i, (m) => m + inject);
    else out = inject + out;
    return out;
}

function decode(body: Uint8Array, contentType: string) {
    const head = new TextDecoder("latin1").decode(body.subarray(0, 2048));
    const charset = /charset=([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
    try {
        return new TextDecoder(charset).decode(body);
    } catch {
        return new TextDecoder("utf-8").decode(body);
    }
}

/**
 * Chrome shows no PDFs inside a sandboxed iframe, so a PDF opened in the frame is
 * replaced by this page, which asks the app to show it in its own PDF frame and then
 * steps the court frame back to the page the link was on.
 */
function pdfStub(path: string) {
    const raw = path + (path.includes("?") ? "&" : "?") + "__raw=1";
    return `<!doctype html><meta charset="utf-8"><body style="font:14px system-ui;padding:24px;color:#555">
Opening the PDF… <a href="${escapeHtml(raw)}" target="_blank">Open it in a new tab</a>
<script>
  var fromPage = document.referrer.indexOf(location.origin + "/api/courts/") === 0;
  parent.postMessage({ type: "court-frame:pdf", url: location.origin + ${JSON.stringify(raw)}, fromPage: fromPage }, "*");
  if (fromPage) history.back();
</script>`;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/* ------------------------------------------------------------------ entry point */

export interface ProxyResponse {
    status: number;
    headers: Record<string, string>;
    body: Uint8Array | string | null;
}

/** Response headers passed back to the browser (no X-Frame-Options, CSP, CORP, cookies…). */
const PASS_BACK = ["cache-control", "expires", "last-modified", "etag", "content-range", "accept-ranges"];

/** Serves `path` (pathname + search of /api/courts/:id/site/...) from the court's site. */
export async function proxyCourtSite(path: string, req: ProxyRequest): Promise<ProxyResponse> {
    const target = parseMirrorPath(path);
    if (!target) throw new HttpError(400, "Invalid court page address");
    const { courtId, url } = target;
    // __raw=1: the app's own PDF frame asking for the file itself (see pdfStub).
    const raw = url.searchParams.get("__raw") === "1";
    if (raw) url.searchParams.delete("__raw");
    const sites = allowedSites(courtId);
    if (!isCourtUrl(url, sites)) throw new HttpError(400, "Only pages from this court's own website can be opened here");

    let up: Upstream;
    const viaBrowser = async (reason?: string) => {
        try {
            return await fetchWithBrowser(url, req);
        } catch (e) {
            console.error(`[court-frame] browser fetch failed for ${url.href}:`, e instanceof Error ? e.message : e);
            throw new HttpError(502, `Could not open ${url.hostname}${reason ? `: ${reason}` : ""}`);
        }
    };
    if (browserOnly.has(url.origin)) {
        up = await viaBrowser();
    } else {
        try {
            up = await fetchUpstream(url, req);
        } catch (e) {
            const reason = e instanceof Error ? ((e.cause as Error | undefined)?.message ?? e.message) : String(e);
            up = await viaBrowser(reason);
            browserOnly.add(url.origin);
        }
    }

    const headers: Record<string, string> = {};
    for (const h of PASS_BACK) {
        const v = up.headers.get(h);
        if (v) headers[h] = v;
    }

    // Redirect: keep the browser inside the mirror.
    if (up.finalUrl && up.finalUrl !== url.href && req.method === "GET") {
        const next = new URL(up.finalUrl);
        if (isCourtUrl(next, sites)) return { status: 302, headers: { location: mirrorPath(courtId, next) }, body: null };
    }
    const location = up.headers.get("location");
    if (up.status >= 300 && up.status < 400 && location) {
        const next = new URL(location, url);
        headers.location = isCourtUrl(next, sites) ? mirrorPath(courtId, next) : next.href;
        return { status: up.status, headers, body: null };
    }

    const contentType = up.headers.get("content-type") ?? "";
    const type = contentType.split(";")[0].trim().toLowerCase();
    const dest = req.headers.get("sec-fetch-dest");
    const isDocument = dest === "document" || dest === "iframe" || dest === "frame";

    if (type === "text/html" || type === "application/xhtml+xml") {
        headers["content-type"] = "text/html; charset=utf-8";
        return { status: up.status, headers, body: rewriteHtml(decode(up.body, contentType), courtId, sites, url, isDocument) };
    }
    if (type === "text/css") {
        headers["content-type"] = "text/css; charset=utf-8";
        return { status: up.status, headers, body: rewriteAbsoluteUrls(decode(up.body, contentType), courtId, sites, url) };
    }

    const isPdf = type === "application/pdf" || new TextDecoder().decode(up.body.subarray(0, 4)) === "%PDF";
    if (isPdf && isDocument && !raw) {
        return { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: pdfStub(mirrorPath(courtId, url)) };
    }
    headers["content-type"] = isPdf ? "application/pdf" : contentType || "application/octet-stream";
    // Show PDFs in the frame instead of downloading them.
    if (isPdf) headers["content-disposition"] = "inline";
    return { status: up.status, headers, body: up.body };
}
