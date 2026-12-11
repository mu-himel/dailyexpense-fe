"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import ProductCombobox from "@/components/expenses/product-combobox";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import DateField from "@/components/ui/date-field";
import Icon from "@/components/ui/icon";
import { ApiError } from "@/lib/api";
import { createExpense, createItemCost, deleteExpense, updateItemCost } from "@/lib/expense-service";
import type { Product } from "@/lib/product-service";

export type ExpenseType = "Regular" | "Monthly Fixed" | "One Time Cost";

export const EXPENSE_TYPES: ExpenseType[] = [
  "Regular",
  "Monthly Fixed",
  "One Time Cost",
];

/** Backend enum values for the UI labels. */
export const EXPENSE_TYPE_API: Record<ExpenseType, "REGULAR" | "FIXED" | "OTC"> = {
  Regular: "REGULAR",
  "Monthly Fixed": "FIXED",
  "One Time Cost": "OTC",
};

export type ExpenseItem = {
  id: string;
  /** Selected product ID, kept for future server-side requests. */
  productId: string | number | null;
  item: string;
  /** Product unit (e.g. "kg") shown next to the item name. */
  unit: string;
  /** Classification of the expense. */
  expenseType: ExpenseType;
  /** Quantity of the product. */
  qty: number | null;
  /** Price per unit. */
  unitPrice: number | null;
  /** Derived from `qty * unitPrice`; read-only in the grid. */
  amount: number | null;
};

export type ExpenseGroup = {
  id: string;
  date: string;
  items: ExpenseItem[];
};

export function createExpenseItem(): ExpenseItem {
  return {
    id: crypto.randomUUID(),
    productId: null,
    item: "",
    unit: "",
    expenseType: "Regular",
    qty: null,
    unitPrice: null,
    amount: null,
  };
}

const DAYS_PER_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** Converts a product/expense id to the `long`/`Long` the backend expects. */
function toLongId(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return null;

  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isInteger(numeric) ? numeric : null;
}

/**
 * The expense API only snapshots the product's name and unit, so reloaded rows
 * have no product id. Match the snapshot back to a product to recover the id
 * needed when saving the row again.
 */
function findProductForItem(products: Product[], name: string, unit: string) {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return null;

  const nameMatches = products.filter(
    (product) => (product.name ?? "").trim().toLowerCase() === normalizedName,
  );

  if (nameMatches.length <= 1) return nameMatches[0] ?? null;

  // Same name exists more than once; prefer the one with the same unit.
  const normalizedUnit = unit.trim().toLowerCase();
  return (
    nameMatches.find(
      (product) => (product.unit ?? "").trim().toLowerCase() === normalizedUnit,
    ) ?? nameMatches[0]
  );
}

/**
 * Rounds to the nearest whole taka. Item amounts are money totals, and the grid
 * displays them with two decimals (e.g. 140.04 becomes 140.00).
 */
function roundAmount(value: number) {
  return Math.round(value);
}

function computeAmount(qty: number | null, unitPrice: number | null) {
  if (qty === null || unitPrice === null) return null;

  return roundAmount(qty * unitPrice);
}

