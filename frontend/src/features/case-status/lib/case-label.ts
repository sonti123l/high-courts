import type { CaseType } from "@highcourts/shared";
import type { CaseQuery } from "../api";

/** eCourts names case types "WP - WRIT PETITION": the part before " - " is what people say. */
export const shortName = (type: CaseType) => type.name.split(" - ")[0].trim();

/** e.g. "WP 1000/2024"; "Case 1000/2024" while the case types are still loading. */
export function caseLabel(query: CaseQuery, types: CaseType[] | undefined): string {
  const type = types?.find((t) => t.code === query.caseType);
  return `${type ? shortName(type) : "Case"} ${query.caseNumber}/${query.year}`;
}
