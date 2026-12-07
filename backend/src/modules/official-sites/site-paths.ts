import type { SiteBenchRef } from "./types.js";

/** Paths on this API for what a bench's own site serves (routes: official-sites.routes.ts). */

/** A PDF on the bench's site, fetched through the API. */
export function sitePdfPath(bench: Pick<SiteBenchRef, "id">, url: string): string {
  return `/api/official-sites/pdf?${new URLSearchParams({ bench: String(bench.id), url })}`;
}

/**
 * A PDF the site links only with an expiring address: `file` is the reader's key for it, and the
 * API asks the site for the current address when it is opened (OfficialSite.fileUrl).
 */
export function siteFilePath(bench: Pick<SiteBenchRef, "id">, file: string): string {
  return `/api/official-sites/pdf?${new URLSearchParams({ bench: String(bench.id), file })}`;
}

/**
 * A cause list the site gives as data, not as a PDF: the API renders it as a page.
 * `list` is the site reader's own key for it (OfficialSite.listPage).
 */
export function siteListPath(bench: Pick<SiteBenchRef, "id">, list: string): string {
  return `/api/official-sites/list?${new URLSearchParams({ bench: String(bench.id), list })}`;
}
