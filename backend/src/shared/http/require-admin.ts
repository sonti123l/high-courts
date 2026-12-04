import { timingSafeEqual } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { env } from "../../config/env.js";
import { HttpError } from "./http-error.js";

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Put on every route that changes data: needs `Authorization: Bearer <ADMIN_API_KEY>`.
 * Reads stay public because the frontend calls them from the browser.
 */
export const requireAdmin = createMiddleware(async (c, next) => {
  if (!env.adminApiKey) throw new HttpError(503, "Writes are disabled: set ADMIN_API_KEY on the server");
  const token = /^Bearer\s+(.+)$/i.exec(c.req.header("authorization") ?? "")?.[1]?.trim() ?? "";
  if (!token || !sameSecret(token, env.adminApiKey)) throw new HttpError(401, "Missing or wrong admin API key");
  await next();
});
