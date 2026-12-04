import { SearchX } from "lucide-react";

/** Shown in a tab the court has no data for. */
export function MissingSection({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border bg-background p-10 text-center shadow-sm">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </span>
      <h2 className="font-semibold text-lg">{title}</h2>
      <p className="max-w-md text-muted-foreground text-sm">{text}</p>
    </div>
  );
}
