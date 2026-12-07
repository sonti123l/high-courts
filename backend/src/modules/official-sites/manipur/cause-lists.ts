import type { CauseListEntry } from "@highcourts/shared";
import { getPage, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Manipur High Court's cause-list page (hcmimphal.nic.in/causelist.html) lists each bench's PDF
 * (causelist/<n>.pdf, titled "3941-(Hon'ble The Chief Justice & …)") under a heading
 * "CAUSE LIST for Date DD-MM-YYYY". Older links stay in the page as HTML comments.
 */
export async function manipurCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const html = (await getPage(bench.siteUrl)).replace(/<!--[\s\S]*?-->/g, "");
  const sections = html.split(/CAUSE LIST for Date\s*/i).slice(1);
  const lists = sections
    .filter((section) => section.startsWith(date))
    .flatMap((section) =>
      [...section.matchAll(/<a\b[^>]*href="((?:\.\/)?causelist\/[^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi)].map(
        ([, href, text]) => {
          const title = textOf(text as string).replace(/^\d+-\(|\)$/g, "");
          return { url: new URL(href as string, bench.siteUrl).href, title, kind: "Cause list" };
        },
      ),
    );
  return pdfEntries(bench, date, lists);
}
