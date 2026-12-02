import { chromium, type Page } from "playwright";
import dotenv from "dotenv";
import { pathToFileURL } from "node:url";

import { selectors } from "./src/helpers/constants/selectors.js";
import type { AutomationInput, CourtSearch, SearchKind, Step } from "./src/helpers/constants/selectors.js";

/** One court + the search being run on it. */
interface Job {
    court: string;
    search: CourtSearch;
}

import { fillDateTemplate, formatDate, parseDate, selectDate } from "./src/helpers/selectDate.js";
import { readImage } from "./src/helpers/ocr-test.js";

dotenv.config();

export interface Cell {
    text: string;
    links?: { text: string; href: string }[];
}

export interface ResultLink {
    text: string;
    href: string;
    /** Column heading / rest of the table row, for links like "Download". */
    context?: string;
}

export interface CauseListResult {
    court: string;
    /** Which search produced this (the site's own name for it). */
    search: string;
    url: string;
    /** Number of result pages read. */
    pages: number;
    tables: Cell[][][];
    links: ResultLink[];
    /** Visible text of the result area, for sites that answer with a message. */
    text: string;
}

const MANUAL_CAPTCHA_TIMEOUT = 3 * 60_000;

function requireInput(input: AutomationInput, key: keyof AutomationInput, court: string): string {
    const value = input[key]?.trim();
    if (!value) throw new Error(`${court}: "${key}" is required`);
    return value;
}

async function settle(page: Page) {
    await page.waitForLoadState("domcontentloaded");
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
}

async function runStep(
    page: Page,
    step: Step,
    input: AutomationInput,
    job: Job
): Promise<Page> {
    const court = job.court;
    const el = page.locator(step.action === "captcha" ? step.input : step.selector).first();

    switch (step.action) {
        case "click": {
            await el.waitFor({ state: "visible" });
            if (step.navigates) {
                await Promise.all([page.waitForNavigation(), el.click()]);
                await settle(page);
            } else {
                await el.click();
            }
            return page;
        }

        case "fill": {
            await el.waitFor({ state: "visible" });
            await el.fill(requireInput(input, step.input, court));
            return page;
        }

        case "select": {
            const value = step.input ? input[step.input]?.trim() : step.value;
            if (!value) return page; // optional select left at its default
            await el.waitFor({ state: "attached" });
            const option = step.by === "label" ? { label: value } : { value };
            if (step.navigates) {
                await Promise.all([page.waitForNavigation({ timeout: 60_000 }), el.selectOption(option)]);
                await settle(page);
            } else {
                await el.selectOption(option);
            }
            return page;
        }

        case "autocomplete": {
            await el.waitFor({ state: "visible" });
            await el.fill("");
            await el.pressSequentially(requireInput(input, step.input, court), { delay: 60 });
            const option = page.locator(step.option).first();
            await option.waitFor({ state: "visible", timeout: 15_000 }).catch(() => {
                throw new Error(`${court}: no suggestion matched "${input[step.input]}"`);
            });
            await option.click();
            return page;
        }

        case "date": {
            const value = formatDate(input.date, step.format);

            if (step.mode === "jquery-ui") {
                await el.waitFor({ state: "visible" });
                await selectDate(page, step.selector, input.date);
            } else if (step.mode === "bootstrap") {
                // Click through the bootstrap-datepicker like a person: some sites compute
                // hidden tokens in the picker's change handler (e.g. Bombay).
                const { DD, MM, YYYY } = parseDate(input.date);
                const target = new Date(Number(YYYY), Number(MM) - 1, 1);
                await el.click();
                const days = page.locator(".datepicker-dropdown .datepicker-days").last();
                await days.waitFor({ state: "visible" });
                for (let i = 0; i < 240; i++) {
                    const shown = new Date(Date.parse(`1 ${await days.locator(".datepicker-switch").innerText()}`));
                    if (shown.getFullYear() === target.getFullYear() && shown.getMonth() === target.getMonth()) break;
                    await days.locator(shown < target ? ".next" : ".prev").click();
                }
                await days
                    .locator("td.day:not(.old):not(.new):not(.disabled)", { hasText: new RegExp(`^${Number(DD)}$`) })
                    .first()
                    .click();
            } else if (step.mode === "select") {
                // Options load asynchronously on some sites (e.g. Chhattisgarh).
                await page.waitForFunction(
                    (sel) => (document.querySelector(sel) as HTMLSelectElement | null)?.options.length! > 1,
                    step.selector,
                    { timeout: 20_000 }
                );
                const available = await el.evaluate((s) =>
                    Array.from((s as HTMLSelectElement).options).map((o) => o.value)
                );
                if (!available.includes(value)) {
                    throw new Error(
                        `${court}: no cause list for ${input.date}. Available: ${available.filter(Boolean).join(", ")}`
                    );
                }
                await el.selectOption(value);
            } else {
                await el.waitFor({ state: "visible" });
                await el.fill(value);
            }
            return page;
        }

        case "captcha": {
            await page.locator(step.image).first().waitFor({ state: "visible" });
            const pattern = step.expectedPattern ? new RegExp(step.expectedPattern) : undefined;

            if (step.mode === "manual") {
                console.log(`${court}: waiting for the CAPTCHA to be typed in the browser window...`);
                await page.bringToFront();
                await el.focus();
                // Continue once the value looks complete and the person has stopped
                // typing for 2s (math answers are 1-3 digits, image codes 4-6 chars).
                const looksDone = (v: string) => (pattern ? pattern.test(v) : v.length >= 4);
                const deadline = Date.now() + MANUAL_CAPTCHA_TIMEOUT;
                let last = "";
                let changedAt = Date.now();
                for (;;) {
                    if (Date.now() > deadline) throw new Error(`${court}: CAPTCHA was not entered within 3 minutes`);
                    const v = (await el.inputValue().catch(() => "")).trim();
                    if (v !== last) {
                        last = v;
                        changedAt = Date.now();
                    } else if (looksDone(v) && Date.now() - changedAt >= 2000) {
                        break;
                    }
                    await page.waitForTimeout(400);
                }
                return page;
            }

            const image = page.locator(step.image).first();
            await image.evaluate(async (node) => {
                const img = node as HTMLImageElement;
                if (img.complete && img.naturalWidth > 0) return;
                await new Promise<void>((resolve, reject) => {
                    img.addEventListener("load", () => resolve(), { once: true });
                    img.addEventListener("error", () => reject(new Error("CAPTCHA image failed to load")), { once: true });
                });
            });
            const captcha = await readImage(await image.screenshot(), {
                preset: "digits",
                expectedPattern: pattern,
            });
            console.log("CAPTCHA:", captcha.text, "Confidence:", captcha.confidence);
            if (!captcha.matchedPattern) throw new Error(`${court}: CAPTCHA could not be read reliably`);
            await el.fill(captcha.text);
            return page;
        }

        case "submit": {
            await el.waitFor({ state: "visible" });
            if (step.popup) {
                const [popup] = await Promise.all([page.waitForEvent("popup", { timeout: 60_000 }), el.click()]);
                await settle(popup);
                return popup;
            }
            if (step.navigates) {
                await Promise.all([page.waitForNavigation({ timeout: 60_000 }), el.click()]);
            } else {
                await el.click();
            }
            await settle(page);
            return page;
        }
    }
}

