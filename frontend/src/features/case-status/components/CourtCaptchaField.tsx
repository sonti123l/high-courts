import { Loader2, RotateCw } from "lucide-react";
import type { useCourtCaptcha } from "../hooks/useCourtCaptcha";

interface Props {
  id: string;
  captcha: ReturnType<typeof useCourtCaptcha>;
  value: string;
  onChange: (value: string) => void;
  inputClass: string;
}

/**
 * The court site's CAPTCHA, typed by the visitor: the search goes to the High Court's own site
 * first. When the site cannot be reached, the form says the search will go to eCourts instead.
 */
export function CourtCaptchaField({ id, captcha, value, onChange, inputClass }: Props) {
  const { state, next } = captcha;
  if (state.status === "off") return null;
  return (
    <div className="grid gap-1 sm:col-span-2 lg:col-span-5">
      <label htmlFor={id} className="text-muted-foreground text-xs">
        Code from the High Court's website
      </label>
      {state.status === "error" ? (
        <p className="text-muted-foreground text-sm">
          The court's website is not answering, so this search will go to eCourts.{" "}
          <button type="button" onClick={next} className="underline underline-offset-2">
            Try the court's site again
          </button>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-9 w-40 items-center justify-center overflow-hidden rounded-lg border bg-white">
            {state.status === "ready" ? (
              <img src={state.image} alt="CAPTCHA from the court's website" className="h-full w-full object-contain" />
            ) : (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </span>
          <button
            type="button"
            onClick={next}
            className="inline-flex size-9 items-center justify-center rounded-lg border transition hover:bg-muted"
            title="A new code"
            aria-label="Show a new code"
          >
            <RotateCw className="size-3.5" />
          </button>
          <input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z0-9]/g, ""))}
            maxLength={12}
            autoComplete="off"
            placeholder="Type the code"
            className={`${inputClass} max-w-48`}
          />
        </div>
      )}
    </div>
  );
}
