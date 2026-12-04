import type { Upstream } from "./upstream/index.js";

/**
 * A court page pulls in dozens of stylesheets, scripts, images and fonts, each one a trip
 * through this server to the court's site. Those files hardly ever change, so Vercel's CDN may
 * keep them (`s-maxage`) and browsers too (`max-age`). Pages and data (HTML, JSON, …) are never
 * cached here: display boards are live.
 */
const STATIC_TYPE = /^(text\/css|(text|application)\/(x-)?javascript|image\/|font\/|application\/(x-)?font)/;
const CACHEABLE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

/** The cache-control header to send for a court site's response, or undefined to pass theirs on. */
export function cacheControlFor(method: string, up: Upstream, contentType: string): string | undefined {
  if (method !== "GET" || up.status !== 200 || !STATIC_TYPE.test(contentType)) return undefined;
  // A response that sets a cookie or asks not to be stored (e.g. a CAPTCHA image) is left alone.
  if (up.headers.has("set-cookie")) return undefined;
  if (/no-store|no-cache|private/i.test(up.headers.get("cache-control") ?? "")) return undefined;
  return CACHEABLE;
}
