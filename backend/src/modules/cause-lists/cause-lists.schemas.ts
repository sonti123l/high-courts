import { z } from "zod";

/** Cause-list dates are DD-MM-YYYY everywhere in this API (the format eCourts uses). */
export const causeListDate = z
  .string()
  .regex(/^\d{2}-\d{2}-\d{4}$/, "date must be DD-MM-YYYY")
  .refine((date) => {
    const [d, m, y] = date.split("-").map(Number);
    const check = new Date(Date.UTC(y, m - 1, d));
    return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
  }, "date is not a real date");

const ecourtsCode = z.string().regex(/^\d{1,3}$/, "must be a number");

export const causeListQuery = z.object({ date: causeListDate });

/** GET /api/cause-list/pdf — everything needed to fetch one PDF from eCourts. */
export const pdfQuery = z.object({
  state: ecourtsCode,
  dist: ecourtsCode,
  court: ecourtsCode,
  date: causeListDate,
  /** eCourts' encrypted (base64) file name. */
  filename: z.string().regex(/^[A-Za-z0-9+/=]{8,200}$/, "is not an eCourts cause-list file"),
});

/** GET /api/cause-lists/warm-up/:day — which day's lists to read ahead, by Indian date. */
export const warmUpParam = z.object({ day: z.enum(["today", "tomorrow"]) });
