import type { Upstream } from "./upstream/index.js";

/**
 * A court page pulls in dozens of stylesheets, scripts, images and fonts, each one a trip
 * through this server to the court's site. Those files hardly ever change, so Vercel's CDN may
 * keep them (`s-maxage`) and browsers too (`max-age`).
 *
 * Pages and data (a display board's HTML, its JSON) are live, but the same for every visitor:
 * this mirror never passes the court's cookies to or from the browser. A display board open
 * on a thousand screens would otherwise be fetched from the court a thousand times per
 * refresh (and courts block addresses that ask too often). So the CDN keeps them for 10 s:
 * the court sees about one request per page per 10 s per region, and a visitor sees the board
 * at most 10 s late. Browsers never keep them.
 */
const STATIC_TYPE = /^(text\/css|(text|application)\/(x-)?javascript|image\/|font\/|application\/(x-)?font)/;
const LIVE_TYPE = /^(text\/html|application\/(json|xml|xhtml\+xml)|text\/(xml|plain))/;
const CACHEABLE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const LIVE = "public, max-age=0, s-maxage=10, stale-while-revalidate=20";

/** The cache-control header to send for a court site's response, or undefined to pass theirs on. */
export function cacheControlFor(method: string, up: Upstream, contentType: string): string | undefined {
  if (method !== "GET" || up.status !== 200) return undefined;
  if (LIVE_TYPE.test(contentType)) return LIVE;
  if (!STATIC_TYPE.test(contentType)) return undefined;
  // A response that sets a cookie or asks not to be stored (e.g. a CAPTCHA image) is left alone.
  if (up.headers.has("set-cookie")) return undefined;
  if (/no-store|no-cache|private/i.test(up.headers.get("cache-control") ?? "")) return undefined;
  return CACHEABLE;
}
