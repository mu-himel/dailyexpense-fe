"use client";

import { useRef } from "react";
import Icon from "@/components/ui/icon";
import { formatDate } from "@/lib/format";

type DateFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  ariaLabel: string;
};

/**
 * Displays a formatted date and opens the native date picker through a hidden
 * input. Native `<input type="date">` paints its focused day/month/year
 * segment with the platform selection color, which cannot be restyled.
 */
export default function DateField({
  value,
  onChange,
  onFocus,
  ariaLabel,
}: DateFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const formatted = value ? formatDate(value) : "Select date";

  function openPicker() {
    onFocus?.();

    const input = inputRef.current;
    if (!input) return;

    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        // Fall through to focusing the input when the picker is unavailable.
      }
    }

    input.focus();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={openPicker}
        onFocus={onFocus}
        aria-label={`${ariaLabel}: ${formatted}`}
        className="flex h-10 w-full items-center gap-2 px-2 text-left font-mono text-xs text-zinc-900 transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-600"
      >
        <span className="truncate">{formatted}</span>
        <Icon
          name="calendar"
          className="ml-auto h-4 w-4 shrink-0 text-zinc-400"
        />
      </button>

      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      />
    </div>
  );
}
