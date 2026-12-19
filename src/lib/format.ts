const numberFormatters = new Map<number, Intl.NumberFormat>();

/** Nominative noun after a nonnegative integer: 1 сотрудник, 4 сотрудника, 12 сотрудников. */
export function pluralizeRu(value: number, forms: readonly [string, string, string]): string {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Для склонения требуется неотрицательное целое число");
  const lastTwo = value % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return forms[2];
  const last = value % 10;
  return last === 1 ? forms[0] : last >= 2 && last <= 4 ? forms[1] : forms[2];
}

/** Display rounding only; retain raw values in calculations. */
export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) throw new RangeError("Нельзя форматировать нечисловой показатель");
  if (!Number.isInteger(digits) || digits < 0 || digits > 20) throw new RangeError("digits: требуется целое число от 0 до 20");
  let formatter = numberFormatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits });
    numberFormatters.set(digits, formatter);
  }
  const formatted = formatter.format(value);
  // Normalize zero after Intl's display rounding, without rounding the input twice.
  return formatted === "-0" ? "0" : formatted;
}
