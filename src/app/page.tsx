"use client";

import { useState } from "react";
import RunningCostAside, {
  type RunningCostDetail,
} from "@/components/ui/running-cost-aside";
import Tabs from "@/components/ui/tabs";

export default function DashboardPage() {
  const [runningCost, setRunningCost] = useState<RunningCostDetail | null>(null);

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <Tabs onRunningCostChange={setRunningCost} />
      </div>
      <RunningCostAside detail={runningCost} />
    </div>
  );
}
