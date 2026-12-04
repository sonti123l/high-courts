import type { CourtCauseList } from "@highcourts/shared";
import { useCallback, useEffect, useState } from "react";
import { causeListApi } from "../api";
import { localIsoDate, toApiDate } from "../lib/dates";

/** A court's cause lists for the chosen date. Loads today's on mount; changing the date reloads. */
export function useCauseList(courtId: number, enabled: boolean) {
  const [date, setDate] = useState(() => localIsoDate());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CourtCauseList | null>(null);

  const load = useCallback(
    async (isoDate: string) => {
      setLoading(true);
      setError(null);
      try {
        setResult(await causeListApi.get(courtId, toApiDate(isoDate)));
      } catch (e) {
        setResult(null);
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [courtId],
  );

  // Load on mount and when the court changes; later loads are explicit (date change, refresh).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `date` is read once here on purpose
  useEffect(() => {
    if (enabled) load(date);
  }, [enabled, load]);

  const changeDate = (isoDate: string) => {
    if (!isoDate) return;
    setDate(isoDate);
    load(isoDate);
  };

  return { date, changeDate, refresh: () => load(date), loading, error, result };
}
