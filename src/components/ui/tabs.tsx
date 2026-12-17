"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ExpenseGrid, {
  type ExpenseGroup,
} from "@/components/expenses/expense-grid";
import CreateTabModal from "@/components/ui/create-tab-modal";
import Icon from "@/components/ui/icon";
import type { RunningCostDetail } from "@/components/ui/running-cost-aside";
import { MONTHS } from "@/lib/months";
import { listProducts, type Product } from "@/lib/product-service";
import {
  fetchDailyExpenses,
  updateExpenseGroups,
} from "@/store/expenses-slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchMonthlyExpenses } from "@/store/monthly-expenses-slice";

type Tab = {
  id: string;
  label: string;
  month: number;
  year: number;
  budget: number;
  /** Backend row id from the monthly expenses list, when present. */
  monthlyExpenseId: string | number | null;
};

/** Summary of the open tab, reported to the page for the budget editor. */
export type ActiveTabInfo = {
  tabId: string;
  label: string;
  /** 1-based month, matching `MonthlyExpenseRecord.numberOfMonth`. */
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
  /** Backend row id, sent with budget updates when it exists. */
  monthlyExpenseId: string | number | null;
};

const NO_GROUPS: ExpenseGroup[] = [];

function tabId(year: number, numberOfMonth: number) {
  return `${year}-${numberOfMonth}`;
}

function ExpenseLoader({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3">
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600"
      />
      <span className="text-sm text-zinc-500">{label}</span>
    </div>
  );
}

