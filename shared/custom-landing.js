import { formatCurrency } from './currencies.js';
import { STORE_LANGUAGES, storeLocale } from './languages.js';

// Custom landing: an HTML page written elsewhere (by an agent) and pasted as is. Its contract is
// the HTML's own: independent blocks with their <style> (and optional <script> and Google Fonts
// <link>), buy buttons as <a href="/checkout"> and four price variables, filled with the store's
// prices every time the page is shown. Ateneo adds nothing but the variables and the bridge that
// takes those buttons to the checkout.

export const CUSTOM_VARIABLES = ['price', 'original_price', 'savings', 'currency'];
export const CUSTOM_MAX_BYTES = 400 * 1024;
// Parts that only make sense with a regular price above the price.
const DISCOUNT_VARIABLES = ['original_price', 'savings'];
const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
const CHECKOUT_LINK = /<a\b[^>]*\bhref\s*=\s*(["'])\/checkout(?:[?#][^"']*)?\1/i;
const COMMENT = /<!--[\s\S]*?(?:-->|$)/g;

// What the seller gives the agent: the store's data first, the fixed contract below.
export function customLandingPrompt({ productName = '', language = 'en', bonuses = [] } = {}) {
  const lang = STORE_LANGUAGES.find(item => item.code === language) ?? STORE_LANGUAGES.find(item => item.code === 'en');
  const lines = [
    'DATOS DE LA TIENDA',
    `- Producto: ${productName || '(sin nombre)'}`,
    `- Idioma de la landing: ${lang.name} (${lang.code})${lang.variant ? ` — ${lang.variant}` : ''}`,
    bonuses.length ? `- Bonos incluidos: ${bonuses.join(' · ')}` : '- Bonos incluidos: ninguno',
    '',
    'INSTRUCCIONES',
    'Escribí la landing de venta de la oferta que venimos trabajando en esta conversación, como un único fragmento HTML listo para pegar. Usá su público, el problema, la promesa, el tono y el diseño que ya definimos. Si hablamos de varias ofertas, usá la del producto de arriba. Elegí el orden y la cantidad de secciones que mejor la expliquen.',
    '- Imágenes: solo las que ya tengan una URL pública en esta conversación; no inventes direcciones. Testimonios, garantías y fechas: solo los que confirmamos.',
    '- Tiene que verse bien en celular y en escritorio.',
    `- Todo el texto visible, en ${lang.name}.`,
    '- Armala con bloques independientes, uno detrás de otro. Cada bloque es un elemento raíz con un prefijo de clase propio (por ejemplo bc-hero, bc-offer) y trae su propio <style> con reglas que solo usan ese prefijo. Nada de estilos globales sobre html, body ni etiquetas sueltas.',
    '- Fuentes: si querés, un <link> de Google Fonts dentro del bloque. Ningún otro recurso externo: sin scripts externos, sin frameworks, sin iframes.',
    '- Scripts opcionales (carrusel, cuenta regresiva, preguntas frecuentes) dentro de su bloque, acotados a él: (function(){ var root = document.currentScript.closest(\'.prefijo-bloque\'); … })(); Sin variables globales.',
    '- Cada botón de compra es exactamente <a href="/checkout">…</a>. Ningún formulario, ningún otro destino de compra.',
    '- Para ir a otra parte de la página, usá <a href="#id-del-bloque">. Cualquier otro enlace se abre en una pestaña nueva.',
    '- Los importes se escriben con estas variables, tal cual, sin símbolo de moneda delante: {{price}} (precio de venta), {{original_price}} (precio normal, tachado), {{savings}} (cuánto se ahorra) y {{currency}} (código de la moneda, por ejemplo USD). Las tres primeras ya llegan con su símbolo. No uses otras variables.',
    '- Si la tienda no tiene precio normal, se quitan solos el elemento que contiene {{original_price}} o {{savings}} y una etiqueta como «Precio normal:» que quede sola. Si querés quitar un bloque entero en ese caso, marcalo con data-if="has_discount".',
    '- Cualquier otro importe que escribas a mano (por ejemplo, el valor de un bono) queda fijo: no cambia con el precio ni con la moneda de la tienda.',
    '- Sin <html>, <head> ni <body>: solo el fragmento.',
    '- Respondé solo con el HTML: sin explicaciones y sin bloque de código Markdown.',
  ];
  return lines.join('\n');
}

// An agent often answers inside a Markdown code fence: only the HTML in it is the landing.
const FENCE = /^\s*```[\w-]*[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```\s*$/;
export const cleanCustomHtml = html => String(html ?? '').replace(FENCE, '$1');

const withoutComments = html => String(html ?? '').replace(COMMENT, '');
const byteLength = text => new TextEncoder().encode(text).length;

// The seller reads these: Spanish, one per problem.
export function validateCustomHtml(html) {
  const text = String(html ?? '');
  if (!text.trim()) return ['Pegá el HTML de la landing.'];
  const errors = [];
  if (byteLength(text) > CUSTOM_MAX_BYTES) errors.push(`El HTML pesa más de ${CUSTOM_MAX_BYTES / 1024} KB. Quitá imágenes incrustadas o partes repetidas.`);
  const code = withoutComments(text);
  const unknown = [...new Set([...code.matchAll(VARIABLE)].map(match => match[1]).filter(name => !CUSTOM_VARIABLES.includes(name)))];
  if (unknown.length) errors.push(`Variable desconocida: ${unknown.map(name => `{{${name}}}`).join(', ')}. Usá solo ${CUSTOM_VARIABLES.map(name => `{{${name}}}`).join(', ')}.`);
  if (!CHECKOUT_LINK.test(code)) errors.push('Falta un botón de compra: ningún enlace va a /checkout (<a href="/checkout">).');
  return errors;
}

// The store's prices as the page shows them. Without a regular price above the price there is no
// discount: the parts that announce one are removed (removeDiscountParts).
export function customPriceValues({ price, compareAtPrice, currency }) {
  const code = String(currency ?? '').toUpperCase();
  const hasDiscount = typeof compareAtPrice === 'number' && compareAtPrice > price;
  return {
    price: formatCurrency(price, code),
    original_price: hasDiscount ? formatCurrency(compareAtPrice, code) : '',
    savings: hasDiscount ? formatCurrency(compareAtPrice - price, code) : '',
    currency: code,
    hasDiscount,
  };
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function fillCustomVariables(html, values) {
  return String(html ?? '').replace(VARIABLE, (match, name) => CUSTOM_VARIABLES.includes(name) ? escapeHtml(values[name] ?? '') : match);
}

// A light reading of the HTML's elements, enough to find which one holds a text and remove it.
// It works on the server, in tests and in the browser alike; raw text (script, style, textarea),
// comments, void elements and unclosed tags are taken into account.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const TAG = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;

export function parseElements(html) {
  const elements = [];
  const stack = [];
  TAG.lastIndex = 0;
  let match;
  while ((match = TAG.exec(html))) {
    const [whole, closing, rawName, attrs = ''] = match;
    if (!rawName) continue;
    const name = rawName.toLowerCase();
    const start = match.index;
    if (closing) {
      const at = stack.findLastIndex(element => element.name === name);
      if (at < 0) continue;
      // Elements left open inside it (an unclosed <p> or <li>) end where it closes.
      while (stack.length > at + 1) {
        const open = stack.pop();
        open.closeStart = open.end = start;
      }
      const element = stack.pop();
      element.closeStart = start;
      element.end = start + whole.length;
      continue;
    }
    const element = { name, attrs, start, openEnd: start + whole.length, closeStart: html.length, end: html.length, parent: stack.at(-1) ?? null };
    elements.push(element);
    if (VOID.has(name) || /\/\s*$/.test(attrs)) { element.closeStart = element.end = element.openEnd; continue; }
    if (RAW.has(name)) {
      const close = new RegExp(`</${name}\\s*>`, 'ig');
      close.lastIndex = element.openEnd;
      const found = close.exec(html);
      element.closeStart = found ? found.index : html.length;
      element.end = found ? found.index + found[0].length : html.length;
      TAG.lastIndex = element.end;
      continue;
    }
    stack.push(element);
  }
  return elements;
}

const contains = (outer, inner) => outer.start <= inner.start && inner.end <= outer.end && outer !== inner;
const hasDiscountFlag = element => /\bdata-if\s*=\s*(["']?)has_discount\1(?=[\s/>]|$)/i.test(element.attrs);

// Without a discount: the innermost element that holds {{original_price}} or {{savings}} goes,
// and so does its parent when all it has left is a label ending in «:» («Precio normal: <s>…</s>»).
// An element marked data-if="has_discount" goes whole. Comments are not read.
export function removeDiscountParts(html) {
  const text = String(html ?? '');
  const elements = parseElements(text);
  const comments = [...text.matchAll(COMMENT)].map(match => [match.index, match.index + match[0].length]);
  const inComment = at => comments.some(([from, to]) => at >= from && at < to);
  const removed = new Set(elements.filter(hasDiscountFlag));
  for (const match of text.matchAll(VARIABLE)) {
    if (!DISCOUNT_VARIABLES.includes(match[1]) || inComment(match.index)) continue;
    const holder = elements.filter(element => element.start <= match.index && match.index < element.end).at(-1);
    // Inside a script or a style the variable is just filled with '': removing it would take the
    // block's carousel, countdown or styles with it.
    if (!holder || RAW.has(holder.name)) continue;
    removed.add(holder);
    const parent = holder.parent;
    if (!parent || !(parent.closeStart > parent.openEnd)) continue;
    const children = elements.filter(element => element.parent === parent);
    if (children.some(child => !removed.has(child) && child !== holder)) continue;
    let rest = text.slice(parent.openEnd, parent.closeStart);
    for (const child of [...children].sort((a, b) => b.start - a.start)) rest = rest.slice(0, child.start - parent.openEnd) + rest.slice(child.end - parent.openEnd);
    const label = rest.replace(COMMENT, '').replace(/&nbsp;/g, ' ').trim();
    if (label.endsWith(':')) removed.add(parent);
  }
  // Only the outermost of nested removals cut the text.
  const cuts = [...removed].filter(element => ![...removed].some(other => contains(other, element))).sort((a, b) => b.start - a.start);
  let result = text;
  for (const element of cuts) result = result.slice(0, element.start) + result.slice(element.end);
  return result;
}

export function resolveCustomHtml(html, values) {
  return fillCustomVariables(values.hasDiscount ? html : removeDiscountParts(html), values);
}

// Inside the sandboxed frame, links are taken over before the page's own scripts see them:
// - /checkout asks the page that holds the frame to open the checkout;
// - #id scrolls to that element (a srcdoc document resolves "#id" against the store's own address,
//   so left alone it would load the store inside the frame);
// - any other link without a target opens in a new tab, never inside the frame.
// A page script that already handled the click (defaultPrevented) keeps it, except for /checkout.
const BRIDGE = `<script>(function(){
document.addEventListener('click',function(event){
var link=event.target&&event.target.closest?event.target.closest('a[href]'):null;if(!link)return;
var href=(link.getAttribute('href')||'').trim();
if(/^\\/checkout(?:[?#]|$)/.test(href)){event.preventDefault();parent.postMessage({type:'ateneo:checkout'},'*');return;}
if(event.defaultPrevented||event.button!==0)return;
if(href.charAt(0)==='#'){event.preventDefault();var id='';try{id=decodeURIComponent(href.slice(1));}catch(e){id=href.slice(1);}
var target=id&&(document.getElementById(id)||document.getElementsByName(id)[0]);
if(target)target.scrollIntoView({behavior:'smooth',block:'start'});else if(!id||id==='top')window.scrollTo({top:0,behavior:'smooth'});return;}
if(/^javascript:/i.test(href)||(link.getAttribute('target')||'').trim())return;
event.preventDefault();window.open(link.href,'_blank','noopener');
});
})();</script>`;
export const CUSTOM_CHECKOUT_MESSAGE = 'ateneo:checkout';
// Scripts run, but without Ateneo's origin. Links opened in a new tab are ordinary pages.
export const CUSTOM_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';

export function customDocument({ html, language, values }) {
  return `<!doctype html><html lang="${escapeHtml(storeLocale(language))}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}</style></head><body>${resolveCustomHtml(html, values)}${BRIDGE}</body></html>`;
}
