import type { CourtCauseList } from "@highcourts/shared";
import { getJson } from "@/lib/api-client";

/** eCourts can be slow: wait up to 90 s. */
const CAUSE_LIST_TIMEOUT_MS = 90_000;

export const causeListApi = {
  /** date is DD-MM-YYYY. */
  get: (courtId: number, date: string) =>
    getJson<CourtCauseList>(
      `/api/courts/${courtId}/cause-list?date=${encodeURIComponent(date)}`,
      CAUSE_LIST_TIMEOUT_MS,
    ),
};
