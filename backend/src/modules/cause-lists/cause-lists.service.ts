import type { BenchCauseList, CourtCauseList } from "@highcourts/shared";
import { HttpError } from "../../shared/http/http-error.js";
import { getCourt } from "../courts/courts.service.js";
import { queryCauseLists } from "./ecourts.client.js";
import { parseCauseLists } from "./ecourts.parser.js";

/** Entire cause list of one court for a date. Benches are queried in parallel; one failing doesn't stop the rest. */
export async function getCourtCauseList(courtId: number, date: string): Promise<CourtCauseList> {
  const court = await getCourt(courtId);
  if (!court.hasCauseList) throw new HttpError(404, `${court.name} has no eCourts cause list set up yet`);
  if (court.benches.length === 0) {
    throw new HttpError(
      500,
      `${court.name}: no valid eCourts bench URL (check benches: ${court.invalidBenches.join(", ")})`,
    );
  }

  const benches = await Promise.all(
    court.benches.map(async (bench): Promise<BenchCauseList> => {
      try {
        const { text } = await queryCauseLists(bench, date);
        return { bench, entries: parseCauseLists(text, bench) };
      } catch (error) {
        return { bench, entries: [], error: error instanceof Error ? error.message : String(error) };
      }
    }),
  );

  return {
    id: court.id,
    name: court.name,
    date,
    total: benches.reduce((sum, b) => sum + b.entries.length, 0),
    benches,
  };
}
