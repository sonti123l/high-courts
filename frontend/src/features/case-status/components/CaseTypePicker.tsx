import type { CaseType } from "@highcourts/shared";
import { Check, ChevronDown } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { shortName } from "../lib/case-label";

interface Props {
  id: string;
  types: CaseType[];
  value: string;
  onChange: (code: string) => void;
  className: string;
}

/** Types whose short name starts with the text come first ("wp" → WP, WPA…), then any name containing it. */
function filter(types: CaseType[], text: string): CaseType[] {
  const q = text.trim().toLowerCase();
  if (!q) return types;
  const starts = types.filter((t) => shortName(t).toLowerCase().startsWith(q));
  const contains = types.filter((t) => !starts.includes(t) && t.name.toLowerCase().includes(q));
  return [...starts, ...contains];
}

/**
 * A searchable case-type picker: courts have 25 to 350 types, too many to scroll. Type to
 * filter, ↑/↓ to move, Enter to choose, Esc to close.
 */
export function CaseTypePicker({ id, types, value, onChange, className }: Props) {
  const selected = types.find((t) => t.code === value);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => filter(types, text), [types, text]);

  // Keep the highlighted option in view while moving with the keyboard.
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (type: CaseType) => {
    onChange(type.code);
    setText("");
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + step, 0), matches.length - 1));
    } else if (e.key === "Enter" && open && matches[active]) {
      e.preventDefault(); // choose the type, don't submit the form yet
      choose(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setText("");
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && matches[active] ? `${id}-${matches[active].code}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={open ? text : selected ? selected.name : ""}
        placeholder={selected ? selected.name : "Type to search, e.g. WP"}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`${className} pr-8`}
      />
      <ChevronDown className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-2.5 size-4 text-muted-foreground" />
      {open && (
        <div
          ref={list}
          id={`${id}-list`}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border bg-background p-1 shadow-lg"
        >
          {matches.length === 0 && <div className="px-3 py-2 text-muted-foreground text-sm">No case type matches</div>}
          {matches.map((type, i) => (
            <div
              key={type.code}
              id={`${id}-${type.code}`}
              role="option"
              // focus stays in the input (aria-activedescendant); -1 only makes the option focusable
              tabIndex={-1}
              aria-selected={type.code === value}
              // mousedown, not click: it fires before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                choose(type);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${i === active ? "bg-muted" : ""}`}
            >
              <span className="w-20 shrink-0 font-medium">{shortName(type)}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {type.name.split(" - ").slice(1).join(" - ")}
              </span>
              {type.code === value && <Check className="size-4 shrink-0" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
