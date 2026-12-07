import { timingSafeEqual } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { env } from "../../config/env.js";
import { HttpError } from "./http-error.js";

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const bearerOf = (header: string | undefined) => /^Bearer\s+(.+)$/i.exec(header ?? "")?.[1]?.trim() ?? "";

/**
 * Put on every route that changes data: needs `Authorization: Bearer <ADMIN_API_KEY>`.
 * Reads stay public because the frontend calls them from the browser.
 */
export const requireAdmin = createMiddleware(async (c, next) => {
  if (!env.adminApiKey) throw new HttpError(503, "Writes are disabled: set ADMIN_API_KEY on the server");
  const token = bearerOf(c.req.header("authorization"));
  if (!token || !sameSecret(token, env.adminApiKey)) throw new HttpError(401, "Missing or wrong admin API key");
  await next();
});

/**
 * Put on routes for scheduled jobs: Vercel Cron calls them with `Bearer <CRON_SECRET>`.
 * The admin key works too, to run a job by hand.
 */
export const requireCron = createMiddleware(async (c, next) => {
  const secrets = [env.cronSecret, env.adminApiKey].filter((s): s is string => Boolean(s));
  if (secrets.length === 0) throw new HttpError(503, "Scheduled jobs are disabled: set CRON_SECRET on the server");
  const token = bearerOf(c.req.header("authorization"));
  if (!token || !secrets.some((secret) => sameSecret(token, secret))) {
    throw new HttpError(401, "Missing or wrong cron secret");
  }
  await next();
});
