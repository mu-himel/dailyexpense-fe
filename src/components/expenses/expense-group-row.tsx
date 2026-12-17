"use client";

import { memo, type RefObject } from "react";
import ProductCombobox from "@/components/expenses/product-combobox";
import DateField from "@/components/ui/date-field";
import Icon from "@/components/ui/icon";
import {
  EXPENSE_TYPES,
  type ExpenseGroup,
  type ExpenseItem,
  type ExpenseType,
} from "@/components/expenses/expense-grid";
import type { Product } from "@/lib/product-service";

export type EditableField = "qty" | "unitPrice";

export const bodyCell = "border border-zinc-200 p-0";

const inputClass =
  "h-10 w-full bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:bg-emerald-50";

/** Sums the group's item amounts for the row total. */
function groupTotal(items: ExpenseItem[]) {
  return items.reduce((sum, item) => sum + (item.amount ?? 0), 0);
}

type ExpenseGroupRowProps = {
  group: ExpenseGroup;
  groupIndex: number;
  products: Product[];
  /** Product unit keyed by stringified product id, for O(1) unit lookup. */
  productUnitById: Map<string, string>;
  isSelected: boolean;
  /** Only passed to the group that owns the erroring item. */
  itemError: { itemId: string; message: string } | null;
  /** True while one of this group's items is being saved. */
  isSaving: boolean;
  /** Focus refs, owned by the grid so it can move focus across rows. */
  itemInputRefs: RefObject<Map<string, HTMLInputElement>>;
  expenseTypeRefs: RefObject<Map<string, HTMLSelectElement>>;
  unitPriceInputRefs: RefObject<Map<string, HTMLInputElement>>;
  qtyInputRefs: RefObject<Map<string, HTMLInputElement>>;
  onSelectDate: (group: ExpenseGroup) => void;
  onDateChange: (groupId: string, date: string) => void;
  onItemChange: (
    groupId: string,
    itemId: string,
    field: EditableField,
    value: number | null,
  ) => void;
  onSelectProduct: (
    groupId: string,
    itemId: string,
    product: Product,
  ) => void;
  onItemTextChange: (groupId: string, itemId: string, text: string) => void;
  onExpenseTypeChange: (
    groupId: string,
    itemId: string,
    expenseType: ExpenseType,
  ) => void;
  onAddItem: (groupId: string) => void;
  onSaveItem: (group: ExpenseGroup, item: ExpenseItem) => void;
  onRequestDelete: (group: ExpenseGroup) => void;
};

/** Renders the `<tbody>` for one date group and its editable item rows. */
function ExpenseGroupRow({
  group,
  groupIndex,
  products,
  productUnitById,
  isSelected,
  itemError,
  isSaving,
  itemInputRefs,
  expenseTypeRefs,
  unitPriceInputRefs,
  qtyInputRefs,
  onSelectDate,
  onDateChange,
  onItemChange,
  onSelectProduct,
  onItemTextChange,
  onExpenseTypeChange,
  onAddItem,
  onSaveItem,
  onRequestDelete,
}: ExpenseGroupRowProps) {
  function renderDateCell(rowSpan?: number) {
    return (
      <td
        rowSpan={rowSpan}
        onClick={() => onSelectDate(group)}
        className={`${bodyCell} cursor-pointer align-top transition-colors ${
          isSelected ? "bg-emerald-50" : "hover:bg-emerald-50"
        }`}
      >
        <DateField
          value={group.date}
          onChange={(value) => onDateChange(group.id, value)}
          onFocus={() => onSelectDate(group)}
          ariaLabel={`Date for group ${groupIndex + 1}`}
        />
      </td>
    );
  }

  function renderDeleteCell(rowSpan?: number) {
    return (
      <td rowSpan={rowSpan} className={`${bodyCell} w-14 align-top`}>
        <button
          type="button"
          onClick={() => onRequestDelete(group)}
          aria-label={`Delete expense group for ${group.date}`}
          title="Delete this expense group"
          className="flex h-10 w-full cursor-pointer items-center justify-center text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-600"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </td>
    );
  }

  return (
    <tbody>
      {group.items.map((item, itemIndex) => (
        <tr key={item.id}>
          {itemIndex === 0 ? renderDateCell(group.items.length) : null}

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
                (item.productId === null
                  ? ""
                  : (productUnitById.get(String(item.productId)) ?? ""))
              }
              onSelect={(product) =>
                onSelectProduct(group.id, item.id, product)
              }
              onTextChange={(text) =>
                onItemTextChange(group.id, item.id, text)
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
                onExpenseTypeChange(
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
                onItemChange(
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
                onItemChange(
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
                onSaveItem(group, item);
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

          {itemIndex === 0 ? renderDeleteCell(group.items.length) : null}
        </tr>
      ))}

      <tr>
        {group.items.length === 0 ? (
          renderDateCell()
        ) : (
          <td className={bodyCell} />
        )}
        <td colSpan={4} className={bodyCell}>
          <button
            type="button"
            onClick={() => onAddItem(group.id)}
            className="flex h-9 w-full cursor-pointer items-center gap-1.5 px-3 text-left text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
          >
            <Icon name="plus" className="h-4 w-4" />
            Add item
          </button>
          {isSaving ? (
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
          renderDeleteCell(1)
        ) : (
          <td className={bodyCell} />
        )}
      </tr>
    </tbody>
  );
}

export default memo(ExpenseGroupRow);
