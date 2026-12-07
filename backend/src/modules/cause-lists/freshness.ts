import type { CourtCauseList } from "@highcourts/shared";

/**
 * How long a cause list read from eCourts stays good. Courts keep publishing today's and
 * tomorrow's lists (supplementary lists, corrections) through the day, so those are re-read
 * often; a past day's lists no longer change.
 */
const MINUTE_MS = 60_000;
const FRESH_MS = { current: 10 * MINUTE_MS, past: 24 * 60 * MINUTE_MS };

/** Courts publish by Indian time (UTC+5:30), whatever time zone the server runs in. */
const INDIA_OFFSET_MS = 330 * MINUTE_MS;

/** DD-MM-YYYY → YYYY-MM-DD, which sorts by date. */
const sortable = (date: string) => date.split("-").reverse().join("-");

const todayInIndia = (now: Date) => new Date(now.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10);

/** Today in India, or `daysAhead` days later, as DD-MM-YYYY. */
export function indiaDate(daysAhead = 0, now = new Date()): string {
  const day = new Date(Date.parse(todayInIndia(now)) + daysAhead * 24 * 60 * MINUTE_MS);
  return day.toISOString().slice(0, 10).split("-").reverse().join("-");
}

/** True when `date` (DD-MM-YYYY) is before today in India. */
export const isPastDate = (date: string, now = new Date()) => sortable(date) < todayInIndia(now);

/** Whether a copy saved at `fetchedAt` can be served without asking eCourts again. */
export function isFresh(date: string, fetchedAt: Date, now = new Date()): boolean {
  const maxAge = isPastDate(date, now) ? FRESH_MS.past : FRESH_MS.current;
  return now.getTime() - fetchedAt.getTime() < maxAge;
}

/**
 * Cache-Control for GET /api/courts/:id/cause-list. Vercel's CDN keeps the answer for
 * s-maxage, so other visitors get it without this server running; the browser for max-age.
 * An answer with a failed or out-of-date bench is never kept, so the next visit tries again.
 */
export function causeListCacheControl(list: CourtCauseList, now = new Date()): string {
  if (list.benches.some((b) => b.error || b.stale)) return "no-store";
  return isPastDate(list.date, now)
    ? "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400"
    : "public, max-age=60, s-maxage=300, stale-while-revalidate=300";
}

/**
 * Cache-Control for one list's PDF. eCourts' file name is the same on every query and names
 * one list, so its PDF is safe to keep; a week, not forever, in case a court re-uploads a
 * corrected list under the same name.
 */
export const PDF_CACHE_CONTROL = "public, max-age=86400, s-maxage=604800";
