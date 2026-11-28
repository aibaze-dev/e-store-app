// Shared defaults keep older published landings compatible with the editor.
export const PROMOTION_COPY = {
  timerLabel: 'Offer ends in',
  spotsText: '{cantidad} spots left at this price',
};

export const PURCHASE_NOTICE_COPY = {
  purchaseText: '{nombre} purchased the e-book',
  purchaseLocationText: 'from {ciudad}',
  noticeAge: '{minutos} min ago',
  noticeExample: 'Verified purchase',
  noticeClose: 'Close purchase notification',
};

// Published content can contain a saved copy of the previous defaults.
const previousNoticeDefaults = {
  purchaseText: '{nombre} compró el e-book',
  purchaseLocationText: 'desde {ciudad}',
  noticeAge: 'hace {minutos} min',
  noticeExample: 'Aviso de ejemplo',
  noticeClose: 'Cerrar aviso de compra',
};

export function upgradeNoticeDefaults(copy) {
  const result = { ...copy };
  for (const [key, previous] of Object.entries(previousNoticeDefaults)) {
    if (result[key] === previous) result[key] = PURCHASE_NOTICE_COPY[key];
  }
  return result;
}

export const ACTIVITY_COPY = {
  viewersText: '{cantidad} people are viewing this product now',
  salesText: '{cantidad} confirmed purchases',
  purchaseText: PURCHASE_NOTICE_COPY.purchaseText,
  purchaseLocationText: PURCHASE_NOTICE_COPY.purchaseLocationText,
};

export const ACTIVITY_DEFAULTS = { viewers: true, notifications: true, salesCount: true, noticeRegion: 'intl' };

// Who the example purchase notices are "from". Invented first names and real cities only:
// they never create orders or metrics. Add a region here and the editor and the server accept it.
export const NOTICE_REGIONS = {
  intl: {
    label: 'Estados Unidos y Europa',
    names: ['Emma', 'James', 'Sophie', 'Oliver', 'Charlotte', 'Henry', 'Amelia', 'Noah', 'Grace', 'Daniel', 'Alice', 'Leo'],
    places: ['New York, USA', 'Chicago, USA', 'Los Angeles, USA', 'Boston, USA', 'Seattle, USA', 'Austin, USA', 'London, UK', 'Paris, France', 'Munich, Germany', 'Rome, Italy', 'Vienna, Austria', 'Lisbon, Portugal'],
  },
  en: {
    label: 'Países de habla inglesa',
    names: ['Emily', 'Jack', 'Olivia', 'Liam', 'Chloe', 'Ethan', 'Grace', 'Harry', 'Ava', 'Mason', 'Mia', 'Noah'],
    places: ['New York, USA', 'Chicago, USA', 'Los Angeles, USA', 'Austin, USA', 'London, UK', 'Manchester, UK', 'Toronto, Canada', 'Vancouver, Canada', 'Sydney, Australia', 'Melbourne, Australia', 'Dublin, Ireland', 'Auckland, New Zealand'],
  },
  es: {
    label: 'Países hispanohablantes',
    names: ['Lucía', 'Mateo', 'Valentina', 'Santiago', 'Sofía', 'Diego', 'Camila', 'Martín', 'Isabella', 'Javier', 'Daniela', 'Andrés'],
    places: ['Madrid, España', 'Barcelona, España', 'Valencia, España', 'Ciudad de México, México', 'Guadalajara, México', 'Monterrey, México', 'Buenos Aires, Argentina', 'Bogotá, Colombia', 'Medellín, Colombia', 'Santiago, Chile', 'Lima, Perú', 'Montevideo, Uruguay'],
  },
  br: {
    label: 'Brasil',
    names: ['Ana', 'Lucas', 'Mariana', 'Gabriel', 'Juliana', 'Pedro', 'Camila', 'Rafael', 'Beatriz', 'Thiago', 'Larissa', 'Matheus'],
    places: ['São Paulo, SP', 'Rio de Janeiro, RJ', 'Belo Horizonte, MG', 'Curitiba, PR', 'Porto Alegre, RS', 'Salvador, BA', 'Brasília, DF', 'Fortaleza, CE', 'Recife, PE', 'Florianópolis, SC', 'Goiânia, GO', 'Campinas, SP'],
  },
  lt: {
    label: 'Lituania',
    names: ['Rūta', 'Lukas', 'Gabija', 'Matas', 'Ieva', 'Jonas', 'Austėja', 'Domantas', 'Emilija', 'Nojus', 'Kamilė', 'Tomas'],
    places: ['Vilnius', 'Kaunas', 'Klaipėda', 'Šiauliai', 'Panevėžys', 'Alytus', 'Marijampolė', 'Mažeikiai', 'Jonava', 'Utena', 'Kėdainiai', 'Telšiai'],
  },
};
// Translating a landing moves its purchase notices to names and cities of the target
// language (convex/translations.ts). Every translator language needs a region here.
export const NOTICE_REGION_BY_LANGUAGE = { en: 'en', es: 'es', pt: 'br', lt: 'lt' };
export const NOTICE_REGION_CODES = Object.keys(NOTICE_REGIONS);
export const noticeRegion = value => Object.hasOwn(NOTICE_REGIONS, value ?? '') ? value : ACTIVITY_DEFAULTS.noticeRegion;

