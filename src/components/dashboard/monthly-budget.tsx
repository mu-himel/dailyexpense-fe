"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/icon";
import { formatCurrency } from "@/lib/format";

type MonthlyBudgetProps = {
  /** Month label for the selected tab, e.g. "Dec 2026". */
  label: string | null;
  /** Budget of the selected tab; `null` while the tabs are loading. */
  budgetAmount: number | null;
  /** Persists the new amount. Reject to keep editing and show an error. */
  onSave: (amount: number) => Promise<void>;
};

export default function MonthlyBudget({
  label,
  budgetAmount,
  onSave,
}: MonthlyBudgetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) inputRef.current?.focus();
  }, [isEditing]);

  function startEditing() {
    if (budgetAmount === null) return;

    setDraft(String(budgetAmount));
    setError(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    if (saving) return;

    setDraft(budgetAmount === null ? "" : String(budgetAmount));
    setError(null);
    setIsEditing(false);
  }

  async function save() {
    if (saving || budgetAmount === null) return;

    const amount = Number(draft);

    if (draft.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid budget amount.");
      return;
    }

    if (amount === budgetAmount) {
      setIsEditing(false);
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onSave(amount);
      setIsEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  /** Redux `unwrap()` rejects with a serialized error object, not an `Error`. */
  function errorMessage(err: unknown) {
    if (err instanceof Error && err.message) return err.message;

    if (typeof err === "object" && err !== null && "message" in err) {
      const message = (err as { message?: unknown }).message;

      if (typeof message === "string" && message.trim()) return message;
    }

    return "Could not update the budget.";
  }

  return (
    <section
      aria-label="Monthly budget"
      className="w-full border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-900">
          Monthly budget
        </h2>

        {!isEditing && budgetAmount !== null ? (
          <button
            type="button"
            onClick={startEditing}
            aria-label="Edit monthly budget"
            title="Edit monthly budget"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Icon name="edit" className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <p className="mt-1 font-mono text-xs text-zinc-500">
        {label ?? "No month selected"}
      </p>

      {isEditing ? (
        <div className="mt-2">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void save();
                }

                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelEditing();
                }
              }}
              disabled={saving}
              aria-label={`Monthly budget for ${label ?? "the selected month"}`}
              className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm font-bold text-emerald-700 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
            />

            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              aria-label="Save monthly budget"
              title="Save (Enter)"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-emerald-600 text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="check" className="h-4 w-4" />
            </button>
          </div>

          {saving ? (
            <p role="status" className="mt-2 text-xs text-zinc-500">
              Saving…
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-lg font-bold tabular-nums text-emerald-700">
          {budgetAmount === null ? "—" : formatCurrency(budgetAmount)}
        </p>
      )}
    </section>
  );
}
