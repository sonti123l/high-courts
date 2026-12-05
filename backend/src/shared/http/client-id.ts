import { createHash } from "node:crypto";
import type { Context } from "hono";

/**
 * Who is asking, for per-visitor limits: a hash of the IP address, never the address itself.
 * On Vercel, x-real-ip and x-forwarded-for are set by Vercel (a client cannot fake them).
 * Locally there is no such header and every request counts as one visitor.
 */
export function clientOf(c: Context): string {
  const ip = c.req.header("x-real-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256").update(`visitor:${ip}`).digest("hex").slice(0, 32);
}