// The verified seal and the purchase notice follow the store's language while their text is
// still the English default; a text the seller rewrote or translated is shown as written.
const LOCALIZED_DEFAULTS = {
  es: { 'Verified purchase': 'Compra verificada', '{minutos} min ago': 'hace {minutos} min', '{nombre} purchased the e-book': '{nombre} compró el e-book', 'from {ciudad}': 'desde {ciudad}', 'Close purchase notification': 'Cerrar aviso de compra' },
  pt: { 'Verified purchase': 'Compra verificada', '{minutos} min ago': 'há {minutos} min', '{nombre} purchased the e-book': '{nombre} comprou o e-book', 'from {ciudad}': 'de {ciudad}', 'Close purchase notification': 'Fechar aviso de compra' },
  // Lithuanian declines city names after «iš» (iš Vilniaus): the city goes in brackets, as written.
  lt: { 'Verified purchase': 'Patvirtintas pirkimas', '{minutos} min ago': 'prieš {minutos} min.', '{nombre} purchased the e-book': '{nombre} įsigijo el. knygą', 'from {ciudad}': '({ciudad})', 'Close purchase notification': 'Uždaryti pranešimą apie pirkimą' },
};
export const localizedDefault = (text, language) => LOCALIZED_DEFAULTS[language]?.[text] ?? text;
// A store saved before languages existed falls back to the language chosen for the payment form.
export const viewLanguage = view => view?.store?.language ?? view?.content?.checkout?.paymentLocale;

// Replace only known placeholders, once; inserted values are never interpreted.
export function formatLandingText(template, values) {
  return template.replace(/\{([^{}]+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}

// Visible landing labels, grouped into the form section where they appear.
// Defaults preserve existing publications; an explicitly empty label stays empty.
export const LANDING_LABEL_FIELDS = {
  savings: { section: 'cover', label: 'Texto del ahorro', value: 'You save {importe}', hint: 'Usá {importe} para mostrar la diferencia entre el precio tachado y el precio de venta del producto principal.' },
  access: { section: 'cover', label: 'Texto de acceso inmediato', value: 'Instant access' },
  payment: { section: 'cover', label: 'Texto de pago seguro', value: 'Secure checkout' },
  guarantee: { section: 'cover', label: 'Texto de garantía automática', value: '{dias}-day guarantee', hint: 'Usá {dias}. Estos textos se usan si la línea debajo del botón está vacía.' },
  discount: { section: 'offerTimer', label: 'Etiqueta del descuento', value: '{porcentaje}% OFF', hint: 'Usá {porcentaje}. Se muestra cuando el producto principal tiene precio tachado y no escribiste una etiqueta propia.' },
  hours: { section: 'offerTimer', label: 'Contador: horas', value: 'hrs' },
  minutes: { section: 'offerTimer', label: 'Contador: minutos', value: 'min' },
  seconds: { section: 'offerTimer', label: 'Contador: segundos', value: 'sec' },
  free: { section: 'offer', label: 'Etiqueta del bono gratuito', value: 'Free', hint: 'También se usa en los bonos en tarjetas y en el resumen de valor.' },
  bonusNumber: { section: 'bonusCards', label: 'Número de cada bono', value: 'Bonus {numero}', hint: 'Usá {numero}. También encabeza cada bono en el resumen de valor.' },
  bonusIncluded: { section: 'bonusCards', label: 'Pie de la tarjeta sin valor de referencia', value: 'Included with your purchase' },
  bonusValue: { section: 'bonusCards', label: 'Pie de la tarjeta con valor de referencia', value: 'Value:' },
  included: { section: 'valueStack', label: 'Etiqueta de las líneas incluidas', value: 'Included' },
  listen: { section: 'benefits', label: 'Botón para activar el sonido del video', value: 'Tap to unmute' },
  reference: { section: 'benefits', label: 'Etiqueta del valor total', value: 'Total value:' },
  today: { section: 'benefits', label: 'Etiqueta del precio actual', value: 'Today’s price:' },
  customers: { section: 'socialProof', label: 'Etiqueta de clientes', value: 'Customers' },
  rating: { section: 'socialProof', label: 'Etiqueta de calificación', value: 'Rating' },
  satisfaction: { section: 'socialProof', label: 'Etiqueta de satisfacción', value: 'Satisfaction' },
  verified: { section: 'socialProof', label: 'Sello de compra verificada', value: 'Verified purchase', hint: 'Mientras quede el texto original, el sello se muestra en el idioma de la tienda (por ejemplo, «Compra verificada»).' },
  allAdded: { section: 'combo', label: 'Botón cuando ya se agregaron todos los extras', value: 'All items added' },
  comboSavings: { section: 'combo', label: 'Texto del ahorro del combo', value: 'You save {importe}', hint: 'Usá {importe} para sumar los descuentos del producto principal y de los extras seleccionados al valor de los bonos incluidos.' },
  total: { section: 'combo', label: 'Etiqueta del total a pagar', value: 'Total' },
  rights: { section: 'identity', label: 'Texto de derechos del pie de página', value: 'All rights reserved.' },
  terms: { section: 'identity', label: 'Texto del enlace de términos', value: 'Terms and conditions' },
  privacy: { section: 'identity', label: 'Texto del enlace de privacidad', value: 'Privacy policy' },
};
export const LANDING_LABEL_DEFAULTS = Object.fromEntries(Object.entries(LANDING_LABEL_FIELDS).map(([key, field]) => [key, field.value]));