async function extractPage(
    page: Page,
    job: Job,
    input: AutomationInput
): Promise<Pick<CauseListResult, "tables" | "links" | "text">> {
    const result = job.search.result ?? {};
    const scope = result.scope ?? "body";

    // Sites using DataTables only keep the current page of rows in the DOM: show all rows.
    await page
        .evaluate(() => {
            const $ = (window as any).jQuery;
            if (!$?.fn?.dataTable) return;
            for (const t of $.fn.dataTable.tables()) $(t).DataTable().page.len(-1).draw(false);
        })
        .catch(() => undefined);

    const tables: Cell[][][] =
        result.tables === false
            ? []
            : await page.$$eval(`${scope} table, ${scope}:is(table)`, (nodes) => {
                  // No named helper functions in here: tsx wraps them with __name(), which the page lacks.
                  return nodes
                      // Skip layout tables that wrap other tables; the inner tables hold the data.
                      .filter((t) => !t.querySelector("table"))
                      .map((table) =>
                          Array.from((table as HTMLTableElement).rows).map((row) =>
                              Array.from(row.cells).map((cell) => {
                                  const links = Array.from(cell.querySelectorAll("a"))
                                      .filter((a) => !!a.href && !a.href.startsWith("javascript:") && a.getAttribute("href") !== "#")
                                      .map((a) => ({ text: a.innerText.trim() || a.href, href: a.href }));
                                  const text = (cell as HTMLElement).innerText.trim();
                                  return links.length ? { text, links } : { text };
                              })
                          )
                      )
                      .filter((rows) => rows.length > 1);
              });

    const linkSelector = result.links
        ? fillDateTemplate(result.links, input.date)
        : `${scope} a[href$=".pdf" i]`;

    const links = await page.$$eval(linkSelector, (nodes) =>
        nodes.map((node) => {
            const a = node as HTMLAnchorElement;
            const text = (a.innerText || a.getAttribute("title") || (a.querySelector("input[value], img[alt]") as HTMLInputElement | null)?.value || a.querySelector("img")?.alt || "").replace(/\s+/g, " ").trim();

            // Describe links that sit in a table ("Download", a bare date...) using their
            // column heading and the rest of the row.
            const cell = a.closest("td,th") as HTMLTableCellElement | null;
            const row = cell?.parentElement as HTMLTableRowElement | null;
            const table = cell?.closest("table") as HTMLTableElement | null;
            let context = "";
            if (cell && row && table) {
                const header = table.rows[0] !== row ? table.rows[0]?.cells[cell.cellIndex]?.innerText.trim() : "";
                const rest = Array.from(row.cells)
                    .filter((c) => !c.querySelector("a"))
                    .map((c) => c.innerText.trim())
                    // Drop filler cells ("—", "-", "View") so labels stay readable.
                    .filter((t) => t && !/^[-—–·\s]*$/.test(t) && !/^(view|download)$/i.test(t))
                    .join(" · ");
                context = [header && !/^(view|download|link|action|pdf)s?$/i.test(header) ? header : "", rest]
                    .filter(Boolean)
                    .join(" — ")
                    .replace(/\s+/g, " ");
            }
            return { text, href: a.href, context: context || undefined };
        })
    );

    const text = await page
        .locator(scope)
        .first()
        .innerText()
        .then((t) => t.replace(/\n{3,}/g, "\n\n").trim().slice(0, 20_000))
        .catch(() => "");

    return { tables, links, text };
}

