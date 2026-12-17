import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ExpenseGroup, ExpenseType } from "@/components/expenses/expense-grid";
import { listExpenses, type DailyExpense } from "@/lib/expense-service";
import { roundAmount } from "@/lib/format";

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

/** Maps the backend's expense type enum to the grid's labels. */
const EXPENSE_TYPE_LABELS: Record<
  "REGULAR" | "FIXED" | "OTC",
  ExpenseType
> = {
  REGULAR: "Regular",
  FIXED: "Monthly Fixed",
  OTC: "One Time Cost",
};

/** Converts an API daily expense record into the editable grid group shape. */
function toExpenseGroup(record: DailyExpense): ExpenseGroup {
  return {
    id: String(record.id),
    date: record.currentDate.slice(0, 10),
    items: (record.itemCostList ?? []).map((cost) => ({
      id: String(cost.id),
      productId: cost.item?.id ?? null,
      item: cost.item?.name ?? "",
      unit: cost.item?.unit ?? "",
      expenseType: cost.expenseType
        ? EXPENSE_TYPE_LABELS[cost.expenseType]
        : "Regular",
      qty: cost.qty ?? null,
      unitPrice: cost.unitPrice ?? null,
      // Backend rows may store the raw product (e.g. 13.33 * 12 = 159.96);
      // round to the grid's whole-taka amount so loaded rows match new edits.
      amount:
        cost.totalPrice === null || cost.totalPrice === undefined
          ? null
          : roundAmount(cost.totalPrice),
    })),
  };
}

export const fetchDailyExpenses = createAsyncThunk(
  "expenses/fetchByMonth",
  async ({ month, year }: { tabId: string; month: number; year: number }) =>
    listExpenses(month, year),
  {
    // React Strict Mode runs mount effects twice in development. Skip the
    // duplicate dispatch while this tab's request is already in flight.
    condition: ({ tabId }, { getState }) => {
      const { expenses } = getState() as { expenses: ExpensesState };

      return expenses.byTab[tabId]?.status !== "loading";
    },
  },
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
