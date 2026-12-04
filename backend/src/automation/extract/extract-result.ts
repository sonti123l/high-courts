import type { AutomationInput } from "@highcourts/shared";
import type { Page } from "playwright";
import { settle } from "../page.js";
import type { CauseListResult, Job } from "../types.js";
import { extractPage } from "./extract-page.js";

/** Reads the result, following the site's "next page" link so paginated results are complete. */
export async function extractResult(page: Page, job: Job, input: AutomationInput): Promise<CauseListResult> {
  const result = job.search.result ?? {};

  if (result.waitFor) {
    await page
      .locator(result.waitFor)
      .first()
      .waitFor({ state: "attached", timeout: 60_000 })
      .catch(() => undefined);
  }

  const all: CauseListResult = {
    court: job.court,
    search: job.search.label,
    url: page.url(),
    pages: 0,
    tables: [],
    links: [],
    text: "",
  };
  const seen = new Set<string>();

  // Follow the site's "next page" link so paginated results are complete.
  for (let n = 0; n < (result.maxPages ?? 20); n++) {
    const part = await extractPage(page, job, input);
    all.pages++;
    all.tables.push(...part.tables);
    for (const link of part.links) {
      if (!seen.has(link.href)) {
        seen.add(link.href);
        all.links.push(link);
      }
    }
    all.text = all.text ? `${all.text}\n\n${part.text}`.slice(0, 20_000) : part.text;

    const next = result.nextPage ? page.locator(result.nextPage).first() : null;
    if (!next || !(await next.isVisible().catch(() => false))) break;
    await Promise.all([page.waitForNavigation({ timeout: 60_000 }), next.click()]);
    await settle(page);
  }

  return all;
}
