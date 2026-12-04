/** Dates in this feature are YYYY-MM-DD in the browser's own time zone (what <input type="date"> uses). */

export function localIsoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function shiftDate(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return localIsoDate(new Date(y, m - 1, d + days));
}

/** YYYY-MM-DD → DD-MM-YYYY (the API's format). */
export const toApiDate = (iso: string) => iso.split("-").reverse().join("-");
