import { z } from "zod";
import { httpUrl, id } from "../../shared/http/validate.js";
import { parseEcourtsBenchUrl } from "./ecourts-url.js";

const ecourtsUrl = httpUrl.refine((url) => parseEcourtsBenchUrl(url) !== undefined, {
  message: "must be a hcservices.ecourts.gov.in bench page with a state_cd parameter",
});

export const createBench = z.object({
  highCourtId: id,
  name: z.string().trim().min(1),
  ecourtsUrl,
  position: z.number().int().min(0).optional(),
});

export const updateBench = createBench.partial();

export const listBenchesQuery = z.object({ highCourtId: id.optional() });
