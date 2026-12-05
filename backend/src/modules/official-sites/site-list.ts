import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { siteOf } from "./index.js";
import { renderListPage } from "./list-page.js";

/** A cause list a bench's site gives as data, rendered as a page (siteListPath). */
export async function siteList(benchId: number, list: string): Promise<string> {
  const { site, bench } = siteOf(await getBench(benchId));
  if (!site.listPage) throw new HttpError(404, "This court's site has no such list");
  try {
    return renderListPage(await site.listPage(bench, list));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, `The court's website did not give the list (${(error as Error).message})`);
  }
}
