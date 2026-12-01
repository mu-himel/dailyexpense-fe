import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ExpenseGroup } from "@/components/expenses/expense-grid";
import { listExpenses, type DailyExpense } from "@/lib/expense-service";

export type TabExpensesStatus = "idle" | "loading" | "succeeded" | "failed";

export type TabExpenses = {
  groups: ExpenseGroup[];
  status: TabExpensesStatus;
  error: string | null;
};

type ExpensesState = {
  byTab: Record<string, TabExpenses>;
};

const initialState: ExpensesState = {
  byTab: {},
};

function emptyTab(): TabExpenses {
  return { groups: [], status: "idle", error: null };
}

/** Converts an API daily expense record into the editable grid group shape. */
function toExpenseGroup(record: DailyExpense): ExpenseGroup {
  return {
    id: String(record.id),
    date: record.currentDate.slice(0, 10),
    items: (record.itemCostList ?? []).map((cost) => ({
      id: String(cost.id),
      productId: null,
      item: cost.item?.name ?? "",
      // The backend does not classify items yet, so default to Regular.
      expenseType: "Regular",
      unit: cost.qty ?? null,
      amount: cost.totalPrice ?? null,
    })),
  };
}

export const fetchDailyExpenses = createAsyncThunk(
  "expenses/fetchByMonth",
  async ({ month, year }: { tabId: string; month: number; year: number }) =>
    listExpenses(month, year),
);

const expensesSlice = createSlice({
  name: "expenses",
  initialState,
  reducers: {
    updateExpenseGroups(
      state,
      action: PayloadAction<{ tabId: string; groups: ExpenseGroup[] }>,
    ) {
      const tab = state.byTab[action.payload.tabId] ?? emptyTab();
      tab.groups = action.payload.groups;
      state.byTab[action.payload.tabId] = tab;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDailyExpenses.pending, (state, action) => {
        const tabId = action.meta.arg.tabId;
        const tab = state.byTab[tabId] ?? emptyTab();

        tab.status = "loading";
        tab.error = null;
        state.byTab[tabId] = tab;
      })
      .addCase(fetchDailyExpenses.fulfilled, (state, action) => {
        const tabId = action.meta.arg.tabId;

        state.byTab[tabId] = {
          groups: action.payload.map(toExpenseGroup),
          status: "succeeded",
          error: null,
        };
      })
      .addCase(fetchDailyExpenses.rejected, (state, action) => {
        const tabId = action.meta.arg.tabId;
        const tab = state.byTab[tabId] ?? emptyTab();

        tab.status = "failed";
        tab.error =
          action.error.message ?? "Could not load expenses for this month.";
        state.byTab[tabId] = tab;
      });
  },
});

export const { updateExpenseGroups } = expensesSlice.actions;

export default expensesSlice.reducer;
