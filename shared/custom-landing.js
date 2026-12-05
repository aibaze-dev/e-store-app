import { formatCurrency } from './currencies.js';
import { storeLocale } from './languages.js';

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

// What the seller gives the agent that already built their landing (in its own project): the
// contract first, and the one thing it must not do, redesign the page. The product name points
// to the landing; the store's images replace local ones.
export function customLandingPrompt({ productName = '', images = [], upload }) {
  if (!upload?.url || !upload.token) throw new Error('Faltan los datos de subida para preparar el prompt.');
  const lines = [
    `Exportá la landing de venta que ya tenés en este proyecto${productName ? ` (la de «${productName}»)` : ''} como un único HTML para pegar en mi tienda de Ateneo. La tienda pone los precios y abre su propio checkout.`,
    '',
    '⚠️ NO TOQUES EL DISEÑO',
    'La landing tiene que quedar IDÉNTICA a la que tenés: mismos bloques y en el mismo orden, mismos textos, colores, tipografías, imágenes, tamaños, espaciados y animaciones, en celular y en escritorio. No rediseñes, no "mejores", no simplifiques, no resumas textos, no agregues ni quites secciones. Lo ÚNICO que cambia es lo que exigen las reglas de abajo, y con el mínimo cambio posible.',
    '',
    'REGLAS (obligatorias: si una no se cumple, la tienda rechaza la landing o la compra no funciona)',
    '1. COMPRA: todo botón de compra es exactamente <a href="/checkout">…</a>, con el mismo estilo que tenía. Reemplazá cualquier otro destino de compra: links a Hotmart, Stripe, Gumroad, WhatsApp u otro checkout, <form>, <button> con onclick y redirecciones por JavaScript (location.href, window.open). Solo un <a href="/checkout"> abre el checkout. Tiene que haber al menos uno.',
    '2. PRECIOS: todo importe del producto se escribe con estas variables, tal cual y SIN símbolo de moneda delante (ya llegan con él): {{price}} = precio de venta · {{original_price}} = precio normal tachado · {{savings}} = cuánto se ahorra · {{currency}} = código de moneda (ej. USD). Ninguna otra variable con {{ }}: la tienda rechaza el HTML. Reemplazá TODOS los precios del producto (hero, caja de oferta, barra fija, cierre, scripts); ninguno queda escrito a mano.',
    '3. DESCUENTO: si la tienda no tiene precio normal mayor que el de venta, se borra el elemento que contiene {{original_price}} o {{savings}}. Lo que solo tiene sentido con descuento y no usa esas variables («-70% OFF», «Oferta por tiempo limitado») llevá el atributo data-if="has_discount" en su elemento, y desaparece entero. Los porcentajes y los importes escritos a mano (ej. «Bono valorado en $47») no se recalculan.',
    '4. FORMATO: un fragmento de HTML, sin <!doctype>, <html>, <head> ni <body>; los <style>, <script> y <link> de fuentes van dentro. Si la landing usa un framework o un build (React, Next, Vue, Astro, Tailwind, etc.), entregá el resultado ya renderizado, con su CSS y su JavaScript dentro. Máximo 400 KB: nada de imágenes en base64.',
    '5. ARCHIVOS: conservá las URLs públicas que ya funcionan y usá las imágenes de la tienda donde correspondan. Revisá las rutas locales en el HTML, el CSS y los scripts. Antes de entregar la landing, subí cada archivo local que necesite y reemplazá todas sus referencias con la URL pública devuelta, incluso en srcset, poster y fondos CSS.',
    '6. AISLAMIENTO: la página corre en un iframe aislado. localStorage, sessionStorage, cookies e indexedDB fallan (si algo los usa, como una cuenta regresiva, hacelo funcionar sin ellos); los formularios no se envían (sacalos); quitá píxeles y analítica propios (Meta Pixel, Google Analytics, GTM, TikTok, Hotjar), porque la tienda ya los dispara. Si un script falla, el contenido tiene que seguir visible.',
    '7. ENLACES: para ir a otra parte de la página, <a href="#id-del-bloque">. Cualquier otro enlace se abre en una pestaña nueva.',
    '',
    ...(images.length ? ['IMÁGENES DE LA TIENDA', ...images.map(image => `- ${image.label}: ${image.url}`), ''] : []),
    'CÓMO SUBIR LOS ARCHIVOS',
    `Desde tu entorno de trabajo, enviá un POST por archivo a ${upload.url}`,
    `Authorization: Bearer ${upload.token}`,
    'Elegí el archivo de tu proyecto y su tipo MIME real. Enviá ese tipo en Content-Type y los bytes del archivo como cuerpo binario. Leé el campo url de la respuesta JSON y usalo tal cual en la landing. Si falla una subida, resolvela antes de entregar el HTML.',
    'Usá el token únicamente en el encabezado de esa petición. En el HTML final incluí solo las URLs públicas de los archivos.',
    '',
    'ANTES DE RESPONDER, VERIFICÁ',
    '- Se ve idéntica a tu landing en celular (390 px) y en escritorio.',
    '- Todos los botones de compra son <a href="/checkout">; no queda ningún precio del producto a mano ni otras variables que las cuatro.',
    '- Sin rutas de imagen locales, sin <html>/<head>/<body>, sin localStorage, cookies, formularios ni píxeles.',
    '',
    'RESPUESTA: solo el HTML completo, sin explicaciones y sin bloque de código Markdown. Si no entra en un mensaje, cortá al final de un bloque y seguí cuando te diga «seguí».',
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
