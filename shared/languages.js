// Languages a catalogue product (ebook or app) can be written in. Products store the `code`;
// the flag only labels it in the panel. Add a language here and both the form and the server accept it.
export const LANGUAGES = [
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  { code: 'en', name: 'Inglés', flag: '🇺🇸' },
  { code: 'pt', name: 'Portugués', flag: '🇧🇷' },
  { code: 'fr', name: 'Francés', flag: '🇫🇷' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹' },
  { code: 'de', name: 'Alemán', flag: '🇩🇪' },
  { code: 'lt', name: 'Lituano', flag: '🇱🇹' },
];

// Languages a store can sell in: the landing translator, the fixed buyer texts (purchase-copy.js,
// landing-copy.js) and Stripe's payment form support each of them.
export const STORE_LANGUAGE_CODES = /** @type {const} */ (['es', 'en', 'pt', 'lt']);
// Languages the public artifacts are written in (src/artifacts/i18n.js). A store in another
// language links its artifacts without `?lang=`, so the artifact asks the buyer.
export const ARTIFACT_LANGUAGE_CODES = /** @type {const} */ (['es', 'en', 'pt']);
// Payment form language (Stripe `locale`): a store language or the buyer's browser.
export const PAYMENT_LOCALES = /** @type {const} */ ([...STORE_LANGUAGE_CODES, 'auto']);
export const STORE_LANGUAGES = LANGUAGES.filter(({ code }) => STORE_LANGUAGE_CODES.includes(code));

export function findLanguage(code) {
  return LANGUAGES.find(language => language.code === code) ?? null;
}
