// Regular (struck-through) price of a product for a store's currency.
// A product keeps one regular price per currency, so the same product sells in stores
// that charge in different currencies. `fallback` only applies to products saved before
// the field existed; once it is configured, a currency without a price shows none.
const same = (a, b) => String(a ?? '').trim().toUpperCase() === String(b ?? '').trim().toUpperCase();

// Every configured regular price; undefined for a product that never had the field.
export function referencePrices(product) {
  if (Array.isArray(product?.referencePrices)) return product.referencePrices;
  if (product?.referencePrice === undefined) return undefined;
  return product.referencePrice ? [product.referencePrice] : [];
}

export function referencePriceFor(product, currency, fallback) {
  const prices = referencePrices(product);
  if (prices === undefined) return fallback;
  return prices.find(price => same(price.currency, currency))?.value;
}
