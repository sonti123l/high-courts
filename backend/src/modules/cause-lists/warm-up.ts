import type { Bench } from "@highcourts/shared";
import { listCourts } from "../courts/courts.service.js";
import { benchKey, readSavedLists } from "./cause-list-cache.js";
import { listKey, refreshBenchList } from "./cause-lists.service.js";
import { indiaDate } from "./freshness.js";

/**
 * Reads every bench's cause lists before visitors ask for them (Vercel Cron, see vercel.json).
 * Lists are otherwise read only when someone opens them, so a list nobody had opened yet was an
 * error whenever eCourts or the court's site was down. With a copy saved in the morning, the
 * visitor gets that copy, marked as old, instead.
 *
 * A bench whose copy was saved in the last few hours is skipped: each window has two runs an hour
 * apart, and the second only reads what the first did not get to or could not read.
 */
const RECENT_MS = 3 * 60 * 60_000;
/** Benches read at once: a trickle, not a burst (eCourts limits us; MP allows ~60 requests a minute). */
const AT_ONCE = 4;
/** No bench is started after this, so reads in flight end inside the function's 300 s limit. */
const START_WINDOW_MS = 200_000;

interface Job {
  court: string;
  bench: Bench;
}

export interface WarmUpReport {
  date: string;
  /** Benches read and saved now. */
  read: number;
  /** Benches with a recent copy already. */
  skipped: number;
  failed: { court: string; bench: string; error: string }[];
  /** Benches not started before the time ran out: the window's next run reads them. */
  notReached: number;
}

/** Reads today's (0) or tomorrow's (1) lists, by Indian date, for every bench that has some. */
export async function warmUpCauseLists(daysAhead: number, now = new Date()): Promise<WarmUpReport> {
  const started = Date.now();
  const date = indiaDate(daysAhead, now);
  const jobs: Job[] = (await listCourts())
    .filter((court) => court.hasCauseList)
    .flatMap((court) => court.benches.map((bench) => ({ court: court.name, bench })));
  const saved = await readSavedLists(
    jobs.map((job) => listKey(job.bench)),
    date,
  );
  const due = jobs.filter((job) => {
    const copy = saved.get(benchKey(listKey(job.bench)));
    return !copy || now.getTime() - copy.fetchedAt.getTime() >= RECENT_MS;
  });

  const report: WarmUpReport = { date, read: 0, skipped: jobs.length - due.length, failed: [], notReached: 0 };
  let next = 0;
  const worker = async () => {
    while (next < due.length && Date.now() - started < START_WINDOW_MS) {
      const job = due[next++] as Job;
      try {
        await refreshBenchList(job.bench, date);
        report.read++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        report.failed.push({ court: job.court, bench: job.bench.name, error: message });
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  report.notReached = due.length - next;
  console.info(`[warm-up] ${date}: ${JSON.stringify({ ...report, failed: report.failed.length })}`);
  for (const f of report.failed) console.error(`[warm-up] ${date} ${f.court} / ${f.bench}: ${f.error}`);
  return report;
}
