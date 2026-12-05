import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CUSTOM_VARIABLES, cleanCustomHtml, customDocument, customLandingPrompt, customPriceValues, fillCustomVariables, removeDiscountParts, resolveCustomHtml, validateCustomHtml } from '../shared/custom-landing.js';

const BIBLIA = readFileSync(new URL('../shared/custom-landing-reference.html', import.meta.url), 'utf8');
const MINIMAL = '<div class="x"><p>{{price}}</p><a href="/checkout">Comprar</a></div>';
// What the page shows without its styles and scripts, to look at its text alone.
const visible = html => html.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '');

describe('the pasted HTML contract', () => {
  it('accepts the Biblia Clara landing as it is', () => {
    expect(validateCustomHtml(BIBLIA)).toEqual([]);
  });

  it('rejects unknown variables, a page without a buy link, an empty one and one too large', () => {
    expect(validateCustomHtml(MINIMAL.replace('{{price}}', '{{originalPrice}}')).join(' ')).toContain('{{originalPrice}}');
    expect(validateCustomHtml(MINIMAL.replace('/checkout', '/comprar')).join(' ')).toContain('/checkout');
    expect(validateCustomHtml('   ')).toHaveLength(1);
    expect(validateCustomHtml(MINIMAL + ' '.repeat(400 * 1024)).join(' ')).toContain('400 KB');
    // Variables inside comments are not read; single quotes and query strings still buy.
    expect(validateCustomHtml("<!-- {{whatever}} --><a href='/checkout?plan=1'>Comprar</a>")).toEqual([]);
  });

  it('fills the prices of each store in its own currency', () => {
    const usd = resolveCustomHtml(BIBLIA, customPriceValues({ price: 1700, compareAtPrice: 4700, currency: 'usd' }));
    const brl = resolveCustomHtml(BIBLIA, customPriceValues({ price: 4990, compareAtPrice: 9990, currency: 'BRL' }));
    expect(visible(usd)).not.toMatch(/\{\{/);
    expect(usd).toContain('$17.00');
    expect(usd).toContain('$47.00');
    expect(usd).toContain('$30.00 USD');
    expect(brl).toContain('R$ 49,90');
    expect(brl).toContain('BRL');
    expect(brl).not.toContain('$17.00');
  });

  it('removes the regular price and the savings when the store has no discount', () => {
    const values = customPriceValues({ price: 1700, currency: 'USD' });
    expect(values.hasDiscount).toBe(false);
    const page = visible(resolveCustomHtml(BIBLIA, values));
    expect(page).not.toMatch(/\{\{/);
    expect(page).not.toContain('bc-hero-was');
    expect(page).not.toContain('bc-hero-save');
    expect(page).not.toContain('Precio normal:');
    expect(page).not.toMatch(/Ahorras/i);
    // The price stays, and so do the rest of the blocks and the buy links.
    expect(page).toContain('$17.00');
    expect(page).toContain('INCLUIDO');
    expect(page.match(/href="\/checkout"/g)?.length).toBe(BIBLIA.match(/href="\/checkout"/g).length);
    // A regular price equal to the price is no discount either.
    expect(customPriceValues({ price: 1700, compareAtPrice: 1700, currency: 'USD' }).hasDiscount).toBe(false);
  });

  it('removes a label left alone, a block marked has_discount, and keeps everything else', () => {
    const html = '<div class="a"><p class="was">Antes: <s>{{original_price}}</s></p><p>Hoy {{price}}</p><section data-if="has_discount"><h2>Oferta</h2></section><p>Te ahorrás <b>{{savings}}</b> hoy</p><a href="/checkout">Comprar</a></div>';
    const without = removeDiscountParts(html);
    expect(without).toBe('<div class="a"><p>Hoy {{price}}</p><p>Te ahorrás  hoy</p><a href="/checkout">Comprar</a></div>');
    expect(removeDiscountParts('<ul><li>Uno<li>Precio: <s>{{original_price}}</s></ul><a href="/checkout">x</a>')).toBe('<ul><li>Uno</ul><a href="/checkout">x</a>');
    expect(fillCustomVariables(html, { ...customPriceValues({ price: 100, compareAtPrice: 200, currency: 'USD' }) })).toContain('<section data-if="has_discount">');
  });

  it('keeps scripts and styles that use a discount variable, filling it with nothing', () => {
    const html = '<div class="b"><style>.b::after{content:"{{savings}}"}</style><p>Antes: <s>{{original_price}}</s></p><script>var was="{{original_price}}";startCarousel();</script><a href="/checkout">x</a></div>';
    const page = resolveCustomHtml(html, customPriceValues({ price: 1700, currency: 'USD' }));
    expect(page).toBe('<div class="b"><style>.b::after{content:""}</style><script>var was="";startCarousel();</script><a href="/checkout">x</a></div>');
  });

  it('escapes the values and builds a document whose buy links talk to the store', () => {
    expect(fillCustomVariables('{{price}} {{ currency }}', { price: '<b>', currency: 'USD' })).toBe('&lt;b&gt; USD');
    const page = customDocument({ html: MINIMAL, language: 'es', values: customPriceValues({ price: 1700, currency: 'USD' }) });
    expect(page.startsWith('<!doctype html><html lang="es">')).toBe(true);
    expect(page).toContain('width=device-width');
    expect(page).toContain("postMessage({type:'ateneo:checkout'}");
    // Anchors scroll inside the page and other links open outside the frame.
    expect(page).toContain('scrollIntoView');
    expect(page).toContain("window.open(link.href,'_blank','noopener')");
  });

  it('asks the agent for the landing it already built, design untouched, under the store rules', () => {
    const images = [{ label: 'Portada de Biblia Clara', url: 'https://img.example/cover.webp' }];
    const upload = { url: 'https://example.convex.site/api/landings/assets', token: 'token-for-test' };
    const prompt = customLandingPrompt({ productName: 'Biblia Clara', images, upload });
    expect(prompt).toContain(`POST por archivo a ${upload.url}`);
    expect(prompt).toContain(`Authorization: Bearer ${upload.token}`);
    expect(prompt).toContain('tipo MIME real');
    expect(prompt).toContain('campo url de la respuesta JSON');
    expect(prompt).not.toContain('src=""');
    expect(prompt).toContain('«Biblia Clara»');
    expect(prompt).toContain('https://img.example/cover.webp');
    // The design comes first, then the rules.
    expect(prompt).toContain('NO TOQUES EL DISEÑO');
    expect(prompt).toContain('IDÉNTICA');
    expect(prompt.indexOf('NO TOQUES EL DISEÑO')).toBeLessThan(prompt.indexOf('REGLAS'));
    expect(prompt).toContain('<a href="/checkout">');
    for (const name of CUSTOM_VARIABLES) expect(prompt).toContain(`{{${name}}}`);
    expect(prompt).toContain('data-if="has_discount"');
    // What breaks once pasted: other checkouts, local images, the sandbox and duplicated pixels.
    expect(prompt).toContain('Hotmart');
    expect(prompt).toContain('rutas locales');
    expect(prompt).toContain('localStorage');
    expect(prompt).toContain('Meta Pixel');
    expect(prompt).toContain('sin bloque de código Markdown');
    // No reference page, no translation and no report on the offer.
    expect(prompt).not.toContain('LANDING DE REFERENCIA');
    expect(prompt).not.toContain(BIBLIA.trim().slice(0, 200));
    expect(prompt).not.toMatch(/traduc|idioma|no coinciden/i);
    // Without images in the store, no images section.
    const bare = customLandingPrompt({ upload });
    expect(() => customLandingPrompt({})).toThrow('Faltan los datos de subida');
    expect(bare).not.toContain('IMÁGENES DE LA TIENDA');
    expect(bare).not.toContain('(la de');
  });

  it('takes the HTML out of a Markdown code fence and leaves any other text as it is', () => {
    const html = '<div>\n<a href="/checkout">{{price}}</a>\n</div>';
    expect(cleanCustomHtml('```html\n' + html + '\n```\n')).toBe(html);
    expect(cleanCustomHtml('```\n' + html + '\n```')).toBe(html);
    expect(cleanCustomHtml(html + '\n')).toBe(html + '\n');
    expect(cleanCustomHtml(BIBLIA)).toBe(BIBLIA);
  });
});
