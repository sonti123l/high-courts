/**
 * Rajasthan High Court's "Quick Download" page (hcraj.nic.in/quick-causelist-jdp/) answers a
 * date with a table: court number, judges, and one button per list ("D-A", "S-B", …) whose
 * `data-pdfpath` the page opens as `?path=…`.
 *
 * eCourts shows the same lists as judges + list type ("Daily Part - A"), so a list is matched
 * on both. Judges are written differently ("MR. CHIEF JUSTICE SANJAY K. AGRAWAL" there,
 * "SANJAY K. AGRAWAL" on eCourts), hence the normalising below.
 */

export interface QuickList {
  judges: string[];
  /** e.g. "D-A" (Daily Part - A), "S-B" (Supplementary Part - B). */
  code: string;
  pdfPath: string;
}

/** The lists on the page, one per button. */
export function parseQuickDownload(html: string): QuickList[] {
  const lists: QuickList[] = [];
  for (const [row] of html.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (cells.length < 3) continue;
    const judges = judgeNames(cells[1].replace(/<[^>]+>/g, " "));
    for (const button of cells[2].matchAll(/data-pdfpath=['"]([^'"]+)['"][^>]*>\s*([^<]+?)\s*</gi)) {
      lists.push({ judges, code: button[2].toUpperCase(), pdfPath: button[1] });
    }
  }
  return lists;
}

/** Titles that open a judge's name on the court's page and are left out on eCourts. */
const LEADING_TITLES = /^((HON'?BLE|MR|MRS|MS|DR|CHIEF|JUSTICE)\.?\s+)+/;

/** "MR. JUSTICE A, DR. JUSTICE B" → ["A", "B"]; "(DR)" (deputy registrar) stays as it is. */
export function judgeNames(text: string): string[] {
  return text
    .toUpperCase()
    .replace(/&NBSP;/g, " ")
    .split(",")
    .map((name) => name.replace(/\s+/g, " ").trim().replace(LEADING_TITLES, "").trim())
    .filter(Boolean);
}

/** eCourts' list type → the page's button: "Daily Part - A" → "D-A". Undefined if not of that form. */
export function listCode(listType: string): string | undefined {
  const match = listType.trim().match(/^([A-Za-z])[A-Za-z]*\b.*-\s*([A-Za-z0-9]+)$/);
  return match ? `${match[1]}-${match[2]}`.toUpperCase() : undefined;
}

/**
 * One judge matches when the names are equal or the page's longer form ends with eCourts'
 * (eCourts shows "(DR)" for "DEPUTY REGISTRAR (JUDICIAL) (DR)").
 */
const sameJudge = (ecourts: string, page: string) => ecourts === page || page.endsWith(` ${ecourts}`);

/** The page's list for eCourts' judges and list type, if exactly one fits. */
export function findQuickList(lists: QuickList[], judges: string, listType: string): QuickList | undefined {
  const code = listCode(listType);
  const wanted = judgeNames(judges);
  const fits = lists.filter(
    (list) =>
      list.code === code &&
      list.judges.length === wanted.length &&
      wanted.every((name) => list.judges.some((page) => sameJudge(name, page))),
  );
  return fits.length === 1 ? fits[0] : undefined;
}
