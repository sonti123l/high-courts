import { type Context, Hono } from "hono";
import { HttpError } from "../../shared/http/http-error.js";
import { type ProxyResponse, proxyCourtSite } from "./court-sites.service.js";
import { hasBody } from "./upstream/types.js";

/** Shown in the frame when its page cannot be opened (an asset or data that fails gets the usual JSON error). */
const FAILED_PAGE = `<!doctype html><meta charset="utf-8"><title>Not available</title>
<body style="font:15px system-ui;padding:48px 24px;text-align:center;color:#555">
This page is not answering right now. Please try again in a few minutes.`;

function failedPage(c: Context, error: unknown) {
  const framed = ["document", "iframe", "frame"].includes(c.req.header("sec-fetch-dest") ?? "");
  if (!framed || !(error instanceof HttpError) || error.status < 500) throw error;
  console.warn(`[court-sites] ${c.req.path}: ${error.message}`);
  return c.html(FAILED_PAGE, error.status);
}

/**
 * Mounted at /api. ALL /api/courts/:id/site/:scheme/:host/* — a page (or asset) of the court's
 * own website, served so it can be shown in an iframe. Not behind the admin key: court pages
 * post their own forms through here.
 */
export const courtSitesRoutes = new Hono().all("/courts/:id/site/*", async (c) => {
  const url = new URL(c.req.url);
  const method = c.req.method.toUpperCase();
  const body = hasBody(method) ? await c.req.arrayBuffer() : undefined;
  let res: ProxyResponse;
  try {
    res = await proxyCourtSite(url.pathname + url.search, { method, body, headers: c.req.raw.headers });
  } catch (error) {
    return failedPage(c, error);
  }
  // 1xx / 204 / 304 must not carry a body.
  const empty = res.status < 200 || res.status === 204 || res.status === 304;
  const sent = empty ? null : (res.body as string | Uint8Array<ArrayBuffer> | null);
  return new Response(sent, { status: res.status, headers: res.headers });
});
