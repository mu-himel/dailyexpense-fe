import { api } from "@/lib/api";

export type ExpenseItemCost = {
  id: string | number;
  /** Product snapshot returned by the backend. */
  item: { id?: string | number; name: string; unit: string } | null;
  /** Classification stored by the backend. */
  expenseType?: ItemCostExpenseType;
  qty: number | null;
  unitPrice: number | null;
  totalPrice: number | null;
};

export type ExpenseRecord = {
  id?: string | number;
  currentDate?: string;
  totalCost?: number;
  itemCostList?: ExpenseItemCost[];
};

export type DailyExpense = ExpenseRecord & {
  id: string | number;
  currentDate: string;
  itemCostList: ExpenseItemCost[];
};

export type MonthlyExpenseDetail = {
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
  dailyExpenseList: DailyExpense[];
};

/**
 * Fetches the daily expense groups for a month.
 *
 * `month` is 1-based, matching the backend's `numberOfMonth` field.
 *
 * The backend currently wraps the groups in a `MonthlyExpenseDetail` object,
 * but a bare array is also accepted so the caller does not depend on the
 * wrapper staying in place.
 */
export async function listExpenses(
  month: number,
  year: number,
): Promise<DailyExpense[]> {
  const response = await api.get<MonthlyExpenseDetail | DailyExpense[]>(
    "/expense",
    { month, year },
  );

  return Array.isArray(response) ? response : (response.dailyExpenseList ?? []);
}

/**
 * Deletes a daily expense group.
 *
 * The backend responds with `204 No Content`, so there is no body to parse.
 */
export async function deleteExpense(id: string): Promise<void> {
  await api.delete<void>(`/expense/${encodeURIComponent(id)}`);
}

export type ItemCostExpenseType = "REGULAR" | "FIXED" | "OTC";

export type ItemCost = {
  /** Product id (`long` on the backend). */
  itemId: number;
  /** Quantity (`double` on the backend). */
  qty: number;
  /** Price per unit (`BigDecimal` on the backend). */
  unitPrice: number;
  /** Row total, `qty * unitPrice` (`BigDecimal` on the backend). */
  totalPrice: number;
  /** Classification (`REGULAR | FIXED | OTC` enum on the backend). */
  expenseType: ItemCostExpenseType;
  /** Daily expense record id (`Long` on the backend). */
  dailyExpenseId: number;
};

/** Shared body for creating and updating one item row. */
function itemCostBody(input: ItemCost) {
  return {
    itemId: input.itemId,
    qty: input.qty,
    unitPrice: input.unitPrice,
    totalPrice: input.totalPrice,
    expenseType: input.expenseType,
    dailyExpenseId: input.dailyExpenseId,
  };
}

/** Persists one item row of a daily expense group. */
export async function createItemCost(input: ItemCost): Promise<void> {
  await api.post<unknown>("/item-costs", itemCostBody(input));
}

/** Updates an existing item row; the persisted id is sent in the body. */
export async function updateItemCost(
  input: ItemCost & { id: number },
): Promise<void> {
  await api.put<unknown>("/item-costs", {
    id: input.id,
    ...itemCostBody(input),
  });
}

export async function createExpense(
  currentDate: string,
): Promise<ExpenseRecord | undefined> {
  const { data, status } = await api.postWithStatus<ExpenseRecord>(
    "/expense",
    {
      currentDate,
      itemCostList: [],
    },
  );

  if (status !== 201) {
    throw new Error(`Unexpected response status: ${status}`);
  }

  return data;
}
