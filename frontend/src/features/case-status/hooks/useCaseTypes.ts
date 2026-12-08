import type { BenchCaseTypes, CaseType } from "@highcourts/shared";
import { useCallback, useEffect, useState } from "react";
import { caseStatusApi } from "../api";

/** Case types hardly change: each bench's list is fetched once per page visit, then reused. */
const loaded = new Map<number, Promise<BenchCaseTypes>>();
/** The lists already in, for reading a type's name without waiting (caseTypeName). */
const ready = new Map<number, CaseType[]>();

function caseTypesOf(benchId: number, fresh: boolean): Promise<BenchCaseTypes> {
  let types = loaded.get(benchId);
  if (!types) {
    types = caseStatusApi.caseTypes(benchId, fresh);
    types.then((t) => ready.set(benchId, t.caseTypes)).catch(() => loaded.delete(benchId)); // a failure is not remembered: retry works
    loaded.set(benchId, types);
  }
  return types;
}

/** The name of a bench's case type, once its list is in: eCourts is asked by name when the court's site fails. */
export const caseTypeName = (benchId: number, code: string) => ready.get(benchId)?.find((t) => t.code === code)?.name;

type State =
  | { status: "loading" }
  /**
   * `courtSite`: searches go to the court's own site first; `captcha`: with its CAPTCHA, which the
   * visitor types.
   */
  | { status: "ready"; types: CaseType[]; captcha: boolean; courtSite: boolean; courtSiteDown: boolean }
  | { status: "error"; message: string };

/** The case types the bench accepts, for the case type dropdown. */
export function useCaseTypes(benchId: number) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    caseTypesOf(benchId, attempt > 0).then(
      (t) =>
        current &&
        setState({
          status: "ready",
          types: t.caseTypes,
          captcha: t.captcha === true,
          courtSite: t.courtSite === true,
          courtSiteDown: t.courtSiteDown === true,
        }),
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
