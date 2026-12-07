import { z } from "zod";
import { httpUrl, id } from "../../shared/http/validate.js";

const optionalUrl = httpUrl.nullish();
const optionalNote = z.string().trim().min(1).nullish();

export const createCourt = z.object({
  /** Optional: omit to get the next free id. */
  id: id.optional(),
  name: z.string().trim().min(1),
  /** Map ids (@svg-maps/india), e.g. ["tn", "py"]. */
  stateCodes: z.array(z.string().regex(/^[a-z]{2}$/, "state codes are 2 lowercase letters")).optional(),
  websiteCauseListUrl: optionalUrl,
  displayBoardUrl: optionalUrl,
  displayBoardNote: optionalNote,
  rosterUrl: optionalUrl,
  rosterNote: optionalNote,
  caseStatusUrl: optionalUrl,
});

export const updateCourt = createCourt.omit({ id: true }).partial();
