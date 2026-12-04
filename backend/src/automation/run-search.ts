import type { AutomationInput, SearchKind } from "@highcourts/shared";
import { chromium } from "playwright";
import { getCourtSearch } from "../modules/court-searches/court-searches.service.js";
import { extractResult } from "./extract/extract-result.js";
import { settle } from "./page.js";
import { runStep } from "./steps/run-step.js";
import type { CauseListResult, Job } from "./types.js";

const START_TIMEOUT_MS = 90_000;

/**
 * Runs one of a court's configured searches (court_searches table) in a visible Chrome
 * and returns what the site answered. Visible, because some CAPTCHAs are typed by a person.
 */
export async function runSearch(courtId: number, kind: SearchKind, input: AutomationInput): Promise<CauseListResult> {
  const config = await getCourtSearch(courtId);
  if (!config.startUrl) throw new Error(`${config.courtName} has no website cause-list URL to start from.`);

  const search = config.searches.find((s) => s.kind === kind);
  if (!search) {
    const available = config.searches.map((s) => s.kind).join(", ");
    throw new Error(`${config.courtName} has no "${kind}" search. Available: ${available}`);
  }

  const job: Job = { court: config.courtName, search };
  console.log(`Opening ${job.court} — ${search.label}`);
  const browser = await chromium.launch({ headless: false });

  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    let page = await context.newPage();
    await page.goto(config.startUrl, { waitUntil: "domcontentloaded", timeout: START_TIMEOUT_MS });
    await settle(page);

    for (const [i, step] of search.steps.entries()) {
      console.log(`${job.court}: step ${i + 1}/${search.steps.length} ${step.action}`);
      page = await runStep(page, step, input, job);
    }

    const result = await extractResult(page, job, input);
    console.log(
      `${job.court}: ${result.pages} page(s), ${result.tables.length} table(s), ${result.links.length} link(s)`,
    );
    return result;
  } finally {
    await browser.close();
  }
}
