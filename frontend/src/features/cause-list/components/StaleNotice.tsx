import { indiaTime } from "../lib/india-time";

/** Shown when the bench could not be read again and the bench's lists are the API's last saved copy. */
export function StaleNotice({ fetchedAt }: { fetchedAt: string }) {
  return (
    <p className="mx-11 mb-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-xs">
      Newer lists could not be loaded right now. These are the lists as they were at {indiaTime(fetchedAt)} IST; some
      may be missing.
    </p>
  );
}
