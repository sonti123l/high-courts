import type { AutomationInput } from "@highcourts/shared";
import type { Page } from "playwright";
import { fillDateTemplate } from "../dates.js";
import type { CauseListResult, Cell, Job } from "../types.js";

/** Reads one result page: its data tables, the result links, and the visible text. */
export async function extractPage(
  page: Page,
  job: Job,
  input: AutomationInput,
): Promise<Pick<CauseListResult, "tables" | "links" | "text">> {
  const result = job.search.result ?? {};
  const scope = result.scope ?? "body";

  // Sites using DataTables only keep the current page of rows in the DOM: show all rows.
  await page
    .evaluate(() => {
      // biome-ignore lint/suspicious/noExplicitAny: runs inside the court's page, where its jQuery has no types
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
          return (
            nodes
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
                  }),
                ),
              )
              .filter((rows) => rows.length > 1)
          );
        });

  const linkSelector = result.links ? fillDateTemplate(result.links, input.date) : `${scope} a[href$=".pdf" i]`;

  const links = await page.$$eval(linkSelector, (nodes) =>
    nodes.map((node) => {
      const a = node as HTMLAnchorElement;
      const text = (
        a.innerText ||
        a.getAttribute("title") ||
        (a.querySelector("input[value], img[alt]") as HTMLInputElement | null)?.value ||
        a.querySelector("img")?.alt ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim();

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
    }),
  );

  const text = await page
    .locator(scope)
    .first()
    .innerText()
    .then((t) =>
      t
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 20_000),
    )
    .catch(() => "");

  return { tables, links, text };
}
