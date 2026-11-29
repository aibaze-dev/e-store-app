import { isStoreLanguage } from './languages.js';
import { section } from './locales/index.js';

// Pages and controls of the public store that no seller edits, in the store's language.
export const STOREFRONT_COPY = section('storefront');

export const storefrontCopy = language => STOREFRONT_COPY[isStoreLanguage(language) ? language : 'en'];
