// All amounts are integer cents. Discounts round down to a whole cent.
// Rates are basis points; each tier begins at its stated threshold.
export function discountRate(cents) {
  if (cents > 50000) return 1500;
  if (cents > 25000) return 1000;
  if (cents > 10000) return 500;
  return 0;
}
export function invoiceTotal(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > 1000000000) {
    throw new RangeError("invalid invoice amount");
  }
  return cents - Math.floor(cents * discountRate(cents) / 10000);
}
