import { STORE_LANGUAGES } from './languages.js';
import { ENGLISH, LOCALES, defaultTexts, translations, withValues } from './locales/index.js';

// English defaults, for content that has no store to follow. A store's own texts start in its
// language (`sections` and `notice` in shared/locales) and stay tied to it: locales/index.js.
const promotion = defaultTexts('promotion', 'en');
export const PROMOTION_COPY = { timerLabel: promotion.timerLabel, spotsText: promotion.spotsText };
export const PURCHASE_NOTICE_COPY = ENGLISH.notice;
export const ACTIVITY_COPY = defaultTexts('activity', 'en');

export const ACTIVITY_DEFAULTS = { viewers: true, notifications: true, salesCount: true, noticeRegion: 'intl' };

// Who the example purchase notices are "from". Invented first names and real cities only:
// they never create orders or metrics. Add a region here and the editor and the server accept it.
export const NOTICE_REGIONS = {
  intl: {
    label: 'Estados Unidos y Europa',
    names: ['Emma', 'James', 'Sophie', 'Oliver', 'Charlotte', 'Henry', 'Amelia', 'Noah', 'Grace', 'Daniel', 'Alice', 'Leo'],
    places: ['New York, USA', 'Chicago, USA', 'Los Angeles, USA', 'Boston, USA', 'Seattle, USA', 'Austin, USA', 'London, UK', 'Paris, France', 'Munich, Germany', 'Rome, Italy', 'Vienna, Austria', 'Lisbon, Portugal'],
  },
  // The region of each store language (meta.noticeRegion in shared/locales), English first.
  ...Object.fromEntries([ENGLISH, ...Object.values(LOCALES).filter(locale => locale !== ENGLISH)].map(({ meta: { noticeRegion: { code, ...region } } }) => [code, region])),
};
// Translating a landing moves its purchase notices to names and cities of the target
// language (convex/translations.ts). Each store language names its region in shared/languages.js.
export const NOTICE_REGION_BY_LANGUAGE = Object.fromEntries(STORE_LANGUAGES.map(({ code, noticeRegion }) => [code, noticeRegion]));
export const NOTICE_REGION_CODES = Object.keys(NOTICE_REGIONS);
export const noticeRegion = value => Object.hasOwn(NOTICE_REGIONS, value ?? '') ? value : ACTIVITY_DEFAULTS.noticeRegion;

// The verified seal and the purchase notice follow the store's language while their text is
// still the English default; a text the seller rewrote or translated is shown as written.
export const LOCALIZED_DEFAULTS = Object.fromEntries(Object.entries(translations('notice')).map(([code, notice]) => [code,
  Object.fromEntries(Object.entries(ENGLISH.notice).map(([key, english]) => [english, notice[key]]))]));
export const localizedDefault = (text, language) => LOCALIZED_DEFAULTS[language]?.[text] ?? text;
// A store saved before languages existed falls back to the language chosen for the payment form.
export const viewLanguage = view => view?.store?.language ?? view?.content?.checkout?.paymentLocale;

// Replace only known placeholders, once; inserted values are never interpreted.
export function formatLandingText(template, values) {
  return template.replace(/\{([^{}]+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}

// Visible landing labels, grouped into the form section where they appear.
// An explicitly empty label stays empty.
// Where the editor shows each label; their texts are `landingLabels` in each language.
const LABEL_FIELDS = {
  savings: { section: 'cover', label: 'Texto del ahorro', hint: 'Usá {importe} para mostrar la diferencia entre el precio tachado y el precio de venta del producto principal.' },
  access: { section: 'cover', label: 'Texto de acceso inmediato' },
  payment: { section: 'cover', label: 'Texto de pago seguro' },
  guarantee: { section: 'cover', label: 'Texto de garantía automática', hint: 'Usá {dias}. Estos textos se usan si la línea debajo del botón está vacía.' },
  discount: { section: 'offerTimer', label: 'Etiqueta del descuento', hint: 'Usá {porcentaje}. Se muestra cuando el producto principal tiene precio tachado y no escribiste una etiqueta propia.' },
  hours: { section: 'offerTimer', label: 'Contador: horas' },
  minutes: { section: 'offerTimer', label: 'Contador: minutos' },
  seconds: { section: 'offerTimer', label: 'Contador: segundos' },
  free: { section: 'offer', label: 'Etiqueta del bono gratuito', hint: 'También se usa en los bonos en tarjetas y en el resumen de valor.' },
  bonusNumber: { section: 'bonusCards', label: 'Número de cada bono', hint: 'Usá {numero}. También encabeza cada bono en el resumen de valor.' },
  bonusIncluded: { section: 'bonusCards', label: 'Pie de la tarjeta sin valor de referencia' },
  bonusValue: { section: 'bonusCards', label: 'Pie de la tarjeta con valor de referencia' },
  included: { section: 'valueStack', label: 'Etiqueta de las líneas incluidas' },
  listen: { section: 'benefits', label: 'Botón para activar el sonido del video' },
  reference: { section: 'benefits', label: 'Etiqueta del valor total' },
  today: { section: 'benefits', label: 'Etiqueta del precio actual' },
  customers: { section: 'socialProof', label: 'Etiqueta de clientes' },
  rating: { section: 'socialProof', label: 'Etiqueta de calificación' },
  satisfaction: { section: 'socialProof', label: 'Etiqueta de satisfacción' },
  verified: { section: 'socialProof', label: 'Sello de compra verificada', hint: 'Mientras quede el texto original, el sello se muestra en el idioma de la tienda (por ejemplo, «Compra verificada»).' },
  allAdded: { section: 'combo', label: 'Botón cuando ya se agregaron todos los extras' },
  comboSavings: { section: 'combo', label: 'Texto del ahorro del combo', hint: 'Usá {importe} para sumar los descuentos del producto principal y de los extras seleccionados al valor de los bonos incluidos.' },
  total: { section: 'combo', label: 'Etiqueta del total a pagar' },
  rights: { section: 'identity', label: 'Texto de derechos del pie de página' },
  terms: { section: 'identity', label: 'Texto del enlace de términos' },
  privacy: { section: 'identity', label: 'Texto del enlace de privacidad' },
};
export const LANDING_LABEL_FIELDS = withValues(LABEL_FIELDS, 'labels');
export const LANDING_LABEL_DEFAULTS = Object.fromEntries(Object.entries(LANDING_LABEL_FIELDS).map(([key, field]) => [key, field.value]));
