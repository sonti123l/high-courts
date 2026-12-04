import type { ContentfulStatusCode } from "hono/utils/http-status";

/** Throw anywhere; the error handler turns it into `{ error: message }` with this status. */
export class HttpError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found`);
