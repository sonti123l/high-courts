/**
 * Which High Court covers each state / union territory on the map.
 * Keys are the ids used by @svg-maps/india; values are court ids from the API
 * (automation/src/data/high-courts.ts).
 */
export const STATE_TO_COURT: Record<string, number> = {
  ap: 1, // Andhra Pradesh
  tg: 2, // Telangana
  tn: 3, // Tamil Nadu — Madras
  py: 3, // Puducherry — Madras
  ka: 4, // Karnataka
  up: 5, // Uttar Pradesh — Allahabad
  kl: 6, // Kerala
  ld: 6, // Lakshadweep — Kerala
  mh: 7, // Maharashtra — Bombay
  ga: 7, // Goa — Bombay
  dn: 7, // Dadra and Nagar Haveli — Bombay
  dd: 7, // Daman and Diu — Bombay
  wb: 8, // West Bengal — Calcutta
  an: 8, // Andaman and Nicobar — Calcutta
  ct: 9, // Chhattisgarh
  as: 10, // Assam — Gauhati
  ar: 10, // Arunachal Pradesh — Gauhati
  nl: 10, // Nagaland — Gauhati
  mz: 10, // Mizoram — Gauhati
  gj: 11, // Gujarat
  hp: 12, // Himachal Pradesh
  jk: 13, // Jammu & Kashmir and Ladakh
  jh: 14, // Jharkhand
  mn: 15, // Manipur
  ml: 16, // Meghalaya
  or: 17, // Odisha — Orissa
  br: 18, // Bihar — Patna
  rj: 19, // Rajasthan
  sk: 20, // Sikkim
  tr: 21, // Tripura
  ut: 22, // Uttarakhand
  dl: 23, // Delhi
  mp: 24, // Madhya Pradesh
  pb: 25, // Punjab — Punjab & Haryana
  hr: 25, // Haryana — Punjab & Haryana
  ch: 25, // Chandigarh — Punjab & Haryana
};

/** State names for a court id, e.g. 10 → ["Arunachal Pradesh", "Assam", …]. */
export function statesOfCourt(courtId: number, names: Record<string, string>): string[] {
  return Object.entries(STATE_TO_COURT)
    .filter(([, id]) => id === courtId)
    .map(([state]) => names[state])
    .filter(Boolean)
    .sort();
}
