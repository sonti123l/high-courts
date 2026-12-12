import type { Court } from "@highcourts/shared";

/** The Supreme Court is listed with the High Courts by the API, but has its own tab and no state on the map. */
export const isSupremeCourt = (court: Court) => /^supreme court/i.test(court.name);
