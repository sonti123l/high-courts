import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { downloadCauseListPdf, type PdfResult } from "./ecourts.client.js";
import { backupListPath } from "./own-site/backup-list.js";
import { fallbackPageFor } from "./own-site/fallback-pages.js";
import { quickDownloadPdf } from "./own-site/quick-download.client.js";

/**
 * Rajasthan's server takes 13–50 s an answer and now and then times out (Dec 2026), where the
 * same request a moment later succeeds; its form only reads, so asking again is safe.
 */
const OWN_SITE_ATTEMPTS = 2;

/**
 * One list's PDF: from eCourts, or, when eCourts lists it but will not serve it, the court's own
 * copy: from the bench's court-site reader (benches.site: `redirect` to it), or from the page set
 * up for that (benches.fallback_cause_list_url).
 */
export async function causeListPdf(bench: EcourtsBenchCodes, date: string, filename: string): Promise<PdfResult> {
  const fromEcourts = await downloadCauseListPdf(bench, date, filename);
  if (fromEcourts.ok || !fromEcourts.unavailable || !fromEcourts.list) return fromEcourts;
  const page = await fallbackPageFor(bench);
  if (!page) {
    const copy = await backupListPath(bench, date, fromEcourts.list);
    return copy ? { ...fromEcourts, redirect: copy } : fromEcourts;
  }

  const { judges, listType } = fromEcourts.list;
  let reason = "";
  for (let attempt = 1; attempt <= OWN_SITE_ATTEMPTS; attempt++) {
    try {
      const pdf = await quickDownloadPdf(page, date, judges, listType);
      if (pdf) return { ok: true, pdf };
      return { ...fromEcourts, message: `${fromEcourts.message}, and the court's own site does not have it either` };
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
      console.error(
        `[cause-list] own-site PDF attempt ${attempt} failed: ${page} ${date} ${judges} ${listType}:`,
        reason,
      );
    }
  }
  return {
    ok: false,
    unavailable: false,
    message: `eCourts does not serve this list, and the court's own site could not be reached: ${reason}`,
  };
}
