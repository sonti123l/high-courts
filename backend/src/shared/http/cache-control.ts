import type { MiddlewareHandler } from "hono";

/**
 * Court data (courts, benches, search configs) changes only when an admin edits it, yet every
 * page load asks for it. Vercel's CDN may keep a successful read for 5 minutes and serve a kept
 * copy while it refreshes it, so the function and the database see a few reads per region
 * every 5 minutes instead of one per visitor. Browsers keep it for a minute. An admin's edit
 * shows within 5 minutes.
 */
export const COURT_DATA_CACHE = "public, max-age=60, s-maxage=300, stale-while-revalidate=86400";

/** Sets COURT_DATA_CACHE on successful GETs that did not set their own Cache-Control. */
export const cacheCourtData: MiddlewareHandler = async (c, next) => {
  await next();
  if (c.req.method === "GET" && c.res.status === 200 && !c.res.headers.has("cache-control")) {
    c.res.headers.set("cache-control", COURT_DATA_CACHE);
  }
};
