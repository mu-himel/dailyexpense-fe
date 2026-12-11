"use client";

import { useState } from "react";
import MonthlyBudget from "@/components/dashboard/monthly-budget";
import RunningCostAside, {
  type RunningCostDetail,
} from "@/components/ui/running-cost-aside";
import Tabs, { type ActiveTabInfo } from "@/components/ui/tabs";
import { useAppDispatch } from "@/store/hooks";
import { saveMonthlyBudget } from "@/store/monthly-expenses-slice";

export default function DashboardPage() {
  const dispatch = useAppDispatch();
  const [runningCost, setRunningCost] = useState<RunningCostDetail | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTabInfo | null>(null);

  async function handleBudgetSave(amount: number) {
    if (!activeTab) return;

    await dispatch(
      saveMonthlyBudget({
        id: activeTab.monthlyExpenseId,
        numberOfMonth: activeTab.numberOfMonth,
        year: activeTab.year,
        budgetAmount: amount,
      }),
    ).unwrap();
  }

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <Tabs
          onRunningCostChange={setRunningCost}
          onActiveTabChange={setActiveTab}
        />
      </div>

      <div className="flex w-full flex-col gap-4 xl:sticky xl:top-24 xl:w-72 xl:shrink-0">
        <MonthlyBudget
          key={activeTab?.tabId ?? "pending"}
          label={activeTab?.label ?? null}
          budgetAmount={activeTab?.budgetAmount ?? null}
          onSave={handleBudgetSave}
        />
        <RunningCostAside detail={runningCost} />
      </div>
    </div>
  );
}
