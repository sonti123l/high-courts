import type { CauseListEntry } from "@highcourts/shared";
import { getJson, getPage, postFormPage, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * NIC's "clists" cause-list software, used by Madras High Court (clists-madras, clists-madurai)
 * and Chhattisgarh High Court (benches.site_url: the bench's clists/…/index.php).
 * The page offers list types as radio buttons (clistgroup: 1 Daily, 2 Supplementary…).
 * api/getDate.php?toc=<type> gives the dates a type has a list for; posting the form to
 * courtlist.php gives that day's page, which names the day's complete PDF (pdf_location, or
 * the cfy of ViewCauselistpdf), found under causelists/pdf/.
 */
interface ListType {
  code: string;
  label: string;
}

/** The list types the page offers (commented-out ones dropped). */
function listTypes(html: string): ListType[] {
  const live = html.replace(/<!--[\s\S]*?-->/g, "");
  return [
    ...live.matchAll(/<input[^>]*name="clistgroup"[^>]*value="(\d+)"[^>]*>\s*<label[^>]*>([\s\S]*?)<\/label>/g),
  ].map(([, code, label]) => ({ code: code as string, label: textOf(label as string) }));
}

/** The day's complete PDF, as the result page names it. */
const pdfName = (html: string) =>
  html.match(/id="pdf_location"\s+value="([^"]+\.pdf)"/)?.[1] ??
  html.match(/ViewCauselistpdf\(\)\s*\{\s*var\s+cfy\s*=\s*"([^"]+\.pdf)"/)?.[1];

export async function clistsCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const ymd = date.split("-").reverse().join("-");
  const base = new URL("./", bench.siteUrl);
  const types = listTypes(await getPage(bench.siteUrl));
  if (types.length === 0) throw new Error(`${base.hostname}: no list types on the cause-list page`);

  const published = await Promise.all(
    types.map(async (type) => {
      const dates = await getJson<{ doc: string }[]>(new URL(`api/getDate.php?toc=${type.code}`, base).href);
      return dates.some((d) => d.doc === ymd) ? type : undefined;
    }),
  );
  const lists: { url: string; title: string; kind: string }[] = [];
  for (const type of published) {
    if (!type) continue;
    const page = await postFormPage(new URL("courtlist.php", base).href, { clistgroup: type.code, ct_date: ymd });
    const name = pdfName(page);
    if (name)
      lists.push({
        url: new URL(`causelists/pdf/${encodeURIComponent(name)}`, base).href,
        title: "All courts",
        kind: type.label,
      });
  }
  return pdfEntries(bench, date, lists);
}
