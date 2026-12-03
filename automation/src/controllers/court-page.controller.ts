import type { Context } from "hono";
import { proxyCourtSite } from "../services/court-frame.service.js";

const pathAndQuery = (c: Context) => {
    const u = new URL(c.req.url);
    return u.pathname + u.search;
};

async function respond(c: Context) {
    const method = c.req.method.toUpperCase();
    const res = await proxyCourtSite(pathAndQuery(c), {
        method,
        body: method === "GET" || method === "HEAD" ? undefined : await c.req.arrayBuffer(),
        headers: c.req.raw.headers,
    });
    // 1xx / 204 / 304 must not carry a body.
    const empty = res.status < 200 || res.status === 204 || res.status === 304;
    const body = empty ? null : (res.body as string | Uint8Array<ArrayBuffer> | null);
    return new Response(body, { status: res.status, headers: res.headers });
}

/**
 * ALL /api/courts/:id/site/:scheme/:host/*
 * A page (or asset) of the court's own website — display board, roster, … — served so
 * it can be shown as-is in an iframe.
 */
export const courtSiteHandler = respond;
