import type { CourtSearch } from "@highcourts/shared";

/** One court + the search being run on it. */
export interface Job {
  court: string;
  search: CourtSearch;
}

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
