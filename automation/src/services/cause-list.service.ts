import type { BenchCauseList, CourtCauseList } from "../@types/court.js";
import { getCourt } from "./courts.service.js";
import { parseCauseLists, queryCauseLists } from "./ecourts.service.js";
import { HttpError } from "../utils/http-error.js";

/** Entire cause list of one court for a date: every bench is queried in parallel. */
export async function getCourtCauseList(id: number, date: string): Promise<CourtCauseList> {
    const court = getCourt(id);
    if (!court.hasCauseList) {
        throw new HttpError(404, `${court.name} has no eCourts cause list set up yet`);
    }
    if (court.benches.length === 0) {
        throw new HttpError(500, `No cause-list URLs configured for ${court.name}. Missing in automation/.env: ${court.missingEnvKeys.join(", ")}`);
    }

    const benches = await Promise.all(
        court.benches.map(async (bench): Promise<BenchCauseList> => {
            try {
                const { text } = await queryCauseLists(bench, date);
                return { bench, entries: parseCauseLists(text, bench) };
            } catch (e) {
                return { bench, entries: [], error: e instanceof Error ? e.message : String(e) };
            }
        })
    );

    return {
        id: court.id,
        name: court.name,
        date,
        total: benches.reduce((n, b) => n + b.entries.length, 0),
        benches,
    };
}
