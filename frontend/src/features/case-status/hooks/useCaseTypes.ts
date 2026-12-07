import type { CaseType } from "@highcourts/shared";
import { useCallback, useEffect, useState } from "react";
import { caseStatusApi } from "../api";

/** Case types hardly change: each bench's list is fetched once per page visit, then reused. */
const loaded = new Map<number, Promise<CaseType[]>>();

function caseTypesOf(benchId: number, fresh: boolean): Promise<CaseType[]> {
  let types = loaded.get(benchId);
  if (!types) {
    types = caseStatusApi.caseTypes(benchId, fresh).then((r) => r.caseTypes);
    types.catch(() => loaded.delete(benchId)); // a failure is not remembered: retry works
    loaded.set(benchId, types);
  }
  return types;
}

type State = { status: "loading" } | { status: "ready"; types: CaseType[] } | { status: "error"; message: string };

/** The case types the bench accepts, for the case type dropdown. */
export function useCaseTypes(benchId: number) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the load on retry
  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    caseTypesOf(benchId, attempt > 0).then(
      (types) => current && setState({ status: "ready", types }),
      (error) =>
        current && setState({ status: "error", message: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      current = false;
    };
  }, [benchId, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
