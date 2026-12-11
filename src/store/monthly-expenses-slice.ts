import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  listMonthlyExpenses,
  updateMonthlyBudget,
  type MonthlyExpenseRecord,
} from "@/lib/monthly-expense-service";

export type MonthlyExpensesStatus = "idle" | "loading" | "succeeded" | "failed";

type MonthlyExpensesState = {
  year: number | null;
  items: MonthlyExpenseRecord[];
  status: MonthlyExpensesStatus;
  error: string | null;
};

const initialState: MonthlyExpensesState = {
  year: null,
  items: [],
  status: "idle",
  error: null,
};

export const fetchMonthlyExpenses = createAsyncThunk(
  "monthlyExpenses/fetchByYear",
  async (year: number) => listMonthlyExpenses(year),
  {
    // React Strict Mode intentionally runs mount effects twice in development.
    // Skip the second dispatch while a request for the same year is still in
    // flight so the endpoint isn't called twice on the initial page load.
    condition: (year, { getState }) => {
      const { monthlyExpenses } = getState() as {
        monthlyExpenses: MonthlyExpensesState;
      };

      return !(
        monthlyExpenses.status === "loading" &&
        monthlyExpenses.year === year
      );
    },
  },
);

export const saveMonthlyBudget = createAsyncThunk(
  "monthlyExpenses/saveBudget",
  async (input: {
    id?: string | number | null;
    numberOfMonth: number;
    year: number;
    budgetAmount: number;
  }) => {
    await updateMonthlyBudget(input);
    return input;
  },
);

const monthlyExpensesSlice = createSlice({
  name: "monthlyExpenses",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMonthlyExpenses.pending, (state, action) => {
        state.status = "loading";
        state.error = null;

        if (state.year !== action.meta.arg) {
          state.year = action.meta.arg;
          state.items = [];
        }
      })
      .addCase(fetchMonthlyExpenses.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.year = action.meta.arg;
        state.items = action.payload;
      })
      .addCase(fetchMonthlyExpenses.rejected, (state, action) => {
        state.status = "failed";
        state.error =
          action.error.message ?? "Could not load monthly expenses.";
      })
      .addCase(saveMonthlyBudget.fulfilled, (state, action) => {
        const { numberOfMonth, year, budgetAmount } = action.payload;

        state.items = state.items.map((item) =>
          item.numberOfMonth === numberOfMonth && item.year === year
            ? { ...item, budgetAmount }
            : item,
        );
      });
  },
});

export default monthlyExpensesSlice.reducer;
