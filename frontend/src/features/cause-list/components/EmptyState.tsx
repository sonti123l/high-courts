import { Inbox } from "lucide-react";

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-muted-foreground text-sm">
      <Inbox className="size-8 text-muted-foreground/60" />
      <p>{text}</p>
    </div>
  );
}
