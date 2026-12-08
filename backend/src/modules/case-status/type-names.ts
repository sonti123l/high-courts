import { HttpError } from "../../shared/http/http-error.js";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { fetchCaseTypes } from "./case-types.js";

/** "Adml.S. - ADMIRALTY SUIT" and "Adml.S." → "ADMLS": a case type's short name, for matching. */
export const shortName = (name: string) =>
  name
    .split(" - ")[0]
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/** eCourts' code for the case type the court's site calls `typeName`, for searching eCourts instead. */
/** "CW - CIVIL WRIT PETITION" and "CIVIL WRIT PETITION" → "CIVILWRITPETITION": its full name, for matching. */
const fullName = (name: string) => (name.split(" - ")[1] ?? name).toUpperCase().replace(/[^A-Z0-9]/g, "");

export async function ecourtsTypeFor(bench: EcourtsBenchCodes, typeName: string): Promise<string> {
  const types = await fetchCaseTypes(bench);
  // By short name ("WP"), else by full name (courts whose sites give only that, e.g. Rajasthan).
  const match =
    types.find((t) => shortName(t.name) === shortName(typeName)) ??
    types.find((t) => fullName(t.name) === fullName(typeName));
  if (!match) throw new HttpError(409, `eCourts has no case type matching "${typeName}". Choose the case type again.`);
  return match.code;
}
