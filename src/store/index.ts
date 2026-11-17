import { configureStore } from "@reduxjs/toolkit";
import monthlyExpensesReducer from "@/store/monthly-expenses-slice";

export const store = configureStore({
  reducer: {
    monthlyExpenses: monthlyExpensesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
