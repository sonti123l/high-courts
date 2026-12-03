import { env } from "../config/env.js";
import { highCourts } from "../data/high-courts.js";
import type { Bench, CourtSummary, HighCourt } from "../@types/court.js";
import { HttpError } from "../utils/http-error.js";

/** Turns one eCourts bench URL into its codes and a readable label. */
function toBench(link: string): Bench | undefined {
    try {
        const url = new URL(link);
        if (url.hostname !== "hcservices.ecourts.gov.in") return undefined;
        const p = url.searchParams;
        const state = p.get("state_cd") ?? "";
        if (!state) return undefined;
        const court = p.get("court_code") ?? "1";
        const stateName = (p.get("stateNm") ?? "Bench").replace(/\.$/, "").trim();
        return { state, dist: p.get("dist_cd") ?? "1", court, label: `${stateName} · court code ${court}`, link };
    } catch {
        return undefined;
    }
}

function summarize(court: HighCourt): CourtSummary {
    const benches: Bench[] = [];
    const missingEnvKeys: string[] = [];
    for (const key of court.benchEnvKeys) {
        const link = env(key);
        const bench = link ? toBench(link) : undefined;
        if (bench) benches.push(bench);
        else missingEnvKeys.push(key);
    }
    return {
        id: court.id,
        name: court.name,
        hasCauseList: court.benchEnvKeys.length > 0,
        benches,
        displayBoard: court.displayBoard ?? null,
        roster: court.roster ?? null,
        missingEnvKeys,
    };
}

export function listCourts(): CourtSummary[] {
    return highCourts.map(summarize);
}

export function getCourt(id: number): CourtSummary {
    const court = highCourts.find((c) => c.id === id);
    if (!court) throw new HttpError(404, `Court ${id} not found`);
    return summarize(court);
}
