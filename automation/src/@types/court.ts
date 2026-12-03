/** A High Court and the eCourts cause-list page of each of its benches. */
export interface HighCourt {
    id: number;
    name: string;
    /** .env keys holding each bench's eCourts "highcourt_causelist.php" URL. */
    benchEnvKeys: string[];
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
    benches: Bench[];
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
