/** A link to one of the court's own pages. */
export interface CourtLink {
  url: string;
  /** Shown under the link, e.g. when it is the home page rather than the page itself. */
  note?: string;
}

/** A bench read from eCourts. eCourts identifies a bench by state, district and court code. */
export interface EcourtsBench {
  source: "ecourts";
  id: number;
  /** e.g. "Principal Bench", "Madurai Bench". */
  name: string;
  state: string;
  dist: string;
  court: string;
  /** The bench's eCourts page. */
  link: string;
  /** The court's own cause-list page for the bench, read instead when eCourts does not answer. */
  backupLink?: string;
}

/** A bench read from the court's own website (for courts eCourts does not cover, e.g. Delhi). */
export interface SiteBench {
  source: "site";
  id: number;
  name: string;
  /** The court's own cause-list page. */
  link: string;
}

export type Bench = EcourtsBench | SiteBench;

/** A High Court as GET /api/courts returns it. */
export interface Court {
  id: number;
  name: string;
  /** Map ids (@svg-maps/india) of the states and UTs this court covers, e.g. ["tn", "py"]. */
  stateCodes: string[];
  /** False when the court has no bench set up yet (neither on eCourts nor from its own site). */
  hasCauseList: boolean;
  benches: Bench[];
  /** The court's own cause-list page (where case / advocate searches start). */
  websiteCauseList: CourtLink | null;
  displayBoard: CourtLink | null;
  roster: CourtLink | null;
  /**
   * The court's own case-status search, offered when eCourts cannot answer. It has a CAPTCHA the
   * visitor fills in, so the app links to it rather than searching it.
   */
  caseStatus: CourtLink | null;
  /** Names of benches whose stored eCourts URL is not a valid eCourts bench page. */
  invalidBenches: string[];
}
