import { createHash } from "node:crypto";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { env } from "../../config/env.js";

/**
 * The caller's IP address, as far as it can be trusted. A visitor can send any x-forwarded-for
 * they like; only the entries our own proxies add are real, and each proxy adds its caller at
 * the end. So:
 * - On Vercel, Vercel sets x-real-ip itself (a client cannot fake it).
 * - Elsewhere with TRUSTED_PROXY_HOPS = n (AWS: 1 for a load balancer, 2 for CloudFront + a load
 *   balancer), the caller is the n-th entry from the end of x-forwarded-for.
 * - With no proxy in front (0), it is the address of the connection itself.
 */
function ipOf(c: Context): string {
  if (env.isVercel) return c.req.header("x-real-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const hops = env.trustedProxyHops;
  if (hops > 0) {
    const chain = (c.req.header("x-forwarded-for") ?? "").split(",").map((ip) => ip.trim());
    return chain[Math.max(0, chain.length - hops)] ?? "";
  }
  try {
    return getConnInfo(c).remote.address ?? "";
  } catch {
    return ""; // not running on @hono/node-server (tests calling app.fetch directly)
  }
}

/**
 * Who is asking, for per-visitor limits: a hash of the IP address, never the address itself.
 * Without any address every request counts as one visitor ("local").
 */
export function clientOf(c: Context): string {
  const ip = ipOf(c) || "local";
  return createHash("sha256").update(`visitor:${ip}`).digest("hex").slice(0, 32);
}
