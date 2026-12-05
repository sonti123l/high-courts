import type { LabelledValue } from "@highcourts/shared";

/** eCourts writes a missing value as nothing or as dashes ("--", "---"). */
export const isBlank = (value: string) => /^[\s-]*$/.test(value);

export const Blank = () => <span className="text-muted-foreground/60">—</span>;

/** Label/value lines in eCourts' order, with eCourts' labels; blank values shown as a dash. */
export function FieldsBlock({ fields }: { fields: LabelledValue[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 @md:grid-cols-2 @3xl:grid-cols-3">
      {fields.map((f, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: labels can repeat across courts' pages
        <div key={i} className="min-w-0">
          <dt className="text-muted-foreground text-xs">{f.label}</dt>
          <dd className="mt-0.5 whitespace-pre-line break-words text-sm">{isBlank(f.value) ? <Blank /> : f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Numbered entries (the parties), each as eCourts writes it: "1) Name," then its own lines
 * ("Advocate- X"). The number is set apart only so the names line up.
 */
export function ListBlock({ items }: { items: string[][] }) {
  return (
    <ol className="divide-y">
      {items.map(([first = "", ...more], i) => {
        const numbered = /^(\d+\))\s*(.*)$/.exec(first);
        const [number, name] = numbered ? [numbered[1], numbered[2]] : ["", first];
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: entries have no id and names can repeat
          <li key={i} className="flex gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
            <span className="w-7 shrink-0 text-muted-foreground tabular-nums">{number}</span>
            <div className="min-w-0">
              <p className="break-words">{name}</p>
              {more.map((line, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines of one entry, in order
                <p key={j} className="mt-0.5 break-words text-muted-foreground text-xs">
                  {line}
                </p>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function TextBlock({ text }: { text: string }) {
  return isBlank(text) ? (
    <p className="text-muted-foreground text-sm">Nothing listed</p>
  ) : (
    <p className="whitespace-pre-line text-sm">{text}</p>
  );
}
