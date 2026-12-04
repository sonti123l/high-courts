import type { ComponentProps } from "react";

/** Square icon-only button style, shared by toolbars. */
export const iconButtonClass =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground";

export function IconButton({ className = "", type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={`${iconButtonClass} ${className}`} {...props} />;
}
