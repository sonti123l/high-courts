import type { CaseRecord, CaseSearchResult } from "@highcourts/shared";
import { searchWithCaptcha } from "./captcha.js";
import { type CaseKey, keyOf } from "./case-key.js";
import { EcourtsSession } from "./ecourts-session.js";
import { readOrderLink } from "./order-pdf.js";
import { parseCaseHistory } from "./parse/case-history.parser.js";

/** A number can match under old and new numbering; more than this is not one case. */
const MAX_MATCHES = 3;

export type FetchOutcome =
  | { kind: "found"; result: CaseSearchResult; session: string }
  | { kind: "not-found" }
  | { kind: "limited" }
  | { kind: "failed"; message: string };

/**
 * One eCourts search: open a visit, get past the CAPTCHA, search, and read the page of every
 * match in the same visit. Order links point at this API by case key, not by visit, so the same
 * link works for everyone and for later visits (see getOrderPdf).
 */
export async function fetchCase(k: CaseKey, benchId: number): Promise<FetchOutcome> {
  try {
    const session = new EcourtsSession(k);
    await session.open();
    const answer = await searchWithCaptcha(session, k);
    switch (answer.kind) {
      case "not-found":
        return { kind: "not-found" };
      case "limited":
        return { kind: "limited" };
      case "bad-captcha":
        return { kind: "failed", message: "Could not get past eCourts' CAPTCHA. Please try again." };
      case "error":
        return { kind: "failed", message: answer.message };
    }
    const caseParam = keyOf(k);
    const pdfPath = (href: string) => {
      const order = readOrderLink(href);
      return order && `/api/case-status/order-pdf?${new URLSearchParams({ case: caseParam, ...order })}`;
    };
    const cases: CaseRecord[] = [];
    // One at a time: the same eCourts visit, and no burst of requests.
    for (const match of answer.matches.slice(0, MAX_MATCHES)) {
      cases.push(parseCaseHistory(await session.history(match), match, pdfPath));
    }
    return { kind: "found", result: { benchId, cases }, session: session.cookieHeader };
  } catch (error) {
    const reason = error instanceof Error ? ((error.cause as Error | undefined)?.message ?? error.message) : error;
    return { kind: "failed", message: `Could not read eCourts: ${reason}` };
  }
}
