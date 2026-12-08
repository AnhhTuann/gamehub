export interface Money {
  amount: string | null;
  currency: string | null;
  verification: 'VERIFIED_CURRENCY' | 'UNKNOWN_CURRENCY' | 'INVALID_AMOUNT';
}

export function formatMoney(value?: Money | null) {
  if (!value) return 'Currency unavailable';
  if (value.verification === 'INVALID_AMOUNT')
    return value.amount == null ? 'Amount requires review' : `${value.amount} (amount requires review)`;
  if (!value.currency) return `${value.amount ?? '—'} (currency unverified)`;
  return `${value.currency} ${value.amount}`;
}

export function cartCurrencyNotice(issue?: string | null) {
  if (issue === 'PRODUCT_UNAVAILABLE') return 'Remove unavailable products before checkout.';
  if (issue === 'OUT_OF_STOCK') return 'Adjust quantities or remove out-of-stock products.';
  return issue === 'CURRENCY_MISMATCH'
    ? 'Remove products with a different currency before checkout.'
    : 'Remove products with unverified currency before checkout.';
}
