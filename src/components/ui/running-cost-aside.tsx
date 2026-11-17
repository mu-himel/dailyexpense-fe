import { formatCurrency, formatDate } from "@/lib/format";

export type RunningCostDetail = {
  date: string;
  /** Total of all expense amounts from the start of the month through `date`. */
  runningCost: number;
  /** Total of non-Regular expense amounts through `date`. */
  totalExtraCost: number;
  /** Remaining monthly budget after expenses up to and including `date`. */
  cashInHand: number | null;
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
      className="w-full shrink-0 border border-zinc-200 bg-white p-5 shadow-sm xl:sticky xl:top-24 xl:w-72"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-900">
        Running cost
      </h2>

      {detail ? (
        <div className="mt-3 text-sm">
          <p className="font-mono text-xs text-zinc-500">
            {formatDate(detail.date)}
          </p>

          <dl className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-600">Running cost</dt>
              <dd className="text-zinc-900">
                <Amount value={detail.runningCost} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-600">Total Extra Cost</dt>
              <dd className="text-zinc-900">
                <Amount value={detail.totalExtraCost} />
              </dd>
            </div>
          </dl>

          <div className="mt-3 border-t border-zinc-200 pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-zinc-600">Cash In Hand</span>
              {detail.cashInHand === null ? (
                <span className="font-semibold text-zinc-400">—</span>
              ) : (
                <span
                  className={`font-semibold tabular-nums ${
                    detail.cashInHand < 0 ? "text-red-600" : "text-emerald-700"
                  }`}
                >
                  {formatCurrency(detail.cashInHand)}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-zinc-500">
          Select a date to get Detail about running cost
        </p>
      )}
    </aside>
  );
}
