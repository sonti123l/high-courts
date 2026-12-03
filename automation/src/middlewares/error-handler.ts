import type { ErrorHandler, NotFoundHandler } from "hono";
import { HttpError } from "../utils/http-error.js";

/** Every error leaves the API as { error: "message" }. */
export const errorHandler: ErrorHandler = (err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
    console.error(err);
    return c.json({ error: "Something went wrong on the server" }, 500);
};

export const notFoundHandler: NotFoundHandler = (c) => c.json({ error: `No route for ${c.req.method} ${c.req.path}` }, 404);
