import type { Bench } from "@highcourts/shared";
import { runBatch } from "../../shared/resilience/job-batch.js";
import { listCourts } from "../courts/courts.service.js";
import { benchKey, readSavedLists, type SavedList } from "./cause-list-cache.js";
import { indiaDate } from "./freshness.js";
import { listKey, refreshOnce } from "./refresh.js";

/**
 * Reads every bench's cause lists before visitors ask for them, so nobody waits for eCourts:
 * visitors get the saved copy at once (cause-lists.service.ts). It runs every 30 minutes through
 * the court day and hourly on the evening before (.github/workflows/warm-up.yml), with Vercel Cron
 * (vercel.json) as a backup in the morning and evening.
 *
 * A bench whose copy was saved in the last 20 minutes is skipped: a visitor's background refresh
 * or the previous run already read it. This is checked again just before each read, because the
 * two schedules can overlap. A bench that failed gets one more try at the end of the run.
 */
const RECENT_MS = 20 * 60_000;
/** Benches read at once: a trickle, not a burst (eCourts limits us; MP allows ~60 requests a minute). */
const AT_ONCE = 4;
/** No bench is started after this, so reads in flight end inside the function's 300 s limit. */
const START_WINDOW_MS = 200_000;
/** Pause before failed benches are tried again: longer than a paused site stays paused (circuit-breaker.ts). */
const RETRY_AFTER_MS = 40_000;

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
  const isRecent = (saved: Map<string, SavedList>, { bench }: Job) => {
    const copy = saved.get(benchKey(listKey(bench)));
    return copy !== undefined && Date.now() - copy.fetchedAt.getTime() < RECENT_MS;
  };
  const saved = await readSavedLists(
    jobs.map((job) => listKey(job.bench)),
    date,
  );
  const due = jobs.filter((job) => !isRecent(saved, job));

  const report: WarmUpReport = { date, read: 0, skipped: jobs.length - due.length, failed: [], notReached: 0 };
  const readBench = async (job: Job) => {
    if (isRecent(await readSavedLists([listKey(job.bench)], date), job)) {
      report.skipped++;
      return;
    }
    await refreshOnce(job.bench, date);
    report.read++;
  };
  const { failed, notReached } = await runBatch(due, readBench, {
    atOnce: AT_ONCE,
    startWindowMs: START_WINDOW_MS - (Date.now() - started),
    retryAfterMs: RETRY_AFTER_MS,
  });
  report.failed = failed.map(({ job, error }) => ({ court: job.court, bench: job.bench.name, error }));
  report.notReached = notReached.length;
  console.info(`[warm-up] ${date}: ${JSON.stringify({ ...report, failed: report.failed.length })}`);
  for (const f of report.failed) console.error(`[warm-up] ${date} ${f.court} / ${f.bench}: ${f.error}`);
  return report;
}
