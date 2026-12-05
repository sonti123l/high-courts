import type { CaseMatch } from "./ecourts-session.js";

/**
 * What eCourts' search (showRecords) answered. Its own page checks for "error1" etc., but the
 * live service answers a wrong CAPTCHA with "Invalid Captcha", so only an answer that contains
 * case records counts as found.
 */
export type SearchAnswer =
  | { kind: "found"; matches: CaseMatch[] }
  | { kind: "not-found" }
  | { kind: "bad-captcha" }
  | { kind: "limited" }
  | { kind: "error"; message: string };

/**
 * Records are separated by "##", fields by "~":
 *   internal no ~ WP/1000/2024 ~ parties (with <br/>) ~ CNR ~ court code ~ … ~ … ~ history token
 */
function parseMatches(text: string): CaseMatch[] {
  return text
    .split("##")
    .map((record) => record.split("~").map((field) => field.trim()))
    .filter((fields) => fields.length >= 8 && fields[3])
    .map((f) => ({
      internalNo: f[0],
      caseNumber: f[1],
      title: f[2]
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/\s+/g, " ")
        .trim(),
      cnr: f[3],
      courtCode: f[4],
      token: f[7],
    }));
}

export function readSearchAnswer(text: string): SearchAnswer {
  if (/^(error1|invalid captcha)$/i.test(text)) return { kind: "bad-captcha" };
  if (/^errorDataLimit$/i.test(text)) return { kind: "limited" };
  if (/^error2$/i.test(text)) return { kind: "error", message: "eCourts says the case number is invalid" };
  if (/^error3$/i.test(text)) return { kind: "error", message: "The year must be 4 digits" };
  if (text === "") return { kind: "not-found" };
  const matches = parseMatches(text);
  if (matches.length) return { kind: "found", matches };
  return { kind: "error", message: `eCourts answered: ${text.slice(0, 120)}` };
}
