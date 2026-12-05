import type { SiteBenchRef } from "./types.js";

/** Paths on this API for what a bench's own site serves (routes: official-sites.routes.ts). */

/** A PDF on the bench's site, fetched through the API. */
export function sitePdfPath(bench: Pick<SiteBenchRef, "id">, url: string): string {
  return `/api/official-sites/pdf?${new URLSearchParams({ bench: String(bench.id), url })}`;
}

/**
 * A cause list the site gives as data, not as a PDF: the API renders it as a page.
 * `list` is the site reader's own key for it (OfficialSite.listPage).
 */
export function siteListPath(bench: Pick<SiteBenchRef, "id">, list: string): string {
  return `/api/official-sites/list?${new URLSearchParams({ bench: String(bench.id), list })}`;
}
