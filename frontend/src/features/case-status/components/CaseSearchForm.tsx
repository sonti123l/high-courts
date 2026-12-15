import type { Court } from "@highcourts/shared";
import { Loader2, RotateCw, Search } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { type CaseQuery, queryKeyOf, type SearchAsk } from "../api";
import type { CodeAsk } from "../hooks/useCaseSearch";
import { useCaseTypes } from "../hooks/useCaseTypes";
import { useCourtCaptcha } from "../hooks/useCourtCaptcha";
import { onEcourts } from "../lib/case-source";
import { CaseTypePicker } from "./CaseTypePicker";
import { CourtCaptchaField } from "./CourtCaptchaField";
import { Field } from "./Field";

interface Props {
  court: Court;
  /** The case in the URL: the form shows it (after a shared link, the back button, a recent chip). */
  query: CaseQuery | null;
  searching: boolean;
  /** Set when the last search needs the court site's CAPTCHA typed (see useCourtCaptcha). */
  codeAsk: CodeAsk | undefined;
  /** `ask`: the court site's CAPTCHA as typed, or eCourts when the court's site is not answering. */
  onSearch: (query: CaseQuery, ask?: Omit<SearchAsk, "refresh">) => void;
}

const inputClass =
  "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

/** Bench (when the court has several), case type, number and year. */
export function CaseSearchForm({ court, query, searching, codeAsk, onSearch }: Props) {
  const [benchId, setBenchId] = useState(query?.benchId ?? court.benches[0].id);
  const [caseType, setCaseType] = useState(query?.caseType ?? "");
  const [caseNumber, setCaseNumber] = useState(query?.caseNumber ?? "");
  const [year, setYear] = useState(query?.year ?? String(new Date().getFullYear()));
  const { state: types, retry } = useCaseTypes(benchId);
  // Benches searched on the court's own site first: the visitor types its CAPTCHA, shown only
  // once a search needs it (no saved answer will do).
  const courtFirst = types.status === "ready" && types.captcha;
  const captcha = useCourtCaptcha(benchId, codeAsk);
  const [code, setCode] = useState("");
  // A court that is not on eCourts cannot be searched without its code.
  const hasEcourts = onEcourts(court, benchId);
  const id = useId();
  const numberInput = useRef<HTMLInputElement>(null);

  // A case chosen elsewhere (recent chip, back button) fills the form. Keyed on the values:
  // the parent builds a new query object on every render, and typing must not be overwritten.
  const queryKey = query ? queryKeyOf(query) : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the case changes, not the object
  useEffect(() => {
    if (!query) return;
    setBenchId(query.benchId);
    setCaseType(query.caseType);
    setCaseNumber(query.caseNumber);
    setYear(query.year);
  }, [queryKey]);

  // A code shown must be typed; none shown: the search asks for one if it needs it.
  const codeReady =
    captcha.state.status === "off" ||
    (hasEcourts && captcha.state.status === "error") ||
    (captcha.state.status === "ready" && code !== "");
  const valid = caseType !== "" && /^\d{1,7}$/.test(caseNumber) && /^\d{4}$/.test(year) && codeReady;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const query = { benchId, caseType, caseNumber, year };
    const typeName = types.status === "ready" ? types.types.find((t) => t.code === caseType)?.name : undefined;
    if (captcha.state.status === "ready") {
      onSearch(query, { court: { visitId: captcha.state.visitId, captcha: code } });
      setCode("");
      captcha.clear(); // each code is used once; the next search brings a new one if it needs it
    } else if (courtFirst && captcha.state.status === "error" && typeName) onSearch(query, { ecourts: { typeName } });
    // The court's site was down when the types were read: these are eCourts' codes, for eCourts.
    else if (types.status === "ready" && types.courtSiteDown) onSearch(query, { ecourts: {} });
    else onSearch(query);
  };

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-2xl border bg-background p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end"
    >
      {court.benches.length > 1 && (
        <Field id={`${id}-bench`} label="Bench" className="sm:col-span-2 lg:col-span-5">
          <select
            id={`${id}-bench`}
            value={benchId}
            onChange={(e) => {
              setBenchId(Number(e.target.value));
              setCaseType(""); // case type codes differ between benches
            }}
            className={inputClass}
          >
            {court.benches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field id={`${id}-type`} label="Case type" className="sm:col-span-2">
        {types.status === "ready" ? (
          <CaseTypePicker
            id={`${id}-type`}
            types={types.types}
            value={caseType}
            onChange={(code) => {
              setCaseType(code);
              numberInput.current?.focus(); // the next thing to fill in
            }}
            className={inputClass}
          />
        ) : types.status === "error" ? (
          <button
            id={`${id}-type`}
            type="button"
            onClick={retry}
            className={`${inputClass} inline-flex items-center gap-2 text-destructive`}
            title={types.message}
          >
            <RotateCw className="size-3.5" /> Could not load case types — retry
          </button>
        ) : (
          <input id={`${id}-type`} disabled placeholder="Loading case types…" className={inputClass} />
        )}
        {types.status === "error" && court.caseStatus && (
          <a
            href={court.caseStatus.url}
            target="_blank"
            rel="noreferrer"
            className="text-xs underline underline-offset-2"
          >
            Search in a new tab
          </a>
        )}
      </Field>

      <Field id={`${id}-number`} label="Case number">
        <input
          id={`${id}-number`}
          ref={numberInput}
          value={caseNumber}
          onChange={(e) => setCaseNumber(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          maxLength={7}
          placeholder="e.g. 1000"
          className={inputClass}
        />
      </Field>

      <Field id={`${id}-year`} label="Year">
        <input
          id={`${id}-year`}
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          maxLength={4}
          placeholder="e.g. 2024"
          className={inputClass}
        />
      </Field>

      <CourtCaptchaField
        id={`${id}-code`}
        captcha={captcha}
        thenEcourts={hasEcourts}
        value={code}
        onChange={setCode}
        inputClass={inputClass}
      />

      <button
        type="submit"
        disabled={!valid || searching}
        title={valid ? undefined : "Choose a case type, enter the case number, a 4-digit year and any code shown"}
        className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 font-medium text-sm text-white transition hover:bg-zinc-800 disabled:opacity-50 sm:col-span-2 lg:col-span-1"
      >
        {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        Search
      </button>
    </form>
  );
}
