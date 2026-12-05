import type { ErrorHandler, NotFoundHandler } from "hono";
import { HttpError } from "./http-error.js";

interface PgError {
  code?: string;
  detail?: string;
}

/** Postgres errors a client can cause → API answers. Drizzle puts the driver error in `cause`. */
function fromPostgres(error: unknown): HttpError | undefined {
  const pg: PgError | undefined = (error as { cause?: PgError })?.cause ?? (error as PgError);
  switch (pg?.code) {
    case "23505":
      return new HttpError(409, `Already exists: ${pg.detail ?? "duplicate value"}`);
    case "23503":
      return new HttpError(400, `Refers to something that does not exist: ${pg.detail ?? "foreign key"}`);
    case "ECONNREFUSED":
    case "ENOTFOUND":
    case "CONNECT_TIMEOUT":
      return new HttpError(503, "The database is not reachable");
    default:
      return undefined;
  }
}

/** Every error leaves the API as `{ error: "message" }`. */
export const errorHandler: ErrorHandler = (error, c) => {
  const http = error instanceof HttpError ? error : fromPostgres(error);
  if (http?.retryAfterSeconds !== undefined) {
    const retryAfterSeconds = Math.max(1, Math.ceil(http.retryAfterSeconds));
    c.header("Retry-After", String(retryAfterSeconds));
    return c.json({ error: http.message, retryAfterSeconds }, http.status);
  }
  if (http) return c.json({ error: http.message }, http.status);
  console.error(error);
  return c.json({ error: "Something went wrong on the server" }, 500);
};

export const notFoundHandler: NotFoundHandler = (c) =>
  c.json({ error: `No route for ${c.req.method} ${c.req.path}` }, 404);
