// Paths inside a store, relative to the route that uses them. A store answers at `/` on its
// subdomain and at `/l/<subdomain>` on the main site: relative paths work the same under both.
// The store's root shows its one published landing, classic or custom, so the link a seller
// shares never changes when they switch from one to the other.

// From the store's root (the index route, where both landings render).
export const CHECKOUT_PATH = 'checkout';
// From a page one level below the root: /checkout, /oferta and the old /custom.
export const STORE_ROOT = '..';

// The old address of the custom landing. Links in ads still lead there: they land on the
// root with their campaign parameters and fragment, and the history keeps no /custom entry.
export const oldCustomRedirect = ({ search = '', hash = '' } = {}) => ({ pathname: STORE_ROOT, search, hash });

// Where «back» leads from the checkout or /oferta: the quiz result for a quiz buyer, otherwise
// what the store's address shows. A store that only has its checkout has nowhere to go back to.
export const backPath = (view, origin) => origin === 'quiz' ? '../quiz/resultado'
  : view.home === 'checkout' ? null
  : view.home === 'quiz' ? '../quiz'
  : STORE_ROOT;
