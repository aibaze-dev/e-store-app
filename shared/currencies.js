// Existing currencies remain available. New markets also need Stripe country support.
// `digits` is how many decimals Stripe counts for the currency: prices are stored as
// integers in that minor unit (except ISK, encoded by stripeAmount). It is set here, not read from
// Intl, because they can disagree (Intl gives COP 0 decimals, Stripe charges it with 2).
// `locale` is how buyers of that currency write prices. Check both before adding a currency.
const ORIGINAL_CURRENCIES = [
  { code: 'USD', name: 'Dólar estadounidense', digits: 2, locale: 'en-US' },
  { code: 'EUR', name: 'Euro', digits: 2, locale: 'es-ES' },
  { code: 'GBP', name: 'Libra esterlina', digits: 2, locale: 'en-GB' },
  { code: 'PLN', name: 'Esloti polaco', digits: 2, locale: 'pl-PL' },
  { code: 'CAD', name: 'Dólar canadiense', digits: 2, locale: 'en-CA' },
  { code: 'AUD', name: 'Dólar australiano', digits: 2, locale: 'en-AU' },
  { code: 'MXN', name: 'Peso mexicano', digits: 2, locale: 'es-MX' },
  { code: 'ARS', name: 'Peso argentino', digits: 2, locale: 'es-AR' },
  { code: 'BRL', name: 'Real brasileño', digits: 2, locale: 'pt-BR' },
  { code: 'CLP', name: 'Peso chileno', digits: 0, locale: 'es-CL' },
  { code: 'COP', name: 'Peso colombiano', digits: 2, locale: 'es-CO' },
  { code: 'PEN', name: 'Sol peruano', digits: 2, locale: 'es-PE' },
  { code: 'UYU', name: 'Peso uruguayo', digits: 2, locale: 'es-UY' },
  { code: 'PYG', name: 'Guaraní paraguayo', digits: 0, locale: 'es-PY' },
  { code: 'BOB', name: 'Boliviano', digits: 2, locale: 'es-BO' },
  { code: 'CRC', name: 'Colón costarricense', digits: 2, locale: 'es-CR' },
  { code: 'DOP', name: 'Peso dominicano', digits: 2, locale: 'es-DO' },
  { code: 'GTQ', name: 'Quetzal guatemalteco', digits: 2, locale: 'es-GT' },
];

// An ISO code alone is not proof that the merchant can charge in this currency.
export const LOCAL_CURRENCIES = [
  { code: 'JPY', name: 'Yen japonés', digits: 0, locale: 'ja-JP' },
  { code: 'SEK', name: 'Corona sueca', digits: 2, locale: 'sv-SE' },
  { code: 'DKK', name: 'Corona danesa', digits: 2, locale: 'da-DK' },
  { code: 'NOK', name: 'Corona noruega', digits: 2, locale: 'nb-NO' },
  { code: 'TRY', name: 'Lira turca', digits: 2, locale: 'tr-TR' },
  { code: 'RON', name: 'Leu rumano', digits: 2, locale: 'ro-RO' },
  { code: 'HUF', name: 'Forinto húngaro', digits: 2, locale: 'hu-HU' },
  { code: 'CZK', name: 'Corona checa', digits: 2, locale: 'cs-CZ' },
  { code: 'RUB', name: 'Rublo ruso', digits: 2, locale: 'ru-RU' },
  { code: 'RSD', name: 'Dinar serbio', digits: 2, locale: 'sr-RS' },
  { code: 'UAH', name: 'Grivna ucraniana', digits: 2, locale: 'uk-UA' },
  { code: 'MKD', name: 'Denar macedonio', digits: 2, locale: 'mk-MK' },
  { code: 'ALL', name: 'Lek albanés', digits: 2, locale: 'sq-AL' },
  { code: 'ISK', name: 'Corona islandesa', digits: 0, locale: 'is-IS' },
  { code: 'AMD', name: 'Dram armenio', digits: 2, locale: 'hy-AM' },
  { code: 'GEL', name: 'Lari georgiano', digits: 2, locale: 'ka-GE' },
  { code: 'KZT', name: 'Tenge kazajo', digits: 2, locale: 'kk-KZ' },
  { code: 'KRW', name: 'Won surcoreano', digits: 0, locale: 'ko-KR' },
  { code: 'INR', name: 'Rupia india', digits: 2, locale: 'hi-IN' },
  { code: 'BDT', name: 'Taka bangladesí', digits: 2, locale: 'bn-BD' },
  { code: 'IDR', name: 'Rupia indonesia', digits: 2, locale: 'id-ID' },
  { code: 'MYR', name: 'Ringgit malasio', digits: 2, locale: 'ms-MY' },
  { code: 'VND', name: 'Dong vietnamita', digits: 0, locale: 'vi-VN' },
  { code: 'THB', name: 'Baht tailandés', digits: 2, locale: 'th-TH' },
];
export const CURRENCIES = [...ORIGINAL_CURRENCIES, ...LOCAL_CURRENCIES];

export function storeCurrencies(verified = []) {
  return [...ORIGINAL_CURRENCIES, ...LOCAL_CURRENCIES.filter(({ code }) => verified.includes(code))];
}

// Prices in ISK stay in whole krónur through discounts and reporting. Only Stripe's
// API uses the historical two-decimal encoding (and never accepts fractions).
export function stripeAmount(amount, currency) {
  return currency.toUpperCase() === 'ISK' ? amount * 100 : amount;
}
export function fromStripeAmount(amount, currency) {
  return currency?.toUpperCase() === 'ISK' ? amount / 100 : amount;
}

const BY_CODE = new Map(CURRENCIES.map(currency => [currency.code, currency]));
const find = code => BY_CODE.get(String(code ?? '').trim().toUpperCase());

export function isSupportedCurrency(code) {
  return Boolean(find(code));
}

// Decimals of the minor unit. Codes saved before the list existed fall back to Intl.
export function currencyDigits(code) {
  const known = find(code);
  if (known) return known.digits;
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits ?? 2; } catch { return 2; }
}

// Formats an amount in minor units. Buyers see the symbol as written in their country
// (R$ 19,99); `code: true` shows the ISO code instead (BRL 19,99) for the admin, where
// stores in USD, MXN and ARS would otherwise all read "$".
export function formatCurrency(amount, currency, { code = false } = {}) {
  const digits = currencyDigits(currency);
  const value = amount / 10 ** digits;
  try {
    return new Intl.NumberFormat(find(currency)?.locale ?? 'en-US', {
      style: 'currency', currency, currencyDisplay: code ? 'code' : 'symbol',
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return `${value.toFixed(digits)} ${currency}`;
  }
}
