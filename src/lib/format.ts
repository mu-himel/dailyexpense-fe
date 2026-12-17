const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
});

const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatCurrency(value: number) {
  return currency.format(value);
}

export function formatDate(value: string) {
  return date.format(new Date(`${value}T00:00:00`));
}

/**
 * Rounds money totals to the nearest whole taka. The grid displays amounts with
 * two decimals (e.g. 140.04 becomes 140.00, 159.96 becomes 160.00).
 */
export function roundAmount(value: number) {
  return Math.round(value);
}
