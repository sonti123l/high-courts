import { indiaTime } from "../lib/india-time";

/**
 * When the bench's lists were last read. Lists are answered from the copy the backend keeps
 * refreshing (every 30 minutes in the court day), so a list published since may take that long.
 */
export function UpdatedAt({ fetchedAt }: { fetchedAt: string }) {
  return <p className="px-11 pb-3 text-muted-foreground text-xs">Updated {indiaTime(fetchedAt)} IST</p>;
}