export default function Tabs({
  onRunningCostChange,
  onActiveTabChange,
}: {
  onRunningCostChange: (detail: RunningCostDetail | null) => void;
  onActiveTabChange: (tab: ActiveTabInfo | null) => void;
}) {
  const dispatch = useAppDispatch();
  const {
    items: monthlyExpenses,
    status,
    error,
  } = useAppSelector((state) => state.monthlyExpenses);
  const { byTab: expensesByTab } = useAppSelector((state) => state.expenses);

  const [year] = useState(() => new Date().getFullYear());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  /** Scroll offset to hand to the grid when the next tab mounts. */
  const [initialScrollTop, setInitialScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Products are global to the grid, so fetch them once per mounted page. */
  const productsRequested = useRef(false);
  /** Vertical scroll offset remembered per tab, so switching tabs restores it. */
  const scrollPositions = useRef(new Map<string, number>());

  useEffect(() => {
    dispatch(fetchMonthlyExpenses(year));
  }, [dispatch, year]);

  const tabs = useMemo<Tab[]>(
    () =>
      // Keep the backend's order; do not re-sort the monthly expenses.
      monthlyExpenses.map((expense) => {
        const month = expense.numberOfMonth - 1;
        const id = tabId(expense.year, expense.numberOfMonth);

        return {
          id,
          label: `${MONTHS[month]} ${expense.year}`,
          month,
          year: expense.year,
          budget: expense.budgetAmount,
          monthlyExpenseId: expense.id ?? null,
        };
      }),
    [monthlyExpenses],
  );

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0] ?? null;
  const activeTabExpenses = activeTab
    ? expensesByTab[activeTab.id]
    : undefined;
  const activeGroups = activeTabExpenses?.groups ?? NO_GROUPS;
  const groupsStatus = activeTabExpenses?.status ?? "idle";
  const groupsError = activeTabExpenses?.error ?? null;
  const selectedGroup =
    activeGroups.find((group) => group.id === selectedGroupId) ?? null;

  const activeTabId = activeTab?.id ?? null;
  const activeMonth = activeTab?.month ?? null;
  const activeYear = activeTab?.year ?? null;

  const activeTabStatus = useAppSelector((state) =>
    activeTabId ? state.expenses.byTab[activeTabId]?.status : undefined,
  );
  /**
   * The tab highlight must paint before the (potentially heavy) grid does.
   * Deferring the id keeps the click render cheap: it shows a loader first, and
   * the grid's rows render in a transition right after.
   */
  const deferredActiveId = useDeferredValue(activeTabId);
  const isSwitchingTab = deferredActiveId !== activeTabId;
  const lastReloadKey = useRef(reloadKey);

  useEffect(() => {
    if (activeTabId === null || activeMonth === null || activeYear === null) {
      return;
    }

    const forced = lastReloadKey.current !== reloadKey;
    lastReloadKey.current = reloadKey;

    // A `reloadKey` bump (selecting a tab, retrying, or a save/delete) forces a
    // refetch. Otherwise cached groups render without a duplicate request.
    if (!forced && activeTabStatus !== undefined) return;

    void dispatch(
      fetchDailyExpenses({
        tabId: activeTabId,
        month: activeMonth + 1,
        year: activeYear,
      }),
    );
  }, [
    dispatch,
    activeTabId,
    activeMonth,
    activeYear,
    activeTabStatus,
    reloadKey,
  ]);

  useEffect(() => {
    if (activeTabId === null || productsRequested.current) return;

    productsRequested.current = true;

    // Products are only needed by the grid, so they are loaded with the first
    // open tab instead of unconditionally when the page loads. They are global
    // to the page, so switching tabs must not refetch them.
    listProducts(0, 1000)
      .then((data) => setProducts(data.items))
      .catch(() => {
        productsRequested.current = false;
        setProducts([]);
      });
  }, [activeTabId]);

  const activeTabInfo = useMemo<ActiveTabInfo | null>(
    () =>
      activeTab
        ? {
            tabId: activeTab.id,
            label: activeTab.label,
            numberOfMonth: activeTab.month + 1,
            year: activeTab.year,
            budgetAmount: activeTab.budget,
            monthlyExpenseId: activeTab.monthlyExpenseId,
          }
        : null,
    [activeTab],
  );

  useEffect(() => {
    onActiveTabChange(activeTabInfo);
  }, [onActiveTabChange, activeTabInfo]);

  const runningCostDetail = useMemo<RunningCostDetail | null>(() => {
    if (!activeTab) return null;

    // On tab select the whole month is shown; picking a date narrows the
    // totals to that date (inclusive).
    const groupsUpToDate = selectedGroup
      ? activeGroups.filter((group) => group.date <= selectedGroup.date)
      : activeGroups;

    let runningCost = 0;
    let totalExtraCost = 0;
    let fixedCost = 0;
    let oneTimeCost = 0;

    for (const group of groupsUpToDate) {
      for (const item of group.items) {
        const amount = item.amount ?? 0;

        runningCost += amount;

        if (item.expenseType === "Monthly Fixed") {
          fixedCost += amount;
        } else if (item.expenseType === "One Time Cost") {
          oneTimeCost += amount;
        }

        if (item.expenseType !== "Regular") {
          totalExtraCost += amount;
        }
      }
    }

    const regularCost = runningCost - totalExtraCost;

    return {
      date: selectedGroup?.date ?? null,
      runningCost,
      totalExtraCost,
      fixedCost,
      oneTimeCost,
      regularCost,
      regularBudgetDifference: regularCost - activeTab.budget,
      budgetPlusFixedCost: activeTab.budget + fixedCost,
      regularPlusFixedCost: regularCost + fixedCost,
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
    const isSameTab = tab.id === activeTab?.id;

    if (!isSameTab) {
      // Restore this tab's last scroll offset when its grid mounts again.
      setInitialScrollTop(scrollPositions.current.get(tab.id) ?? 0);
      // A date picked in the previous tab must not filter the new tab's totals.
      setSelectedGroupId(null);
      setActiveId(tab.id);
    }

    // Every tab click re-reads the month from the backend, including revisits
    // and clicks on the already-active tab.
    setReloadKey((value) => value + 1);
  }

  function addTab(month: number, year: number) {
    const id = tabId(year, month + 1);

    setInitialScrollTop(0);
    setActiveId(id);
    setReloadKey((value) => value + 1);
    dispatch(fetchMonthlyExpenses(year));

    requestAnimationFrame(() => {
      const container = scrollRef.current;
      container?.scrollTo({ left: container.scrollWidth, behavior: "smooth" });
    });
  }

  const handleGroupsChange = useCallback(
    (groups: ExpenseGroup[]) => {
      if (activeTabId === null) return;

      dispatch(updateExpenseGroups({ tabId: activeTabId, groups }));
    },
    [dispatch, activeTabId],
  );

  const handleGroupsReload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const handleSelectDate = useCallback((group: ExpenseGroup) => {
    setSelectedGroupId(group.id);
  }, []);

  const handleGroupDeleted = useCallback((deletedId: string) => {
    setSelectedGroupId((current) =>
      current === deletedId ? null : current,
    );
  }, []);

  const handleGridScroll = useCallback(
    (scrollTop: number) => {
      if (activeTabId === null) return;

      scrollPositions.current.set(activeTabId, scrollTop);
    },
    [activeTabId],
  );

  /**
   * While a tab switch is in flight, and while a tab's groups have not arrived
   * yet, show a loader instead of rendering a grid whose rows can block the
   * paint (and therefore the tab's active color).
   */
  const showExpenseLoader =
    isSwitchingTab ||
    groupsStatus === "idle" ||
    (groupsStatus === "loading" && activeGroups.length === 0);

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
          {showExpenseLoader ? (
            <div className="flex min-h-64 items-center justify-center border border-zinc-200 bg-white p-8">
              <ExpenseLoader label="Loading expenses…" />
            </div>
          ) : (
            <>
              {groupsStatus === "loading" ? (
                <p role="status" className="mb-2 text-sm text-zinc-500">
                  Loading expenses…
                </p>
              ) : null}

              {groupsStatus === "failed" ? (
                <div
                  role="alert"
                  className="mb-2 flex items-center justify-between gap-3 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  <span>{groupsError}</span>
                  <button
                    type="button"
                    onClick={handleGroupsReload}
                    className="h-8 shrink-0 cursor-pointer border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                  >
                    Retry
                  </button>
                </div>
              ) : null}

              <ExpenseGrid
                month={activeTab.month}
                year={activeTab.year}
                products={products}
                groups={activeGroups}
                onGroupsChange={handleGroupsChange}
                onGroupDeleted={handleGroupDeleted}
                onGroupsReload={handleGroupsReload}
                selectedGroupId={selectedGroupId}
                onSelectDate={handleSelectDate}
                loading={groupsStatus === "loading"}
                initialScrollTop={initialScrollTop}
                onScrollTopChange={handleGridScroll}
              />
            </>
          )}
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
