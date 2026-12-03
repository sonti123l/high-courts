/** A link to one of the court's own pages (display board, roster). */
export interface CourtLink {
    url: string;
    /** Shown under the link, e.g. when it is the home page rather than the roster itself. */
    note?: string;
}

/** A High Court and the eCourts cause-list page of each of its benches. */
export interface HighCourt {
    id: number;
    name: string;
    /** .env keys holding each bench's eCourts "highcourt_causelist.php" URL. Empty when the court has none yet. */
    benchEnvKeys: string[];
    /** Live display board (courts in session). Undefined when the court publishes none. */
    displayBoard?: CourtLink;
    /** Roster / sitting arrangement of judges. Undefined when none was found. */
    roster?: CourtLink;
}

/** eCourts identifies a bench by state, district and court code. */
export interface BenchParams {
    state: string;
    dist: string;
    court: string;
}

export interface Bench extends BenchParams {
    /** Readable name, e.g. "Madras · court code 2". */
    label: string;
    /** The eCourts page for this bench. */
    link: string;
}

export interface CourtSummary {
    id: number;
    name: string;
    /** False when no eCourts cause-list link is set up for this court. */
    hasCauseList: boolean;
    benches: Bench[];
    displayBoard: CourtLink | null;
    roster: CourtLink | null;
    /** .env keys this court expects that are missing or invalid. */
    missingEnvKeys: string[];
}

export interface CauseListEntry {
    srNo: string;
    /** Judges sitting in this bench. */
    bench: string;
    listType: string;
    date: string;
    /** Path on this API that serves the PDF. */
    pdfPath: string;
}

export interface BenchCauseList {
    bench: Bench;
    entries: CauseListEntry[];
    error?: string;
}

export interface CourtCauseList {
    id: number;
    name: string;
    date: string;
    total: number;
    benches: BenchCauseList[];
}
