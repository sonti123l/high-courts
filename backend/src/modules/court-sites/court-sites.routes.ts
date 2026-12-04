import { Hono } from "hono";
import { proxyCourtSite } from "./court-sites.service.js";
import { hasBody } from "./upstream/types.js";

/**
 * Mounted at /api. ALL /api/courts/:id/site/:scheme/:host/* — a page (or asset) of the court's
 * own website, served so it can be shown in an iframe. Not behind the admin key: court pages
 * post their own forms through here.
 */
export const courtSitesRoutes = new Hono().all("/courts/:id/site/*", async (c) => {
  const url = new URL(c.req.url);
  const method = c.req.method.toUpperCase();
  const res = await proxyCourtSite(url.pathname + url.search, {
    method,
    body: hasBody(method) ? await c.req.arrayBuffer() : undefined,
    headers: c.req.raw.headers,
  });
  // 1xx / 204 / 304 must not carry a body.
  const empty = res.status < 200 || res.status === 204 || res.status === 304;
  const body = empty ? null : (res.body as string | Uint8Array<ArrayBuffer> | null);
  return new Response(body, { status: res.status, headers: res.headers });
});
