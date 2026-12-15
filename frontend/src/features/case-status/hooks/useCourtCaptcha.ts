import type { CourtCaptcha } from "@highcourts/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { caseStatusApi } from "../api";
import type { CodeAsk } from "./useCaseSearch";

type State =
  | { status: "off" | "loading" }
  | ({ status: "ready" } & CourtCaptcha)
  | { status: "error"; message: string };

/**
 * The court site's CAPTCHA for the next search, on benches searched there first. Nothing is loaded
 * until a search needs it (`ask`, from useCaseSearch): it then comes with the search's answer, so
 * opening the tab, or a case with a saved answer, costs the court's site nothing. `next()` fetches
 * a new one (hard to read, expired, typed wrong); `clear()` hides it once used.
 */
export function useCourtCaptcha(benchId: number, ask: CodeAsk | undefined) {
  const [state, setState] = useState<State>({ status: "off" });
  // Only the latest fetch may set the state.
  const round = useRef(0);

  const next = useCallback(() => {
    const mine = ++round.current;
    setState({ status: "loading" });
    caseStatusApi.courtCaptcha(benchId).then(
      (captcha) => mine === round.current && setState({ status: "ready", ...captcha }),
      (error) =>
        mine === round.current &&
        setState({ status: "error", message: error instanceof Error ? error.message : String(error) }),
    );
  }, [benchId]);

  const clear = useCallback(() => {
    round.current++;
    setState({ status: "off" });
  }, []);

  // A code is for one bench: another bench starts without one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the bench changes
  useEffect(clear, [benchId]);

  // The search asked for a code: show the one it brought, or fetch a new one. Only when it asks
  // (not when the bench changes afterwards).
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when a search asks
  useEffect(() => {
    if (!ask) return;
    if (ask.captcha) {
      round.current++;
      setState({ status: "ready", ...ask.captcha });
    } else next();
  }, [ask]);

  return { state, next, clear };
}
