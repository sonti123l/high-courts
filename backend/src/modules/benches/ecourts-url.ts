/** eCourts identifies a bench by state, district and court code. */
export interface EcourtsBenchCodes {
  state: string;
  dist: string;
  court: string;
}

const ECOURTS_HOST = "hcservices.ecourts.gov.in";

/**
 * Reads the codes out of a bench's eCourts page URL, e.g.
 *   https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=10&dist_cd=1&court_code=2
 * Returns undefined for anything that is not such a page.
 */
export function parseEcourtsBenchUrl(link: string): EcourtsBenchCodes | undefined {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return undefined;
  }
  if (url.hostname !== ECOURTS_HOST) return undefined;
  const state = url.searchParams.get("state_cd");
  if (!state) return undefined;
  return {
    state,
    dist: url.searchParams.get("dist_cd") ?? "1",
    court: url.searchParams.get("court_code") ?? "1",
  };
}
