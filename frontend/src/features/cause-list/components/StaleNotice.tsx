import { indiaTime } from "../lib/india-time";

/** Shown when the source (eCourts, or the court's own site) did not answer and the bench's lists are the API's last saved copy. */
export function StaleNotice({ fetchedAt, source }: { fetchedAt: string; source: string }) {
  return (
    <p className="mx-11 mb-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-xs">
      {source} is not answering right now. These are the lists as they were at {indiaTime(fetchedAt)} IST; newer lists
      may be missing.
    </p>
  );
}