async function extractResult(
    page: Page,
    job: Job,
    input: AutomationInput
): Promise<CauseListResult> {
    const result = job.search.result ?? {};

    if (result.waitFor) {
        await page.locator(result.waitFor).first().waitFor({ state: "attached", timeout: 60_000 }).catch(() => undefined);
    }

    const all: CauseListResult = { court: job.court, search: job.search.label, url: page.url(), pages: 0, tables: [], links: [], text: "" };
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

async function openWebsite(id: number, kind: SearchKind, input: AutomationInput): Promise<CauseListResult> {
    const court = selectors.find((selector) => selector.id === id);
    if (!court) throw new Error(`Court configuration ${id} not found.`);

    const search = court.searches.find((s) => s.kind === kind);
    if (!search) {
        throw new Error(
            `${court.court_name} has no "${kind}" search. Available: ${court.searches.map((s) => s.kind).join(", ")}`
        );
    }

    const job: Job = { court: court.court_name, search };
    console.log(`Opening ${court.court_name} — ${search.label}`);

    // Visible browser: needed for searches whose CAPTCHA a person types in.
    const browser = await chromium.launch({ headless: false });

    try {
        const context = await browser.newContext({ ignoreHTTPSErrors: true });
        let page = await context.newPage();

        await page.goto(court.court_cause_list_link, { waitUntil: "domcontentloaded", timeout: 90_000 });
        await settle(page);

        for (const [i, step] of search.steps.entries()) {
            console.log(`${court.court_name}: step ${i + 1}/${search.steps.length} ${step.action}`);
            page = await runStep(page, step, input, job);
        }

        const result = await extractResult(page, job, input);
        console.log(
            `${court.court_name}: ${result.pages} page(s), ${result.tables.length} table(s), ${result.links.length} link(s)`
        );
        return result;
    } catch (error) {
        console.error("Automation failed:", error);
        throw error;
    } finally {
        await browser.close();
    }
}

/**
 * npx tsx open-website.ts <courtId> <kind> <DD-MM-YYYY> [key=value ...]
 *   kind: entire | caseNumber | advocateName | advocateCode
 *   e.g.  npx tsx open-website.ts 6 caseNumber 02-12-2026 caseNumber=WA/1260/2026
 */
async function main() {
    const [id = "10", kind = "entire", date = new Date().toLocaleDateString("en-GB").replaceAll("/", "-"), ...pairs] =
        process.argv.slice(2);

    const court = selectors.find((c) => c.id === Number(id));
    const search = court?.searches.find((s) => s.kind === kind);
    // Start from the configured defaults, then apply key=value overrides.
    const input: AutomationInput = { date };
    for (const f of search?.fields ?? []) if (f.default) input[f.input] = f.default;
    for (const pair of pairs) {
        const [key, ...rest] = pair.split("=");
        (input as Record<string, string>)[key] = rest.join("=");
    }

    console.log("Starting High Court automation...", input);
    const result = await openWebsite(Number(id), kind as SearchKind, input);
    console.log(JSON.stringify({ ...result, tables: result.tables.map((t) => `${t.length} rows`), text: result.text.slice(0, 300) }, null, 2));
}

// Only run main() when executed directly.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        console.error("Execution failed:", error);
        process.exitCode = 1;
    });
}

export { openWebsite };
export type { AutomationInput };
