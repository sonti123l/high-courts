import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import { z } from "zod";
import { HttpError } from "./http-error.js";

/**
 * Route middleware that checks one part of the request against a zod schema.
 * The handler then reads the typed value with `c.req.valid(target)`.
 *
 *   .patch("/:id", validate("param", idParam), validate("json", updateCourt), (c) => …)
 */
export const validate = <Target extends keyof ValidationTargets, Schema extends z.ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      const issues = result.error.issues.map((i) => `${i.path.join(".") || target}: ${i.message}`);
      throw new HttpError(400, `Invalid ${target} — ${issues.join("; ")}`);
    }
  });

/** Reusable pieces for schemas. */
export const id = z.coerce.number().int().positive().max(2_147_483_647);
export const idParam = z.object({ id });
export const httpUrl = z.url({ protocol: /^https?$/ });
