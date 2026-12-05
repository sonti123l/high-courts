import { z } from "zod";
import { id } from "../../shared/http/validate.js";
import { KEY_PATTERN } from "./case-key.js";

/** GET /api/case-status/search */
export const searchQuery = z.object({
  benchId: id,
  /** A code from the bench's case types: eCourts' are numbers, a court site's may be names ("W.P.(C)"). */
  caseType: z.string().regex(/^[A-Za-z0-9 .()/&-]{1,40}$/, "must be a case type code"),
  caseNumber: z.string().regex(/^\d{1,7}$/, "must be digits only"),
  year: z
    .string()
    .regex(/^\d{4}$/, "must be 4 digits")
    .refine((y) => Number(y) >= 1950 && Number(y) <= new Date().getFullYear() + 1, "is not a plausible year"),
  /** Ask eCourts again even if a recent answer is stored. */
  refresh: z
    .enum(["1", "0"])
    .optional()
    .transform((v) => v === "1"),
});

/** GET /api/case-status/search/jobs/:jobId */
export const jobParam = z.object({ jobId: z.string().uuid("is not a search id") });

/** GET /api/case-status/order-pdf — the link the search answer gave for an order. */
export const orderPdfQuery = z.object({
  case: z.string().regex(KEY_PATTERN, "is not a case"),
  filename: z.string().regex(/^[A-Za-z0-9+/=]{8,300}$/, "is not an eCourts order file"),
  caseno: z.string().regex(/^[A-Za-z0-9/().\- ]{1,60}$/, "is not a case number"),
  cCode: z.string().regex(/^\d{1,3}$/, "must be a number"),
  cino: z.string().regex(/^[A-Z0-9]{16}$/, "is not a CNR"),
});
