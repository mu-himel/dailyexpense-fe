"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ExpenseGrid, {
  createExpenseGroup,
  type ExpenseGroup,
} from "@/components/expenses/expense-grid";
import CreateTabModal from "@/components/ui/create-tab-modal";
import Icon from "@/components/ui/icon";
import type { RunningCostDetail } from "@/components/ui/running-cost-aside";
import { MONTHS } from "@/lib/months";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchMonthlyExpenses } from "@/store/monthly-expenses-slice";

type Tab = {
  id: string;
  label: string;
  month: number;
  year: number;
  budget: number;
  groups: ExpenseGroup[];
};

function tabId(year: number, numberOfMonth: number) {
  return `${year}-${numberOfMonth}`;
}

export default function Tabs({
  onRunningCostChange,
}: {
  onRunningCostChange: (detail: RunningCostDetail | null) => void;
}) {
  const dispatch = useAppDispatch();
  const {
    items: monthlyExpenses,
    status,
    error,
  } = useAppSelector((state) => state.monthlyExpenses);

  const [year] = useState(() => new Date().getFullYear());
  const [groupsByTab, setGroupsByTab] = useState<
    Record<string, ExpenseGroup[]>
  >({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(fetchMonthlyExpenses(year));
  }, [dispatch, year]);

  const tabs = useMemo<Tab[]>(
    () =>
      [...monthlyExpenses]
        .sort((a, b) => a.numberOfMonth - b.numberOfMonth)
        .map((expense) => {
          const month = expense.numberOfMonth - 1;
          const id = tabId(expense.year, expense.numberOfMonth);

          return {
            id,
            label: `${MONTHS[month]} ${expense.year}`,
            month,
            year: expense.year,
            budget: expense.budgetAmount,
            groups: groupsByTab[id] ?? [],
          };
        }),
    [monthlyExpenses, groupsByTab],
  );

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0] ?? null;
  const selectedGroup =
    activeTab?.groups.find((group) => group.id === selectedGroupId) ?? null;

  // A tab's grid starts with one date group until the user edits it.
  const fallbackGroups = useMemo(
    () =>
      activeTab ? [createExpenseGroup(activeTab.month, activeTab.year)] : [],
    [activeTab],
  );
  const activeGroups = useMemo(
    () => (activeTab ? (groupsByTab[activeTab.id] ?? fallbackGroups) : []),
    [activeTab, fallbackGroups, groupsByTab],
  );

  const runningCostDetail = useMemo<RunningCostDetail | null>(() => {
    if (!activeTab || !selectedGroup) return null;

    const groupsUpToDate = activeGroups.filter(
      (group) => group.date <= selectedGroup.date,
    );

    let runningCost = 0;
    let totalExtraCost = 0;

    for (const group of groupsUpToDate) {
      for (const item of group.items) {
        const amount = item.amount ?? 0;

        runningCost += amount;

        if (item.expenseType !== "Regular") {
          totalExtraCost += amount;
        }
      }
    }

    return {
      date: selectedGroup.date,
      runningCost,
      totalExtraCost,
      cashInHand: activeTab.budget - runningCost,
    };
  }, [activeTab, activeGroups, selectedGroup]);

  useEffect(() => {
    onRunningCostChange(runningCostDetail);
  }, [onRunningCostChange, runningCostDetail]);

  function scrollTabs(direction: -1 | 1) {
    scrollRef.current?.scrollBy({
      left: direction * 260,
      behavior: "smooth",
    });
  }

  function selectTab(tab: Tab) {
    setActiveId(tab.id);
  }

  function addTab(month: number, year: number) {
    const id = tabId(year, month + 1);

    setActiveId(id);
    dispatch(fetchMonthlyExpenses(year));

    requestAnimationFrame(() => {
      const container = scrollRef.current;
      container?.scrollTo({ left: container.scrollWidth, behavior: "smooth" });
    });
  }

  function updateGroups(tabIdToUpdate: string, groups: ExpenseGroup[]) {
    setGroupsByTab((current) => ({ ...current, [tabIdToUpdate]: groups }));
  }

  return (
    <section aria-label="Expense tabs">
      <div className="flex items-center gap-2">
        {tabs.length > 0 ? (
          <button
            type="button"
            onClick={() => scrollTabs(-1)}
            aria-label="Scroll tabs left"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-zinc-200 bg-white text-zinc-500 shadow-sm transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Icon name="chevron-left" className="h-4 w-4" />
          </button>
        ) : null}

        <div
          ref={scrollRef}
          role="tablist"
          aria-label="Expense tabs"
          className="flex min-w-0 flex-1 gap-1 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const selected = tab.id === activeTab?.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => selectTab(tab)}
                className={`h-10 shrink-0 cursor-pointer truncate border px-4 text-sm font-medium shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  selected
                    ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsCreating(true)}
            aria-label="Add tab"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-dashed border-zinc-300 bg-white text-zinc-500 shadow-sm transition-colors hover:border-emerald-500 hover:text-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Icon name="plus" className="h-4 w-4" />
          </button>
        </div>

        {tabs.length > 0 ? (
          <button
            type="button"
            onClick={() => scrollTabs(1)}
            aria-label="Scroll tabs right"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-zinc-200 bg-white text-zinc-500 shadow-sm transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {activeTab ? (
        <div
          role="tabpanel"
          id={`panel-${activeTab.id}`}
          aria-labelledby={`tab-${activeTab.id}`}
        >
          <ExpenseGrid
            month={activeTab.month}
            year={activeTab.year}
            groups={activeGroups}
            onGroupsChange={(groups) => updateGroups(activeTab.id, groups)}
            selectedGroupId={selectedGroupId}
            onSelectDate={(group) => setSelectedGroupId(group.id)}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="tab-panel-empty"
          className="flex min-h-64 items-center justify-center border border-zinc-200 bg-white p-8 text-center"
        >
          {status === "loading" ? (
            <p className="text-sm text-zinc-500">Loading monthly expenses…</p>
          ) : status === "failed" ? (
            <div>
              <p className="font-medium">Could not load monthly expenses</p>
              <p className="mt-1 text-sm text-zinc-500">{error}</p>
              <button
                type="button"
                onClick={() => dispatch(fetchMonthlyExpenses(year))}
                className="mt-4 h-9 cursor-pointer rounded-lg border border-zinc-300 px-3 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
              >
                Try again
              </button>
            </div>
          ) : (
            <div>
              <p className="text-lg font-semibold">No tab selected</p>
              <p className="mt-1 text-sm text-zinc-500">
                Tab content will appear here.
              </p>
            </div>
          )}
        </div>
      )}

      {isCreating ? (
        <CreateTabModal
          onCreate={addTab}
          onClose={() => setIsCreating(false)}
        />
      ) : null}
    </section>
  );
}
