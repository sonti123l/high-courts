import { Clock, Search } from "lucide-react";

/**
 * Placeholder for the searches that are not built yet (case wise, advocate wise).
 * Shows the form they will have, disabled, so the layout is ready for them.
 */
export function ComingSoonSearch({
  title,
  description,
  fields,
}: {
  title: string;
  description: string;
  fields: { label: string; placeholder: string }[];
}) {
  return (
    <div className="flex h-full min-h-0 items-center justify-center overflow-y-auto rounded-2xl border bg-background p-6 shadow-sm">
      <div className="w-full max-w-lg">
        <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
          <Clock className="size-3.5" /> Coming soon
        </span>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>

        <fieldset disabled className="mt-6 grid gap-3 opacity-60 sm:grid-cols-2">
          {fields.map((f) => (
            <label key={f.label} className="grid gap-1 text-xs text-muted-foreground">
              {f.label}
              <input
                placeholder={f.placeholder}
                className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-foreground outline-none"
              />
            </label>
          ))}
          <button
            type="button"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white sm:col-span-2"
          >
            <Search className="size-4" /> Search
          </button>
        </fieldset>
      </div>
    </div>
  );
}
