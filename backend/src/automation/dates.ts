import type { DateFormat } from "@highcourts/shared";
import type { Page } from "playwright";

/** Parses DD-MM-YYYY or YYYY-MM-DD into its parts. */
export function parseDate(date: string): { DD: string; MM: string; YYYY: string } {
  let m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(date);
  if (m) return { DD: m[1], MM: m[2], YYYY: m[3] };

  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (m) return { DD: m[3], MM: m[2], YYYY: m[1] };

  throw new Error(`Invalid date "${date}" (expected DD-MM-YYYY)`);
}

export function formatDate(date: string, format: DateFormat): string {
  const { DD, MM, YYYY } = parseDate(date);
  switch (format) {
    case "DD-MM-YYYY":
      return `${DD}-${MM}-${YYYY}`;
    case "YYYY-MM-DD":
      return `${YYYY}-${MM}-${DD}`;
    case "DDMMYYYY":
      return `${DD}${MM}${YYYY}`;
  }
}

/** Replaces {DD}, {MM} and {YYYY} in a template. */
export function fillDateTemplate(template: string, date: string): string {
  const parts = parseDate(date);
  return template.replace(/\{(DD|MM|YYYY)\}/g, (_, k: keyof typeof parts) => parts[k]);
}

/**
 * Sets a jQuery UI datepicker the same way a click on the calendar would,
 * so the site's onSelect/change handlers run (Calcutta builds its PDF link there).
 */
export async function selectDate(page: Page, selector: string, date: string) {
  const { DD, MM, YYYY } = parseDate(date);

  const value = await page.evaluate(
    ([sel, y, m, d]) => {
      // biome-ignore lint/suspicious/noExplicitAny: runs inside the court's page, where its jQuery has no types
      const $ = (window as any).jQuery;
      if (!$?.datepicker) throw new Error("jQuery UI datepicker not found");

      const input = $(sel).first();
      input.datepicker("setDate", new Date(Number(y), Number(m) - 1, Number(d)));
      // _selectDate writes the formatted value and fires onSelect (or "change").
      $.datepicker._selectDate(input, input.val());
      return input.val() as string;
    },
    [selector, YYYY, MM, DD] as const,
  );

  console.log("Selected date:", value);
  return value;
}
