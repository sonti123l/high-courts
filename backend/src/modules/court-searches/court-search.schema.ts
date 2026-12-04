import type { CourtSearch, Step } from "@highcourts/shared";
import { z } from "zod";

/**
 * Validation for a court's search config, step by step. Typed as z.ZodType<CourtSearch>,
 * so if the shared type changes and this schema doesn't, the backend stops compiling.
 */

const inputKey = z.enum(["caseType", "caseNumber", "caseYear", "advocateName", "advocateCode", "bench"]);
const selector = z.string().min(1);

const step: z.ZodType<Step> = z.discriminatedUnion("action", [
  z.object({ action: z.literal("click"), selector, navigates: z.boolean().optional() }),
  z.object({ action: z.literal("fill"), selector, input: inputKey }),
  z.object({
    action: z.literal("select"),
    selector,
    value: z.string().optional(),
    input: inputKey.optional(),
    by: z.enum(["value", "label"]).optional(),
    navigates: z.boolean().optional(),
  }),
  z.object({ action: z.literal("autocomplete"), selector, input: inputKey, option: selector }),
  z.object({
    action: z.literal("date"),
    selector,
    format: z.enum(["DD-MM-YYYY", "YYYY-MM-DD", "DDMMYYYY"]),
    mode: z.enum(["fill", "select", "jquery-ui", "bootstrap"]),
  }),
  z.object({
    action: z.literal("captcha"),
    image: selector,
    input: selector,
    mode: z.enum(["ocr", "manual"]),
    expectedPattern: z.string().optional(),
  }),
  z.object({
    action: z.literal("submit"),
    selector,
    navigates: z.boolean().optional(),
    popup: z.boolean().optional(),
  }),
]);

const field = z.object({
  input: inputKey,
  label: z.string().min(1),
  default: z.string().optional(),
  placeholder: z.string().optional(),
  required: z.boolean().optional(),
});

const result = z.object({
  scope: z.string().optional(),
  waitFor: z.string().optional(),
  links: z.string().optional(),
  tables: z.boolean().optional(),
  nextPage: z.string().optional(),
  maxPages: z.number().int().positive().optional(),
});

export const courtSearch: z.ZodType<CourtSearch> = z.object({
  kind: z.enum(["entire", "caseNumber", "advocateName", "advocateCode"]),
  label: z.string().min(1),
  verified: z.boolean(),
  notes: z.string().optional(),
  fields: z.array(field),
  steps: z.array(step).min(1),
  result: result.optional(),
});
