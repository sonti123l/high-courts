import type { CaseType } from "@highcourts/shared";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { EcourtsSession } from "./ecourts-session.js";

/** "28~WP - Writ Petition(28)" → { code: "28", name: "WP - Writ Petition" }. Code 0 is the "Select" prompt. */
export function parseCaseTypes(text: string): CaseType[] {
  const types = text
    .split("#")
    .map((entry) => entry.split("~").map((part) => part.trim()))
    .filter(([code, name]) => /^\d+$/.test(code ?? "") && code !== "0" && name)
    .map(([code, name]) => ({ code, name: name.replace(/\s*\(\d+\)$/, "") }));
  if (types.length === 0) throw new Error(`eCourts did not return case types: ${text.slice(0, 120)}`);
  return types;
}

export async function fetchCaseTypes(bench: EcourtsBenchCodes): Promise<CaseType[]> {
  return parseCaseTypes(await new EcourtsSession(bench).caseTypes());
}