/** Sums the group's item amounts for the row total. */
function groupTotal(items: ExpenseItem[]) {
  return items.reduce((sum, item) => sum + (item.amount ?? 0), 0);
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(month: number, year: number) {
  return month === 1 && isLeapYear(year) ? 29 : DAYS_PER_MONTH[month];
}

function firstOfMonthISO(month: number, year: number) {
  return `${year}-${pad(month + 1)}-01`;
}

function nextDateISO(lastDate: string, month: number, year: number) {
  const maxDay = daysInMonth(month, year);
  const parsedDay = Number(lastDate.split("-")[2]);
  const lastDay = Number.isFinite(parsedDay) && parsedDay > 0 ? parsedDay : 0;
  const nextDay = lastDay + 1;

  if (nextDay > maxDay) return null;

  return `${year}-${pad(month + 1)}-${pad(nextDay)}`;
}

export function createExpenseGroup(
  month: number,
  year: number,
  date = firstOfMonthISO(month, year),
): ExpenseGroup {
  return {
    id: crypto.randomUUID(),
    date,
    items: [createExpenseItem()],
  };
}

type ExpenseGridProps = {
  month: number;
  year: number;
  /** Products for the item combobox; loaded by the tab that hosts this grid. */
  products: Product[];
  groups: ExpenseGroup[];
  onGroupsChange: (groups: ExpenseGroup[]) => void;
  selectedGroupId?: string | null;
  onSelectDate?: (group: ExpenseGroup) => void;
  /** Called after a group was deleted on the backend and removed locally. */
  onGroupDeleted?: (groupId: string) => void;
  /**
   * Re-fetches the month's groups. `POST /expense` answers `201` without a
   * body, so this is how the grid learns the new record's id.
   */
  onGroupsReload?: () => void;
  /** True while the month's expense groups are being fetched. */
  loading?: boolean;
  /** Vertical scroll offset to restore when this tab's grid mounts. */
  initialScrollTop?: number;
  /** Reports the grid's scroll offset so the tab can remember it. */
  onScrollTopChange?: (scrollTop: number) => void;
};

type EditableField = "qty" | "unitPrice";

type FocusField = "item" | "expenseType";

const headerCell =
  "sticky top-0 z-10 border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-zinc-50";

const bodyCell = "border border-zinc-200 p-0";

const inputClass =
  "h-10 w-full bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:bg-emerald-50";

function ExpenseGrid({
  month,
  year,
  products,
  groups,
  onGroupsChange,
  selectedGroupId = null,
  onSelectDate,
  onGroupDeleted,
  onGroupsReload,
  loading = false,
  initialScrollTop = 0,
  onScrollTopChange,
}: ExpenseGridProps) {
  const itemInputRefs = useRef(new Map<string, HTMLInputElement>());
  const expenseTypeRefs = useRef(new Map<string, HTMLSelectElement>());
  const qtyInputRefs = useRef(new Map<string, HTMLInputElement>());
  const unitPriceInputRefs = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<{ id: string; field: FocusField } | null>(null);
  /** Group whose next blank row is appended once the month reload lands. */
  const addRowAfterReload = useRef<string | null>(null);
  const groupsRef = useRef(groups);
  const onGroupsChangeRef = useRef(onGroupsChange);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const restoredScroll = useRef(false);
  const [addingDate, setAddingDate] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [groupToDelete, setGroupToDelete] = useState<ExpenseGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [itemError, setItemError] = useState<{
    itemId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    groupsRef.current = groups;
  }, [groups]);

  useEffect(() => {
    onGroupsChangeRef.current = onGroupsChange;
  }, [onGroupsChange]);

  useLayoutEffect(() => {
    if (restoredScroll.current) return;

    const container = scrollerRef.current;
    if (!container) return;

    // Groups can arrive after mount (the tab's request may still be running),
    // so wait for the first real payload before restoring the offset.
    if (groups.length === 0 && loading) return;

    container.scrollTop = initialScrollTop;
    restoredScroll.current = true;
  }, [groups, loading, initialScrollTop]);

  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;

    const element =
      pending.field === "item"
        ? itemInputRefs.current.get(pending.id)
        : expenseTypeRefs.current.get(pending.id);

    if (!element) return;

    element.focus();
    pendingFocus.current = null;
  }, [groups]);

  useEffect(() => {
    const groupId = addRowAfterReload.current;
    if (!groupId) return;

    // The month reload replaces the local groups. Wait until the refreshed
    // data contains the group, then start the next item row on top of it.
    // Only `groups` is a dependency on purpose: parent re-renders (such as the
    // reload being scheduled) must not append the row before the data lands.
    addRowAfterReload.current = null;

    if (!groups.some((group) => group.id === groupId)) return;

    const newItem = createExpenseItem();
    pendingFocus.current = { id: newItem.id, field: "item" };

    onGroupsChangeRef.current(
      groups.map((group) =>
        group.id === groupId
          ? { ...group, items: [...group.items, newItem] }
          : group,
      ),
    );
  }, [groups]);

  function updateDate(groupId: string, date: string) {
    onGroupsChange(
      groups.map((group) =>
        group.id === groupId ? { ...group, date } : group,
      ),
    );
  }

  function updateItem(
    groupId: string,
    itemId: string,
    field: EditableField,
    value: number | null,
  ) {
    onGroupsChange(
      groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              items: group.items.map((item) => {
                if (item.id !== itemId) return item;

                const next = { ...item, [field]: value };

                return {
                  ...next,
                  amount: computeAmount(next.qty, next.unitPrice),
                };
              }),
            }
          : group,
      ),
    );
  }

  function selectProduct(
    groupId: string,
    itemId: string,
    product: Product,
  ) {
    pendingFocus.current = { id: itemId, field: "expenseType" };
    setItemError((current) => (current?.itemId === itemId ? null : current));

    onGroupsChange(
      groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              items: group.items.map((item) =>
                item.id === itemId
                  ? {
                      ...item,
                      productId: product.id,
                      item: product.name,
                      unit: product.unit ?? "",
                    }
                  : item,
              ),
            }
          : group,
      ),
    );
  }

  function changeItemText(groupId: string, itemId: string, text: string) {
    onGroupsChange(
      groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              items: group.items.map((item) =>
                item.id === itemId
                  ? { ...item, productId: null, item: text, unit: "" }
                  : item,
              ),
            }
          : group,
      ),
    );
  }

  function updateExpenseType(
    groupId: string,
    itemId: string,
    expenseType: ExpenseType,
  ) {
    onGroupsChange(
      groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              items: group.items.map((item) =>
                item.id === itemId ? { ...item, expenseType } : item,
              ),
            }
          : group,
      ),
    );
  }

  function addItem(groupId: string) {
    const newItem = createExpenseItem();
    pendingFocus.current = { id: newItem.id, field: "item" };

    onGroupsChange(
      groups.map((group) =>
        group.id === groupId
          ? { ...group, items: [...group.items, newItem] }
          : group,
      ),
    );
  }

  /**
   * Enter in the unit price cell saves that row to `POST /item-costs` and
   * starts the next item row for the same date group.
   */
  async function saveItemAndAddRow(group: ExpenseGroup, item: ExpenseItem) {
    if (savingItemId) return;

    setItemError(null);

    const dailyExpenseId = toLongId(group.id);
    // Reloaded rows come back without a product id; recover it by name/unit.
    const itemId =
      toLongId(item.productId) ??
      toLongId(
        findProductForItem(products, item.item, item.unit)?.id,
      );
    // A numeric row id means the backend already stored this item cost.
    const itemCostId = toLongId(item.id);

    if (itemId === null) {
      setItemError({ itemId: item.id, message: "Select Product" });
      return;
    }

    // Rows in a group that is not saved yet stay local and skip the request.
    if (dailyExpenseId !== null) {
      setSavingItemId(item.id);

      try {
        const payload = {
          itemId,
          qty: item.qty ?? 0,
          unitPrice: item.unitPrice ?? 0,
          totalPrice: item.amount ?? 0,
          expenseType: EXPENSE_TYPE_API[item.expenseType],
          dailyExpenseId,
        };

        if (itemCostId !== null) {
          await updateItemCost({ ...payload, id: itemCostId });
        } else {
          await createItemCost(payload);
        }
      } catch (error) {
        setItemError({
          itemId: item.id,
          message:
            error instanceof ApiError
              ? error.message
              : "Could not save this item. Please try again.",
        });
        setSavingItemId(null);
        return;
      }

      setSavingItemId(null);

      if (onGroupsReload) {
        // Re-read the tab's month so the grid shows the saved row from the
        // backend. The next blank row is appended once the reload lands.
        addRowAfterReload.current = group.id;
        onGroupsReload();
        return;
      }
    }

    addItem(group.id);
  }

  async function addDate() {
    if (addingDate || loading) return;

    const lastGroup = groups[groups.length - 1];
    const date = lastGroup
      ? nextDateISO(lastGroup.date, month, year)
      : firstOfMonthISO(month, year);

    if (!date) return;

    setAddingDate(true);
    setDateError(null);

    try {
      const created = await createExpense(date);

      const responseDate = created?.currentDate;
      const createdDate =
        typeof responseDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(responseDate)
          ? responseDate.slice(0, 10)
          : date;

      if (onGroupsReload) {
        // The create response has no id, so reload the month to pick up the
        // saved group with its backend id (needed to delete it later).
        onGroupsReload();
      } else {
        onGroupsChange([
          ...groupsRef.current,
          createExpenseGroup(month, year, createdDate),
        ]);
      }
    } catch {
      setDateError("Could not add the date. Please try again.");
    } finally {
      setAddingDate(false);
    }
  }

  function requestDeleteGroup(group: ExpenseGroup) {
    setGroupToDelete(group);
    setDeleteError(null);
  }

  function cancelDeleteGroup() {
    if (deletingGroup) return;

    setGroupToDelete(null);
    setDeleteError(null);
  }

  async function confirmDeleteGroup() {
    if (!groupToDelete || deletingGroup) return;

    const groupId = groupToDelete.id;
    setDeletingGroup(true);
    setDeleteError(null);

    try {
      await deleteExpense(groupId);
    } catch {
      setDeleteError("Could not delete this expense group. Please try again.");
      setDeletingGroup(false);
      return;
    }

    // The backend answered 204 (no body), so update the local groups now.
    onGroupsChange(groupsRef.current.filter((group) => group.id !== groupId));
    onGroupDeleted?.(groupId);
    setDeletingGroup(false);
    setGroupToDelete(null);
  }

  const lastGroup = groups[groups.length - 1];
  const canAddDate =
    !lastGroup || nextDateISO(lastGroup.date, month, year) !== null;

  function renderDateCell(
    group: ExpenseGroup,
    groupIndex: number,
    rowSpan?: number,
  ) {
    return (
      <td
        rowSpan={rowSpan}
        onClick={() => onSelectDate?.(group)}
        className={`${bodyCell} cursor-pointer align-top transition-colors ${
          group.id === selectedGroupId ? "bg-emerald-50" : "hover:bg-emerald-50"
        }`}
      >
        <DateField
          value={group.date}
          onChange={(value) => updateDate(group.id, value)}
          onFocus={() => onSelectDate?.(group)}
          ariaLabel={`Date for group ${groupIndex + 1}`}
        />
      </td>
    );
  }

  function renderDeleteCell(group: ExpenseGroup, rowSpan?: number) {
    return (
      <td
        rowSpan={rowSpan}
        className={`${bodyCell} w-14 align-top`}
      >
        <button
          type="button"
          onClick={() => requestDeleteGroup(group)}
          aria-label={`Delete expense group for ${group.date}`}
          title="Delete this expense group"
          className="flex h-10 w-full cursor-pointer items-center justify-center text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-600"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </td>
    );
  }

  // `relative` is required, not cosmetic: the `sr-only` spans inside the cells
  // are absolutely positioned, and without a positioned containing block in
  // this scroller they anchor to the initial containing block instead. That
  // places them at their static position far down the page and lets the
  // document grow to the height of every row, so the browser scrollbar can
  // keep scrolling past the clipped grid.
  return (
    <div
      ref={scrollerRef}
      onScroll={(event) =>
        onScrollTopChange?.(event.currentTarget.scrollTop)
      }
      className="relative max-h-[70vh] overflow-auto [scrollbar-gutter:stable]"
    >
      <table className="w-full min-w-[880px] table-fixed border-collapse text-sm">
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={`${headerCell} w-40`}>
              Date
            </th>
            <th scope="col" className={headerCell}>
              Item
            </th>
            <th scope="col" className={`${headerCell} w-36`}>
              Expense Type
            </th>
            <th scope="col" className={`${headerCell} w-28`}>
              Unit Price
            </th>
            <th scope="col" className={`${headerCell} w-20`}>
              Qty
            </th>
            <th scope="col" className={`${headerCell} w-36`}>
              Expense Amount
            </th>
            <th scope="col" className={`${headerCell} w-14 text-center`}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        {groups.map((group, groupIndex) => (
          <tbody key={group.id}>
            {group.items.map((item, itemIndex) => (
              <tr key={item.id}>
                {itemIndex === 0
                  ? renderDateCell(group, groupIndex, group.items.length)
                  : null}

                <td className={bodyCell}>
                  <ProductCombobox
                    products={products}
                    value={item.item}
                    tone={
                      item.expenseType === "One Time Cost"
                        ? "danger"
                        : item.expenseType === "Monthly Fixed"
                          ? "info"
                          : "default"
                    }
                    unitLabel={
                      item.unit ||
                      products.find(
                        (product) =>
                          String(product.id) === String(item.productId),
                      )?.unit ||
                      ""
                    }
                    onSelect={(product) =>
                      selectProduct(group.id, item.id, product)
                    }
                    onTextChange={(text) =>
                      changeItemText(group.id, item.id, text)
                    }
                    onInputRef={(element) => {
                      if (element) {
                        itemInputRefs.current.set(item.id, element);
                      } else {
                        itemInputRefs.current.delete(item.id);
                      }
                    }}
                    ariaLabel={`Item, date row ${groupIndex + 1}, item ${itemIndex + 1}`}
                  />
                  {itemError?.itemId === item.id ? (
                    <p role="alert" className="px-3 pb-2 text-xs text-red-600">
                      {itemError.message}
                    </p>
                  ) : null}
                </td>

                <td className={bodyCell}>
                  <select
                    ref={(element) => {
                      if (element) {
                        expenseTypeRefs.current.set(item.id, element);
                      } else {
                        expenseTypeRefs.current.delete(item.id);
                      }
                    }}
                    value={item.expenseType}
                    onChange={(event) =>
                      updateExpenseType(
                        group.id,
                        item.id,
                        event.target.value as ExpenseType,
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key !== "Tab" || event.shiftKey) return;

                      event.preventDefault();
                      unitPriceInputRefs.current.get(item.id)?.focus();
                    }}
                    aria-label={`Expense type, date row ${groupIndex + 1}, item ${itemIndex + 1}`}
                    className={`${inputClass} cursor-pointer ${
                      item.expenseType === "One Time Cost"
                        ? "text-red-600"
                        : item.expenseType === "Monthly Fixed"
                          ? "text-blue-600"
                          : "text-zinc-900"
                    }`}
                  >
                    {EXPENSE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </td>

                <td key="unit-price" className={bodyCell}>
                  <input
                    ref={(element) => {
                      if (element) {
                        unitPriceInputRefs.current.set(item.id, element);
                      } else {
                        unitPriceInputRefs.current.delete(item.id);
                      }
                    }}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    defaultValue={item.unitPrice ?? ""}
                    onChange={(event) =>
                      updateItem(
                        group.id,
                        item.id,
                        "unitPrice",
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key !== "Tab" || event.shiftKey) return;

                      event.preventDefault();
                      qtyInputRefs.current.get(item.id)?.focus();
                    }}
                    placeholder="0.00"
                    aria-label={`Unit price, date row ${groupIndex + 1}, item ${itemIndex + 1}`}
                    className={`${inputClass} text-right text-zinc-900`}
                  />
                </td>

                <td key="qty" className={bodyCell}>
                  <input
                    ref={(element) => {
                      if (element) {
                        qtyInputRefs.current.set(item.id, element);
                      } else {
                        qtyInputRefs.current.delete(item.id);
                      }
                    }}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    defaultValue={item.qty ?? ""}
                    onChange={(event) =>
                      updateItem(
                        group.id,
                        item.id,
                        "qty",
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                        return;
                      }

                      event.preventDefault();
                      void saveItemAndAddRow(group, item);
                    }}
                    placeholder="0"
                    aria-label={`Quantity, date row ${groupIndex + 1}, item ${itemIndex + 1}`}
                    className={`${inputClass} text-right text-zinc-900`}
                  />
                </td>

                <td className={bodyCell}>
                  {/* Auto-calculated from qty × unit price; not editable. */}
                  <div
                    className={`flex h-10 items-center justify-end px-3 text-sm tabular-nums ${
                      item.expenseType === "One Time Cost"
                        ? "font-bold text-red-600"
                        : item.expenseType === "Monthly Fixed"
                          ? "font-bold text-blue-600"
                          : "text-zinc-700"
                    }`}
                  >
                    {item.amount === null ? "" : item.amount.toFixed(2)}
                  </div>
                </td>

                {itemIndex === 0
                  ? renderDeleteCell(group, group.items.length)
                  : null}
              </tr>
            ))}

            <tr>
              {group.items.length === 0 ? (
                renderDateCell(group, groupIndex)
              ) : (
                <td className={bodyCell} />
              )}
              <td colSpan={4} className={bodyCell}>
                <button
                  type="button"
                  onClick={() => addItem(group.id)}
                  className="flex h-9 w-full cursor-pointer items-center gap-1.5 px-3 text-left text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <Icon name="plus" className="h-4 w-4" />
                  Add item
                </button>
                {group.items.some((item) => item.id === savingItemId) ? (
                  <p role="status" className="px-3 pb-2 text-xs text-zinc-500">
                    Saving item…
                  </p>
                ) : null}
              </td>
              <td
                className={`${bodyCell} pr-3 text-right text-sm font-bold tabular-nums text-zinc-900`}
              >
                <span className="sr-only">Total: </span>
                {groupTotal(group.items).toFixed(2)}
              </td>
              {group.items.length === 0 ? (
                renderDeleteCell(group, 1)
              ) : (
                <td className={bodyCell} />
              )}
            </tr>
          </tbody>
        ))}

        {canAddDate ? (
          <tfoot>
            <tr>
              <td colSpan={7} className={bodyCell}>
                <button
                  type="button"
                  onClick={() => void addDate()}
                  disabled={addingDate || loading}
                  className="flex h-10 w-full cursor-pointer items-center gap-1.5 px-3 text-left text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Icon name="plus" className="h-4 w-4" />
                  {addingDate ? "Adding date…" : "Add date"}
                </button>
                {dateError ? (
                  <p role="alert" className="px-3 pb-2 text-sm text-red-600">
                    {dateError}
                  </p>
                ) : null}
              </td>
            </tr>
          </tfoot>
        ) : null}
      </table>

      {groupToDelete ? (
        <ConfirmDialog
          title="Delete this expense group?"
          description={`The expenses saved for ${groupToDelete.date} will be deleted permanently. This cannot be undone.`}
          confirmLabel="Delete"
          confirmingLabel="Deleting…"
          isConfirming={deletingGroup}
          error={deleteError}
          onCancel={cancelDeleteGroup}
          onConfirm={() => void confirmDeleteGroup()}
        />
      ) : null}
    </div>
  );
}

export default memo(ExpenseGrid);
