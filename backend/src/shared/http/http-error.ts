import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Throw anywhere; the error handler turns it into `{ error: message }` with this status.
 * `retryAfterSeconds` (for 429/503) also goes out as the Retry-After header and in the body.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found`);
