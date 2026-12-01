import { configureStore } from "@reduxjs/toolkit";
import expensesReducer from "@/store/expenses-slice";
import monthlyExpensesReducer from "@/store/monthly-expenses-slice";

export const store = configureStore({
  reducer: {
    monthlyExpenses: monthlyExpensesReducer,
    expenses: expensesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
