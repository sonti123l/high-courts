import { z } from "zod";
import { id } from "../../shared/http/validate.js";
import { courtSearch } from "./court-search.schema.js";

export const courtIdParam = z.object({ courtId: id });

export const putCourtSearch = z.object({
  notes: z.string().nullish(),
  searches: z.array(courtSearch),
});
