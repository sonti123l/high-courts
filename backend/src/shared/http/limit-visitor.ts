import { createMiddleware } from "hono/factory";
import { WindowCounter } from "../resilience/window-counter.js";
import { clientOf } from "./client-id.js";
import { HttpError } from "./http-error.js";

const WINDOW_MS = 10 * 60_000;

/**
 * At most `max` requests per visitor every 10 minutes, on routes that make this server ask
 * another site: one script must not get our address blocked there for everyone. A whole office or
 * court Wi-Fi can share one address, so the limits are far above what a person does.
 *
 * Counted per server instance (no database trip per request), so it is a brake, not an exact quota.
 * Answers served by the CDN never reach it. Searches that go through the line have their own exact
 * limit in the database (case-status.service.ts).
 */
export function limitVisitor(max: number) {
  const counter = new WindowCounter(max, WINDOW_MS);
  return createMiddleware(async (c, next) => {
    const wait = counter.take(clientOf(c));
    if (wait > 0) {
      throw new HttpError(429, "Too many requests in a short time. Please wait a few minutes and try again.", wait);
    }
    await next();
  });
}

/** Lists and PDFs: one shared allowance across their routes. */
export const limitDocuments = limitVisitor(300);
