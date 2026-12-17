import { formatCurrency, formatDate } from "@/lib/format";

export type RunningCostDetail = {
  /** Selected date, or `null` when the whole month is shown. */
  date: string | null;
  /** Total of all expense amounts from the start of the month through `date`. */
  runningCost: number;
  /** Total of non-Regular expense amounts through `date`. */
  totalExtraCost: number;
  /** Total of Monthly Fixed expense amounts through `date`. */
  fixedCost: number;
  /** Total of One Time Cost expense amounts through `date`. */
  oneTimeCost: number;
  /**
   * Running cost minus total extra cost through `date` (the Regular expense
   * total).
   */
  regularCost: number;
  /** Regular cost minus the tab's budget; positive means over budget. */
  regularBudgetDifference: number;
  /** Tab budget plus the cumulative fixed cost through `date`. */
  budgetPlusFixedCost: number;
  /** Regular cost plus fixed cost through `date`. */
  regularPlusFixedCost: number;
};

type RunningCostAsideProps = {
  detail: RunningCostDetail | null;
};

function Amount({ value }: { value: number }) {
  return <span className="font-semibold tabular-nums">{formatCurrency(value)}</span>;
}

export default function RunningCostAside({ detail }: RunningCostAsideProps) {
  return (
    <aside
      aria-label="Running cost details"
      aria-live="polite"
      className="w-full border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-900">
        Running cost
      </h2>

      {detail ? (
        <div className="mt-3 text-sm">
          <p className="font-mono text-xs text-zinc-500">
            {detail.date ? formatDate(detail.date) : "Whole month"}
          </p>

          <dl className="mt-3 space-y-2  ">
            <div className="flex items-baseline justify-between gap-3 border-b border-zinc-200 pb-3">
              <dt className="text-zinc-600">Running cost</dt>
              <dd className="text-zinc-900">
                <Amount value={detail.runningCost} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-600">Fixed Cost</dt>
              <dd className="text-blue-600">
                <Amount value={detail.fixedCost} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-zinc-200 pb-3">
              <dt className="text-zinc-600">One Time Cost</dt>
              <dd className="text-red-600">
                <Amount value={detail.oneTimeCost} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-600">Total Extra Cost</dt>
              <dd className="text-red-600">
                <Amount value={detail.totalExtraCost} />
              </dd>
            </div>
          </dl>

          <div className="mt-3 border-t border-zinc-200 pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-zinc-600">Regular Cost</span>
              <span className="font-semibold tabular-nums text-emerald-700">
                {formatCurrency(detail.regularCost)}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <span className="text-zinc-600">Budget Difference</span>
              <span
                className={`font-semibold tabular-nums ${
                  detail.regularBudgetDifference > 0
                    ? "text-red-600"
                    : "text-emerald-700"
                }`}
              >
                {formatCurrency(detail.regularBudgetDifference)}
              </span>
            </div>
          </div>

          <div className="mt-3 border-t border-zinc-200 pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-zinc-600">Planned Budget</span>
              <span className="font-semibold tabular-nums text-zinc-900">
                {formatCurrency(detail.budgetPlusFixedCost)}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <span className="text-zinc-600">Recurring Cost</span>
              <span className="font-semibold tabular-nums text-zinc-900">
                {formatCurrency(detail.regularPlusFixedCost)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-zinc-500">
          Select a tab to see running cost details
        </p>
      )}
    </aside>
  );
}
