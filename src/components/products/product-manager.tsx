"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/ui/icon";
import { ApiError } from "@/lib/api";
import {
  createProduct,
  listProducts,
  updateProduct,
  type Product,
  type ProductPage,
} from "@/lib/product-service";

const PAGE_SIZE = 10;

/** Server-side search returns up to this many matches in one page. */
const SEARCH_PAGE_SIZE = 100;

const SEARCH_DEBOUNCE_MS = 300;

const inputClass =
  "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

const inlineInputClass =
  "h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

type IconButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "primary";
  className?: string;
  children: ReactNode;
};

function IconButton({
  label,
  onClick,
  disabled = false,
  tone = "default",
  className = "",
  children,
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`group/tip relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        tone === "primary"
          ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
          : "border-zinc-300 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
      } ${className}`}
    >
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute top-1/2 right-full z-10 mr-2 -translate-y-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100"
      >
        {label}
      </span>
    </button>
  );
}

export default function ProductManager() {
  const [result, setResult] = useState<ProductPage | null>(null);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  /** Debounced search term sent to the server; empty means "list all". */
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<Product["id"] | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftUnit, setDraftUnit] = useState("");
  const [savingId, setSavingId] = useState<Product["id"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === search) return;

    // Debounce so typing does not hit the backend on every key. Both the reset
    // to the first page and the search itself happen when the timer fires, so a
    // term that is typed and erased within the debounce window costs nothing.
    const timer = window.setTimeout(() => {
      setLoading(true);
      setPage(0);
      setSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    let cancelled = false;

    const requestPage = search ? 0 : page;
    const requestSize = search ? SEARCH_PAGE_SIZE : PAGE_SIZE;

    listProducts(requestPage, requestSize, search || undefined)
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setError(null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load products. Please try again.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search]);

  function goToPage(nextPage: number) {
    if (nextPage === page) return;
    cancelEditing();
    setLoading(true);
    setPage(nextPage);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedUnit = unit.trim();

    if (!trimmedName || !trimmedUnit) {
      setError("Product name and unit are required.");
      return;
    }

    setError(null);
    setSaving(true);

    try {
      await createProduct({ name: trimmedName, unit: trimmedUnit });
      setName("");
      setUnit("");
      nameInputRef.current?.focus();
      setLoading(true);

      if (search || page === 0) {
        const data = await listProducts(
          0,
          search ? SEARCH_PAGE_SIZE : PAGE_SIZE,
          search || undefined,
        );
        setResult(data);
        setLoading(false);
      } else {
        setPage(0);
      }
    } catch (error) {
      setError(
        error instanceof ApiError
          ? error.message
          : "Could not add the product. Please try again.",
      );
      setLoading(false);
    } finally {
      setSaving(false);
    }
  }

  function startEditing(product: Product) {
    setEditingId(product.id);
    setDraftName(product.name ?? "");
    setDraftUnit(product.unit ?? "");
    setError(null);
  }

  function cancelEditing() {
    setEditingId(null);
    setDraftName("");
    setDraftUnit("");
  }

  async function saveEditing(id: Product["id"]) {
    if (savingId !== null) return;

    const trimmedName = draftName.trim();
    const trimmedUnit = draftUnit.trim();

    if (!trimmedName || !trimmedUnit) {
      setError("Product name and unit are required.");
      return;
    }

    setError(null);
    setSavingId(id);

    try {
      await updateProduct({ id, name: trimmedName, unit: trimmedUnit });
      setResult((current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) =>
                item.id === id
                  ? { ...item, name: trimmedName, unit: trimmedUnit }
                  : item,
              ),
            }
          : current,
      );
      cancelEditing();
    } catch (error) {
      setError(
        error instanceof ApiError
          ? error.message
          : "Could not update the product. Please try again.",
      );
    } finally {
      setSavingId(null);
    }
  }

  function handleEditKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>,
    id: Product["id"],
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveEditing(id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelEditing();
    }
  }

  const pageSize = result?.pageSize || (search ? SEARCH_PAGE_SIZE : PAGE_SIZE);
  const firstItem =
    result && result.total > 0 ? result.page * pageSize + 1 : 0;
  const lastItem = result
    ? Math.min((result.page + 1) * pageSize, result.total)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-emerald-600">Catalog</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Products</h1>
        <p className="mt-2 text-zinc-600">
          Manage the products used when recording expenses.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <h2 className="font-semibold">Add product</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Product name</span>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Rice"
              maxLength={80}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Unit</span>
            <input
              type="text"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="e.g. kg, litre, piece"
              maxLength={30}
              className={inputClass}
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="h-10 cursor-pointer rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Adding…" : "Add product"}
          </button>
        </div>

        {error ? (
          <p className="mt-3 text-sm font-medium text-red-600">{error}</p>
        ) : null}
      </form>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-3">
              <h2 className="font-semibold">Product list</h2>
              <span className="text-sm text-zinc-500">
                {result?.total ?? 0} products
              </span>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Icon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400"
              />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search products by name"
                aria-label="Search products by name"
                maxLength={80}
                className="h-10 w-full rounded-lg border border-zinc-300 bg-white pr-9 pl-9 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="w-16 bg-zinc-900 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-zinc-50"
                >
                  #
                </th>
                <th
                  scope="col"
                  className="bg-zinc-900 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-zinc-50"
                >
                  Product name
                </th>
                <th
                  scope="col"
                  className="w-40 bg-zinc-900 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-zinc-50"
                >
                  Unit
                </th>
                <th
                  scope="col"
                  className="w-24 bg-zinc-900 px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-zinc-50"
                >
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-200">
              {loading || !result ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-12 text-center text-sm text-zinc-500"
                  >
                    Loading products…
                  </td>
                </tr>
              ) : result.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-12 text-center text-sm text-zinc-500"
                  >
                    {search
                      ? `No products match “${search}”.`
                      : "No products yet. Add your first product above."}
                  </td>
                </tr>
              ) : (
                result.items.map((product, index) => {
                  const isEditing = product.id === editingId;
                  const isRowSaving = product.id === savingId;

                  return (
                    <tr
                      key={product.id}
                      className="group transition-colors hover:bg-zinc-50"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                        {result.page * pageSize + index + 1}
                      </td>

                      {isEditing ? (
                        <>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              autoFocus
                              value={draftName}
                              onChange={(event) =>
                                setDraftName(event.target.value)
                              }
                              onKeyDown={(event) =>
                                handleEditKeyDown(event, product.id)
                              }
                              aria-label={`Name for ${product.name}`}
                              maxLength={80}
                              className={inlineInputClass}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              value={draftUnit}
                              onChange={(event) =>
                                setDraftUnit(event.target.value)
                              }
                              onKeyDown={(event) =>
                                handleEditKeyDown(event, product.id)
                              }
                              aria-label={`Unit for ${product.name}`}
                              maxLength={30}
                              className={inlineInputClass}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex items-center justify-end gap-1">
                              <IconButton
                                label="Save changes"
                                tone="primary"
                                onClick={() => void saveEditing(product.id)}
                                disabled={isRowSaving}
                              >
                                <Icon name="check" className="h-4 w-4" />
                              </IconButton>
                              <IconButton
                                label="Cancel"
                                onClick={cancelEditing}
                                disabled={isRowSaving}
                              >
                                <Icon name="close" className="h-4 w-4" />
                              </IconButton>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 font-medium">
                            {product.name}
                          </td>
                          <td className="px-4 py-3 text-zinc-600">
                            {product.unit || "—"}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-end">
                              <IconButton
                                label={`Edit ${product.name}`}
                                onClick={() => startEditing(product)}
                                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                              >
                                <Icon name="edit" className="h-4 w-4" />
                              </IconButton>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-zinc-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-zinc-500">
            Showing {firstItem}–{lastItem} of {result?.total ?? 0}
          </p>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={loading || Boolean(search) || page <= 0}
              className="h-9 cursor-pointer rounded-lg border border-zinc-300 px-3 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>

            {result && !search
              ? Array.from({ length: result.totalPages }, (_, index) => {
                  const pageNumber = index;

                  return (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => goToPage(pageNumber)}
                      disabled={loading}
                      aria-current={
                        pageNumber === result.page ? "page" : undefined
                      }
                      className={`h-9 w-9 cursor-pointer rounded-lg border text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        pageNumber === result.page
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-zinc-300 text-zinc-600 hover:bg-zinc-50"
                      }`}
                    >
                      {pageNumber + 1}
                    </button>
                  );
                })
              : null}

            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={
                loading ||
                Boolean(search) ||
                !result ||
                page >= result.totalPages - 1
              }
              className="h-9 cursor-pointer rounded-lg border border-zinc-300 px-3 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
