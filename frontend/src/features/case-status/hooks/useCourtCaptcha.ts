import type { CourtCaptcha } from "@highcourts/shared";
import { useCallback, useEffect, useState } from "react";
import { caseStatusApi } from "../api";

type State =
  | { status: "off" | "loading" }
  | ({ status: "ready" } & CourtCaptcha)
  | { status: "error"; message: string };

/**
 * The court site's CAPTCHA for the next search, on benches searched there first (`enabled`).
 * Each one is used once: `next()` fetches a new one after a search, or when the picture is hard to read.
 */
export function useCourtCaptcha(benchId: number, enabled: boolean) {
  const [state, setState] = useState<State>({ status: "off" });
  const [round, setRound] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `round` asks for a new CAPTCHA
  useEffect(() => {
    if (!enabled) {
      setState({ status: "off" });
      return;
    }
    let current = true;
    setState({ status: "loading" });
    caseStatusApi.courtCaptcha(benchId).then(
      (captcha) => current && setState({ status: "ready", ...captcha }),
      (error) =>
        current && setState({ status: "error", message: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      current = false;
    };
  }, [benchId, enabled, round]);

  const next = useCallback(() => setRound((n) => n + 1), []);
  return { state, next };
}
