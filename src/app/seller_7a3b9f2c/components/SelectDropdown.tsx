"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useClickOutside } from "@/src/hooks/useClickOutside";

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Styled replacement for a native <select>, matching the seller product filters: a button that opens a
 * listbox panel. Closes on outside click or Escape; arrow keys move through the options, Enter picks one.
 * `fullWidth` makes it a form-height (40px) control that fills its container; otherwise it is a compact filter.
 */
export default function SelectDropdown({
  label,
  value,
  options,
  onChange,
  placeholder = "Select",
  fullWidth = false,
  widthClass = "w-44",
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  fullWidth?: boolean;
  widthClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  const selected = options.find((o) => o.value === value);
  const current = selected?.label ?? placeholder;

  // The highlight starts on the selected option each time the list opens, and stays scrolled into view.
  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  useEffect(() => {
    if (open && active >= 0) {
      (listRef.current?.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, active]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      setActive((i) => Math.min(options.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
    } else if ((e.key === "Enter" || e.key === " ") && open && active >= 0) {
      e.preventDefault();
      pick(options[active].value);
    }
  };

  return (
    <div className={`relative ${fullWidth ? "w-full" : `shrink-0 ${widthClass}`}`} ref={ref}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={current}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-[13px] font-semibold transition-colors hover:border-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-100 ${
          fullWidth ? "h-10 text-sm" : "h-9"
        } ${selected ? "text-neutral-900" : "text-neutral-500"} ${open ? "border-primary-800 ring-2 ring-primary-100" : "border-neutral-300"}`}
      >
        <span className="truncate">{current}</span>
        <ChevronDown size={16} className={`shrink-0 text-neutral-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          ref={listRef}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full min-w-44 overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 shadow-lg"
        >
          {options.length === 0 && <p className="px-3 py-2 text-[13px] text-neutral-500">Nothing to choose from</p>}
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o.value)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px] ${
                  i === active ? "bg-neutral-100" : ""
                } ${isSelected ? "bg-primary-50 font-semibold text-primary-900" : "text-neutral-900"}`}
              >
                <span className="truncate">{o.label}</span>
                {isSelected && <Check size={14} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
