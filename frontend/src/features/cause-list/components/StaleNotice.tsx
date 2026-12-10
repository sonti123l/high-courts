import { indiaTime } from "../lib/india-time";

/** Shown when eCourts did not answer and the bench's lists are the API's last saved copy. */
export function StaleNotice({ fetchedAt }: { fetchedAt: string }) {
  return (
    <p className="mx-11 mb-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-xs">
      eCourts is not answering right now. These are the lists as they were at {indiaTime(fetchedAt)} IST; newer lists
      may be missing.
    </p>
  );
}
